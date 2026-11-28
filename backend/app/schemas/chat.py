from typing import Optional, List, Any
from datetime import datetime
from pydantic import BaseModel, Field

class SourceCitation(BaseModel):
    document_id: int
    document_name: str
    source_type: str = ""
    chunk_id: int
    page_number: Optional[int] = None
    section_title: Optional[str] = None
    excerpt: str
    similarity_score: Optional[float] = None
    source_url: Optional[str] = None

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    conversation_id: Optional[int] = None
    subject_id: Optional[int] = None
    document_id: Optional[int] = None
    mode: Optional[str] = "standard" # standard, simple, step_by_step, examples

class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    role: str
    content: str
    sources: Optional[List[SourceCitation]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationResponse(BaseModel):
    id: int
    title: str
    subject_id: Optional[int] = None
    document_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = []

    class Config:
        from_attributes = True

class ChatResponse(BaseModel):
    conversation_id: int
    message: MessageResponse
    grounded: bool
    evidence_found: bool

