# BriefReady — AI-powered Requirement Intelligence

**Team Le_Hope · CodeAstra India 2026 National Hackathon**

BriefReady turns project requests into structured briefs. It identifies confirmed requirements, open questions, and missing decisions, then helps teams refine and save their work.

**Live site:** https://briefready-pi.vercel.app/  
**GitHub repository:** https://github.com/TSSHARAN-2007/BriefReady

## Features

- Analyze project requests with Gemini and create an editable brief, requirements list, readiness score, checklist, and client questions.
- Upload TXT, Markdown, PDF, DOCX, PNG, JPEG, or WebP files up to 20 MB. Gemini OCR reads scanned PDFs and images; scanned PDFs are limited to 20 pages.
- Dictate requests in supported browsers, then edit the text before analysis.
- Ask the floating Gemini assistant questions about the current project or using BriefReady.
- Create an account, sign in, and request a password reset.
- Create or join organizations with a six-character code. Organizations support up to 25 members.
- Create and rename projects shared with organization members. Members can view and edit shared briefs; only the brief owner can delete them.
- Save briefs and review comments to a personal or organization project. Guests can use the site without signing in; guest work is temporary.
- Keep local version history, restore prior versions, and export briefs as Markdown, JSON, or Jira-compatible CSV.

## Improvements made today — December 14, 2026

- Added organization workspaces, six-character join codes, shared projects, and member-scoped access rules.
- Added signup verification, password reset, and four account options: sign in, sign up, create organization, and join organization.
- Increased the upload limit from 4 MB to 20 MB and added Gemini OCR for scans and images.
- Removed the review-package import option.
- Kept dictated and example request text editable before analysis; analysis now runs only when the user presses **Analyze**.
- Fixed project detection for requests such as “Create an app.”
- Added the bottom-right Gemini help chat.
- Deployed the update to the live site.

## Technology

- Frontend: React, Vite, Tailwind CSS
- Backend: Python, FastAPI
- AI: Google Gemini
- Authentication and database: Supabase Auth and PostgreSQL with row-level security
- Hosting: Vercel

## Configuration needed for email features

The app’s signup code flow requires a Supabase confirmation email template that includes `{{ .Token }}` and a configured email sender. Organization join-code emails use a deployed Supabase Edge Function and require the `RESEND_API_KEY` and `BRIEFREADY_FROM_EMAIL` function secrets. If organization email delivery is not configured, the app displays the generated code to the organization creator.

Set the Supabase password minimum to four characters to match the signup form. Until that project setting is changed, Supabase may enforce its existing minimum.

Gemini-powered analysis, OCR, and help require `GEMINI_API_KEY` in the backend deployment environment. Never put API keys or Supabase service-role keys in frontend code.

## Database setup

The organization and shared-project schema is in `backend/database/organizations_projects.sql`. It adds organization membership, project storage, and row-level policies while keeping existing private briefs private.

## Run locally

1. Install the backend dependencies from `backend/requirements.txt`.
2. Configure the backend environment with `GEMINI_API_KEY` and the Supabase project URL and publishable key.
3. Start the FastAPI app from the `backend` directory:

   ```bash
   python -m uvicorn app.main:app --reload --port 8001
   ```

4. Install frontend dependencies and start Vite from `frontend`:

   ```bash
   npm install
   npm run dev
   ```

See `docs/hosted-setup.md` for hosted Auth and email configuration details.

Crafted by: THOTA SIMHA SHARAN and Sarikonda Raghavendra Raju
