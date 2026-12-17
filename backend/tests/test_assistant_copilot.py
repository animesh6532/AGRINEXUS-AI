"""
Unit and integration tests for Farm AI Copilot.
"""

import pytest
from tests.identity import register_headers
from fastapi.testclient import TestClient
from app.main import app
from app.services.assistant_tools import AssistantTools
from app.services.assistant_orchestrator import AssistantOrchestrator

client = TestClient(app)


def test_assistant_tools_get_farm_summary():
    res = AssistantTools.get_farm_summary(user_id="test_farmer_user")
    assert "status" in res
    assert "farms" in res
    assert "active_crops" in res


def test_assistant_tools_weather_and_market(monkeypatch):
    from unittest.mock import AsyncMock
    from tests.test_weather_service import CURRENT_PAYLOAD
    import asyncio
    from app.services.weather_service import WeatherService
    ws = WeatherService()
    monkeypatch.setattr(ws.api_client, "fetch_weather_data", AsyncMock(return_value=CURRENT_PAYLOAD))
    w = asyncio.run(ws.get_current_weather(22.5726, 88.3639))
    assert w is not None
    assert "temperature_c" in w or "temperature" in w or "current" in w

    m = AssistantTools.get_market_current("Rice")
    assert m.get("status") == "success"



def test_assistant_orchestrator_process_chat():
    res = AssistantOrchestrator.process_chat(
        user_id="test_copilot_user",
        message="What should I do today?",
    )
    assert "conversation_id" in res
    assert "content" in res
    assert res.get("role") == "assistant"
    assert len(res.get("actions", [])) > 0


def test_assistant_api_chat_endpoint():
    response = client.post(
        "/api/v1/assistant/chat",
        headers=register_headers(client, "test_user_copilot"),
        json={
            "message": "Should I irrigate my rice field today?",
            "page_context": {"route": "/irrigation", "page_name": "Irrigation Intelligence"},
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "conversation_id" in data
    assert "content" in data


def test_assistant_api_conversations_list():
    response = client.get(
        "/api/v1/assistant/conversations",
        headers=register_headers(client, "test_user_copilot"),
    )
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)


def test_pest_image_and_conversation_persistence(monkeypatch):
    from app.services.model_registry import ModelRegistry
    monkeypatch.setattr(ModelRegistry, "predict_pest_visual",
                        lambda self, contents: {"predicted_pest": "Aphid", "confidence": 0.78})
    owner = register_headers(client, "image_owner")
    other = register_headers(client, "second_owner")
    base = "/api/v1/assistant"
    response = client.post(base + "/analyze-image", headers=owner, data={"analysis_type": "pest"},
                           files={"file": ("test.jpg", b"fixture", "image/jpeg")})
    assert response.status_code == 200
    reply = response.json()
    assert "Aphid" in reply["content"]
    url = base + "/conversations/" + reply["conversation_id"]
    assert client.get(url, headers=other).status_code == 404
    assert client.post(url + "/title", headers=owner, json={"title": "Pest check"}).status_code == 200
    saved = client.get(url, headers=owner).json()
    assert saved["title"] == "Pest check"
    assert saved["messages"][-1]["content"] == reply["content"]
    assert client.delete(url, headers=owner).status_code == 200
