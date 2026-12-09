from __future__ import annotations

from datetime import datetime, timezone
import re
from typing import Iterable

import numpy as np

from app.campus import compute_category_score, compute_location_score
from app.schemas import CandidateItemInput, EvidenceItem, ScoredCandidate

TRAIT_WORDS = {
    "black", "navy", "blue", "white", "grey", "gray", "green", "red", "brown", "tortoiseshell",
    "silver", "clear", "matte", "steel", "leather", "canvas", "nylon", "sticker", "stickers",
    "scratch", "scratches", "scuff", "zip", "zipper", "pocket", "sleeve", "laptop", "textbook",
    "textbooks", "lanyard", "tag", "ring", "usb-c", "wireless", "case", "pen", "keychain",
    "prescription", "insulated", "750ml", "a5", "spiral",
}


def cosine_similarity(vec_a: list[float] | None, vec_b: list[float] | None) -> float | None:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return None
    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return None
    return float(np.dot(a, b) / denom)


def _clamp(val: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, val))


def _parse_iso(ts: str) -> datetime:
    cleaned = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def compute_time_score(lost_iso: str, found_iso: str) -> tuple[float, str, str | None]:
    try:
        lost_dt = _parse_iso(lost_iso)
        found_dt = _parse_iso(found_iso)
    except Exception:
        return 50.0, "Timestamps could not be precisely compared.", None

    delta_hours = (found_dt - lost_dt).total_seconds() / 3600.0
    if -2.0 <= delta_hours < 0.0:
        return 76.0, "Found time is within 2 hours of reported loss (minor clock tolerance).", None
    if delta_hours < -2.0:
        conflict = f"Found {abs(delta_hours):.1f} hours BEFORE the reported loss time."
        score = 12.0 if delta_hours < -24.0 else 28.0
        return score, conflict, conflict

    if delta_hours <= 4.0:
        return 93.0, f"Found {max(0.1, delta_hours):.1f} hours after the reported loss.", None
    if delta_hours <= 24.0:
        return 84.0, f"Found {delta_hours:.1f} hours after the reported loss (same 24-hour window).", None
    if delta_hours <= 72.0:
        return 70.0, f"Found {delta_hours / 24.0:.1f} days after the reported loss.", None
    if delta_hours <= 168.0:
        return 55.0, f"Found {delta_hours / 24.0:.1f} days after the reported loss.", None
    return 35.0, f"Found {delta_hours / 24.0:.1f} days later — wide time gap.", "Large time gap (>7 days) between loss and find."


def _extract_traits(item: CandidateItemInput) -> set[str]:
    tokens = set(re.findall(r"[a-z0-9-]+", f"{item.title} {item.description}".lower()))
    traits = tokens & TRAIT_WORDS
    if item.visualAttributes:
        va = item.visualAttributes
        traits.add(va.primaryColor.lower())
        for c in va.secondaryColors:
            traits.add(c.lower())
        for m in va.distinctiveMarks:
            traits.update(set(re.findall(r"[a-z0-9-]+", m.lower())) & TRAIT_WORDS)
        for a in va.accessories:
            traits.update(set(re.findall(r"[a-z0-9-]+", a.lower())) & TRAIT_WORDS)
    return {t for t in traits if t}


def _jaccard_fallback_text(a: str, b: str) -> float:
    ta = set(re.findall(r"[a-z0-9]{3,}", a.lower()))
    tb = set(re.findall(r"[a-z0-9]{3,}", b.lower()))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def compute_distinctive_score(lost: CandidateItemInput, found: CandidateItemInput) -> tuple[float, str, list[str]]:
    conflicts: list[str] = []
    traits_lost = _extract_traits(lost)
    traits_found = _extract_traits(found)
    overlap = sorted(traits_lost & traits_found)

    color_words = {"black", "navy", "blue", "white", "grey", "gray", "green", "red", "brown", "tortoiseshell", "silver"}
    lost_colors = traits_lost & color_words
    found_colors = traits_found & color_words
    if lost_colors and found_colors and not (lost_colors & found_colors):
        conflicts.append(f"Color mismatch: lost describes {', '.join(sorted(lost_colors))}, found describes {', '.join(sorted(found_colors))}.")

    if not traits_lost and not traits_found:
        return 50.0, "Few distinctive traits detected in either report.", conflicts

    union_len = max(1, len(traits_lost | traits_found))
    ratio = len(overlap) / union_len
    score = round(_clamp(30.0 + ratio * 110.0 - (20.0 if conflicts else 0.0)), 1)
    if overlap:
        expl = f"Shared traits: {', '.join(overlap[:6])}."
    else:
        expl = "No overlapping distinctive keywords or visual markers found."
    return score, expl, conflicts


