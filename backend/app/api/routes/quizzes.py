from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    Quiz, QuizQuestion, QuizAttempt, QuizAttemptAnswer, Document, DocumentChunk
)
from app.schemas.quiz import (
    QuizGenerateRequest, QuizResponse, QuizQuestionResponse,
    QuizAttemptRequest, QuizAttemptResponse, QuizAttemptAnswerDetail
)
from app.services.ai_content_service import ai_content_service

router = APIRouter(tags=["Quizzes"])

@router.get("/quizzes", response_model=List[QuizResponse])
def get_quizzes(subject_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Quiz)
    if subject_id:
        query = query.filter(Quiz.subject_id == subject_id)
    quizzes = query.order_by(Quiz.created_at.desc()).all()
    return quizzes

@router.get("/quizzes/{quiz_id}", response_model=QuizResponse)
def get_quiz(quiz_id: int, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")
    return quiz

@router.post("/quizzes/generate", response_model=QuizResponse, status_code=status.HTTP_201_CREATED)
def generate_quiz(payload: QuizGenerateRequest, db: Session = Depends(get_db)):
    # 1. Fetch text corpus
    text_corpus = ""
    if payload.document_id:
        chunks = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == payload.document_id
        ).order_by(DocumentChunk.chunk_index.asc()).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected document has no extracted text.")
        text_corpus = "\n\n".join(c.text_content for c in chunks)
    elif payload.subject_id:
        docs = db.query(Document).filter(Document.subject_id == payload.subject_id).all()
        doc_ids = [d.id for d in docs]
        chunks = db.query(DocumentChunk).filter(DocumentChunk.document_id.in_(doc_ids)).limit(20).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected subject has no documents.")
        text_corpus = "\n\n".join(c.text_content for c in chunks)
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please select a document or subject.")

    # 2. Generate quiz questions via active AI provider
    try:
        raw_questions = ai_content_service.generate_quiz(
            text=text_corpus,
            question_count=payload.question_count,
            question_type=payload.question_type,
            difficulty=payload.difficulty,
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not raw_questions:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Failed to generate quiz questions from the provided material."
        )

    # 3. Create Quiz in DB
    quiz = Quiz(
        title=payload.title,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        document_id=payload.document_id,
        question_count=len(raw_questions)
    )
    db.add(quiz)
    db.commit()
    db.refresh(quiz)

    # 4. Create Quiz Questions
    for q in raw_questions:
        question = QuizQuestion(
            quiz_id=quiz.id,
            question_text=q.get("question_text", "").strip(),
            question_type=q.get("question_type", "mcq"),
            options=q.get("options", []),
            correct_answer=q.get("correct_answer", "").strip(),
            explanation=q.get("explanation", "").strip(),
            source_reference=q.get("source_reference", "").strip() or None
        )
        db.add(question)

    db.commit()
    db.refresh(quiz)
    return quiz

@router.post("/quizzes/{quiz_id}/attempt", response_model=QuizAttemptResponse)
def submit_quiz_attempt(
    quiz_id: int,
    payload: QuizAttemptRequest,
    db: Session = Depends(get_db)
):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")

    questions = db.query(QuizQuestion).filter(QuizQuestion.quiz_id == quiz_id).all()
    q_map = {q.id: q for q in questions}

    total_q = len(questions)
    if total_q == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This quiz has no questions.")

    # Backend scoring
    score = 0
    answer_details = []
    submitted_map = {a.question_id: a.selected_answer for a in payload.answers}

    for q in questions:
        selected = submitted_map.get(q.id, "").strip()
        # Case-insensitive comparison
        is_correct = (selected.lower() == q.correct_answer.strip().lower())
        if is_correct:
            score += 1

        answer_details.append({
            "question_id": q.id,
            "question_text": q.question_text,
            "selected_answer": selected or "No answer provided",
            "correct_answer": q.correct_answer,
            "is_correct": is_correct,
            "explanation": q.explanation,
            "source_reference": q.source_reference
        })

    percentage = round((score / total_q) * 100.0, 1)

    # Persist attempt
    attempt = QuizAttempt(
        quiz_id=quiz_id,
        score=score,
        total_questions=total_q,
        percentage=percentage
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    # Persist individual question answers
    for ad in answer_details:
        ans_record = QuizAttemptAnswer(
            attempt_id=attempt.id,
            question_id=ad["question_id"],
            selected_answer=ad["selected_answer"],
            is_correct=ad["is_correct"]
        )
        db.add(ans_record)

    db.commit()

    return {
        "id": attempt.id,
        "quiz_id": quiz_id,
        "score": score,
        "total_questions": total_q,
        "percentage": percentage,
        "completed_at": attempt.completed_at,
        "answers": answer_details
    }

@router.get("/quiz-attempts", response_model=List[QuizAttemptResponse])
def get_quiz_attempts(quiz_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(QuizAttempt)
    if quiz_id:
        query = query.filter(QuizAttempt.quiz_id == quiz_id)
    attempts = query.order_by(QuizAttempt.completed_at.desc()).limit(20).all()

    results = []
    for att in attempts:
        answers = []
        for a in att.answers:
            answers.append(QuizAttemptAnswerDetail(
                question_id=a.question_id,
                question_text=a.question.question_text if a.question else "",
                selected_answer=a.selected_answer,
                correct_answer=a.question.correct_answer if a.question else "",
                is_correct=a.is_correct,
                explanation=a.question.explanation if a.question else None,
                source_reference=a.question.source_reference if a.question else None
            ))
        results.append(QuizAttemptResponse(
            id=att.id,
            quiz_id=att.quiz_id,
            score=att.score,
            total_questions=att.total_questions,
            percentage=att.percentage,
            completed_at=att.completed_at,
            answers=answers
        ))
    return results

@router.delete("/quizzes/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quiz(quiz_id: int, db: Session = Depends(get_db)):
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id).first()
    if not quiz:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quiz not found")
    db.delete(quiz)
    db.commit()
    return None

