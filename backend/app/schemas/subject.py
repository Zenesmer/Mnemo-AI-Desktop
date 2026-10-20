from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field

class TopicBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None

class TopicCreate(TopicBase):
    pass

class TopicResponse(TopicBase):
    id: int
    subject_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class SubjectBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = None
    color: Optional[str] = "#4f46e5"

class SubjectCreate(SubjectBase):
    pass

class SubjectUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = None
    color: Optional[str] = None

class SubjectResponse(SubjectBase):
    id: int
    created_at: datetime
    updated_at: datetime
    topics: List[TopicResponse] = []
    document_count: Optional[int] = 0

    class Config:
        from_attributes = True

