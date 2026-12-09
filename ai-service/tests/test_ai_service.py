from fastapi.testclient import TestClient

from app.config import Settings, get_settings
from app.main import app
from app.matching import rank_candidates
from app.schemas import (
    AnalyzeItemRequest,
    CandidateItemInput,
    InvestigateRequest,
    SubmittedAnswer,
    VerificationQuestion,
    VerifyClaimRequest,
)

client = TestClient(app)


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["clip_model"] == "openai/clip-vit-base-patch32"
    assert data["text_model"] == "sentence-transformers/all-MiniLM-L6-v2"


def test_score_matches_and_langgraph_investigation():
    lost = CandidateItemInput(
        id="lost-bp-1",
        kind="lost",
        title="Black laptop backpack",
        category="Bags",
        description="Matte black backpack with padded laptop sleeve and textbooks inside.",
        location="Main Library",
        locationDetail="Level 2 quiet study",
        occurredAt="2026-12-08T14:00:00Z",
        imageEmbedding=[0.8, 0.2, 0.1, 0.5],
        textEmbedding=[0.7, 0.6, 0.1, 0.2],
    )
    found_good = CandidateItemInput(
        id="found-bp-1",
        kind="found",
        title="Black Backpack",
        category="Bags",
        description="Plain black backpack with padded laptop sleeve, contains textbooks.",
        location="Main Library",
        locationDetail="Level 2 window desks",
        occurredAt="2026-12-08T15:10:00Z",
        imageEmbedding=[0.79, 0.21, 0.11, 0.49],
        textEmbedding=[0.71, 0.58, 0.12, 0.22],
    )
    found_bad = CandidateItemInput(
        id="found-keys-1",
        kind="found",
        title="House Keys",
        category="Keys",
        description="Three silver keys on a ring.",
        location="Residence Halls",
        locationDetail="Block C",
        occurredAt="2026-12-01T10:00:00Z",
        imageEmbedding=[0.1, 0.9, 0.0, 0.0],
        textEmbedding=[0.0, 0.1, 0.9, 0.2],
    )

    ranked = rank_candidates(lost, [found_good, found_bad], min_confidence=30)
    assert len(ranked) == 1
    assert ranked[0].foundItemId == "found-bp-1"
    assert ranked[0].overallConfidence >= 80
    assert len(ranked[0].evidence) == 6

    inv_resp = client.post(
        "/investigate",
        json=InvestigateRequest(
            matchId="match-1",
            lostItem=lost,
            foundItem=found_good,
            scoredMatch=ranked[0],
            privateVerificationDetails="Contains an Intro to Algorithms textbook with initials A.R. and a red USB drive in the small pocket.",
        ).model_dump(),
    )
    assert inv_resp.status_code == 200
    inv = inv_resp.json()
    assert inv["verdict"] in ("strong_candidate", "possible_candidate")
    assert len(inv["agentTrace"]) == 3
    assert [step["agent"] for step in inv["agentTrace"]] == [
        "item_analysis_agent",
        "intelligent_matching_agent",
        "ownership_verification_agent",
    ]
    assert inv["agentTrace"][2]["status"] == "completed"
    assert len(inv["questions"]) == 3

    joined_q = " ".join(q["question"].lower() for q in inv["questions"])
    assert "book" in joined_q or "textbook" in joined_q
    assert "electronic" in joined_q or "device" in joined_q
    # Private answer secrets must NEVER leak into questions
    assert "algorithms" not in joined_q
    assert "red usb" not in joined_q
    assert "a.r." not in joined_q


