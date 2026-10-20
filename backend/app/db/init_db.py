from app.db.database import Base, engine
import app.db.models # Ensure all models are imported

def init_tables():
    Base.metadata.create_all(bind=engine)
    print("All database tables created successfully.")

if __name__ == "__main__":
    init_tables()

