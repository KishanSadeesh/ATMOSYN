"""
Shared Firebase Admin SDK initialization helper.
Supports service account JSON file, inline env-var credentials (for Render/cloud),
and project ID fallback.
"""
import os
import logging

logger = logging.getLogger(__name__)

_initialized = False


def ensure_firebase_initialized() -> bool:
    """Initialize Firebase Admin SDK once (idempotent). Returns True if an app is active."""
    global _initialized
    import firebase_admin
    from firebase_admin import credentials
    from app.core.config import settings

    if firebase_admin._apps:
        _initialized = True
        return True

    if _initialized:
        return bool(firebase_admin._apps)

    try:
        cred_path = settings.FIREBASE_SERVICE_ACCOUNT_PATH
        if cred_path and os.path.exists(cred_path):
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)
            logger.info("[Firebase] Initialized via service account file")
        elif (
            settings.FIREBASE_PROJECT_ID
            and settings.FIREBASE_CLIENT_EMAIL
            and settings.FIREBASE_PRIVATE_KEY
        ):
            private_key = settings.FIREBASE_PRIVATE_KEY.replace("\\n", "\n")
            cred = credentials.Certificate(
                {
                    "type": "service_account",
                    "project_id": settings.FIREBASE_PROJECT_ID,
                    "client_email": settings.FIREBASE_CLIENT_EMAIL,
                    "private_key": private_key,
                    "token_uri": "https://oauth2.googleapis.com/token",
                }
            )
            firebase_admin.initialize_app(cred)
            logger.info("[Firebase] Initialized via inline environment credentials")
        elif settings.FIREBASE_PROJECT_ID:
            firebase_admin.initialize_app(options={"projectId": settings.FIREBASE_PROJECT_ID})
            logger.info(f"[Firebase] Initialized with project ID: {settings.FIREBASE_PROJECT_ID}")
        else:
            logger.warning("[Firebase] No credentials configured — running in local dev mode")
    except Exception as e:
        logger.warning(f"[Firebase] Initialization failed: {e}")

    _initialized = True
    return bool(firebase_admin._apps)
