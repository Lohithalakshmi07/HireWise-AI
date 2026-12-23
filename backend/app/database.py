from collections.abc import Generator

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL

# SQLite requires check_same_thread=False when used with FastAPI.
# PostgreSQL does NOT use that option, so we only pass it for SQLite URLs.
engine_kwargs: dict = {}
if DATABASE_URL.startswith("sqlite"):
    engine_kwargs["connect_args"] = {"check_same_thread": False}
else:
    # Helpful for cloud PostgreSQL connections (drops stale connections cleanly).
    engine_kwargs["pool_pre_ping"] = True

# The Engine manages the connection to the database (SQLite now, PostgreSQL later).
engine = create_engine(DATABASE_URL, **engine_kwargs)

# SQLite turns foreign key checks OFF by default.
# Enable them on each connection so SQLite enforces foreign keys like PostgreSQL.
if DATABASE_URL.startswith("sqlite"):

    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

# SessionLocal creates a new database session for each request.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for future SQLAlchemy database models (tables)."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session for a request and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> tuple[bool, str]:
    """Run a tiny 'SELECT 1' query to verify the database connection works."""
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True, DATABASE_URL
    except Exception as exc:  # pragma: no cover - defensive runtime check
        return False, str(exc)
