import os
from pathlib import Path
from typing import List, Union
from pydantic_settings import BaseSettings
from pydantic import Field

BASE_DIR = Path(__file__).resolve().parent.parent.parent
MNEMO_DATA_DIR = Path(os.environ.get("MNEMO_DATA_DIR", str(BASE_DIR))).resolve()

def data_path(name: str) -> str:
    return str(MNEMO_DATA_DIR / name)

def local_database_url() -> str:
    database_path = MNEMO_DATA_DIR / "mnemo_ai.db"
    return f"sqlite:///{database_path.as_posix()}"

desktop_database_url = os.environ.get("DATABASE_URL")
if desktop_database_url is None and os.environ.get("MNEMO_DATA_DIR"):
    desktop_database_url = local_database_url()

class Settings(BaseSettings):
    PROJECT_NAME: str = "Mnemo AI API"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    
    # Database
    DATABASE_URL: str = Field(
        default=desktop_database_url or "postgresql+psycopg://postgres:postgres@localhost:5432/mnemo_ai",
        description="Database connection URL"
    )
    SQLITE_FALLBACK: bool = True
    
    # AI providers
    AI_PROVIDER: str = "ollama"
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_MODEL: str = "qwen3:8b"
    OLLAMA_DEFAULT_MODEL: str = "qwen3:8b"
    OLLAMA_LIGHTWEIGHT_MODEL: str = "qwen3:4b"
    OLLAMA_EMBEDDING_MODEL: str = "nomic-embed-text"
    OLLAMA_TIMEOUT_SECONDS: int = 180
    OLLAMA_RETRIES: int = 1
    OLLAMA_KEEP_ALIVE: str = "5m"
    AI_SETTINGS_PATH: str = os.environ.get("AI_SETTINGS_PATH", data_path("ai_settings.json"))

    # Optional cloud provider: Google Gemini
    GEMINI_API_KEY: str = Field(default="", description="Google Gemini API Key")
    GEMINI_MODEL: str = "gemini-2.5-flash"
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    GEMINI_TTS_MODEL: str = "gemini-3.8-flash-tts"
    
    # Vector DB & Storage
    CHROMA_PATH: str = os.environ.get("CHROMA_PATH", data_path("chroma_data"))
    UPLOAD_DIR: str = os.environ.get("UPLOAD_DIR", data_path("uploads"))
    MAX_UPLOAD_SIZE_MB: int = 25
    
    # CORS
    FRONTEND_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ]
    
    # RAG parameters
    CHUNK_SIZE: int = 800
    CHUNK_OVERLAP: int = 150
    TOP_K_RETRIEVAL: int = 5
    SIMILARITY_THRESHOLD: float = 0.35

    model_config = {
        "env_file": str(BASE_DIR / ".env"),
        "env_file_encoding": "utf-8",
        "extra": "ignore"
    }

settings = Settings()

# Ensure directories exist
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.CHROMA_PATH, exist_ok=True)
