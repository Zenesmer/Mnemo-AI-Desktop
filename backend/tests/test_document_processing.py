import os
import pytest
from app.services.document_service import DocumentService

def test_chunk_text_preserves_page_metadata():
    pages_data = [
        {"page": 1, "text": "This is page 1 introduction to artificial intelligence. " * 15, "section": "Intro"},
        {"page": 2, "text": "This is page 2 covering machine learning algorithms. " * 15, "section": "Algorithms"}
    ]
    chunks = DocumentService.chunk_text(pages_data, chunk_size=300, chunk_overlap=50)

    assert len(chunks) > 2
    # Ensure chunks from page 1 have page=1
    page1_chunks = [c for c in chunks if c["page"] == 1]
    assert len(page1_chunks) > 0
    assert page1_chunks[0]["section"] == "Intro"

    # Ensure chunks from page 2 have page=2
    page2_chunks = [c for c in chunks if c["page"] == 2]
    assert len(page2_chunks) > 0
    assert page2_chunks[0]["section"] == "Algorithms"

def test_chunk_text_small_input():
    pages_data = [{"page": 1, "text": "Short note.", "section": "Note"}]
    chunks = DocumentService.chunk_text(pages_data, chunk_size=800, chunk_overlap=150)
    assert len(chunks) == 1
    assert chunks[0]["text"] == "Short note."
    assert chunks[0]["page"] == 1

def test_chunk_text_keeps_overlapped_words_intact():
    words = [f"term{index:02d}" for index in range(20)]
    chunks = DocumentService.chunk_text(
        [{"page": 1, "text": " ".join(words), "section": "Terms"}],
        chunk_size=35,
        chunk_overlap=9,
    )

    assert len(chunks) > 1
    assert all(word in words for chunk in chunks for word in chunk["text"].split())

def test_chunk_text_rejects_invalid_overlap():
    with pytest.raises(ValueError, match="chunk_overlap must be"):
        DocumentService.chunk_text(
            [{"page": 1, "text": "Some text"}],
            chunk_size=10,
            chunk_overlap=10,
        )

def test_extract_text_docx_includes_section_headings(tmp_path):
    from docx import Document

    source = Document()
    source.add_heading("Important topic", level=1)
    source.add_paragraph("The topic details are included in the document.")
    docx_file = tmp_path / "headings.docx"
    source.save(docx_file)

    sections = DocumentService.extract_text_from_docx(str(docx_file))

    assert sections[0]["section"] == "Important topic"
    assert "Important topic" in sections[0]["text"]

def test_extract_text_txt(tmp_path):
    txt_file = tmp_path / "sample.txt"
    txt_file.write_text("Header Section\n\nThis is paragraph one about data structures.\n\nThis is paragraph two.", encoding="utf-8")
    
    pages = DocumentService.extract_text_from_txt(str(txt_file))
    assert len(pages) >= 1
    assert "data structures" in pages[0]["text"]

def test_extract_text_empty_txt_raises_error(tmp_path):
    empty_file = tmp_path / "empty.txt"
    empty_file.write_text("", encoding="utf-8")
    
    with pytest.raises(ValueError, match="TXT file is empty"):
        DocumentService.extract_text_from_txt(str(empty_file))
