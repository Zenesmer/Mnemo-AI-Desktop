import logging
import os
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

logger = logging.getLogger(__name__)

Base = declarative_base()

# Attempt primary database connection
def init_engine():
    db_url = settings.DATABASE_URL
    try:
        if db_url.startswith("sqlite"):
            eng = create_engine(db_url, connect_args={"check_same_thread": False})
        else:
            eng = create_engine(db_url, pool_pre_ping=True)
            
        # Test connection
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
        logger.info(f"Database connected successfully: {eng.url.render_as_string(hide_password=True)}")
        return eng, False
    except Exception as e:
        logger.warning(f"Could not connect to primary database ({e}).")
        if settings.SQLITE_FALLBACK:
            data_dir = Path(os.environ.get("MNEMO_DATA_DIR", str(settings.BASE_DIR if hasattr(settings, "BASE_DIR") else Path(__file__).resolve().parents[2]))).resolve()
            fallback_db_path = (data_dir / "mnemo_ai.db").resolve()
            fallback_url = f"sqlite:///{fallback_db_path.as_posix()}"
            logger.warning(f"Falling back to local SQLite: {fallback_url}")
            eng = create_engine(fallback_url, connect_args={"check_same_thread": False})
            return eng, True
        raise e

engine, is_fallback = init_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def ensure_document_source_metadata_column():
    insp = inspect(engine)
    if "documents" not in insp.get_table_names():
        return
    columns = {
        column["name"]
        for column in insp.get_columns("documents")
    }
    if "source_metadata" in columns:
        return

    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE documents ADD COLUMN source_metadata JSON"))


def ensure_document_owner_column():
    insp = inspect(engine)
    if "documents" not in insp.get_table_names():
        return
    columns = {
        column["name"]
        for column in insp.get_columns("documents")
    }
    with engine.begin() as connection:
        if "owner_user_id" not in columns:
            connection.execute(
                text("ALTER TABLE documents ADD COLUMN owner_user_id INTEGER")
            )
        connection.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_documents_owner_user_id "
                "ON documents (owner_user_id)"
            )
        )




def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def check_db_connection():
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "status": "connected",
            "dialect": engine.dialect.name,
            "is_fallback": is_fallback,
            "url": engine.url.render_as_string(hide_password=True)
        }
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
            "is_fallback": is_fallback
        }
