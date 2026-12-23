import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

# backend/ folder path (two levels up from app/config.py)
BACKEND_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from backend/.env if it exists
load_dotenv(BACKEND_DIR / ".env")

# Default SQLite database stored inside the backend/ folder
DEFAULT_SQLITE_PATH = BACKEND_DIR / "hirewise.db"
DEFAULT_DATABASE_URL = f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"

# Reads DATABASE_URL from environment/.env so we can switch to PostgreSQL later
# without changing application code.
DATABASE_URL = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)

# If a relative SQLite URL like "sqlite:///./hirewise.db" is provided,
# resolve it relative to backend/ so the file always stays inside backend/.
if DATABASE_URL.startswith("sqlite:///./"):
    relative_path = DATABASE_URL.removeprefix("sqlite:///./")
    DATABASE_URL = f"sqlite:///{(BACKEND_DIR / relative_path).resolve().as_posix()}"
elif DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+psycopg2://", 1)
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg2://", 1)

# Google Gemini configuration (read from backend/.env; never hardcode API keys).
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"

# Authentication signing secret (never hardcode production secrets).
# If unset in local dev, a random ephemeral secret is generated per process.
AUTH_SECRET_KEY = os.getenv("AUTH_SECRET_KEY", "").strip() or secrets.token_urlsafe(48)
AUTH_TOKEN_EXPIRE_HOURS = int(os.getenv("AUTH_TOKEN_EXPIRE_HOURS", "24"))

# Allowed CORS origins (comma-separated in production, e.g. https://your-app.vercel.app)
_raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
)
ALLOWED_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in _raw_origins.split(",")
    if origin.strip()
]

# Resume upload directory (override with a mounted disk path in production if needed)
UPLOADS_DIR = Path(
    os.getenv("UPLOADS_DIR", str(BACKEND_DIR / "uploads")).strip()
)
