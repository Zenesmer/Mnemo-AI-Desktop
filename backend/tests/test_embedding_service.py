from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.services.embedding_service import EmbeddingService


def test_ollama_embedding_uses_local_model(monkeypatch):
    service = EmbeddingService()
    service.provider = "ollama"
    service.ollama_model = "nomic-embed-text"
    monkeypatch.setattr(
        service,
        "check_availability",
        lambda: {
            "available": True,
            "model_installed": True,
            "model": "nomic-embed-text",
            "message": "ready",
        },
    )

    calls = {}

    class Response:
        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def read(self):
            import json
            return json.dumps({
                "embeddings": [[0.1] * service.EMBEDDING_DIMENSION]
            }).encode()

    def fake_urlopen(request, timeout):
        calls["payload"] = json.loads(request.data.decode())
        return Response()

    import json
    import urllib.request
    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)

    vector = service.embed_text("A local study note")

    assert len(vector) == service.EMBEDDING_DIMENSION
    assert calls["payload"]["model"] == "nomic-embed-text"
    assert calls["payload"]["input"] == ["A local study note"]


def test_ollama_embedding_requires_installed_model(monkeypatch):
    service = EmbeddingService()
    service.provider = "ollama"
    service.ollama_model = "nomic-embed-text"
    monkeypatch.setattr(
        service,
        "check_availability",
        lambda: {
            "available": True,
            "model_installed": False,
            "model": "nomic-embed-text",
            "message": "Ollama embedding model 'nomic-embed-text' is not installed.",
        },
    )

    with pytest.raises(ValueError, match="is not installed"):
        service.embed_text("A local study note")


def test_gemini_embedding_uses_chroma_collection_dimension():
    service = EmbeddingService()
    service.provider = "gemini"
    service._client = MagicMock()
    service._client.models.embed_content.return_value = SimpleNamespace(
        embeddings=[
            SimpleNamespace(values=[0.1] * service.EMBEDDING_DIMENSION)
        ]
    )

    vector = service.embed_text("A sample study note")

    assert len(vector) == service.EMBEDDING_DIMENSION
    service._client.models.embed_content.assert_called_once_with(
        model=service.model,
        contents="A sample study note",
        config={
            "output_dimensionality": service.EMBEDDING_DIMENSION,
            "task_type": "SEMANTIC_SIMILARITY",
        },
    )


def test_gemini_embedding_rejects_unexpected_dimension():
    service = EmbeddingService()
    service.provider = "gemini"
    service._client = MagicMock()
    service._client.models.embed_content.return_value = SimpleNamespace(
        embeddings=[SimpleNamespace(values=[0.1] * 3072)]
    )

    with pytest.raises(ValueError, match="3072 dimensions; expected 768"):
        service.embed_text("A sample study note")


def test_gemini_embedding_batches_texts_in_one_request():
    service = EmbeddingService()
    service.provider = "gemini"
    service._client = MagicMock()
    service._client.models.embed_content.return_value = SimpleNamespace(
        embeddings=[
            SimpleNamespace(values=[0.1] * service.EMBEDDING_DIMENSION),
            SimpleNamespace(values=[0.2] * service.EMBEDDING_DIMENSION),
        ]
    )

    vectors = service.embed_texts(["First note", "Second note"])

    assert len(vectors) == 2
    service._client.models.embed_content.assert_called_once_with(
        model=service.model,
        contents=["First note", "Second note"],
        config={
            "output_dimensionality": service.EMBEDDING_DIMENSION,
            "task_type": "SEMANTIC_SIMILARITY",
        },
    )


def test_embedding_requires_gemini_configuration():
    service = EmbeddingService()
    service.provider = "gemini"
    service.api_key = ""

    with pytest.raises(ValueError, match="GEMINI_API_KEY is not configured"):
        service.embed_text("A sample study note")


def test_embedding_api_failure_is_not_replaced_with_random_vectors():
    service = EmbeddingService()
    service.provider = "gemini"
    service._client = MagicMock()
    service._client.models.embed_content.side_effect = RuntimeError("service unavailable")

    with pytest.raises(ValueError, match="Gemini embedding failed: service unavailable"):
        service.embed_text("A sample study note")
