from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field

class DocumentChunkResponse(BaseModel):
    id: int
    document_id: int
    chunk_index: int
    text_content: str
    page_number: Optional[int] = None
    section_title: Optional[str] = None
    char_count: int
    chroma_id: str
    created_at: datetime

    class Config:
        from_attributes = True

class DocumentResponse(BaseModel):
    id: int
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    filename: str
    original_name: str
    file_type: str
    file_size: int
    status: str
    error_message: Optional[str] = None
    total_pages: int
    total_chunks: int
    created_at: datetime
    updated_at: datetime
    subject_name: Optional[str] = None
    topic_name: Optional[str] = None
    source_metadata: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

class DocumentDetailResponse(DocumentResponse):
    chunks: List[DocumentChunkResponse] = []

