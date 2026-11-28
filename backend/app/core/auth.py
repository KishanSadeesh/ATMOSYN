"""
Firebase Authentication middleware for FastAPI.
Verifies Firebase ID tokens on every request and extracts the user's uid.
"""
import logging
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import settings
from app.core.firebase import ensure_firebase_initialized

logger = logging.getLogger(__name__)

security = HTTPBearer(auto_error=False)


def _ensure_firebase_initialized():
    """Initialize Firebase Admin SDK once (idempotent)."""
    ensure_firebase_initialized()


def _verify_firebase_token(id_token: str) -> dict:
    """Verify a Firebase ID token and return the decoded claims."""
    _ensure_firebase_initialized()

    import firebase_admin
    if not firebase_admin._apps:
        # Dev mode fallback: no Firebase configured
        return None

    from firebase_admin import auth as firebase_auth
    try:
        decoded = firebase_auth.verify_id_token(id_token, clock_skew_seconds=10)
        return decoded
    except firebase_auth.ExpiredIdTokenError:
        logger.warning("[Auth] Firebase token expired")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase token expired. Please re-authenticate.",
        )
    except firebase_auth.InvalidIdTokenError as e:
        logger.warning(f"[Auth] Invalid Firebase token: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Firebase token.",
        )
    except Exception as e:
        logger.error(f"[Auth] Token verification error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication failed.",
        )


# Dev-mode fallback user ID when Firebase is not configured
DEV_USER_ID = "dev_user_local"


async def get_current_user_id(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> str:
    """
    FastAPI dependency that extracts and verifies the Firebase ID token
    from the Authorization header and returns the user's uid.

    In development mode (no Firebase configured), returns a fixed dev user ID.
    """
    _ensure_firebase_initialized()

    import firebase_admin
    if not firebase_admin._apps:
        if settings.ENVIRONMENT.lower() == "production":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Authentication service is not configured.",
            )
        # Dev mode: no Firebase — return dev user
        logger.debug("[Auth] Dev mode — using fallback user ID")
        return DEV_USER_ID

    if not credentials:
        if settings.ENVIRONMENT.lower() != "production":
            logger.debug("[Auth] Dev mode without bearer token — using fallback user ID")
            return DEV_USER_ID
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Send Authorization: Bearer <firebase_id_token>",
            headers={"WWW-Authenticate": "Bearer"},
        )

    decoded = _verify_firebase_token(credentials.credentials)
    if decoded is None:
        return DEV_USER_ID

    uid = decoded.get("uid")
    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token does not contain a valid user ID.",
        )
    return uid
