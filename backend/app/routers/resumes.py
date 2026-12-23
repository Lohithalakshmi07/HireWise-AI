from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.candidate import Candidate
from app.schemas.candidate import CandidateCreate
from app.services.auth_service import get_current_recruiter
from app.services.file_storage import compute_file_hash, save_uploaded_file
from app.services.gemini_service import format_gemini_error
from app.services.resume_analyzer import ResumeAnalysisError, analyze_resume_text
from app.services.text_extractor import extract_resume_text

router = APIRouter(
    prefix="/api/resumes",
    tags=["Resumes"],
    dependencies=[Depends(get_current_recruiter)],
)


def _check_duplicate_resume_hash(file_hash: str, db: Session | object) -> None:
    """Reject duplicate resume files that already belong to a saved candidate."""
    if not isinstance(db, Session):
        return
    existing = db.query(Candidate).filter(Candidate.resume_hash == file_hash).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Duplicate resume detected: this file has already been uploaded "
                f"for candidate '{existing.full_name}' (ID #{existing.id})."
            ),
        )


@router.post("/extract")
async def extract_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> dict[str, str | int]:
    """Upload a PDF or DOCX resume, save it locally, and return extracted text."""
    content = await file.read()

    try:
        file_type, extracted_text = extract_resume_text(file.filename, content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    file_hash = compute_file_hash(content)
    _check_duplicate_resume_hash(file_hash, db)

    stored_filename, _stored_path = save_uploaded_file(
        file.filename or f"resume.{file_type}", content
    )

    return {
        "original_filename": file.filename or f"resume.{file_type}",
        "file_type": file_type,
        "stored_filename": stored_filename,
        "resume_hash": file_hash,
        "character_count": len(extracted_text),
        "extracted_text": extracted_text,
    }


@router.post("/analyze")
async def analyze_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> dict[str, str | int | CandidateCreate]:
    """Upload a PDF/DOCX resume, extract text, and parse structured candidate data via Gemini.

    Does not automatically save the candidate to the database; recruiters review
    the returned data before calling POST /api/candidates.
    """
    content = await file.read()

    try:
        file_type, extracted_text = extract_resume_text(file.filename, content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    file_hash = compute_file_hash(content)
    _check_duplicate_resume_hash(file_hash, db)

    original_filename = file.filename or f"resume.{file_type}"

    try:
        candidate = analyze_resume_text(extracted_text, original_filename)
    except ResumeAnalysisError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Gemini resume analysis failed: {format_gemini_error(exc)}",
        ) from exc

    candidate.resume_hash = file_hash
    stored_filename, _stored_path = save_uploaded_file(original_filename, content)

    return {
        "original_filename": original_filename,
        "file_type": file_type,
        "stored_filename": stored_filename,
        "resume_hash": file_hash,
        "character_count": len(extracted_text),
        "extracted_text": extracted_text,
        "candidate": candidate,
    }
