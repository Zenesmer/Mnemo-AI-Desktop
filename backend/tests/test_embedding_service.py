from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.services.embedding_service import EmbeddingService


def test_gemini_embedding_uses_chroma_collection_dimension():
    service = EmbeddingService()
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
        config={"output_dimensionality": service.EMBEDDING_DIMENSION},
    )


def test_gemini_embedding_rejects_unexpected_dimension():
    service = EmbeddingService()
    service._client = MagicMock()
    service._client.models.embed_content.return_value = SimpleNamespace(
        embeddings=[SimpleNamespace(values=[0.1] * 3072)]
    )

    with pytest.raises(ValueError, match="3072 dimensions; expected 768"):
        service.embed_text("A sample study note")
