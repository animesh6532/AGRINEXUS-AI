"""
Authentication API Endpoints for AgriNexus-AI.
Handles registration, authentication, session validation, and current user retrieval.
"""

import uuid
import smtplib
import ssl
from datetime import timedelta
from email.message import EmailMessage
from ...core.config import settings
from ...core.security import session_version
from ...schemas.auth import RecoveryRequest, ResetRequest
from typing import Optional
from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from ...core.dependencies import get_db
from ...core.logging import logger
from ...core.security import create_access_token, decode_access_token, hash_password, verify_password
from ...database.models import FarmActivityEvent, FarmerProfile, User
from ...schemas.auth import AuthTokenResponse, UserLogin, UserRegister, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication & Identity"])
security_scheme = HTTPBearer(auto_error=False)


def issue_token(user: User, purpose: str = "access") -> str:
    return create_access_token(
        {"sub": user.id, "purpose": purpose, "version": session_version(user.password_hash)},
        expires_delta=timedelta(minutes=15) if purpose == "reset" else None,
    )


def resolve_user(token: str, db: Session, purpose: str = "access") -> Optional[User]:
    payload = decode_access_token(token)
    if not payload or payload.get("purpose") != purpose:
        return None
    user = db.get(User, payload["sub"])
    if user and payload.get("version") == session_version(user.password_hash):
        return user
    return None


def get_current_user(
    auth_credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme),
    db: Session = Depends(get_db),
) -> User:
    user = resolve_user(auth_credentials.credentials, db) if auth_credentials else None
    if not user:
        raise HTTPException(401, "Please sign in again.", headers={"WWW-Authenticate": "Bearer"})
    return user


def get_current_user_id(user: User = Depends(get_current_user)) -> str:
    return user.id


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    """
    Register a new user, create permanent User & FarmerProfile records,
    and issue an authenticated JWT access token.
    """
    email_lower = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email_lower).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email address already exists. Please sign in instead.",
        )

    # Create permanent User identity
    user = User(
        id=str(uuid.uuid4()),
        email=email_lower,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
    )
    db.add(user)
    db.flush()

    # Create associated FarmerProfile
    profile = FarmerProfile(
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=payload.phone,
        location=payload.location,
        primary_crop=payload.primary_crop,
        preferred_language=payload.preferred_language,
    )
    db.add(profile)

    # Create activity event
    event = FarmActivityEvent(
        user_id=user.id,
        event_type="USER_REGISTERED",
        title="Account Created",
        description=f"Account registered for {user.full_name} ({user.email}).",
    )
    db.add(event)

    db.commit()
    db.refresh(user)

    access_token = issue_token(user)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user.to_dict(),
        "farmer_profile": profile.to_dict(),
    }


@router.post("/login", response_model=AuthTokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    """
    Authenticate user credentials against permanent database records,
    issue a JWT token, and return profile metadata.
    """
    email_lower = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_lower).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email address or password.",
        )

    # Ensure profile exists
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == user.id).first()
    if not profile:
        profile = FarmerProfile(
            user_id=user.id,
            full_name=user.full_name,
            email=user.email,
            preferred_language="en",
        )
        db.add(profile)
        db.commit()

    # Log login activity event
    login_event = FarmActivityEvent(
        user_id=user.id,
        event_type="USER_LOGGED_IN",
        title="User Login",
        description=f"User {user.full_name} authenticated successfully.",
    )
    db.add(login_event)
    db.commit()

    access_token = issue_token(user)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user.to_dict(),
        "farmer_profile": profile.to_dict(),
    }


@router.get("/me")
def get_current_user_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Retrieve authenticated user and farmer profile from backend database.
    """
    profile = db.query(FarmerProfile).filter(FarmerProfile.user_id == user.id).first()
    return {
        "user": user.to_dict(),
        "farmer_profile": profile.to_dict() if profile else None,
    }


def send_recovery(email: str, token: str) -> None:
    message = EmailMessage()
    message["From"] = settings.SMTP_FROM
    message["To"] = email
    message["Subject"] = "Reset your AgriNexus password"
    url = settings.FRONTEND_URL.rstrip("/") + "/forgot-password#token=" + token
    message.set_content(f"Choose a new password within 15 minutes:\n{url}\nIf you did not request this, ignore this email.")
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            if settings.SMTP_USERNAME:
                smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException):
        logger.error("Password recovery mail delivery failed")


@router.post("/forgot-password", status_code=202)
def request_recovery(payload: RecoveryRequest, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    if not (settings.FRONTEND_URL and settings.SMTP_HOST and settings.SMTP_FROM):
        raise HTTPException(503, "Email recovery is not configured. Contact your administrator.")
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if user:
        tasks.add_task(send_recovery, user.email, issue_token(user, "reset"))
    return {"accepted": True}


@router.post("/reset-password")
def reset_password(payload: ResetRequest, db: Session = Depends(get_db)):
    user = resolve_user(payload.token, db, "reset")
    invalid = HTTPException(400, "Invalid or expired reset link. Request a new one.")
    if not user:
        raise invalid
    changed = db.query(User).filter(User.id == user.id, User.password_hash == user.password_hash).update(
        {"password_hash": hash_password(payload.password)}, synchronize_session=False
    )
    if not changed:
        db.rollback()
        raise invalid
    db.commit()
    return {"success": True}
