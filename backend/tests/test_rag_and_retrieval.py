import pytest
from unittest.mock import MagicMock, patch
from app.services.gemini_service import GeminiService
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

