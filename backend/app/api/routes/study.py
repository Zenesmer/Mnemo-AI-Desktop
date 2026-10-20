import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.database import get_db
from app.db.models import (
    Highlight, Bookmark, StudyTask, StudySession, Subject, Document,
    Flashcard, FlashcardDeck, Quiz, QuizAttempt
)
from app.schemas.study import (
    HighlightCreate, HighlightResponse,
    BookmarkCreate, BookmarkResponse,
    TaskCreate, TaskUpdate, TaskResponse,
    StudySessionCreate, StudySessionResponse,
    ProgressSummaryResponse, SubjectMastery
)

router = APIRouter(tags=["Study & Organization"])

def utcnow():
    return datetime.datetime.now(datetime.timezone.utc)

# ==================== HIGHLIGHTS ====================

@router.get("/highlights", response_model=List[HighlightResponse])
def get_highlights(document_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Highlight)
    if document_id:
        query = query.filter(Highlight.document_id == document_id)
    highlights = query.order_by(Highlight.created_at.desc()).all()

    results = []
    for h in highlights:
        res = HighlightResponse.model_validate(h)
        if h.document:
            res.document_name = h.document.original_name
        results.append(res)
    return results

@router.post("/highlights", response_model=HighlightResponse, status_code=status.HTTP_201_CREATED)
def create_highlight(payload: HighlightCreate, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == payload.document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    
    highlight = Highlight(
        document_id=payload.document_id,
        selected_text=payload.selected_text.strip(),
        page_number=payload.page_number,
        note=payload.note,
        color=payload.color or "#fef08a"
    )
    db.add(highlight)
    db.commit()
    db.refresh(highlight)

    res = HighlightResponse.model_validate(highlight)
    res.document_name = doc.original_name
    return res

@router.delete("/highlights/{highlight_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_highlight(highlight_id: int, db: Session = Depends(get_db)):
    h = db.query(Highlight).filter(Highlight.id == highlight_id).first()
    if not h:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Highlight not found")
    db.delete(h)
    db.commit()
    return None

# ==================== BOOKMARKS ====================

@router.get("/bookmarks", response_model=List[BookmarkResponse])
def get_bookmarks(document_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Bookmark)
    if document_id:
        query = query.filter(Bookmark.document_id == document_id)
    bookmarks = query.order_by(Bookmark.created_at.desc()).all()

    results = []
    for b in bookmarks:
        res = BookmarkResponse.model_validate(b)
        if b.document:
            res.document_name = b.document.original_name
        results.append(res)
    return results

@router.post("/bookmarks", response_model=BookmarkResponse, status_code=status.HTTP_201_CREATED)
def create_bookmark(payload: BookmarkCreate, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == payload.document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    bookmark = Bookmark(
        document_id=payload.document_id,
        title=payload.title.strip(),
        page_number=payload.page_number,
        note=payload.note
    )
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)

    res = BookmarkResponse.model_validate(bookmark)
    res.document_name = doc.original_name
    return res

@router.delete("/bookmarks/{bookmark_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_bookmark(bookmark_id: int, db: Session = Depends(get_db)):
    b = db.query(Bookmark).filter(Bookmark.id == bookmark_id).first()
    if not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bookmark not found")
    db.delete(b)
    db.commit()
    return None

# ==================== TASKS & PLANNER ====================

@router.get("/tasks", response_model=List[TaskResponse])
def get_tasks(db: Session = Depends(get_db)):
    tasks = db.query(StudyTask).order_by(StudyTask.is_completed.asc(), StudyTask.due_date.asc().nullslast()).all()
    results = []
    for t in tasks:
        res = TaskResponse.model_validate(t)
        if t.subject:
            res.subject_name = t.subject.name
        results.append(res)
    return results

@router.post("/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    task = StudyTask(
        title=payload.title.strip(),
        description=payload.description,
        subject_id=payload.subject_id,
        due_date=payload.due_date,
        priority=payload.priority or "medium"
    )
    db.add(task)
    db.commit()
    db.refresh(task)

    res = TaskResponse.model_validate(task)
    if task.subject:
        res.subject_name = task.subject.name
    return res

@router.put("/tasks/{task_id}", response_model=TaskResponse)
def update_task(task_id: int, payload: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(StudyTask).filter(StudyTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")

    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.description is not None:
        task.description = payload.description
    if payload.subject_id is not None:
        task.subject_id = payload.subject_id
    if payload.due_date is not None:
        task.due_date = payload.due_date
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.is_completed is not None:
        task.is_completed = payload.is_completed
        task.completed_at = utcnow() if payload.is_completed else None

    db.commit()
    db.refresh(task)

    res = TaskResponse.model_validate(task)
    if task.subject:
        res.subject_name = task.subject.name
    return res

@router.delete("/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db)):
    task = db.query(StudyTask).filter(StudyTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    db.delete(task)
    db.commit()
    return None

# ==================== STUDY SESSIONS (POMODORO) ====================

@router.get("/study-sessions", response_model=List[StudySessionResponse])
def get_study_sessions(db: Session = Depends(get_db)):
    sessions = db.query(StudySession).order_by(StudySession.completed_at.desc()).limit(30).all()
    results = []
    for s in sessions:
        res = StudySessionResponse.model_validate(s)
        if s.subject:
            res.subject_name = s.subject.name
        results.append(res)
    return results

@router.post("/study-sessions", response_model=StudySessionResponse, status_code=status.HTTP_201_CREATED)
def record_study_session(payload: StudySessionCreate, db: Session = Depends(get_db)):
    session = StudySession(
        subject_id=payload.subject_id,
        duration_minutes=payload.duration_minutes,
        session_type=payload.session_type or "pomodoro",
        notes=payload.notes
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    res = StudySessionResponse.model_validate(session)
    if session.subject:
        res.subject_name = session.subject.name
    return res

# ==================== PROGRESS DASHBOARD ====================

@router.get("/progress/summary", response_model=ProgressSummaryResponse)
def get_progress_summary(db: Session = Depends(get_db)):
    # 1. Total counts
    total_docs = db.query(Document).count()
    total_subjects = db.query(Subject).count()
    
    # 2. Study sessions duration
    total_minutes = db.query(func.coalesce(func.sum(StudySession.duration_minutes), 0)).scalar()

    # 3. Quizzes
    total_quizzes_taken = db.query(QuizAttempt).count()
    avg_score = db.query(func.coalesce(func.avg(QuizAttempt.percentage), 0.0)).scalar()

    # 4. Flashcards
    total_flashcards = db.query(Flashcard).count()
    flashcards_mastered = db.query(Flashcard).filter(Flashcard.review_status == "known").count()

    # 5. Tasks
    pending_tasks = db.query(StudyTask).filter(StudyTask.is_completed == False).count()
    completed_tasks = db.query(StudyTask).filter(StudyTask.is_completed == True).count()

    # 6. Subject Mastery calculations
    subjects = db.query(Subject).all()
    subject_mastery_list = []

    for s in subjects:
        # Quiz performance for this subject
        s_quizzes = db.query(Quiz.id).filter(Quiz.subject_id == s.id).subquery()
        s_attempts = db.query(QuizAttempt).filter(QuizAttempt.quiz_id.in_(s_quizzes)).all()
        s_avg_quiz = sum(a.percentage for a in s_attempts) / len(s_attempts) if s_attempts else 0.0

        # Flashcards for this subject
        s_decks = db.query(FlashcardDeck.id).filter(FlashcardDeck.subject_id == s.id).subquery()
        s_cards = db.query(Flashcard).filter(Flashcard.deck_id.in_(s_decks)).all()
        s_known = sum(1 for c in s_cards if c.review_status == "known")
        s_total_cards = len(s_cards)
        card_ratio = (s_known / s_total_cards * 100.0) if s_total_cards > 0 else 0.0

        # Study minutes
        s_minutes = db.query(func.coalesce(func.sum(StudySession.duration_minutes), 0)).filter(
            StudySession.subject_id == s.id
        ).scalar()

        # Mastery Formula: 60% quiz performance + 40% flashcard mastery
        if s_attempts and s_total_cards:
            mastery = round(0.6 * s_avg_quiz + 0.4 * card_ratio, 1)
        elif s_attempts:
            mastery = round(s_avg_quiz, 1)
        elif s_total_cards:
            mastery = round(card_ratio, 1)
        else:
            mastery = 0.0

        subject_mastery_list.append(SubjectMastery(
            subject_id=s.id,
            subject_name=s.name,
            color=s.color,
            quiz_average=round(s_avg_quiz, 1),
            quizzes_taken=len(s_attempts),
            flashcards_known=s_known,
            total_flashcards=s_total_cards,
            study_minutes=s_minutes,
            mastery_percentage=mastery
        ))

    # 7. Recent activity log
    recent_activity = []
    # Recent quiz attempts
    recent_attempts = db.query(QuizAttempt).order_by(QuizAttempt.completed_at.desc()).limit(5).all()
    for ra in recent_attempts:
        quiz_name = ra.quiz.title if ra.quiz else "Quiz"
        recent_activity.append({
            "type": "quiz",
            "title": f"Completed Quiz: {quiz_name}",
            "description": f"Scored {ra.score}/{ra.total_questions} ({ra.percentage}%)",
            "time": ra.completed_at.isoformat()
        })
    # Recent study sessions
    recent_sess = db.query(StudySession).order_by(StudySession.completed_at.desc()).limit(5).all()
    for rs in recent_sess:
        sub_name = rs.subject.name if rs.subject else "Study Session"
        recent_activity.append({
            "type": "study",
            "title": f"Study Block: {sub_name}",
            "description": f"{rs.duration_minutes} minutes ({rs.session_type})",
            "time": rs.completed_at.isoformat()
        })

    # Sort recent activity by time descending
    recent_activity.sort(key=lambda x: x["time"], reverse=True)

    return ProgressSummaryResponse(
        total_documents=total_docs,
        total_subjects=total_subjects,
        total_study_minutes=total_minutes,
        total_quizzes_taken=total_quizzes_taken,
        average_quiz_score=round(float(avg_score), 1),
        total_flashcards_studied=total_flashcards,
        flashcards_mastered=flashcards_mastered,
        pending_tasks=pending_tasks,
        completed_tasks=completed_tasks,
        recent_activity=recent_activity[:8],
        subject_mastery=subject_mastery_list
    )

