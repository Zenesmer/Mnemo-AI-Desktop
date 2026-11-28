import uuid
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.auth import get_current_user
from pptx import Presentation

@pytest.fixture
def client():
    app.dependency_overrides[get_current_user] = lambda: {
        "id": 1,
        "email": "test@example.com",
        "created_at": "2026-01-01T00:00:00",
    }
    with TestClient(app) as test_client:
        try:
            yield test_client
        finally:
            app.dependency_overrides.pop(get_current_user, None)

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

def test_upload_pptx_uses_existing_document_processing_pipeline(client, monkeypatch):
    from app.api.routes.documents import retrieval_service

    indexed_chunks = []
    indexed_source_types = []

    def record_chunks(**kwargs):
        indexed_chunks.extend(kwargs["chunks"])
        indexed_source_types.append(kwargs["source_type"])
        return [
            f"doc_{kwargs['document_id']}_chunk_{chunk['chunk_index']}"
            for chunk in kwargs["chunks"]
        ]

    monkeypatch.setattr(retrieval_service, "add_chunks", record_chunks)

    presentation = Presentation()
    first_slide = presentation.slides.add_slide(presentation.slide_layouts[1])
    first_slide.shapes.title.text = "Upload Pipeline"
    first_slide.placeholders[1].text = "PPTX content reaches document chunks."
    second_slide = presentation.slides.add_slide(presentation.slide_layouts[1])
    second_slide.shapes.title.text = "Slide Citations"
    second_slide.placeholders[1].text = "Each slide number is retained."
    pptx_bytes = BytesIO()
    presentation.save(pptx_bytes)

    response = client.post(
        "/api/documents/upload",
        files={
            "file": (
                "upload-test.pptx",
                pptx_bytes.getvalue(),
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            )
        },
    )

    assert response.status_code == 201
    document = response.json()
    assert document["file_type"] == "pptx"
    assert document["status"] == "ready"
    assert document["total_pages"] == 2
    assert document["total_chunks"] == 2
    assert [chunk["page"] for chunk in indexed_chunks] == [1, 2]
    assert indexed_source_types == ["pptx"]
    assert indexed_chunks[0]["section"] == "Upload Pipeline"
    assert indexed_chunks[1]["section"] == "Slide Citations"

    delete_response = client.delete(f"/api/documents/{document['id']}")
    assert delete_response.status_code == 204

def test_duplicate_text_upload_reuses_existing_document(client, monkeypatch):
    from app.api.routes.documents import retrieval_service

    indexed_count = 0

    def record_chunks(**kwargs):
        nonlocal indexed_count
        indexed_count += len(kwargs["chunks"])
        return [
            f"doc_{kwargs['document_id']}_chunk_{chunk['chunk_index']}"
            for chunk in kwargs["chunks"]
        ]

    monkeypatch.setattr(retrieval_service, "add_chunks", record_chunks)
    unique_text = f"Duplicate ingestion content {uuid.uuid4().hex}"

    first = client.post(
        "/api/documents/upload",
        files={"file": ("notes.txt", unique_text.encode(), "text/plain")},
    )
    second = client.post(
        "/api/documents/upload",
        files={"file": ("renamed-notes.txt", unique_text.encode(), "text/plain")},
    )

    assert first.status_code == 201
    assert second.status_code == 201
    assert second.json()["id"] == first.json()["id"]
    assert indexed_count == len(
        __import__("app.services.document_service", fromlist=["DocumentService"])
        .DocumentService.chunk_text(
            [{"page": 1, "text": unique_text, "section": "Section 1"}],
            chunk_size=800,
            chunk_overlap=150,
        )
    )


def test_update_document_content_replaces_same_format(client, monkeypatch):
    from app.api.routes.documents import retrieval_service

    monkeypatch.setattr(retrieval_service, "delete_document_chunks", lambda document_id: None)
    monkeypatch.setattr(
        retrieval_service,
        "add_chunks",
        lambda **kwargs: [
            f"doc_{kwargs['document_id']}_chunk_{chunk['chunk_index']}"
            for chunk in kwargs["chunks"]
        ],
    )

    uploaded = client.post(
        "/api/documents/upload",
        files={"file": ("update.txt", b"Original content.", "text/plain")},
    )
    assert uploaded.status_code == 201

    updated = client.put(
        f"/api/documents/{uploaded.json()['id']}/content",
        files={"file": ("updated.txt", b"Updated content.", "text/plain")},
    )

    assert updated.status_code == 200
    assert updated.json()["status"] == "ready"
    assert updated.json()["original_name"] == "updated.txt"


def test_reindex_document_replaces_chunks_and_vectors(client, monkeypatch):
    from app.api.routes.documents import retrieval_service

    indexed = []

    monkeypatch.setattr(
        retrieval_service,
        "delete_document_chunks",
        lambda document_id: indexed.append(("delete", document_id)),
    )
    monkeypatch.setattr(
        retrieval_service,
        "add_chunks",
        lambda **kwargs: indexed.append(("add", kwargs["document_id"], kwargs["chunks"])) or [],
    )

    uploaded = client.post(
        "/api/documents/upload",
        files={"file": ("reindex.txt", b"Original local study material.", "text/plain")},
    )
    assert uploaded.status_code == 201

    reindexed = client.post(f"/api/documents/{uploaded.json()['id']}/reindex")

    assert reindexed.status_code == 200
    assert reindexed.json()["status"] == "ready"
    assert ("delete", uploaded.json()["id"]) in indexed
    assert any(
        item[0] == "add" and item[1] == uploaded.json()["id"]
        for item in indexed
    )


def test_upload_rejects_mismatched_pptx_content_type(client):
    response = client.post(
        "/api/documents/upload",
        files={"file": ("slides.pptx", b"invalid", "text/plain")},
    )

    assert response.status_code == 400
    assert "Unsupported content type" in response.json()["detail"]

