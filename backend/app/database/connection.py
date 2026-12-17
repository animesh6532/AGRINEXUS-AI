"""
Database connection and session management for the AgriNexus-AI backend.
"""

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, Session
from sqlalchemy.pool import StaticPool

from ..core.config import settings
from ..core.logging import logger


# Create SQLAlchemy engine
engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in settings.DATABASE_URL else {},
    poolclass=StaticPool if settings.DATABASE_URL in ("sqlite://", "sqlite:///:memory:") else None,
    echo=settings.DEBUG,
)

# Create SessionLocal class
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Session:
    """
    Dependency getter for database session.
    Yields a database session and ensures it's closed after use.

    Yields:
        Session: Database session
    """
    db = SessionLocal()
    try:
        yield db
    except Exception as e:
        logger.error(f"Database session error: {e}")
        db.rollback()
        raise
    finally:
        db.close()


def create_tables():
    """
    Create all database tables and perform lightweight schema auto-migrations
    for existing databases (adding missing columns dynamically).
    """
    try:
        from . import models  # Import here to avoid circular imports
        from sqlalchemy import inspect, text

        models.Base.metadata.create_all(bind=engine)

        inspector = inspect(engine)
        table_names = inspector.get_table_names()

        table_column_map = {
            "farmer_profiles": [
                ("timezone", "VARCHAR(50) DEFAULT 'Asia/Kolkata'"),
                ("location", "VARCHAR(250)"),
                ("primary_crop", "VARCHAR(100)"),
                ("preferred_units", "VARCHAR(30) DEFAULT 'acre'"),
            ],
            "fields": [
                ("boundary_geojson", "TEXT"),
                ("perimeter_m", "FLOAT"),
                ("centroid_lat", "FLOAT"),
                ("centroid_lng", "FLOAT"),
                ("geometry_source", "VARCHAR(30) DEFAULT 'MANUAL'"),
                ("geometry_updated_at", "DATETIME"),
            ],
        }

        with engine.connect() as conn:
            for tname, missing_cols in table_column_map.items():
                if tname in table_names:
                    existing_cols = {c["name"] for c in inspector.get_columns(tname)}
                    for col_name, col_type in missing_cols:
                        if col_name not in existing_cols:
                            logger.info(f"Auto-migrating database: Adding missing column '{col_name}' to table '{tname}'")
                            conn.execute(text(f"ALTER TABLE {tname} ADD COLUMN {col_name} {col_type}"))
            # Preserve historical SQLite rows while enforcing new assignments.
            if engine.dialect.name == "sqlite" and not any(
                fk["referred_table"] == "users" and fk["constrained_columns"] == ["user_id"]
                for fk in inspector.get_foreign_keys("farmer_profiles")
            ):
                for name, operation in (("insert", "INSERT"), ("update", "UPDATE OF user_id")):
                    conn.execute(text(f"""
                        CREATE TRIGGER IF NOT EXISTS profile_owner_{name}
                        BEFORE {operation} ON farmer_profiles
                        WHEN NOT EXISTS (SELECT 1 FROM users WHERE id = NEW.user_id)
                        BEGIN SELECT RAISE(ABORT, 'Missing profile owner'); END
                    """))
                conn.execute(text("""
                    CREATE TRIGGER IF NOT EXISTS profile_owner_delete
                    BEFORE DELETE ON users
                    WHEN EXISTS (SELECT 1 FROM farmer_profiles WHERE user_id = OLD.id)
                    BEGIN SELECT RAISE(ABORT, 'Remove dependent profile first'); END
                """))
            conn.commit()

        logger.info("Database connection verified and schema auto-migration completed successfully")
    except Exception as e:
        logger.error(f"Error creating/migrating database tables: {e}")
        raise


# Enable foreign key constraints for SQLite
@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    """Enable foreign key constraints for SQLite."""
    if "sqlite" in settings.DATABASE_URL:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


# Ensure tables exist on import
create_tables()
