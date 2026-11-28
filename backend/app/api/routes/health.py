from fastapi import APIRouter
from app.core.config import settings
from app.db.database import check_db_connection
from app.services.ai_provider_service import ai_provider_service

router = APIRouter(prefix="/health", tags=["Health"])

@router.get("")
def health_check():
    return {
        "status": "ok",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }

@router.get("/db")
def health_check_db():
    return check_db_connection()

@router.get("/ai")
def health_check_ai():
    api_key = settings.GEMINI_API_KEY.strip()
    has_key = bool(api_key and api_key != "your_gemini_api_key_here")
    provider_health = ai_provider_service.check_availability()
    selected_status = provider_health["status"]
    from app.services.embedding_service import embedding_service

    embedding_status = embedding_service.check_availability()
    return {
        "gemini_api_configured": has_key,
        "gemini_model": settings.GEMINI_MODEL,
        "embedding_model": settings.OLLAMA_EMBEDDING_MODEL
        if provider_health["selected_provider"] == "ollama"
        else settings.EMBEDDING_MODEL,
        "selected_provider": provider_health["selected_provider"],
        "selected_local_model": settings.OLLAMA_MODEL,
        "default_local_model": settings.OLLAMA_DEFAULT_MODEL,
        "lightweight_local_model": settings.OLLAMA_LIGHTWEIGHT_MODEL,
        "ollama": provider_health["ollama"],
        "gemini": provider_health["gemini"],
        "embedding": embedding_status,
        "ai_ready": bool(selected_status["available"] and selected_status["model_installed"]),
        "message": selected_status["message"],
    }
