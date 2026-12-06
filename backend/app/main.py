from __future__ import annotations

import os
from pathlib import Path
from typing import Dict

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env", override=True)
SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip()

from .ai_engine import (
    DEFAULT_GEMINI_MODEL,
    resolve_keys,
    rewrite_client_questions,
    run_analysis,
    run_chat,
)
from .samples import SAMPLE_REQUESTS
from .scoring import apply_mcq_answers, compute_scores
from .schemas import (
    AnalyzeRequest,
    ApplyMCQRequest,
    BriefAnalysisResponse,
    ChatRequest,
    ChatResponse,
    RequirementItem,
    RewriteQuestionsRequest,
    RewriteQuestionsResponse,
    SuggestedUpdate,
)

app = FastAPI(
    title="BriefReady API",
    description="AI-powered Business Analyst turning vague requests into structured briefs using Gemini.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> Dict[str, object]:
    env_file = BASE_DIR / ".env"
    load_dotenv(env_file, override=True)
    gemini_key = resolve_keys()
    return {
        "status": "ok",
        "config_directory": str(BASE_DIR),
        "env_file_found": env_file.is_file(),
        "env_keys": {
            "gemini_configured": bool(gemini_key),
        },
        "models": {
            "gemini": DEFAULT_GEMINI_MODEL,
        },
    }


@app.get("/api/supabase-config")
def supabase_config() -> Dict[str, object]:
    """Expose only Supabase's public URL and publishable key to the browser."""
    load_dotenv(BASE_DIR / ".env", override=True)
    return {
        "url": os.getenv("SUPABASE_URL", "").strip().rstrip("/"),
        "publishable_key": os.getenv("SUPABASE_PUBLISHABLE_KEY", "").strip(),
    }


@app.get("/api/samples")
def get_samples():
    return {"samples": SAMPLE_REQUESTS}


@app.post("/api/analyze", response_model=BriefAnalysisResponse)
def analyze_request(req: AnalyzeRequest) -> BriefAnalysisResponse:
    try:
        return run_analysis(
            raw_request=req.raw_request,
            allow_demo_fallback=req.allow_demo_fallback,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/mcq-apply", response_model=BriefAnalysisResponse)
def apply_mcq(req: ApplyMCQRequest) -> BriefAnalysisResponse:
    return apply_mcq_answers(req.analysis, req.answers)


@app.post("/api/apply-suggestion", response_model=BriefAnalysisResponse)
def apply_chat_suggestion(payload: Dict[str, object]) -> BriefAnalysisResponse:
    analysis = BriefAnalysisResponse.model_validate(payload["analysis"])
    suggestion = SuggestedUpdate.model_validate(payload["suggestion"])
    updated = analysis.model_copy(deep=True)

    field = suggestion.field
    val = suggestion.value.strip()
    if field == "timeline":
        updated.brief.timeline = val
        cat = "timeline"
    elif field == "budget":
        updated.brief.budget = val
        cat = "budget"
    elif field == "technical_preferences":
        updated.brief.technical_preferences = (
            val
            if updated.brief.technical_preferences == "To be confirmed"
            else f"{updated.brief.technical_preferences}; {val}"
        )
        cat = "technical"
    elif field == "stakeholders_and_responsibilities":
        updated.brief.stakeholders_and_responsibilities = val
        cat = "stakeholder"
    elif field == "overview":
        updated.brief.overview = val
        cat = "deliverable"
    else:
        if val not in updated.brief.scope:
            updated.brief.scope.append(val)
        cat = "feature"

    updated.requirements.append(
        RequirementItem(
            id=f"req-{suggestion.id}",
            title=suggestion.label,
            category=cat,  # type: ignore[arg-type]
            status="confirmed",
            quote=f"Confirmed in Chat: {val}",
            rationale=suggestion.rationale,
            vague_terms=[],
        )
    )
    overall, label, dimensions = compute_scores(updated)
    updated.readiness_score = overall
    updated.readiness_label = label
    updated.dimensions = dimensions
    return updated


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest) -> ChatResponse:
    try:
        return run_chat(req)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/rewrite-questions", response_model=RewriteQuestionsResponse)
def rewrite_questions_endpoint(req: RewriteQuestionsRequest) -> RewriteQuestionsResponse:
    try:
        return rewrite_client_questions(req)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


# Serve built Vite React frontend when available
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        target = FRONTEND_DIST / full_path
        if full_path and target.exists() and target.is_file():
            return FileResponse(target)
        return FileResponse(FRONTEND_DIST / "index.html")
