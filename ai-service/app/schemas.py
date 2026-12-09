from typing import Any, Literal
from pydantic import BaseModel, Field


class VisualAttributes(BaseModel):
    mainObject: str
    primaryColor: str
    secondaryColors: list[str] = Field(default_factory=list)
    shape: str
    material: str
    brand: str | None = None
    distinctiveMarks: list[str] = Field(default_factory=list)
    accessories: list[str] = Field(default_factory=list)
    confidence: float = 0.0
    model: str = "openai/clip-vit-base-patch32"


class AnalyzeItemRequest(BaseModel):
    itemId: str
    title: str
    category: str
    description: str
    imageUrl: str | None = None
    imageBase64: str | None = None


class AnalyzeItemResponse(BaseModel):
    itemId: str
    imageEmbedding: list[float] | None = None
    textEmbedding: list[float] | None = None
    visualAttributes: VisualAttributes | None = None
    aiSummary: str
    clipStatus: Literal["computed", "skipped_no_image", "unavailable"]
    textStatus: Literal["computed", "unavailable"]
    warnings: list[str] = Field(default_factory=list)


class CandidateItemInput(BaseModel):
    id: str
    kind: Literal["lost", "found"]
    title: str
    category: str
    description: str
    location: str
    locationDetail: str = ""
    occurredAt: str
    visualAttributes: VisualAttributes | None = None
    imageEmbedding: list[float] | None = None
    textEmbedding: list[float] | None = None


class ScoreMatchesRequest(BaseModel):
    target: CandidateItemInput
    candidates: list[CandidateItemInput]
    minConfidence: int = 35


class EvidenceItem(BaseModel):
    kind: Literal["image", "description", "category", "location", "time", "distinctive"]
    label: str
    score: int
    explanation: str


class ScoredCandidate(BaseModel):
    lostItemId: str
    foundItemId: str
    visualScore: float
    semanticScore: float
    categoryScore: float
    locationScore: float
    timeScore: float
    distinctiveScore: float
    overallConfidence: int
    confidenceLabel: Literal["high", "moderate", "low"]
    summary: str
    evidence: list[EvidenceItem]
    conflictingEvidence: list[str] = Field(default_factory=list)


class ScoreMatchesResponse(BaseModel):
    matches: list[ScoredCandidate]


class InvestigateRequest(BaseModel):
    matchId: str
    lostItem: CandidateItemInput
    foundItem: CandidateItemInput
    scoredMatch: ScoredCandidate
    privateVerificationDetails: str | None = None


class AgentTraceStep(BaseModel):
    agent: Literal[
        "item_analysis_agent",
        "intelligent_matching_agent",
        "ownership_verification_agent",
    ]
    status: Literal["completed", "skipped", "failed"]
    summary: str
    details: dict[str, Any] = Field(default_factory=dict)
    timestamp: str


class VerificationQuestion(BaseModel):
    id: str
    question: str
    hint: str | None = None


class InvestigateResponse(BaseModel):
    matchId: str
    verdict: Literal["strong_candidate", "possible_candidate", "weak_or_conflict"]
    itemAnalysis: dict[str, Any]
    matchingAnalysis: dict[str, Any]
    verificationPrep: dict[str, Any]
    questions: list[VerificationQuestion]
    agentTrace: list[AgentTraceStep]
    llmMode: str


class SubmittedAnswer(BaseModel):
    questionId: str
    question: str
    answer: str


class VerifyClaimRequest(BaseModel):
    claimId: str
    itemTitle: str
    itemCategory: str
    itemDescription: str
    visualAttributes: VisualAttributes | None = None
    privateVerificationDetails: str
    questions: list[VerificationQuestion]
    answers: list[SubmittedAnswer]


class VerifyClaimResponse(BaseModel):
    claimId: str
    score: int
    decision: Literal["approved", "rejected", "manual_review"]
    agentReasoning: str
    matchedClues: list[str] = Field(default_factory=list)
    contradictions: list[str] = Field(default_factory=list)
    llmMode: str
