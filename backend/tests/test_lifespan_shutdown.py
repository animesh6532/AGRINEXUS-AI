"""Exercise the ASGI protocol when a reload interrupts the idle server."""
import asyncio
from unittest.mock import Mock

import pytest

from app import main


@pytest.mark.parametrize("interrupt", [False, True])
def test_shutdown_disposes_database_once(monkeypatch, interrupt):
    setup = Mock()
    dispose = Mock()
    monkeypatch.setattr(main.connection, "create_tables", setup)
    monkeypatch.setattr(main.connection.engine, "dispose", dispose)
    monkeypatch.setattr(main.ModelRegistry, "load_all_models", Mock())
    messages = []

    async def receive():
        if not messages:
            return {"type": "lifespan.startup"}
        if interrupt:
            raise asyncio.CancelledError()
        return {"type": "lifespan.shutdown"}

    async def send(message):
        messages.append(message["type"])

    asyncio.run(main.app({"type": "lifespan", "state": {}}, receive, send))
    assert messages == ["lifespan.startup.complete", "lifespan.shutdown.complete"]
    setup.assert_called_once_with()
    dispose.assert_called_once_with()
