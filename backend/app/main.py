from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.models import create_tables
from app.routers.auth import router as auth_router
from app.routers.candidate_portal import router as candidate_portal_router
from app.routers.candidates import router as candidates_router
from app.routers.dashboard import router as dashboard_router
from app.routers.jobs import router as jobs_router
from app.routers.resumes import router as resumes_router
from app.routers.screenings import router as screenings_router
from app.services.auth_service import get_current_recruiter
from app.services.gemini_service import format_gemini_error, test_gemini_connection


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure database tables exist when the backend starts."""
    create_tables()
    yield


app = FastAPI(
    title="HireWise AI API",
    description="Intelligent candidate screening backend API.",
    version="0.1.0",
    lifespan=lifespan,
)

# Allow the local Vite frontend to call this backend API (CORS).
# Both localhost and 127.0.0.1 are included in case your browser opens either.
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers.
app.include_router(auth_router)
app.include_router(candidate_portal_router)
app.include_router(dashboard_router)
app.include_router(jobs_router)
app.include_router(resumes_router)
app.include_router(candidates_router)
app.include_router(screenings_router)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Simple health check endpoint to confirm the backend is running."""
    return {
        "status": "ok",
        "service": "HireWise AI Backend",
        "message": "Backend is running",
    }


@app.get("/api/health/gemini", dependencies=[Depends(get_current_recruiter)])
def gemini_health_check() -> dict[str, str | bool]:
    """Safe connectivity test endpoint for Google Gemini."""
    try:
        return test_gemini_connection()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Gemini connectivity check failed: {format_gemini_error(exc)}",
        ) from exc
