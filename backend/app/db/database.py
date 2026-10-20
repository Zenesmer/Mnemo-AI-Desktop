import logging
from sqlalchemy import create_engine, text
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
            fallback_url = "sqlite:///./mnemo_ai.db"
            logger.warning(f"Falling back to local SQLite: {fallback_url}")
            eng = create_engine(fallback_url, connect_args={"check_same_thread": False})
            return eng, True
        raise e

engine, is_fallback = init_engine()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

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

