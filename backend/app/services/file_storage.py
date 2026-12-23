import hashlib
import re
from pathlib import Path
from uuid import uuid4

from app.config import BACKEND_DIR

# Local folder where uploaded resumes are stored during development.
# (In production on GCP, this service can be swapped for Cloud Storage.)
UPLOADS_DIR = BACKEND_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


def compute_file_hash(content: bytes) -> str:
    """Compute a deterministic SHA-256 hex digest for uploaded file bytes."""
    return hashlib.sha256(content).hexdigest()


def _sanitize_filename(filename: str) -> str:
    """Keep only safe characters and remove any folder path pieces."""
    base_name = Path(filename).name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base_name)
    return cleaned or "resume"


def save_uploaded_file(filename: str, content: bytes) -> tuple[str, Path]:
    """Save file bytes inside backend/uploads/ with a unique prefix.

    Returns (stored_filename, full_path).
    """
    safe_name = _sanitize_filename(filename)
    stored_filename = f"{uuid4().hex}_{safe_name}"
    file_path = UPLOADS_DIR / stored_filename
    file_path.write_bytes(content)
    return stored_filename, file_path


def delete_stored_file(stored_filename: str) -> None:
    """Delete a previously saved file if it still exists."""
    file_path = UPLOADS_DIR / Path(stored_filename).name
    if file_path.exists():
        file_path.unlink()