def test_langgraph_skips_verification_on_weak_conflict():
    lost = CandidateItemInput(
        id="lost-phone-1",
        kind="lost",
        title="Smartphone",
        category="Electronics",
        description="Black smartphone.",
        location="Science Building",
        occurredAt="2026-12-08T14:00:00Z",
    )
    found_conflict = CandidateItemInput(
        id="found-bottle-1",
        kind="found",
        title="Water Bottle",
        category="Bottles",
        description="Navy steel water bottle.",
        location="Residence Halls",
        occurredAt="2026-12-01T10:00:00Z",
    )
    ranked = rank_candidates(lost, [found_conflict], min_confidence=0)
    assert len(ranked) == 1
    assert ranked[0].conflictingEvidence

    inv_resp = client.post(
        "/investigate",
        json=InvestigateRequest(
            matchId="match-conflict",
            lostItem=lost,
            foundItem=found_conflict,
            scoredMatch=ranked[0],
            privateVerificationDetails="Sticker on base",
        ).model_dump(),
    )
    assert inv_resp.status_code == 200
    inv = inv_resp.json()
    assert inv["verdict"] == "weak_or_conflict"
    assert inv["agentTrace"][2]["agent"] == "ownership_verification_agent"
    assert inv["agentTrace"][2]["status"] == "skipped"
    assert inv["questions"] == []


def test_verify_claim_evaluation_positive_and_negative():
    good_req = VerifyClaimRequest(
        claimId="claim-1",
        itemTitle="Black Backpack",
        itemCategory="Bags",
        itemDescription="Plain black backpack with padded laptop sleeve.",
        privateVerificationDetails="Inside is an Algorithms textbook and a red USB flash drive with initials JK.",
        questions=[VerificationQuestion(id="q1", question="What textbook and accessories are inside?")],
        answers=[
            SubmittedAnswer(
                questionId="q1",
                question="What textbook and accessories are inside?",
                answer="My Algorithms textbook and a red USB flash drive with initials JK.",
            )
        ],
    )
    good_resp = client.post("/verify-claim", json=good_req.model_dump())
    assert good_resp.status_code == 200
    good_data = good_resp.json()
    assert good_data["decision"] in ("approved", "manual_review")
    assert good_data["score"] >= 50

    bad_req = VerifyClaimRequest(
        claimId="claim-2",
        itemTitle="Black Backpack",
        itemCategory="Bags",
        itemDescription="Plain black backpack with padded laptop sleeve.",
        privateVerificationDetails="Inside is an Algorithms textbook and a red USB flash drive with initials JK.",
        questions=[VerificationQuestion(id="q1", question="What textbook and accessories are inside?")],
        answers=[
            SubmittedAnswer(
                questionId="q1",
                question="What textbook and accessories are inside?",
                answer="I think it has a green umbrella and sunglasses inside.",
            )
        ],
    )
    bad_resp = client.post("/verify-claim", json=bad_req.model_dump())
    assert bad_resp.status_code == 200
    bad_data = bad_resp.json()
    assert bad_data["decision"] == "rejected"
    assert bad_data["score"] < 42


def test_analyze_item_reports_honest_model_status():
    resp = client.post(
        "/analyze-item",
        json=AnalyzeItemRequest(
            itemId="item-test-1",
            title="Black Backpack",
            category="Bags",
            description="Matte black backpack with laptop sleeve.",
        ).model_dump(),
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["itemId"] == "item-test-1"
    assert data["clipStatus"] == "skipped_no_image"
    assert data["textStatus"] in ("computed", "unavailable")


def test_internal_api_key_enforcement():
    app.dependency_overrides[get_settings] = lambda: Settings(
        environment="production",
        ai_service_api_key="test-shared-secret",
    )
    try:
        unauth = client.post(
            "/analyze-item",
            json=AnalyzeItemRequest(
                itemId="item-auth-1",
                title="Backpack",
                category="Bags",
                description="Black backpack with laptop sleeve.",
            ).model_dump(),
        )
        assert unauth.status_code == 401

        auth_ok = client.post(
            "/analyze-item",
            headers={"X-AI-Service-Key": "test-shared-secret"},
            json=AnalyzeItemRequest(
                itemId="item-auth-1",
                title="Backpack",
                category="Bags",
                description="Black backpack with laptop sleeve.",
            ).model_dump(),
        )
        assert auth_ok.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_production_rejects_missing_internal_api_key():
    app.dependency_overrides[get_settings] = lambda: Settings(
        environment="production",
        ai_service_api_key="",
    )
    try:
        resp = client.post(
            "/analyze-item",
            json=AnalyzeItemRequest(
                itemId="item-auth-2",
                title="Backpack",
                category="Bags",
                description="Black backpack with laptop sleeve.",
            ).model_dump(),
        )
        assert resp.status_code == 503
    finally:
        app.dependency_overrides.clear()
