# BriefReady — AI Business Analyst & Requirement Intelligence

**Team Le_Hope · CodeAstra India 2026 National Hackathon**

BriefReady turns an unstructured client request into a grounded, editable project brief. It separates confirmed, unclear, and missing requirements; calculates readiness; asks adaptive questions; and helps teams refine the result before work begins.

## Features

- Requirement analysis with quote grounding, vague wording and contradiction alerts, stakeholder checks, and readiness scoring.
- Adaptive MCQs and an AI follow-up chat that suggests brief updates for the user to apply.
- Editable briefs, a deliverables checklist, and prioritized client questions.
- Text extraction from TXT, Markdown, PDF, DOCX, PNG, JPEG, and WebP files up to 20 MB. Gemini vision transcribes scanned PDFs and images (scanned PDFs are limited to 20 pages).
- Browser speech dictation for request entry and read-aloud for the current brief where the browser supports the Web Speech APIs.
- Local version history with restore, stored in the current browser on the current device.
- Email/password accounts with signup verification codes, password reset, organization creation/join codes, and organization project sharing. Organizations are limited to 25 members; projects and briefs are protected by member-scoped row-level security.
- Team review comments are stored with the brief and shared through its selected project. Guest comments and version history remain in the current browser.
- Markdown and structured JSON exports, plus Jira-compatible CSV for Jira's CSV import.
- Guest mode for temporary work. Signed-in users can save private briefs or select a personal/organization project to save and edit shared briefs through Supabase.
- A bottom-right Gemini assistant that answers questions about the active project or using BriefReady.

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

If Gemini is not configured, the demo requests still work with sample analysis. Live AI analysis, OCR, and the help assistant require the backend Gemini key. Sign-in requires the Supabase project configuration, email delivery, an OTP-style Confirmation email template that includes `{{ .Token }}`, and the app origin in Auth's allowed redirect URLs. Set the hosted Auth minimum password length to 4 to match the product requirement (Supabase may currently enforce a larger minimum).

Organization join-code emails use the deployed `send-org-code` Edge Function. Configure the function secrets `RESEND_API_KEY` and `BRIEFREADY_FROM_EMAIL`; the sender must be verified with Resend. If delivery is not configured, the app shows the generated code to the organization admin so it is not lost.

See [`docs/hosted-setup.md`](docs/hosted-setup.md) for the Supabase OTP template, SMTP, password policy, and email-sender setup steps.

## Saved history and collaboration

Guest analyses are temporary. Signed-in users can save personal analyses and personal projects. Select an organization project before analyzing to save the brief and review comments where all organization members can read and edit them. The `backend/database/organizations_projects.sql` migration adds organization membership, code-based joins, project APIs, and scoped row-level security; it keeps existing private briefs private. The older `backend/database/saved_analyses.sql` documents the original private-only setup.

## Rebuild the frontend

From `frontend`, run:

```powershell
npm install
npm run build
```

Vercel is connected to the GitHub repository and deploys the production branch after a push. Required backend environment variables must be configured in Vercel.

