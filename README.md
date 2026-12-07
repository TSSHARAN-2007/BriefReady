# BriefReady

**AI business analysis and requirement intelligence for client project requests**  
Team Le_Hope · CodeAstra India 2026 National Hackathon

🌐 **Live site:** [briefready-pi.vercel.app](https://briefready-pi.vercel.app/)  
📦 **Repository:** [TSSHARAN-2007/BriefReady](https://github.com/TSSHARAN-2007/BriefReady)

BriefReady turns an unstructured project request—such as a client email or message—into a grounded, editable project brief. It identifies what is confirmed, unclear, and missing, then helps users resolve open decisions before work begins.

## Features

- **Requirement analysis:** Organizes details into confirmed, unclear, and missing requirements. It flags vague wording, possible contradictions, and stakeholder gaps.
- **Readiness scoring:** Calculates an overall readiness score and supporting dimensions from the extracted requirements and confirmed answers.
- **Adaptive MCQs:** Presents multiple-choice questions linked to unresolved requirements. Users can select an option or enter a custom answer; applying it updates the brief and score.
- **Editable brief and checklist:** Creates a structured project brief and a deliverables checklist that distinguishes confirmed items from items still to be confirmed.
- **Client questions:** Produces prioritized clarification questions that users can prepare for a client.
- **AI follow-up chat:** Lets users clarify details in a conversation. Suggested brief updates require the user to apply them.
- **Guest and account modes:** Guests can use the analysis tools, but their work is temporary. Signed-in users can save, revisit, and delete briefs and conversations.
- **Sample requests:** Includes two sample project requests for trying the workflow.
- **Demo preview:** Provides a local preview flow when a Gemini API key is not configured. Live AI features require a valid key.

## Technology

| Area | Technology | Role |
|---|---|---|
| Frontend | React 19, Vite, Tailwind CSS, Framer Motion | Responsive interactive website |
| Backend | Python, FastAPI, Pydantic | API endpoints, validation, scoring, and serving the built frontend locally |
| AI | Google Gemini via the Google GenAI Python SDK | Requirement analysis, follow-up chat, and question rewriting; the backend defaults to `gemini-3.5-flash-lite` |
| Authentication and database | Supabase Auth and Postgres | User accounts and saved analysis history |
| Hosting | Vercel multi-service configuration | Routes `/api/*` requests to the backend and other paths to the frontend |

The Gemini key is read by the backend from its environment. The browser receives only the Supabase project URL and publishable key needed for login. Do not expose Gemini keys or Supabase service-role keys in frontend code.

## How the analysis works

1. The frontend sends the project request to the FastAPI `/api/analyze` endpoint.
2. Gemini returns structured data for requirements, the brief, questions, checklist, and unresolved decisions.
3. The backend validates and enriches the response, verifies quoted text against the original request, links MCQs to open requirements, and calculates readiness scores.
4. The user can answer MCQs, edit the brief, ask follow-up questions, and apply suggested changes.
5. When signed in, the current brief and chat history are saved to the user's Supabase account.

## Supabase login and saved memory

- Guest mode includes the analysis tools, but guest analyses and chats are not saved as account memory.
- Signed-in users can save and manage their analysis history.
- Saved records use the `saved_analyses` Postgres table. The SQL and Row Level Security policies are in `backend/database/saved_analyses.sql`.
- Row Level Security restricts each signed-in user to their own saved records.
- For local email confirmation, configure the Supabase Auth Site URL as `http://127.0.0.1:8001` and allow the local redirect URLs used by the project, including `http://127.0.0.1:8001` and `http://localhost:8001`.

## Vercel deployment

The repository root contains `vercel.json`, which declares two services:

- `backend`: FastAPI application rooted at `backend/`.
- `frontend`: Vite application rooted at `frontend/`.

Public routing sends `/api/*` to the backend and all other paths to the frontend. Set the required backend environment variables in Vercel for the production environment, then redeploy after changing them. Do not commit `.env` files or paste secret keys into the frontend.

## Project structure

```text
backend/
  app/                 FastAPI routes, Gemini integration, schemas, and scoring
  database/            Supabase saved-history table and RLS SQL
  tests/               Backend API tests
  .env.example         Environment-variable template
frontend/
  src/                 React application and UI components
  public/              Public static files, including the favicon
  dist/                Built frontend served by FastAPI locally
vercel.json            Vercel multi-service routing configuration
```

