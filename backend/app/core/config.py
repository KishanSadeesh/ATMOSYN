from pydantic import field_validator
from pydantic_settings import BaseSettings
from typing import List, Any
import os

class Settings(BaseSettings):
    PROJECT_NAME: str = "Urban Air Guardian"
    API_V1_STR: str = "/api/v1"
    
    # AI Credentials (NVIDIA NIM only)
    NVIDIA_API_KEY: str = ""
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL: str = "nvidia/nemotron-3.5-bolt-e4b"
    GEMINI_API_KEY: str = ""  # Legacy env var; not used for Gemini API
    
    # Environmental APIs
    DATA_GOV_IN_API_KEY: str = ""
    OPENAQ_API_KEY: str = ""
    
    # Firebase
    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_CLIENT_EMAIL: str = ""
    FIREBASE_PRIVATE_KEY: str = ""
    FIREBASE_SERVICE_ACCOUNT_PATH: str = ""
    
    # Server & Environment
    ENVIRONMENT: str = "development"
    CACHE_TTL_SECONDS: int = 300
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Any) -> List[str]:
        if isinstance(v, str):
            v = v.strip()
            if not v:
                return []
            if v.startswith("["):
                import json
                return json.loads(v)
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v
    
    class Config:
        env_file = (
            str(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), ".env")),
            str(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), ".env")),
            ".env"
        )
        extra = "ignore"

settings = Settings()
