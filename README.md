# BriefReady ✦ — AI Business Analyst & Requirement Intelligence

**Team LE_HOPE · CodeAstra India 2026 National Hackathon**

BriefReady turns unstructured client project requests into grounded, editable project briefs using FastAPI and Gemini. Guests can use analysis, MCQs, chat, and brief tools. Sign in to save briefs and follow-up chats privately to your account.

## Open BriefReady on Windows

1. Open PowerShell and go to the project’s `backend` folder:
   ```powershell
   Set-Location "C:\Users\tssha\OneDrive\Documents\CodeAstra_Hackathon\briefready\backend"
   ```
   If you extracted the ZIP somewhere else, replace that path with your actual `backend` folder path.

2. Create the Python environment and install backend packages (once):
   ```powershell
   py -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

3. Configure `backend/.env`. Add a newly generated Gemini API key. The Supabase project URL and publishable key are already filled in for BriefReady. The publishable key is intended for browser use; never put a Supabase secret or service-role key here.

4. Start the site:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir . --reload --port 8001
   ```
   Open [http://127.0.0.1:8001](http://127.0.0.1:8001). Keep the PowerShell window open while using the site. Press Ctrl+C there to stop it.

If you see `Demo Preview`, check that `backend/.env` contains a valid `GEMINI_API_KEY`, then stop and restart the server.

## Login and saved memory

- Guest mode includes all BriefReady tools, but analyses and chats are not saved.
- Log in or create an account to save your briefs and chats in Supabase.
- New accounts may need to click the confirmation link emailed by Supabase, then return to the local site to log in.
- Saved history is protected with Supabase Row Level Security. Only the signed-in owner can access their rows.
- Supabase authentication needs the local site address allowed under **Authentication → URL Configuration**. The Site URL should be `http://127.0.0.1:8001`; add these redirect URLs if you use the corresponding address/port:
  - `http://127.0.0.1:8001`
  - `http://localhost:8001`
  - `http://127.0.0.1:8000`
  - `http://localhost:8000`

The `saved_analyses` table and its row-level security policies are included in `backend/database/saved_analyses.sql` and have already been applied to the BriefReady Supabase project.

## Optional: rebuild the frontend

The project ZIP includes the built frontend. To change frontend code and rebuild it, open another PowerShell window in `frontend`, run `npm install`, then `npm run build`.
