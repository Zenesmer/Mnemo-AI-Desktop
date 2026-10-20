import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.db.database import Base
from app.db.models import Subject, Quiz, QuizQuestion, QuizAttempt, StudyTask, StudySession
from app.api.routes.quizzes import submit_quiz_attempt
from app.schemas.quiz import QuizAttemptRequest, QuizAnswerSubmission

# Use in-memory SQLite for testing
@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()

def test_backend_quiz_scoring_and_percentage(db_session):
    # Setup test quiz with 2 questions
    quiz = Quiz(title="AI Basics", question_count=2)
    db_session.add(quiz)
    db_session.commit()
    db_session.refresh(quiz)

    q1 = QuizQuestion(
        quiz_id=quiz.id,
        question_text="What does AI stand for?",
        question_type="mcq",
        options=["Artificial Intelligence", "Automated Interface"],
        correct_answer="Artificial Intelligence",
        explanation="AI stands for Artificial Intelligence."
    )
    q2 = QuizQuestion(
        quiz_id=quiz.id,
        question_text="Is Python an interpreted language?",
        question_type="true_false",
        options=["True", "False"],
        correct_answer="True",
        explanation="Python code is executed by an interpreter."
    )
    db_session.add_all([q1, q2])
    db_session.commit()

    # Submit 1 correct and 1 wrong answer
    submission = QuizAttemptRequest(
        answers=[
            QuizAnswerSubmission(question_id=q1.id, selected_answer="Artificial Intelligence"),
            QuizAnswerSubmission(question_id=q2.id, selected_answer="False")
        ]
    )

    result = submit_quiz_attempt(quiz_id=quiz.id, payload=submission, db=db_session)

    assert result["score"] == 1
    assert result["total_questions"] == 2
    assert result["percentage"] == 50.0
    assert len(result["answers"]) == 2
    assert result["answers"][0]["is_correct"] is True
    assert result["answers"][1]["is_correct"] is False

def test_task_completion_status(db_session):
    task = StudyTask(title="Finish Assignment 1", priority="high")
    db_session.add(task)
    db_session.commit()

    assert task.is_completed is False
    assert task.completed_at is None

    # Mark completed
    task.is_completed = True
    db_session.commit()

    saved = db_session.query(StudyTask).filter(StudyTask.id == task.id).first()
    assert saved.is_completed is True

