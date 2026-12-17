"""
Schemas for user authentication (registration, login, profile payload).
"""

from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="User password (minimum 6 characters)")
    full_name: str = Field(..., min_length=2, description="User full name")
    primary_crop: Optional[str] = Field(None, max_length=100)
    location: Optional[str] = Field(None, max_length=250)
    phone: Optional[str] = None
    preferred_language: str = "en"


class UserLogin(BaseModel):
    email: str
    password: str


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    created_at: Optional[str] = None


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    farmer_profile: dict


class RecoveryRequest(BaseModel):
    email: EmailStr


class ResetRequest(BaseModel):
    token: str = Field(max_length=2048)
    password: str = Field(min_length=6, max_length=256)
