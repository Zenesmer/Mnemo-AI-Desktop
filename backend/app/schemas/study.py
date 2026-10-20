from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field

# Highlights
class HighlightCreate(BaseModel):
    document_id: int
    selected_text: str = Field(..., min_length=1)
    page_number: Optional[int] = None
    note: Optional[str] = None
    color: Optional[str] = "#fef08a"

class HighlightResponse(BaseModel):
    id: int
    document_id: int
    selected_text: str
    page_number: Optional[int] = None
    note: Optional[str] = None
    color: str
    created_at: datetime
    document_name: Optional[str] = None

    class Config:
        from_attributes = True

# Bookmarks
class BookmarkCreate(BaseModel):
    document_id: int
    title: str = Field(..., min_length=1, max_length=200)
    page_number: Optional[int] = None
    note: Optional[str] = None

class BookmarkResponse(BaseModel):
    id: int
    document_id: int
    title: str
    page_number: Optional[int] = None
    note: Optional[str] = None
    created_at: datetime
    document_name: Optional[str] = None

    class Config:
        from_attributes = True

# Tasks
class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    subject_id: Optional[int] = None
    due_date: Optional[datetime] = None
    priority: Optional[str] = "medium"

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    subject_id: Optional[int] = None
    due_date: Optional[datetime] = None
    priority: Optional[str] = None
    is_completed: Optional[bool] = None

class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    subject_id: Optional[int] = None
    due_date: Optional[datetime] = None
    priority: str
    is_completed: bool
    completed_at: Optional[datetime] = None
    created_at: datetime
    subject_name: Optional[str] = None

    class Config:
        from_attributes = True

# Study Sessions (Pomodoro)
class StudySessionCreate(BaseModel):
    subject_id: Optional[int] = None
    duration_minutes: int = Field(..., ge=1, le=600)
    session_type: Optional[str] = "pomodoro"
    notes: Optional[str] = None

class StudySessionResponse(BaseModel):
    id: int
    subject_id: Optional[int] = None
    duration_minutes: int
    session_type: str
    notes: Optional[str] = None
    completed_at: datetime
    subject_name: Optional[str] = None

    class Config:
        from_attributes = True

# Progress Summary
class SubjectMastery(BaseModel):
    subject_id: int
    subject_name: str
    color: str
    quiz_average: float
    quizzes_taken: int
    flashcards_known: int
    total_flashcards: int
    study_minutes: int
    mastery_percentage: float

class ProgressSummaryResponse(BaseModel):
    total_documents: int
    total_subjects: int
    total_study_minutes: int
    total_quizzes_taken: int
    average_quiz_score: float
    total_flashcards_studied: int
    flashcards_mastered: int
    pending_tasks: int
    completed_tasks: int
    recent_activity: List[Dict[str, Any]] = []
    subject_mastery: List[SubjectMastery] = []

