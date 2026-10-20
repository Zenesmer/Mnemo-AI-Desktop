from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field

class SummaryGenerateRequest(BaseModel):
    document_id: int
    summary_type: str = Field(default="detailed", pattern="^(short|detailed|key_concepts|revision_notes)$")

class SummaryResponse(BaseModel):
    id: int
    document_id: int
    title: str
    summary_type: str
    content: str
    created_at: datetime
    document_name: Optional[str] = None

    class Config:
        from_attributes = True

