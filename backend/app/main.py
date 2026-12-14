from __future__ import annotations

import os
from io import BytesIO
from pathlib import Path
from typing import Dict
from zipfile import ZipFile

from dotenv import load_dotenv
from docx import Document
from fastapi import FastAPI, File, HTTPException, UploadFile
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
    run_help_chat,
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
    HelpChatRequest,
    HelpChatResponse,
)

app = FastAPI(
    title="BriefReady API",
    description="AI-powered Business Analyst turning vague requests into structured briefs using Gemini.",
    version="1.0.0",
)

MAX_DOCUMENT_BYTES = 20 * 1024 * 1024
MAX_UNPACKED_DOCX_BYTES = 20 * 1024 * 1024
SUPPORTED_DOCUMENT_TYPES = {".txt", ".md", ".pdf", ".docx", ".png", ".jpg", ".jpeg", ".webp"}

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


@app.post("/api/extract-document")
async def extract_document(file: UploadFile = File(...)) -> Dict[str, object]:
    """Extract document text, using Gemini vision for scanned PDFs and image files."""
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in SUPPORTED_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Upload a .txt, .md, .pdf, .docx, .png, .jpg, .jpeg, or .webp file.",
        )

    content = await file.read(MAX_DOCUMENT_BYTES + 1)
    await file.close()
    if len(content) > MAX_DOCUMENT_BYTES:
        raise HTTPException(status_code=413, detail="The document must be 20 MB or smaller.")
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded document is empty.")

    try:
        if suffix in {".txt", ".md"}:
            text = content.decode("utf-8-sig")
        elif suffix == ".pdf":
            from pypdf import PdfReader

            reader = PdfReader(BytesIO(content), strict=False)
            text = "\n\n".join(page.extract_text() or "" for page in reader.pages)
            if len(text.strip()) < 30:
                text = _gemini_ocr_pdf(content)
        elif suffix in {".png", ".jpg", ".jpeg", ".webp"}:
            mime = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}[suffix]
            text = _gemini_ocr_image(content, mime)
        else:
            with ZipFile(BytesIO(content)) as archive:
                unpacked_size = sum(item.file_size for item in archive.infolist())
            if unpacked_size > MAX_UNPACKED_DOCX_BYTES:
                raise HTTPException(status_code=413, detail="The extracted Word document must be 20 MB or smaller.")
            document = Document(BytesIO(content))
            text = "\n".join(paragraph.text for paragraph in document.paragraphs)
            for table in document.tables:
                text += "\n" + "\n".join(
                    " | ".join(cell.text for cell in row.cells) for row in table.rows
                )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=422, detail="This document could not be read. Try exporting it as text or PDF.") from exc

    text = text.replace("\x00", "").strip()
    if not text:
        detail = "No readable text was found. For scans or images, confirm the image is clear and Gemini OCR is configured."
        raise HTTPException(status_code=422, detail=detail)
    if len(text) > 12000:
        text = text[:12000]
    return {"filename": file.filename or "document", "text": text, "characters": len(text)}


def _gemini_ocr_image(content: bytes, mime_type: str) -> str:
    from google.genai import types
    from .ai_engine import _get_gemini_client, resolve_keys, DEFAULT_GEMINI_MODEL
    key = resolve_keys()
    if not key:
        raise HTTPException(status_code=503, detail="Gemini OCR is unavailable until GEMINI_API_KEY is configured.")
    response = _get_gemini_client(key).models.generate_content(
        model=DEFAULT_GEMINI_MODEL,
        contents=["Transcribe all readable text from this image exactly. Preserve headings and lists. Return only the transcription; do not infer missing content.", types.Part.from_bytes(data=content, mime_type=mime_type)],
    )
    return (response.text or "").strip()


def _gemini_ocr_pdf(content: bytes) -> str:
    import fitz
    pdf = fitz.open(stream=content, filetype="pdf")
    if pdf.page_count > 20:
        raise HTTPException(status_code=413, detail="Scanned PDFs are limited to 20 pages for OCR. Split the document and upload each part.")
    chunks = []
    for page in pdf:
        pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False)
        chunks.append(_gemini_ocr_image(pix.tobytes("png"), "image/png"))
    return "\n\n".join(chunks)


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


@app.post("/api/help-chat", response_model=HelpChatResponse)
def help_chat_endpoint(req: HelpChatRequest) -> HelpChatResponse:
    try:
        return HelpChatResponse(
            reply=run_help_chat(req.question, req.project_context),
            engine_used=f"Gemini ({DEFAULT_GEMINI_MODEL})",
        )
    except ValueError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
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

