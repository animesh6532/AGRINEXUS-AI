"""Isolate integration tests from the configured farm database and signing key."""
import os
import secrets
import tempfile
from pathlib import Path

_test_directory = tempfile.TemporaryDirectory(prefix="agrinexus-test-")
os.environ["DATABASE_URL"] = "sqlite:///" + (Path(_test_directory.name) / "test.db").as_posix()
os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)


def pytest_sessionstart(session):
    # Some tests access the repository without starting the ASGI lifespan.
    from app.database.connection import create_tables
    create_tables()


def pytest_sessionfinish(session, exitstatus):
    from app.database.connection import engine
    engine.dispose()
    _test_directory.cleanup()
