import uuid

import pytest
from fastapi.testclient import TestClient
from app.main import app

@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client

def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "Mnemo AI" in data["project"]

def test_health_ai_endpoint(client):
    response = client.get("/api/health/ai")
    assert response.status_code == 200
    data = response.json()
    assert "gemini_api_configured" in data
    assert data["gemini_model"]
    assert data["embedding_model"]

def test_health_db_endpoint_reports_database_engine(client):
    response = client.get("/api/health/db")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "connected"
    assert data["dialect"] in {"postgresql", "sqlite"}
    assert isinstance(data["is_fallback"], bool)

def test_feature_api_routes_are_registered(client):
    endpoints = [
        "/api/subjects",
        "/api/documents",
        "/api/conversations",
        "/api/summaries",
        "/api/flashcards/decks",
        "/api/quizzes",
        "/api/highlights",
        "/api/bookmarks",
        "/api/tasks",
        "/api/study-sessions",
        "/api/progress/summary",
    ]

    for endpoint in endpoints:
        response = client.get(endpoint)
        assert response.status_code == 200, f"{endpoint} returned {response.status_code}"

    chat_response = client.post("/api/chat", json={})
    assert chat_response.status_code == 422

    topic_response = client.delete("/api/subjects/topics/2147483647")
    assert topic_response.status_code == 404
    assert topic_response.json()["detail"] == "Topic not found"

def test_create_and_get_subject(client):
    # Create subject
    sub_payload = {"name": "CSE 299 Software Engineering", "description": "Junior Design Project", "color": "#10b981"}
    create_res = client.post("/api/subjects", json=sub_payload)
    assert create_res.status_code in [201, 400] # 400 if already created in persistent db
    
    # Get subjects list
    list_res = client.get("/api/subjects")
    assert list_res.status_code == 200
    names = [s["name"] for s in list_res.json()]
    assert "CSE 299 Software Engineering" in names

def test_upload_rejects_topic_from_another_subject(client):
    test_id = uuid.uuid4().hex
    first = client.post("/api/subjects", json={"name": f"Upload scope one {test_id}"})
    second = client.post("/api/subjects", json={"name": f"Upload scope two {test_id}"})
    assert first.status_code == 201
    assert second.status_code == 201
    topic = client.post(
        f"/api/subjects/{first.json()['id']}/topics",
        json={"name": f"Scope topic {test_id}"},
    )
    assert topic.status_code == 201

    response = client.post(
        "/api/documents/upload",
        data={
            "subject_id": str(second.json()["id"]),
            "topic_id": str(topic.json()["id"]),
        },
        files={"file": ("notes.txt", b"sample notes", "text/plain")},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "The selected topic does not belong to the selected subject."
