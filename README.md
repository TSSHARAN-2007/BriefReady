# BriefReady — AI Business Analyst & Requirement Intelligence

**Team Le_Hope · CodeAstra India 2026 National Hackathon**

BriefReady turns an unstructured client request into a grounded, editable project brief. It separates confirmed, unclear, and missing requirements; calculates readiness; asks adaptive questions; and helps teams refine the result before work begins.

## Features

- Requirement analysis with quote grounding, vague wording and contradiction alerts, stakeholder checks, and readiness scoring.
- Adaptive MCQs and an AI follow-up chat that suggests brief updates for the user to apply.
- Editable briefs, a deliverables checklist, and prioritized client questions.
- Text extraction from TXT, Markdown, text-based PDF, and DOCX files up to 4 MB. Scanned PDFs without a text layer need OCR before upload.
- Browser speech dictation for request entry and read-aloud for the current brief where the browser supports the Web Speech APIs.
- Local version history with restore, stored in the current browser on the current device.
- Team review comments with an export/import package workflow. Share the JSON package with a teammate, then import their updated package to merge feedback. Comments stay in the browser until exported.
- Markdown and structured JSON exports, plus Jira-compatible CSV for Jira's CSV import.
- Guest mode for temporary work. Signed-in users can save and revisit briefs and chats privately through Supabase.

## Technology

- Frontend: React 19, Vite, Tailwind CSS, Framer Motion
- Backend: Python, FastAPI, Pydantic
- AI: Google Gemini via the Google GenAI Python SDK
- Authentication and saved history: Supabase Auth and PostgreSQL with row-level security
- Hosting: Vercel frontend and backend services

## Run locally on Windows

1. Open PowerShell in the project backend folder:
   ```powershell
   Set-Location "C:\Users\tssha\OneDrive\Documents\CodeAstra_Hackathon\BriefReady-full-project\backend"
   ```
2. Create the environment and install dependencies:
   ```powershell
   py -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```
3. Configure `backend/.env` with a Gemini API key. Supabase URL and publishable key are used by the browser for login. Never put a Gemini key or Supabase service-role key in frontend code.
4. Start the app:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir . --reload --port 8001
   ```
5. Open [http://127.0.0.1:8001](http://127.0.0.1:8001).

If Gemini is not configured, the demo requests still work with sample analysis. Live AI analysis and chat require the backend Gemini key. Sign-in requires the existing Supabase project configuration.

## Saved history

Guest analyses are temporary. Signed-in users can save and manage their history in Supabase. The schema and row-level security policies are in `backend/database/saved_analyses.sql`; the existing table uses owner-only access. Local versions and team review comments are stored in browser storage and can be exported for backup or sharing.

## Rebuild the frontend

From `frontend`, run:

```powershell
npm install
npm run build
```

Vercel is connected to the GitHub repository and deploys the production branch after a push. Required backend environment variables must be configured in Vercel.
