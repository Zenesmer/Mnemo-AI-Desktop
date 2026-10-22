from contextlib import asynccontextmanager, closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os
import sqlite3

import jwt
from pwdlib import PasswordHash
from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from app.api.routes.chat import router as chat_router
from app.api.routes.documents import router as documents_router
from app.api.routes.flashcards import router as flashcards_router
from app.api.routes.health import router as health_router
from app.api.routes.quizzes import router as quizzes_router
from app.api.routes.subjects import router as subjects_router
from app.api.routes.study import router as study_router
from app.api.routes.summaries import router as summaries_router
from app.db.database import Base, engine
import app.db.models


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Mnemo AI API", lifespan=lifespan)
app.include_router(health_router, prefix="/api")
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
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Local development database. It will be created automatically.
DB_PATH = Path(__file__).resolve().parent.parent / "mnemo.db"

# Set MNEMO_SECRET_KEY in your terminal before running the backend.
# The fallback is ONLY for local development.
SECRET_KEY = os.getenv(
    "MNEMO_SECRET_KEY",
    "local-development-only-change-before-deployment",
)
ALGORITHM = "HS256"
TOKEN_EXPIRE_MINUTES = 60

password_hasher = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)


# ---------- DATABASE ----------

def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with closing(get_connection()) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.commit()


initialize_database()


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

def make_access_token(user_id: int) -> str:
    expires = datetime.now(timezone.utc) + timedelta(
        minutes=TOKEN_EXPIRE_MINUTES
    )

    return jwt.encode(
        {"sub": str(user_id), "exp": expires},
        SECRET_KEY,
        algorithm=ALGORITHM,
    )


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


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(
        bearer_scheme
    ),
):
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please log in to continue.",
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Your session is invalid or expired. Please log in again.",
        )

    with closing(get_connection()) as connection:
        user = connection.execute(
            """
            SELECT id, email, created_at
            FROM users
            WHERE id = ?
            """,
            (user_id,),
        ).fetchone()

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )

    return {
        "id": user["id"],
        "email": user["email"],
        "created_at": user["created_at"],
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
