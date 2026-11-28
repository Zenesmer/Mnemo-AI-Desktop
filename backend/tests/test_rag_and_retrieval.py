import pytest
from unittest.mock import MagicMock, patch
from app.services.ai_content_service import AIContentService
from app.services.embedding_service import embedding_service
from app.services.retrieval_service import RetrievalService
from app.services.rag_service import RAGService

def test_grounded_answer_insufficient_evidence():
    service = AIContentService()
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
    service = AIContentService()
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

def test_grounded_answer_prompt_labels_powerpoint_citations_as_slides():
    service = AIContentService()
    service.api_key = "dummy_key"
    service._client = MagicMock()
    service._client.models.generate_content.return_value.text = (
        "The concept is described on the slide.\n"
        'CITED_CHUNKS: ["doc_1_chunk_0"]'
    )

    service.generate_grounded_answer(
        query="What is shown?",
        context_chunks=[{
            "chroma_id": "doc_1_chunk_0",
            "text": "Slide content.",
            "source_filename": "lecture.pptx",
            "source_type": "pptx",
            "page_number": 8,
        }],
    )

    prompt = service._client.models.generate_content.call_args.kwargs["contents"]
    assert "Source: lecture.pptx | Slide: 8" in prompt
    assert "Use Slide for PowerPoint sources" in prompt

def test_uncited_response_does_not_invent_source_citations():
    service = AIContentService()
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

def test_add_chunks_preserves_presentation_source_type(monkeypatch):
    service = RetrievalService()
    collection = MagicMock()
    monkeypatch.setattr(service, "_get_collection", lambda: collection)
    monkeypatch.setattr(
        "app.services.retrieval_service.embedding_service.embed_texts",
        lambda texts: [[0.1] * 768 for _ in texts],
    )

    service.add_chunks(
        document_id=42,
        subject_id=None,
        source_filename="lecture.pptx",
        source_type="pptx",
        owner_user_id=7,
        chunks=[{
            "chunk_index": 0,
            "text": "Slide text",
            "page": 8,
            "section": "Topic",
        }],
    )

    metadata = collection.upsert.call_args.kwargs["metadatas"][0]
    assert metadata["source_type"] == "pptx"
    assert metadata["page_number"] == 8
    assert metadata["section_title"] == "Topic"
    assert metadata["owner_user_id"] == 7
    assert metadata["embedding_provider"] == embedding_service.provider
    assert metadata["embedding_model"] == embedding_service.model



def test_query_uses_document_owner_and_subject_filters(monkeypatch):
    service = RetrievalService()
    collection = MagicMock()
    collection.count.return_value = 20
    collection.query.return_value = {
        "ids": [["doc_42_chunk_0"]],
        "documents": [["Document-specific evidence"]],
        "distances": [[0.12]],
        "metadatas": [[{
            "document_id": 42,
            "owner_user_id": 7,
            "subject_id": 3,
            "source_filename": "lecture.pdf",
            "chunk_index": 0,
            "page_number": 4,
        }]],
    }
    monkeypatch.setattr(service, "_get_collection", lambda: collection)
    monkeypatch.setattr(service, "_reindex_legacy_embeddings", lambda collection: None)
    monkeypatch.setattr(
        "app.services.retrieval_service.embedding_service.embed_text",
        lambda text: [0.1] * 768,
    )

    matches = service.query_similar_chunks(
        query="What evidence supports this?",
        subject_id=3,
        document_id=42,
        owner_user_id=7,
        top_k=5,
    )

    assert len(matches) == 1
    assert matches[0]["document_id"] == 42
    assert matches[0]["similarity_score"] == 0.88
    assert collection.query.call_args.kwargs["where"] == {
        "$and": [
            {"owner_user_id": 7},
            {"document_id": 42},
            {"source_type": {"$in": ["pdf", "docx", "pptx", "txt"]}},
        ]
    }


def test_query_rejects_empty_query_and_invalid_threshold(monkeypatch):
    service = RetrievalService()
    collection = MagicMock()
    collection.count.return_value = 1
    monkeypatch.setattr(service, "_get_collection", lambda: collection)
    monkeypatch.setattr(service, "_reindex_legacy_embeddings", lambda collection: None)

    with pytest.raises(ValueError, match="query cannot be empty"):
        service.query_similar_chunks(query="  ")

    with pytest.raises(ValueError, match="between 0 and 1"):
        service.query_similar_chunks(
            query="A valid retrieval query",
            similarity_threshold=1.5,
        )


def test_ollama_grounded_answer_validates_retrieved_citations(monkeypatch):
    service = RAGService()
    context_chunks = [{
        "chroma_id": "doc_42_chunk_3",
        "text": "Binary search divides a sorted search space into halves.",
        "source_filename": "algorithms.pdf",
        "source_type": "pdf",
        "document_id": 42,
        "chunk_index": 3,
        "page_number": 12,
    }]

    monkeypatch.setattr(
        "app.services.rag_service.settings.AI_PROVIDER",
        "ollama",
    )
    monkeypatch.setattr(
        "app.services.rag_service.ai_provider_service.generate",
        lambda *args, **kwargs: (
            '{"answer":"Binary search divides the sorted search space into halves.",'
            '"cited_chunk_ids":["doc_42_chunk_3","doc_999_fake"]}'
        ),
    )

    result = service._generate_grounded_answer(
        query="How does binary search work?",
        context_chunks=context_chunks,
        mode="standard",
    )

    assert result["evidence_found"] is True
    assert result["cited_chunk_ids"] == ["doc_42_chunk_3"]
    assert "divides" in result["answer"]


def test_ollama_answer_without_verified_citation_is_not_grounded(monkeypatch):
    service = RAGService()
    monkeypatch.setattr(
        "app.services.rag_service.settings.AI_PROVIDER",
        "ollama",
    )
    monkeypatch.setattr(
        "app.services.rag_service.ai_provider_service.generate",
        lambda *args, **kwargs: (
            '{"answer":"An unsupported explanation.",'
            '"cited_chunk_ids":["doc_999_fake"]}'
        ),
    )

    result = service._generate_grounded_answer(
        query="What is not in the notes?",
        context_chunks=[{
            "chroma_id": "doc_42_chunk_0",
            "text": "Only this source text is available.",
            "source_filename": "notes.txt",
            "document_id": 42,
            "chunk_index": 0,
            "page_number": 1,
        }],
        mode="standard",
    )

    assert result["evidence_found"] is False
    assert result["cited_chunk_ids"] == []
    assert "sufficient evidence" in result["answer"].lower()


def test_ollama_grounded_answer_empty_context_never_calls_provider(monkeypatch):
    service = RAGService()
    generate = MagicMock()
    monkeypatch.setattr(
        "app.services.rag_service.ai_provider_service.generate",
        generate,
    )

    result = service._generate_grounded_answer(
        query="What is quantum entanglement?",
        context_chunks=[],
        mode="standard",
    )

    assert result["evidence_found"] is False
    assert result["cited_chunk_ids"] == []
    generate.assert_not_called()
