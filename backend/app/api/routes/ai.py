from typing import Optional

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.services.ai_provider_service import AIProviderError, ai_provider_service

router = APIRouter(prefix="/ai", tags=["AI Model Management"])


class ModelConfigUpdateRequest(BaseModel):
    ai_provider: Optional[str] = None
    ollama_model: Optional[str] = None


@router.get("/models")
def get_model_config():
    return ai_provider_service.get_model_config()


@router.put("/models")
def update_model_config(payload: ModelConfigUpdateRequest):
    if payload.ai_provider is None and payload.ollama_model is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide ai_provider or ollama_model to update.",
        )
    try:
        return ai_provider_service.update_model_config(
            ai_provider=payload.ai_provider,
            ollama_model=payload.ollama_model,
        )
    except AIProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.post("/models/test")
def test_active_model():
    try:
        return ai_provider_service.test_active_model()
    except AIProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
