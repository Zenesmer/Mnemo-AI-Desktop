from contextlib import asynccontextmanager, closing
import sqlite3

from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from app.core.auth import (
    get_connection,
    get_current_user,
    make_access_token,
    password_hasher,
    get_registered_user_ids,
)
from app.api.routes.ai import router as ai_router
from app.api.routes.chat import router as chat_router
from app.api.routes.documents import router as documents_router
from app.api.routes.flashcards import router as flashcards_router
from app.api.routes.health import router as health_router
from app.api.routes.quizzes import router as quizzes_router
from app.api.routes.subjects import router as subjects_router
from app.api.routes.study import router as study_router
from app.api.routes.summaries import router as summaries_router
from app.db.database import (
    Base,
    SessionLocal,
    engine,
    ensure_document_owner_column,
    ensure_document_source_metadata_column,
)
import app.db.models


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_document_source_metadata_column()
    ensure_document_owner_column()
    user_ids = get_registered_user_ids()
    if user_ids:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "UPDATE documents SET owner_user_id = :owner_id "
                    "WHERE owner_user_id IS NULL"
                ),
                {"owner_id": user_ids[-1]},
            )
    yield


app = FastAPI(title="Mnemo AI API", lifespan=lifespan)
app.include_router(health_router, prefix="/api")
app.include_router(ai_router, prefix="/api")
app.include_router(subjects_router, prefix="/api")
app.include_router(documents_router, prefix="/api")
app.include_router(chat_router, prefix="/api")
app.include_router(summaries_router, prefix="/api")
app.include_router(flashcards_router, prefix="/api")
app.include_router(quizzes_router, prefix="/api")
app.include_router(study_router, prefix="/api")

# Allow your local React/Vite website to call FastAPI.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:4174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- REQUEST AND RESPONSE MODELS ----------

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# ---------- AUTHENTICATION HELPERS ----------

def make_auth_response(user):
    return {
        "access_token": make_access_token(user["id"]),
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "email": user["email"],
            "created_at": user["created_at"],
        },
    }


@app.get("/")
def home():
    return {
        "message": "Welcome to Mnemo AI API!",
        "docs": "/docs",
        "health": "/api/health",
    }
# ---------- REGISTER ----------

@app.post(
    "/api/auth/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register(request: RegisterRequest):
    email = str(request.email).strip().lower()
    hashed_password = password_hasher.hash(request.password)

    try:
        with closing(get_connection()) as connection:
            cursor = connection.execute(
                """
                INSERT INTO users (email, password_hash)
                VALUES (?, ?)
                """,
                (email, hashed_password),
            )
            connection.commit()
            user_id = cursor.lastrowid

            user = connection.execute(
                """
                SELECT id, email, created_at
                FROM users
                WHERE id = ?
                """,
                (user_id,),
            ).fetchone()

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    return make_auth_response(user)


# ---------- LOGIN ----------

@app.post("/api/auth/login", response_model=AuthResponse)
def login(request: LoginRequest):
    email = str(request.email).strip().lower()

    with closing(get_connection()) as connection:
        user = connection.execute(
            """
            SELECT id, email, password_hash, created_at
            FROM users
            WHERE email = ?
            """,
            (email,),
        ).fetchone()

    if user is None or not password_hasher.verify(
        request.password,
        user["password_hash"] if user is not None else "",
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )

    return make_auth_response(user)


# ---------- CURRENT LOGGED-IN USER ----------

@app.get("/api/auth/me", response_model=UserResponse)
def read_current_user(user=Depends(get_current_user)):
    return user
