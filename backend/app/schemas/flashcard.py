from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field

class FlashcardResponse(BaseModel):
    id: int
    deck_id: int
    front: str
    back: str
    source_reference: Optional[str] = None
    review_status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class FlashcardDeckResponse(BaseModel):
    id: int
    title: str
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    document_id: Optional[int] = None
    created_at: datetime
    cards: List[FlashcardResponse] = []
    card_count: Optional[int] = 0
    known_count: Optional[int] = 0

    class Config:
        from_attributes = True

class FlashcardGenerateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    document_id: Optional[int] = None
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    count: int = Field(default=8, ge=3, le=25)

class FlashcardReviewUpdate(BaseModel):
    status: str = Field(..., pattern="^(new|review|known)$")

