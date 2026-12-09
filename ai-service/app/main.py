from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.agents import evaluate_claim_verification, run_investigation
from app.config import Settings, get_settings
from app.matching import rank_candidates
from app.models import ModelRuntime
from app.schemas import (
    AnalyzeItemRequest,
    AnalyzeItemResponse,
    InvestigateRequest,
    InvestigateResponse,
    ScoreMatchesRequest,
    ScoreMatchesResponse,
    VerifyClaimRequest,
    VerifyClaimResponse,
)

app = FastAPI(
    title="RECLAIM AI Intelligence Service",
    description="CLIP visual fingerprinting, Sentence-Transformers semantic matching, and LangGraph multi-agent investigation.",
    version="1.0.0",
)

_origins = [o.strip() for o in get_settings().allowed_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_runtime: ModelRuntime | None = None


def get_runtime(settings: Settings = Depends(get_settings)) -> ModelRuntime:
    global _runtime
    if _runtime is None:
        _runtime = ModelRuntime(settings)
    return _runtime


def verify_internal_api_key(
    x_ai_service_key: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> None:
    """Protect AI endpoints using a shared server-side key."""
    key = settings.ai_service_api_key.strip()
    if settings.environment.lower() == "production" and not key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI_SERVICE_API_KEY must be configured in production.",
        )
    if key and x_ai_service_key != key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing internal AI service key.",
        )


@app.get("/health")
def health(settings: Settings = Depends(get_settings)) -> dict:
    return {
        "status": "ok",
        "service": "reclaim-ai-service",
        "clip_model": settings.clip_model_id,
        "text_model": settings.text_embedding_model_id,
        "inference_mode": settings.ai_inference_mode,
        "hf_token_configured": bool(settings.hf_token),
        "llm_configured": bool(settings.openai_api_key or settings.gemini_api_key or settings.hf_token),
        "auth_required": bool(settings.ai_service_api_key),
    }


@app.post("/analyze-item", response_model=AnalyzeItemResponse, dependencies=[Depends(verify_internal_api_key)])
def analyze_item(
    req: AnalyzeItemRequest,
    runtime: ModelRuntime = Depends(get_runtime),
) -> AnalyzeItemResponse:
    warnings: list[str] = []

    text_input = f"{req.title}. Category: {req.category}. {req.description}".strip()
    text_vec, text_err = runtime.encode_text(text_input)
    if text_err:
        warnings.append(text_err)

    img_vec, attrs, img_err = runtime.analyze_image(
        req.imageUrl, req.imageBase64, req.title, req.category, req.description
    )
    if img_err:
        warnings.append(img_err)

    clip_status = (
        "skipped_no_image"
        if not req.imageUrl and not req.imageBase64
        else "computed"
        if img_vec is not None or attrs is not None
        else "unavailable"
    )
    text_status = "computed" if text_vec is not None else "unavailable"

    if attrs:
        marks_str = f" Features: {', '.join(attrs.distinctiveMarks)}." if attrs.distinctiveMarks else ""
        ai_summary = (
            f"Visual fingerprint identified {attrs.primaryColor} {attrs.mainObject} "
            f"({attrs.material}, {attrs.shape}).{marks_str}"
        )
    else:
        ai_summary = f"Indexed semantic text profile for {req.title} ({req.category})."

    return AnalyzeItemResponse(
        itemId=req.itemId,
        imageEmbedding=img_vec,
        textEmbedding=text_vec,
        visualAttributes=attrs,
        aiSummary=ai_summary,
        clipStatus=clip_status,
        textStatus=text_status,
        warnings=warnings,
    )


@app.post("/score-matches", response_model=ScoreMatchesResponse, dependencies=[Depends(verify_internal_api_key)])
def score_matches(req: ScoreMatchesRequest) -> ScoreMatchesResponse:
    ranked = rank_candidates(req.target, req.candidates, min_confidence=req.minConfidence)
    return ScoreMatchesResponse(matches=ranked)


@app.post("/investigate", response_model=InvestigateResponse, dependencies=[Depends(verify_internal_api_key)])
def investigate(
    req: InvestigateRequest,
    settings: Settings = Depends(get_settings),
) -> InvestigateResponse:
    return run_investigation(req, settings)


@app.post("/verify-claim", response_model=VerifyClaimResponse, dependencies=[Depends(verify_internal_api_key)])
def verify_claim(
    req: VerifyClaimRequest,
    settings: Settings = Depends(get_settings),
    runtime: ModelRuntime = Depends(get_runtime),
) -> VerifyClaimResponse:
    return evaluate_claim_verification(req, settings, runtime)
