from fastapi import APIRouter
from app.core.config import settings
from app.db.database import check_db_connection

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
    return {
        "gemini_api_configured": has_key,
        "gemini_model": settings.GEMINI_MODEL,
        "embedding_model": settings.EMBEDDING_MODEL,
        "message": "Gemini API key is configured" if has_key else "Gemini API key is not configured in backend/.env"
    }
