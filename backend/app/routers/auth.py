from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.candidate import normalize_email
from app.models.recruiter import Recruiter
from app.schemas.auth import (
    AuthTokenResponse,
    RecruiterLoginRequest,
    RecruiterRead,
    RecruiterRegisterRequest,
)
from app.services.auth_service import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_recruiter(
    payload: RecruiterRegisterRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new recruiter account and return a bearer token."""
    normalized = normalize_email(payload.email)
    if not normalized or "@" not in normalized:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        )

    existing = db.query(Recruiter).filter(Recruiter.email == normalized).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A recruiter account with this email already exists.",
        )

    recruiter = Recruiter(
        email=normalized,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="recruiter",
        is_active=True,
    )
    db.add(recruiter)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A recruiter account with this email already exists.",
        ) from exc
    db.refresh(recruiter)

    return AuthTokenResponse(
        access_token=create_access_token(recruiter),
        user=RecruiterRead.model_validate(recruiter),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login_recruiter(
    payload: RecruiterLoginRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate a recruiter with email and password."""
    normalized = normalize_email(payload.email)
    if not normalized:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    recruiter = db.query(Recruiter).filter(Recruiter.email == normalized).first()
    if (
        recruiter is None
        or recruiter.role != "recruiter"
        or not verify_password(payload.password, recruiter.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not recruiter.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Recruiter account is inactive.",
        )

    return AuthTokenResponse(
        access_token=create_access_token(recruiter),
        user=RecruiterRead.model_validate(recruiter),
    )


@router.post(
    "/candidate/register",
    response_model=AuthTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_candidate_account(
    payload: RecruiterRegisterRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new candidate account and return a bearer token."""
    normalized = normalize_email(payload.email)
    if not normalized or "@" not in normalized:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        )

    existing = db.query(Recruiter).filter(Recruiter.email == normalized).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    candidate_user = Recruiter(
        email=normalized,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="candidate",
        is_active=True,
    )
    db.add(candidate_user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc
    db.refresh(candidate_user)

    return AuthTokenResponse(
        access_token=create_access_token(candidate_user),
        user=RecruiterRead.model_validate(candidate_user),
    )


@router.post("/candidate/login", response_model=AuthTokenResponse)
def login_candidate_account(
    payload: RecruiterLoginRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate a candidate account with email and password."""
    normalized = normalize_email(payload.email)
    if not normalized:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    candidate_user = db.query(Recruiter).filter(Recruiter.email == normalized).first()
    if (
        candidate_user is None
        or candidate_user.role != "candidate"
        or not verify_password(payload.password, candidate_user.password_hash)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not candidate_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive.",
        )

    return AuthTokenResponse(
        access_token=create_access_token(candidate_user),
        user=RecruiterRead.model_validate(candidate_user),
    )


@router.get("/me", response_model=RecruiterRead)
def get_me(
    current_user: Recruiter = Depends(get_current_user),
) -> Recruiter:
    """Return the currently authenticated user profile."""
    return current_user


@router.post("/logout")
def logout_recruiter() -> dict[str, str]:
    """Stateless logout endpoint; clients discard their bearer token."""
    return {"message": "Signed out successfully."}
