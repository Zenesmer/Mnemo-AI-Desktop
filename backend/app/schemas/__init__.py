from app.schemas.subject import SubjectCreate, SubjectUpdate, SubjectResponse, TopicCreate, TopicResponse
from app.schemas.document import DocumentResponse, DocumentDetailResponse, DocumentChunkResponse
from app.schemas.chat import ChatRequest, ChatResponse, SourceCitation, ConversationResponse, MessageResponse
from app.schemas.summary import SummaryGenerateRequest, SummaryResponse
from app.schemas.flashcard import FlashcardGenerateRequest, FlashcardResponse, FlashcardDeckResponse, FlashcardReviewUpdate
from app.schemas.quiz import (
    QuizGenerateRequest, QuizResponse, QuizQuestionResponse,
    QuizAttemptRequest, QuizAttemptResponse, QuizAttemptAnswerDetail
)
from app.schemas.study import (
    HighlightCreate, HighlightResponse,
    BookmarkCreate, BookmarkResponse,
    TaskCreate, TaskUpdate, TaskResponse,
    StudySessionCreate, StudySessionResponse,
    ProgressSummaryResponse
)

__all__ = [
    "SubjectCreate", "SubjectUpdate", "SubjectResponse", "TopicCreate", "TopicResponse",
    "DocumentResponse", "DocumentDetailResponse", "DocumentChunkResponse",
    "ChatRequest", "ChatResponse", "SourceCitation", "ConversationResponse", "MessageResponse",
    "SummaryGenerateRequest", "SummaryResponse",
    "FlashcardGenerateRequest", "FlashcardResponse", "FlashcardDeckResponse", "FlashcardReviewUpdate",
    "QuizGenerateRequest", "QuizResponse", "QuizQuestionResponse", "QuizAttemptRequest", "QuizAttemptResponse",
    "HighlightCreate", "HighlightResponse", "BookmarkCreate", "BookmarkResponse",
    "TaskCreate", "TaskUpdate", "TaskResponse", "StudySessionCreate", "StudySessionResponse",
    "ProgressSummaryResponse"
]

