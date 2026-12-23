import time
from collections.abc import Callable
from typing import TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel

from app.config import GEMINI_API_KEY, GEMINI_MODEL

T = TypeVar("T")

MAX_RETRIES = 2
BASE_RETRY_DELAY_SECONDS = 1.0
RETRYABLE_STATUS_CODES = {429, 503}


def _is_retryable_gemini_error(exc: Exception) -> bool:
    """Return True for temporary Gemini rate-limit (429) or overload (503) errors."""
    return isinstance(exc, genai_errors.APIError) and exc.code in RETRYABLE_STATUS_CODES


def _call_with_retry(
    operation: Callable[[], T],
    max_retries: int = MAX_RETRIES,
    base_delay_seconds: float = BASE_RETRY_DELAY_SECONDS,
) -> T:
    """Execute a Gemini API call with exponential backoff on temporary 429/503 errors."""
    for attempt in range(max_retries + 1):
        try:
            return operation()
        except Exception as exc:
            if attempt < max_retries and _is_retryable_gemini_error(exc):
                delay = base_delay_seconds * (2**attempt)
                time.sleep(delay)
                continue
            raise
    raise RuntimeError("Unexpected retry loop termination.")


def get_gemini_client() -> genai.Client:
    """Create a Google GenAI client using GEMINI_API_KEY from backend/.env."""
    if not GEMINI_API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured. Add it to backend/.env before calling Gemini."
        )
    return genai.Client(api_key=GEMINI_API_KEY)


def generate_text(prompt: str, model: str | None = None) -> str:
    """Send a text prompt to Gemini with retry handling and return the response text."""
    client = get_gemini_client()
    target_model = model or GEMINI_MODEL
    response = _call_with_retry(
        lambda: client.models.generate_content(
            model=target_model,
            contents=prompt,
        )
    )
    return (response.text or "").strip()


def generate_structured_json(
    prompt: str,
    response_schema: type[BaseModel],
    model: str | None = None,
) -> str:
    """Send a prompt to Gemini with retry handling and request JSON matching a schema."""
    client = get_gemini_client()
    target_model = model or GEMINI_MODEL
    response = _call_with_retry(
        lambda: client.models.generate_content(
            model=target_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=response_schema,
                temperature=0.1,
            ),
        )
    )
    return (response.text or "").strip()


def test_gemini_connection() -> dict[str, str | bool]:
    """Run a lightweight prompt to verify Gemini API connectivity."""
    reply = generate_text("Reply with exactly: OK")
    return {
        "status": "ok",
        "configured": True,
        "model": GEMINI_MODEL,
        "reply": reply,
    }


def format_gemini_error(exc: Exception) -> str:
    """Return a safe, user-friendly error message without exposing API keys."""
    if isinstance(exc, genai_errors.APIError):
        if exc.code == 503:
            return "Gemini AI is temporarily unavailable (503). Please try again in a few moments."
        if exc.code == 429:
            return "Gemini AI rate limit reached (429). Please wait a moment and try again."
        detail = f"Gemini AI error ({exc.code}): {exc.message}".strip()
    else:
        detail = f"{type(exc).__name__}: {exc}"
    if GEMINI_API_KEY:
        detail = detail.replace(GEMINI_API_KEY, "[REDACTED]")
    return detail
