from __future__ import annotations

from datetime import datetime, timezone
import json
import re
from typing import Any, Literal, TypedDict

import httpx
from langgraph.graph import END, START, StateGraph

from app.config import Settings
from app.matching import cosine_similarity
from app.models import ModelRuntime
from app.schemas import (
    AgentTraceStep,
    CandidateItemInput,
    InvestigateRequest,
    InvestigateResponse,
    ScoredCandidate,
    SubmittedAnswer,
    VerificationQuestion,
    VerifyClaimRequest,
    VerifyClaimResponse,
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _call_llm_json(settings: Settings, system_prompt: str, user_prompt: str) -> tuple[dict[str, Any] | None, str]:
    """Call configured LLM provider (OpenAI, Gemini, or Hugging Face) for structured JSON."""
    provider = settings.llm_provider
    if provider == "auto":
        if settings.openai_api_key:
            provider = "openai"
        elif settings.gemini_api_key:
            provider = "gemini"
        elif settings.hf_token:
            provider = "huggingface"
        else:
            return None, "semantic-nlp-fallback (no LLM API key configured)"

    try:
        with httpx.Client(timeout=25.0) as client:
            if provider == "openai" and settings.openai_api_key:
                model = settings.llm_model or "gpt-4o-mini"
                resp = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                    json={
                        "model": model,
                        "response_format": {"type": "json_object"},
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.2,
                    },
                )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                return json.loads(text), f"openai:{model}"

            if provider == "gemini" and settings.gemini_api_key:
                model = settings.llm_model or "gemini-2.0-flash"
                resp = client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    params={"key": settings.gemini_api_key},
                    json={
                        "contents": [{"parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                        "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
                    },
                )
                resp.raise_for_status()
                text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                return json.loads(text), f"gemini:{model}"

            if provider == "huggingface" and settings.hf_token:
                model = settings.llm_model or "Qwen/Qwen2.5-7B-Instruct"
                resp = client.post(
                    "https://router.huggingface.co/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.hf_token}"},
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": f"{system_prompt}\nRespond strictly with valid JSON."},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.2,
                    },
                )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"]
                match = re.search(r"\{.*\}", text, re.DOTALL)
                if match:
                    return json.loads(match.group(0)), f"huggingface:{model}"
    except Exception:
        return None, f"{provider}-error-fallback"

    return None, "semantic-nlp-fallback (no LLM API key configured)"


class InvestigationState(TypedDict):
    match_id: str
    lost_item: CandidateItemInput
    found_item: CandidateItemInput
    scored_match: ScoredCandidate
    private_verification_details: str | None
    verdict: Literal["strong_candidate", "possible_candidate", "weak_or_conflict"]
    item_analysis: dict[str, Any]
    matching_analysis: dict[str, Any]
    verification_prep: dict[str, Any]
    questions: list[dict[str, Any]]
    agent_trace: list[dict[str, Any]]
    llm_mode: str


