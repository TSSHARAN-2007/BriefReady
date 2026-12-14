from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field

RequirementStatus = Literal["confirmed", "unclear", "missing"]
RequirementCategory = Literal[
    "deliverable",
    "feature",
    "constraint",
    "timeline",
    "budget",
    "stakeholder",
    "technical",
    "responsibility",
]
PriorityLevel = Literal["critical", "high", "medium"]
SeverityLevel = Literal["critical", "warning", "info"]


class RequirementItem(BaseModel):
    id: str = Field(description="Short unique ID such as req-1.")
    title: str = Field(description="Concise requirement or decision name.")
    category: RequirementCategory
    status: RequirementStatus
    quote: Optional[str] = Field(
        default=None,
        description="Exact verbatim phrase from the original request for confirmed or unclear items; null for missing items.",
    )
    rationale: str = Field(
        description="Transparent explanation of why this item is confirmed, unclear, or missing."
    )
    vague_terms: List[str] = Field(
        default_factory=list,
        description="Ambiguous words found inside this requirement, if any.",
    )


class VagueTermFlag(BaseModel):
    term: str = Field(description="Exact vague word or phrase from the original text.")
    why_ambiguous: str = Field(description="Why this term introduces scope or delivery risk.")
    suggested_clarification: str = Field(
        description="Concrete question or metric to replace the vague wording."
    )


class ContradictionAlert(BaseModel):
    id: str
    severity: SeverityLevel
    title: str
    summary: str
    conflicting_quotes: List[str] = Field(default_factory=list)
    recommendation: str


class StakeholderItem(BaseModel):
    role: str = Field(description="e.g., Product Owner, Content Provider, Technical Reviewer, Decision Maker")
    status: RequirementStatus
    owner: str = Field(description="Named owner from request or 'To be confirmed'")
    notes: str


class AdaptiveMCQ(BaseModel):
    id: str
    requirement_id: Optional[str] = Field(
        default=None,
        description="ID of the specific unclear or missing requirement this question resolves.",
    )
    question: str
    category: RequirementCategory
    priority: PriorityLevel
    why_it_matters: str
    options: List[str] = Field(min_length=2, max_length=5)
    allow_custom: bool = True
    answered_value: Optional[str] = None
    target_dimension: Literal[
        "scope_clarity", "requirements", "stakeholders", "timeline", "technical_fit"
    ] = "requirements"


class ClientQuestion(BaseModel):
    id: str
    priority: PriorityLevel
    question: str
    reason: str
    target_field: str


class DeliverableChecklistItem(BaseModel):
    id: str
    title: str
    status: Literal["confirmed", "to_be_confirmed"]
    quote: Optional[str] = None
    checked: bool = False


class BriefSections(BaseModel):
    overview: str
    objectives: List[str] = Field(default_factory=list)
    scope: List[str] = Field(default_factory=list)
    timeline: str = "To be confirmed"
    budget: str = "To be confirmed"
    stakeholders_and_responsibilities: str = "To be confirmed"
    technical_preferences: str = "To be confirmed"
    out_of_scope_or_risks: List[str] = Field(default_factory=list)


class DimensionScores(BaseModel):
    scope_clarity: int = Field(ge=0, le=100)
    requirements: int = Field(ge=0, le=100)
    stakeholders: int = Field(ge=0, le=100)
    timeline: int = Field(ge=0, le=100)
    technical_fit: int = Field(ge=0, le=100)


class PipelineStepTrace(BaseModel):
    step: Literal["Classify", "Extract", "Generate Questions", "Validate"]
    status: Literal["completed", "fallback", "demo"] = "completed"
    provider: str
    duration_ms: int
    summary: str


class LLMAnalysisPayload(BaseModel):
    """Schema requested from Gemini."""

    project_type: str
    recommended_platforms: List[str] = Field(default_factory=list)
    requirements: List[RequirementItem] = Field(default_factory=list)
    vague_terms: List[VagueTermFlag] = Field(default_factory=list)
    contradictions: List[ContradictionAlert] = Field(default_factory=list)
    stakeholder_review: List[StakeholderItem] = Field(default_factory=list)
    adaptive_mcqs: List[AdaptiveMCQ] = Field(default_factory=list)
    client_questions: List[ClientQuestion] = Field(default_factory=list)
    deliverables_checklist: List[DeliverableChecklistItem] = Field(default_factory=list)
    brief: BriefSections


class BriefAnalysisResponse(LLMAnalysisPayload):
    analysis_id: str
    raw_request: str
    readiness_score: int = Field(ge=0, le=100)
    readiness_label: str
    dimensions: DimensionScores
    engine_used: str
    conversation_engine: str
    is_demo_mode: bool = False
    pipeline_trace: List[PipelineStepTrace] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    raw_request: str = Field(min_length=10, max_length=12000)
    allow_demo_fallback: bool = True


class MCQAnswerSubmission(BaseModel):
    mcq_id: str
    selected_option: str


class ApplyMCQRequest(BaseModel):
    analysis: BriefAnalysisResponse
    answers: List[MCQAnswerSubmission]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    engine: Optional[str] = None


class SuggestedUpdate(BaseModel):
    id: str
    label: str
    field: Literal[
        "timeline",
        "budget",
        "technical_preferences",
        "stakeholders_and_responsibilities",
        "scope",
        "deliverable",
        "overview",
    ]
    value: str
    rationale: str


class ChatRequest(BaseModel):
    analysis: BriefAnalysisResponse
    messages: List[ChatMessage]


class ChatResponse(BaseModel):
    reply: str
    engine_used: str
    latency_ms: int
    suggested_updates: List[SuggestedUpdate] = Field(default_factory=list)
    is_demo_mode: bool = False


class HelpChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    project_context: str = Field(default="", max_length=5000)


class HelpChatResponse(BaseModel):
    reply: str
    engine_used: str


class RewriteQuestionsRequest(BaseModel):
    raw_request: str
    questions: List[ClientQuestion]
    channel: Literal["email", "whatsapp", "slack"] = "email"


class RewriteQuestionsResponse(BaseModel):
    formatted_message: str
    engine_used: str
    is_demo_mode: bool = False

