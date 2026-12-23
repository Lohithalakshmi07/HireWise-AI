from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RecruiterRegisterRequest(BaseModel):
    """Payload to register a new recruiter account."""

    full_name: str = Field(..., min_length=1, max_length=200)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


class RecruiterLoginRequest(BaseModel):
    """Payload to sign in as a recruiter."""

    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class RecruiterRead(BaseModel):
    """Public recruiter profile (never includes password_hash)."""

    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthTokenResponse(BaseModel):
    """Response returned on successful login or registration."""

    access_token: str
    token_type: str = "bearer"
    user: RecruiterRead
