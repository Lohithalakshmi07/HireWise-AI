from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.config import GEMINI_API_KEY
from app.database import get_db
from app.models.candidate import Candidate, normalize_email
from app.models.recruiter import Recruiter
from app.services.auth_service import get_current_candidate
from app.services.file_storage import compute_file_hash, save_uploaded_file
from app.services.resume_analyzer import analyze_resume_text
from app.services.text_extractor import extract_resume_text

router = APIRouter(
    prefix="/api/candidate-portal",
    tags=["Candidate Portal"],
    dependencies=[Depends(get_current_candidate)],
)


class CandidatePortalStatus(BaseModel):
    """Summary of the logged-in candidate's own account and resume upload."""

    full_name: str
    email: str
    has_resume: bool
    original_filename: str | None = None
    uploaded_at: datetime | None = None


class CandidateResumeUploadResponse(BaseModel):
    """Response returned after a candidate uploads their resume."""

    message: str
    original_filename: str
    uploaded_at: datetime


@router.get("/me", response_model=CandidatePortalStatus)
def get_my_candidate_status(
    current_candidate: Recruiter = Depends(get_current_candidate),
    db: Session = Depends(get_db),
) -> CandidatePortalStatus:
    """Return only the authenticated candidate's own account and upload status."""
    norm_email = normalize_email(current_candidate.email)
    record = (
        db.query(Candidate)
        .filter(Candidate.normalized_email == norm_email)
        .first()
        if norm_email
        else None
    )
    return CandidatePortalStatus(
        full_name=current_candidate.full_name,
        email=current_candidate.email,
        has_resume=record is not None,
        original_filename=record.original_filename if record else None,
        uploaded_at=record.created_at if record else None,
    )


@router.post(
    "/upload-resume",
    response_model=CandidateResumeUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_my_resume(
    file: UploadFile = File(...),
    current_candidate: Recruiter = Depends(get_current_candidate),
    db: Session = Depends(get_db),
) -> CandidateResumeUploadResponse:
    """Allow an authenticated candidate to upload their own PDF/DOCX resume."""
    content = await file.read()

    try:
        file_type, extracted_text = extract_resume_text(file.filename, content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    file_hash = compute_file_hash(content)
    existing_hash = (
        db.query(Candidate).filter(Candidate.resume_hash == file_hash).first()
    )
    if existing_hash is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This resume file has already been uploaded.",
        )

    original_filename = file.filename or f"resume.{file_type}"
    save_uploaded_file(original_filename, content)

    parsed_fields: dict = {
        "phone": None,
        "skills": [],
        "education": [],
        "experience": [],
        "projects": [],
        "certifications": [],
    }
    if GEMINI_API_KEY:
        try:
            analyzed = analyze_resume_text(extracted_text, original_filename)
            parsed_data = analyzed.model_dump()
            for key in parsed_fields:
                parsed_fields[key] = parsed_data.get(key, parsed_fields[key])
        except Exception:
            # Keep extracted text and account details if AI parsing is unavailable.
            pass

    norm_email = normalize_email(current_candidate.email)
    existing_candidate = (
        db.query(Candidate)
        .filter(Candidate.normalized_email == norm_email)
        .first()
        if norm_email
        else None
    )

    if existing_candidate is not None:
        existing_candidate.full_name = current_candidate.full_name
        existing_candidate.email = current_candidate.email
        existing_candidate.original_filename = original_filename
        existing_candidate.resume_hash = file_hash
        existing_candidate.extracted_text = extracted_text
        for key, value in parsed_fields.items():
            if value:
                setattr(existing_candidate, key, value)
        record = existing_candidate
    else:
        record = Candidate(
            full_name=current_candidate.full_name,
            email=current_candidate.email,
            normalized_email=norm_email,
            original_filename=original_filename,
            resume_hash=file_hash,
            extracted_text=extracted_text,
            **parsed_fields,
        )
        db.add(record)

    db.commit()
    db.refresh(record)

    return CandidateResumeUploadResponse(
        message="Your resume has been submitted successfully.",
        original_filename=record.original_filename,
        uploaded_at=record.created_at,
    )