def build_investigation_graph(settings: Settings):
    """Build the 3-agent LangGraph investigation workflow."""

    def item_analysis_agent(state: InvestigationState) -> dict[str, Any]:
        lost = state["lost_item"]
        found = state["found_item"]
        lost_attrs = lost.visualAttributes.model_dump() if lost.visualAttributes else {}
        found_attrs = found.visualAttributes.model_dump() if found.visualAttributes else {}

        analysis = {
            "lostProfile": {
                "title": lost.title,
                "category": lost.category,
                "visualAttributes": lost_attrs,
                "hasPhoto": bool(lost.imageEmbedding or lost.visualAttributes),
            },
            "foundProfile": {
                "title": found.title,
                "category": found.category,
                "visualAttributes": found_attrs,
                "hasPhoto": bool(found.imageEmbedding or found.visualAttributes),
            },
            "sharedColor": (
                lost_attrs.get("primaryColor")
                if lost_attrs.get("primaryColor") and lost_attrs.get("primaryColor") == found_attrs.get("primaryColor")
                else None
            ),
            "sharedMaterial": (
                lost_attrs.get("material")
                if lost_attrs.get("material") and lost_attrs.get("material") == found_attrs.get("material")
                else None
            ),
        }

        summary = (
            f"Analysed '{lost.title}' ({lost.category}) against found '{found.title}' ({found.category}). "
            f"Shared visual color: {analysis['sharedColor'] or 'unconfirmed'}; "
            f"shared material: {analysis['sharedMaterial'] or 'unconfirmed'}."
        )
        trace = list(state.get("agent_trace", []))
        trace.append(
            AgentTraceStep(
                agent="item_analysis_agent",
                status="completed",
                summary=summary,
                details=analysis,
                timestamp=_now_iso(),
            ).model_dump()
        )
        return {"item_analysis": analysis, "agent_trace": trace}

    def intelligent_matching_agent(state: InvestigationState) -> dict[str, Any]:
        scored = state["scored_match"]
        conflicts = scored.conflictingEvidence
        if scored.overallConfidence >= 78 and not conflicts:
            verdict: Literal["strong_candidate", "possible_candidate", "weak_or_conflict"] = "strong_candidate"
        elif scored.overallConfidence >= 48 and len(conflicts) <= 1:
            verdict = "possible_candidate"
        else:
            verdict = "weak_or_conflict"

        llm_payload, llm_mode = _call_llm_json(
            settings,
            system_prompt=(
                "You are the Intelligent Matching Agent for RECLAIM AI, a university Lost & Found platform. "
                "Examine the evidence objectively. Never declare ownership proved from similarity alone. "
                "Return JSON with keys: narrative (string), supportingSignals (array of strings), cautions (array of strings)."
            ),
            user_prompt=json.dumps(
                {
                    "lostItem": state["lost_item"].model_dump(exclude={"imageEmbedding", "textEmbedding"}),
                    "foundItem": state["found_item"].model_dump(exclude={"imageEmbedding", "textEmbedding"}),
                    "evidence": [e.model_dump() for e in scored.evidence],
                    "overallConfidence": scored.overallConfidence,
                    "conflictingEvidence": conflicts,
                }
            ),
        )

        if llm_payload and isinstance(llm_payload.get("narrative"), str):
            matching_analysis = {
                "verdict": verdict,
                "overallConfidence": scored.overallConfidence,
                "narrative": llm_payload["narrative"],
                "supportingSignals": llm_payload.get("supportingSignals", []),
                "cautions": llm_payload.get("cautions", conflicts),
            }
        else:
            supporting = [f"{e.label}: {e.score}% — {e.explanation}" for e in scored.evidence if e.score >= 70]
            matching_analysis = {
                "verdict": verdict,
                "overallConfidence": scored.overallConfidence,
                "narrative": scored.summary,
                "supportingSignals": supporting,
                "cautions": conflicts or ["Similarity alone does not confirm ownership; private verification is required."],
            }

        trace = list(state.get("agent_trace", []))
        trace.append(
            AgentTraceStep(
                agent="intelligent_matching_agent",
                status="completed",
                summary=f"Verdict: {verdict} ({scored.overallConfidence}% confidence). {matching_analysis['narrative']}",
                details=matching_analysis,
                timestamp=_now_iso(),
            ).model_dump()
        )
        return {
            "verdict": verdict,
            "matching_analysis": matching_analysis,
            "agent_trace": trace,
            "llm_mode": llm_mode,
        }

    def route_after_matching(state: InvestigationState) -> str:
        if state["verdict"] == "weak_or_conflict":
            return "skip_verification"
        return "ownership_verification_agent"

    def skip_verification(state: InvestigationState) -> dict[str, Any]:
        trace = list(state.get("agent_trace", []))
        trace.append(
            AgentTraceStep(
                agent="ownership_verification_agent",
                status="skipped",
                summary="Skipped automated challenge synthesis due to low confidence or conflicting evidence; staff review recommended.",
                details={"reason": state["verdict"]},
                timestamp=_now_iso(),
            ).model_dump()
        )
        return {
            "verification_prep": {"ready": False, "questionCount": 0, "reason": "weak_or_conflict"},
            "questions": [],
            "agent_trace": trace,
        }

    def ownership_verification_agent(state: InvestigationState) -> dict[str, Any]:
        secret = (state.get("private_verification_details") or "").strip()
        found = state["found_item"]
        llm_mode = state.get("llm_mode", "semantic-nlp-fallback")

        questions: list[dict[str, Any]] = []
        if secret:
            llm_payload, used_mode = _call_llm_json(
                settings,
                system_prompt=(
                    "You are the Ownership Verification Agent for RECLAIM AI. "
                    "Generate 3 specific ownership verification questions using the PRIVATE_DETAILS so only the true owner can answer. "
                    "CRITICAL SECURITY RULE: Never reveal, quote, or hint at the secret answer inside the questions. "
                    "Return JSON: {\"questions\": [{\"id\": \"q1\", \"question\": \"...\", \"hint\": \"...\"}]}"
                ),
                user_prompt=json.dumps(
                    {
                        "itemTitle": found.title,
                        "itemCategory": found.category,
                        "publicDescription": found.description,
                        "PRIVATE_DETAILS": secret,
                    }
                ),
            )
            if used_mode:
                llm_mode = used_mode
            if llm_payload and isinstance(llm_payload.get("questions"), list):
                for idx, q in enumerate(llm_payload["questions"][:3], start=1):
                    if isinstance(q, dict) and q.get("question"):
                        questions.append(
                            {
                                "id": str(q.get("id") or f"q{idx}"),
                                "question": str(q["question"]),
                                "hint": str(q.get("hint") or "Provide specific private details."),
                            }
                        )

        if not questions:
            # Structured non-leaking clue-category question synthesizer
            secret_lower = secret.lower()
            targeted: list[dict[str, Any]] = []
            if any(k in secret_lower for k in ("book", "textbook", "notebook", "notes", "course", "algorithms")):
                targeted.append(
                    {
                        "id": "q1",
                        "question": f"What specific book, notebook, or written course material is inside your {found.title.lower()}?",
                        "hint": "Include the subject, title, or any name written inside.",
                    }
                )
            if any(k in secret_lower for k in ("usb", "drive", "flash", "calculator", "charger", "cable", "airpods", "earbud")):
                targeted.append(
                    {
                        "id": f"q{len(targeted) + 1}",
                        "question": "Describe any small electronic accessory, drive, or device kept in the pockets or case (include its colour or type).",
                        "hint": "Mention where it was placed if applicable.",
                    }
                )
            if any(k in secret_lower for k in ("initial", "name", "id", "digit", "card", "number", "student")):
                targeted.append(
                    {
                        "id": f"q{len(targeted) + 1}",
                        "question": "What personal initials, full name, or card identifier digits appear on or inside the item?",
                        "hint": "Provide exact initials, name, or partial ID digits.",
                    }
                )
            if any(k in secret_lower for k in ("sticker", "decal", "dot", "mark", "scratch", "engraving", "tag")):
                targeted.append(
                    {
                        "id": f"q{len(targeted) + 1}",
                        "question": "Describe any sticker, decal, hidden mark, or engraving that is not visible in the public photo.",
                        "hint": "Mention its theme, shape, colour, or placement.",
                    }
                )

            defaults = [
                {
                    "id": "q_loc",
                    "question": f"Where exactly around {found.location} did you last have it, and roughly what time?",
                    "hint": "Mention a specific room, floor, table, or route.",
                },
                {
                    "id": "q_extra",
                    "question": f"Describe one specific detail inside or on your {found.title.lower()} that is NOT visible in the public listing photo.",
                    "hint": "For example: contents, pocket items, tags, initials, or hidden markings.",
                },
                {
                    "id": "q_brand",
                    "question": "Mention any brand label, accessory, or personal identifier associated with this belonging.",
                    "hint": "Specific identifiers help rule out lookalike items.",
                },
            ]
            for d in defaults:
                if len(targeted) >= 3:
                    break
                targeted.append({**d, "id": f"q{len(targeted) + 1}"})
            questions = targeted[:3]

        prep = {
            "ready": True,
            "hasPrivateDetails": bool(secret),
            "questionCount": len(questions),
            "policy": "Private verification details withheld from claimant UI.",
        }
        trace = list(state.get("agent_trace", []))
        trace.append(
            AgentTraceStep(
                agent="ownership_verification_agent",
                status="completed",
                summary=f"Prepared {len(questions)} non-leaking verification questions ({'private clue anchored' if secret else 'standard identifier check'}).",
                details=prep,
                timestamp=_now_iso(),
            ).model_dump()
        )
        return {
            "verification_prep": prep,
            "questions": questions,
            "agent_trace": trace,
            "llm_mode": llm_mode,
        }

    graph = StateGraph(InvestigationState)
    graph.add_node("item_analysis_agent", item_analysis_agent)
    graph.add_node("intelligent_matching_agent", intelligent_matching_agent)
    graph.add_node("skip_verification", skip_verification)
    graph.add_node("ownership_verification_agent", ownership_verification_agent)

    graph.add_edge(START, "item_analysis_agent")
    graph.add_edge("item_analysis_agent", "intelligent_matching_agent")
    graph.add_conditional_edges(
        "intelligent_matching_agent",
        route_after_matching,
        {
            "skip_verification": "skip_verification",
            "ownership_verification_agent": "ownership_verification_agent",
        },
    )
    graph.add_edge("skip_verification", END)
    graph.add_edge("ownership_verification_agent", END)

    return graph.compile()