def score_candidate_pair(target: CandidateItemInput, candidate: CandidateItemInput) -> ScoredCandidate:
    if target.kind == "lost":
        lost, found = target, candidate
    else:
        lost, found = candidate, target

    conflicts: list[str] = []

    # 1. Visual similarity (CLIP cosine)
    vis_cos = cosine_similarity(lost.imageEmbedding, found.imageEmbedding)
    has_visual = vis_cos is not None
    if vis_cos is not None:
        visual_score = round(_clamp((vis_cos - 0.50) / 0.44 * 100.0), 1)
        visual_expl = f"CLIP image cosine similarity {vis_cos:.2f} across visual features, shape, and framing."
    else:
        visual_score = 0.0
        visual_expl = "One or both items lack a CLIP image embedding; visual similarity was not scored."

    # 2. Semantic description similarity (Sentence Transformers)
    txt_cos = cosine_similarity(lost.textEmbedding, found.textEmbedding)
    if txt_cos is not None:
        semantic_score = round(_clamp((txt_cos - 0.15) / 0.68 * 100.0), 1)
        semantic_expl = f"Semantic text embedding similarity {txt_cos:.2f} comparing meaning beyond exact keywords."
    else:
        jac = _jaccard_fallback_text(f"{lost.title} {lost.description}", f"{found.title} {found.description}")
        semantic_score = round(_clamp(jac * 100.0), 1)
        semantic_expl = "Text embedding unavailable; evaluated using lexical overlap."

    # 3. Category similarity
    category_score, category_expl = compute_category_score(lost.category, found.category)
    if category_score < 30:
        conflicts.append(f"Category mismatch: {lost.category} vs. {found.category}.")

    # 4. Location proximity
    location_score, location_expl = compute_location_score(
        lost.location, lost.locationDetail, found.location, found.locationDetail
    )

    # 5. Time compatibility
    time_score, time_expl, time_conflict = compute_time_score(lost.occurredAt, found.occurredAt)
    if time_conflict:
        conflicts.append(time_conflict)

    # 6. Distinctive traits
    distinctive_score, distinctive_expl, trait_conflicts = compute_distinctive_score(lost, found)
    conflicts.extend(trait_conflicts)

    # Weighted aggregation (renormalize if visual embedding missing)
    weights = {
        "visual": 0.28 if has_visual else 0.0,
        "semantic": 0.26 if has_visual else 0.36,
        "location": 0.16 if has_visual else 0.22,
        "time": 0.12 if has_visual else 0.16,
        "category": 0.10 if has_visual else 0.14,
        "distinctive": 0.08 if has_visual else 0.12,
    }
    raw_total = (
        visual_score * weights["visual"]
        + semantic_score * weights["semantic"]
        + location_score * weights["location"]
        + time_score * weights["time"]
        + category_score * weights["category"]
        + distinctive_score * weights["distinctive"]
    )
    # Penalize major conflicts honestly
    if category_score < 20:
        raw_total *= 0.65
    if time_score < 20:
        raw_total *= 0.72

    overall = int(round(_clamp(raw_total)))
    confidence_label = "high" if overall >= 78 else "moderate" if overall >= 55 else "low"

    evidence: list[EvidenceItem] = [
        EvidenceItem(kind="image", label="Visual similarity", score=int(round(visual_score)), explanation=visual_expl),
        EvidenceItem(kind="description", label="Semantic description", score=int(round(semantic_score)), explanation=semantic_expl),
        EvidenceItem(kind="category", label="Category match", score=int(round(category_score)), explanation=category_expl),
        EvidenceItem(kind="location", label="Campus proximity", score=int(round(location_score)), explanation=location_expl),
        EvidenceItem(kind="time", label="Timing compatibility", score=int(round(time_score)), explanation=time_expl),
        EvidenceItem(kind="distinctive", label="Distinctive traits", score=int(round(distinctive_score)), explanation=distinctive_expl),
    ]

    summary_parts = []
    if has_visual and visual_score >= 70:
        summary_parts.append("strong visual alignment")
    if semantic_score >= 70:
        summary_parts.append("high semantic description match")
    if location_score >= 75:
        summary_parts.append("nearby campus location")
    if time_score >= 75:
        summary_parts.append("consistent timeline")
    if not summary_parts:
        summary = "Partial overlap across available signals; review evidence details before proceeding."
    else:
        summary = f"Candidate shows {', '.join(summary_parts)}."
    if conflicts:
        summary += f" Note: {conflicts[0]}"

    return ScoredCandidate(
        lostItemId=lost.id,
        foundItemId=found.id,
        visualScore=visual_score,
        semanticScore=semantic_score,
        categoryScore=category_score,
        locationScore=location_score,
        timeScore=time_score,
        distinctiveScore=distinctive_score,
        overallConfidence=overall,
        confidenceLabel=confidence_label,
        summary=summary,
        evidence=evidence,
        conflictingEvidence=conflicts,
    )


def rank_candidates(
    target: CandidateItemInput, candidates: Iterable[CandidateItemInput], min_confidence: int = 35
) -> list[ScoredCandidate]:
    scored = [
        score_candidate_pair(target, cand)
        for cand in candidates
        if cand.id != target.id and cand.kind != target.kind
    ]
    filtered = [m for m in scored if m.overallConfidence >= min_confidence]
    filtered.sort(key=lambda m: m.overallConfidence, reverse=True)
    return filtered
