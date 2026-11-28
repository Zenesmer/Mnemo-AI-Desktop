from typing import Optional, List, Dict
from datetime import datetime
from pydantic import BaseModel, Field

class QuizQuestionResponse(BaseModel):
    id: int
    quiz_id: int
    question_text: str
    question_type: str
    options: Optional[List[str]] = None
    # correct_answer is hidden until submitted, unless requested
    explanation: Optional[str] = None
    source_reference: Optional[str] = None

    class Config:
        from_attributes = True

class QuizResponse(BaseModel):
    id: int
    title: str
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    document_id: Optional[int] = None
    question_count: int
    created_at: datetime
    questions: List[QuizQuestionResponse] = []

    class Config:
        from_attributes = True

class QuizGenerateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    document_id: Optional[int] = None
    subject_id: Optional[int] = None
    topic_id: Optional[int] = None
    question_count: int = Field(default=5, ge=3, le=20)
    question_type: str = Field(default="mcq", pattern="^(mcq|true_false|mixed)$")
    difficulty: str = Field(default="mixed", pattern="^(basic|intermediate|advanced|mixed)$")

class QuizAnswerSubmission(BaseModel):
    question_id: int
    selected_answer: str

class QuizAttemptRequest(BaseModel):
    answers: List[QuizAnswerSubmission]

class QuizAttemptAnswerDetail(BaseModel):
    question_id: int
    question_text: str
    selected_answer: str
    correct_answer: str
    is_correct: bool
    explanation: Optional[str] = None
    source_reference: Optional[str] = None

class QuizAttemptResponse(BaseModel):
    id: int
    quiz_id: int
    score: int
    total_questions: int
    percentage: float
    completed_at: datetime
    answers: List[QuizAttemptAnswerDetail] = []

    class Config:
        from_attributes = True