def run_investigation(req: InvestigateRequest, settings: Settings) -> InvestigateResponse:
    compiled = build_investigation_graph(settings)
    result = compiled.invoke(
        {
            "match_id": req.matchId,
            "lost_item": req.lostItem,
            "found_item": req.foundItem,
            "scored_match": req.scoredMatch,
            "private_verification_details": req.privateVerificationDetails,
            "verdict": "possible_candidate",
            "item_analysis": {},
            "matching_analysis": {},
            "verification_prep": {},
            "questions": [],
            "agent_trace": [],
            "llm_mode": "semantic-nlp-fallback",
        }
    )

    return InvestigateResponse(
        matchId=req.matchId,
        verdict=result["verdict"],
        itemAnalysis=result["item_analysis"],
        matchingAnalysis=result["matching_analysis"],
        verificationPrep=result["verification_prep"],
        questions=[VerificationQuestion(**q) for q in result["questions"]],
        agentTrace=[AgentTraceStep(**t) for t in result["agent_trace"]],
        llmMode=result["llm_mode"],
    )


def evaluate_claim_verification(
    req: VerifyClaimRequest,
    settings: Settings,
    runtime: ModelRuntime,
) -> VerifyClaimResponse:
    combined_answers = " ".join(a.answer.strip() for a in req.answers if a.answer.strip())
    if len(combined_answers) < 8:
        return VerifyClaimResponse(
            claimId=req.claimId,
            score=10,
            decision="rejected",
            agentReasoning="Claimant provided insufficient detail to verify ownership.",
            matchedClues=[],
            contradictions=["Responses were too brief or empty."],
            llmMode="validation-guard",
        )

    llm_payload, llm_mode = _call_llm_json(
        settings,
        system_prompt=(
            "You are the Ownership Verification Agent for RECLAIM AI. "
            "Compare the claimant's answers against PRIVATE_VERIFICATION_DETAILS and item context. "
            "Never repeat raw private secrets if decision is rejected. "
            "Return JSON: {\"score\": 0-100, \"decision\": \"approved\"|\"manual_review\"|\"rejected\", "
            "\"agentReasoning\": \"...\", \"matchedClues\": [\"...\"], \"contradictions\": [\"...\"]}"
        ),
        user_prompt=json.dumps(
            {
                "itemTitle": req.itemTitle,
                "itemCategory": req.itemCategory,
                "publicDescription": req.itemDescription,
                "PRIVATE_VERIFICATION_DETAILS": req.privateVerificationDetails,
                "answers": [a.model_dump() for a in req.answers],
            }
        ),
    )

    if llm_payload and isinstance(llm_payload.get("score"), (int, float)):
        score = int(max(0, min(100, round(llm_payload["score"]))))
        decision = llm_payload.get("decision", "manual_review")
        if decision not in ("approved", "rejected", "manual_review"):
            decision = "approved" if score >= 75 else "manual_review" if score >= 45 else "rejected"
        return VerifyClaimResponse(
            claimId=req.claimId,
            score=score,
            decision=decision,
            agentReasoning=str(llm_payload.get("agentReasoning") or "Evaluated against private ownership records."),
            matchedClues=[str(x) for x in llm_payload.get("matchedClues", [])],
            contradictions=[str(x) for x in llm_payload.get("contradictions", [])],
            llmMode=llm_mode,
        )

    # Real Sentence-Transformer + token-fact semantic evaluation fallback when no LLM API key is configured
    secret = req.privateVerificationDetails.strip()
    secret_tokens = {w for w in re.findall(r"[a-z0-9]{3,}", secret.lower()) if w not in {"the", "and", "with", "inside", "has", "for"}}
    answer_tokens = set(re.findall(r"[a-z0-9]{3,}", combined_answers.lower()))
    matched = sorted(secret_tokens & answer_tokens)

    vec_secret, _ = runtime.encode_text(secret)
    vec_answer, _ = runtime.encode_text(combined_answers)
    sem_cos = cosine_similarity(vec_secret, vec_answer)

    token_ratio = len(matched) / max(1, min(6, len(secret_tokens)))
    if sem_cos is not None:
        raw_score = (max(0.0, sem_cos) * 65.0) + (min(1.0, token_ratio) * 45.0)
        mode_note = "sentence-transformers-semantic-eval"
    else:
        raw_score = min(1.0, token_ratio) * 95.0
        mode_note = "token-overlap-eval"

    score = int(max(0, min(100, round(raw_score))))
    if score >= 70 and len(matched) >= 2:
        decision = "approved"
        reasoning = f"Claimant responses aligned strongly with private ownership records ({len(matched)} specific clue markers corroborated)."
    elif score >= 42:
        decision = "manual_review"
        reasoning = "Partial alignment with private item details; routed to campus staff for manual review before release."
    else:
        decision = "rejected"
        reasoning = "Claimant responses did not corroborate the private identifying details on file."

    return VerifyClaimResponse(
        claimId=req.claimId,
        score=score,
        decision=decision,
        agentReasoning=reasoning,
        matchedClues=[f"Corroborated clue marker: '{m}'" for m in matched[:5]],
        contradictions=[] if decision != "rejected" else ["Key private identifying details were missing or inconsistent."],
        llmMode=mode_note,
    )
