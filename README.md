# HireWise AI

An explainable AI candidate screening and ranking platform built with **FastAPI**, **SQLAlchemy**, **React**, **TypeScript**, **Tailwind CSS**, and **Google Gemini**. HireWise AI assists recruiters by parsing resumes, evaluating candidate–job fit across five weighted categories, and presenting transparent evidence while keeping all final hiring decisions strictly human-in-the-loop.

---

## Objectives

- Streamline resume ingestion and structured candidate profile extraction from PDF and DOCX files.
- Provide objective, evidence-based AI candidate–job matching with explainable category scores, strengths, and skill gaps.
- Prevent duplicate resume uploads, duplicate candidate records, and accidental duplicate screenings.
- Enforce recruiter authentication and protect candidate/resume data behind backend authorization.
- Keep all hiring decisions human-reviewed (`pending_review` by default; AI never auto-rejects candidates).

---

## Key Features

- **Recruiter Authentication**: Account registration, sign-in, PBKDF2-HMAC-SHA256 password hashing, and HMAC-SHA256 signed bearer tokens protecting all candidate, job, resume, screening, and dashboard endpoints.
- **Jobs Management**: Create, view, edit, and delete job descriptions with required skills, experience, education, and responsibilities.
- **Resume Upload & AI Parsing**: Drag-and-drop PDF/DOCX upload with SHA-256 duplicate file detection, text extraction (`pypdf`, `python-docx`), and structured profile parsing via Google Gemini.
- **Candidates Directory**: Normalized email deduplication (`strip().lower()`), skill filtering, search, full profile modal, and multi-job screening support.
- **Explainable AI Screening & Ranking**:
  - Weighted 5-category scoring: **Technical Skills (40%)**, **Relevant Experience (25%)**, **Education (15%)**, **Projects (15%)**, **Certifications (5%)**.
  - Match tiers: **Strong Match (75–100%)**, **Moderate Match (50–74%)**, **Low Match (0–49%)**.
  - Duplicate screening prevention per `(candidate, job)` pair with explicit **Rerun Match** support.
  - Human review actions: **Pending**, **Approved**, and **Rejected**.
- **Live Dashboard**: Database-backed counts, average match score, human-review pipeline breakdown, top-ranked candidates, and recent candidates table.
- **Settings & Health Checks**: Authenticated recruiter profile, live backend (`/api/health`) and Gemini (`/api/health/gemini`) connectivity checks, and data privacy overview.

---

## Technology Stack

- **Backend**: Python 3.12, FastAPI, Uvicorn, SQLAlchemy, Pydantic, Google GenAI SDK (`google-genai`), `pypdf`, `python-docx`, `python-dotenv`
- **Database**: SQLite (local development) / PostgreSQL-ready via `DATABASE_URL`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons

---

## Project Architecture

```text
hirewise project/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, router registration, health checks
│   │   ├── config.py            # Environment configuration (DATABASE_URL, GEMINI_API_KEY, AUTH_SECRET_KEY)
│   │   ├── database.py          # SQLAlchemy engine & session management
│   │   ├── models/              # SQLAlchemy models (Recruiter, JobDescription, Candidate, ScreeningResult)
│   │   ├── schemas/             # Pydantic request/response schemas & scoring weights
│   │   ├── routers/             # API endpoints (auth, dashboard, jobs, resumes, candidates, screenings)
│   │   └── services/            # Auth, file hashing/storage, text extraction, Gemini & matching services
│   ├── tests/                   # Unit and HTTP integration tests (unittest)
│   ├── uploads/                 # Local resume upload storage (gitignored)
│   ├── .env.example             # Environment variable template (safe placeholders only)
│   └── requirements.txt         # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── context/             # AuthContext for recruiter session state
│   │   ├── services/            # Typed API clients (apiFetch, auth, dashboard, jobs, resumes, candidates, screenings)
│   │   ├── pages/               # LoginPage, DashboardPage, JobsPage, UploadResumesPage, CandidatesPage, ScreeningsPage, SettingsPage
│   │   └── components/          # Layout, dashboard cards, job modals, resume cards, screening cards
│   ├── package.json
│   └── vite.config.ts
└── .gitignore
```

---

## Setup Instructions

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:

```powershell
Copy-Item .env.example .env
```

Edit `backend/.env` and set your real values:

```env
DATABASE_URL=sqlite:///./hirewise.db
GEMINI_API_KEY=your-real-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
AUTH_SECRET_KEY=replace-with-a-long-random-secret-key
AUTH_TOKEN_EXPIRE_HOURS=24
```

Start the FastAPI server:

```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --reload
```

The backend API runs at `http://127.0.0.1:8000`.

### 2. Frontend Setup

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

The frontend dev server runs at `http://localhost:5173`.

---

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `DATABASE_URL` | SQLAlchemy database connection string | `sqlite:///./hirewise.db` |
| `GEMINI_API_KEY` | Google Gemini API key (server-side only) | *(required for AI features)* |
| `GEMINI_MODEL` | Gemini model identifier | `gemini-3.5-flash-lite` |
| `AUTH_SECRET_KEY` | HMAC signing secret for recruiter bearer tokens | Ephemeral per-process random key |
| `AUTH_TOKEN_EXPIRE_HOURS` | Bearer token lifetime in hours | `24` |
| `VITE_API_BASE_URL` | Optional frontend override for backend URL | `http://127.0.0.1:8000` |

---

## API Documentation

Once the backend server is running, interactive OpenAPI/Swagger documentation is available at:

- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

All `/api/jobs`, `/api/resumes`, `/api/candidates`, `/api/screenings`, `/api/dashboard`, and `/api/health/gemini` endpoints require a valid `Authorization: Bearer <token>` header obtained from `/api/auth/register` or `/api/auth/login`.

---

## Testing Instructions

### Backend Tests

Run the full backend unit and HTTP integration test suite:

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

### Frontend Production Build

Verify TypeScript compilation and Vite bundling:

```powershell
cd frontend
npm.cmd run build
```
