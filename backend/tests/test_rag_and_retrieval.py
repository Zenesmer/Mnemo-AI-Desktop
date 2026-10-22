import pytest
from unittest.mock import MagicMock, patch
from app.services.gemini_service import GeminiService
from app.services.embedding_service import embedding_service
from app.services.retrieval_service import RetrievalService

def test_grounded_answer_insufficient_evidence():
    service = GeminiService()
    # When context_chunks is empty, it must honestly state insufficient evidence without calling external API
    result = service.generate_grounded_answer(
        query="What is quantum entanglement?",
        context_chunks=[],
        mode="standard"
    )
    assert result["evidence_found"] is False
    assert "not contain sufficient evidence" in result["answer"].lower()
    assert result["cited_chunk_ids"] == []

def test_citation_validation_against_retrieved_chunks():
    service = GeminiService()
    service.api_key = "dummy_key"
    
    mock_response = MagicMock()
    mock_response.text = (
        "Supervised learning uses labeled training data.\n"
        'CITED_CHUNKS: ["doc_1_chunk_0", "doc_999_fake_chunk"]'
    )
    
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = mock_response
    service._client = mock_client

    context_chunks = [
        {
            "chroma_id": "doc_1_chunk_0",
            "text": "Supervised learning algorithms use labeled data.",
            "source_filename": "ml_lecture.pdf",
            "page_number": 3,
            "document_id": 1,
            "chunk_index": 0,
            "similarity_score": 0.85
        }
    ]

    result = service.generate_grounded_answer(
        query="What is supervised learning?",
        context_chunks=context_chunks
    )

    # doc_999_fake_chunk was not in context_chunks, so it must be filtered out!
    assert "doc_1_chunk_0" in result["cited_chunk_ids"]
    assert "doc_999_fake_chunk" not in result["cited_chunk_ids"]
    assert result["evidence_found"] is True


def test_uncited_response_does_not_invent_source_citations():
    service = GeminiService()
    service.api_key = "dummy_key"
    service._client = MagicMock()
    service._client.models.generate_content.return_value.text = "A response without source markers."
    context_chunks = [
        {
            "chroma_id": "doc_1_chunk_0",
            "text": "Relevant reference text.",
            "source_filename": "notes.pdf",
            "document_id": 1,
            "chunk_index": 0,
        }
    ]

    result = service.generate_grounded_answer(
        query="Explain the topic.",
        context_chunks=context_chunks,
    )

    assert result["cited_chunk_ids"] == []


def test_retrieval_reembeds_legacy_chunks_once(monkeypatch):
    service = RetrievalService()
    collection = MagicMock()
    collection.get.return_value = {
        "ids": ["doc_1_chunk_0"],
        "documents": ["Legacy indexed text."],
        "metadatas": [{"document_id": 1, "chunk_index": 0}],
    }
    vectors = [[0.1] * 768]
    embed_texts = MagicMock(return_value=vectors)
    monkeypatch.setattr("app.services.retrieval_service.embedding_service.embed_texts", embed_texts)

    service._reindex_legacy_embeddings(collection)
    service._reindex_legacy_embeddings(collection)

    embed_texts.assert_called_once_with(["Legacy indexed text."])
    collection.upsert.assert_called_once()
    saved_metadata = collection.upsert.call_args.kwargs["metadatas"][0]
    assert saved_metadata["embedding_version"] == service.EMBEDDING_VERSION
    assert saved_metadata["embedding_model"] == embedding_service.model
