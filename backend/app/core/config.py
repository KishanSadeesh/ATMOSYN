from pydantic_settings import BaseSettings
from typing import List
import os

class Settings(BaseSettings):
    PROJECT_NAME: str = "Urban Air Guardian"
    API_V1_STR: str = "/api/v1"
    
    # AI Credentials
    GEMINI_API_KEY: str = ""
    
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
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ]
    
    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
