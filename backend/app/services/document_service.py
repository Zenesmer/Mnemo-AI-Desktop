import os
import re
import uuid
from typing import List, Dict, Any, Tuple
from pathlib import Path
from pypdf import PdfReader
import docx

class DocumentService:
    @staticmethod
    def extract_text_from_pdf(file_path: str) -> List[Dict[str, Any]]:
        """
        Extract text from PDF page by page.
        Returns a list of dicts: [{"page": 1, "text": "...", "section": None}]
        """
        pages_data = []
        try:
            reader = PdfReader(file_path)
            total_pages = len(reader.pages)
            if total_pages == 0:
                raise ValueError("PDF file contains no pages.")

            total_extracted_chars = 0
            for idx, page in enumerate(reader.pages):
                page_num = idx + 1
                text = page.extract_text() or ""
                # Normalize excessive blank lines and whitespace
                text = re.sub(r"\n{3,}", "\n\n", text).strip()
                total_extracted_chars += len(text)
                pages_data.append({
                    "page": page_num,
                    "text": text,
                    "section": f"Page {page_num}"
                })

            if total_extracted_chars < 30:
                raise ValueError(
                    "This PDF appears to be a scanned image or empty. "
                    "Text extraction extracted little to no readable text. "
                    "Optical Character Recognition (OCR) is required for scanned documents."
                )

            return pages_data
        except Exception as e:
            if "scanned" in str(e).lower() or "ocr" in str(e).lower():
                raise
            raise ValueError(f"Failed to extract text from PDF: {str(e)}")

    @staticmethod
    def extract_text_from_docx(file_path: str) -> List[Dict[str, Any]]:
        """
        Extract text from DOCX, tracking headings and paragraphs.
        """
        try:
            doc = docx.Document(file_path)
            sections_data = []
            current_section = "General"
            current_paragraphs = []
            
            for para in doc.paragraphs:
                text = para.text.strip()
                if not text:
                    continue
                
                # Check if paragraph is a heading
                if para.style and para.style.name and para.style.name.startswith("Heading"):
                    if current_paragraphs:
                        sections_data.append({
                            "page": len(sections_data) + 1,
                            "text": "\n\n".join(current_paragraphs),
                            "section": current_section
                        })
                        current_paragraphs = []
                    current_section = text
                    current_paragraphs.append(text)
                else:
                    current_paragraphs.append(text)

            if current_paragraphs:
                sections_data.append({
                    "page": len(sections_data) + 1,
                    "text": "\n\n".join(current_paragraphs),
                    "section": current_section
                })

            if not sections_data:
                raise ValueError("The Word document (.docx) does not contain any readable text.")

            return sections_data
        except Exception as e:
            raise ValueError(f"Failed to extract text from DOCX: {str(e)}")

    @staticmethod
    def extract_text_from_txt(file_path: str) -> List[Dict[str, Any]]:
        """
        Extract text from TXT with encoding fallback.
        """
        content = ""
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
        except UnicodeDecodeError:
            with open(file_path, "r", encoding="latin-1") as f:
                content = f.read()
        except Exception as e:
            raise ValueError(f"Failed to read TXT file: {str(e)}")

        content = content.strip()
        if not content:
            raise ValueError("The TXT file is empty.")

        # Split into pseudo-pages / chunks of ~2000 chars to maintain page-like metadata
        paragraphs = content.split("\n\n")
        pages_data = []
        current_chunk = []
        current_len = 0
        page_idx = 1

        for p in paragraphs:
            p = p.strip()
            if not p:
                continue
            current_chunk.append(p)
            current_len += len(p)
            if current_len >= 1800:
                pages_data.append({
                    "page": page_idx,
                    "text": "\n\n".join(current_chunk),
                    "section": f"Section {page_idx}"
                })
                current_chunk = []
                current_len = 0
                page_idx += 1

        if current_chunk:
            pages_data.append({
                "page": page_idx,
                "text": "\n\n".join(current_chunk),
                "section": f"Section {page_idx}"
            })

        return pages_data

    @classmethod
    def extract_text(cls, file_path: str, file_type: str) -> List[Dict[str, Any]]:
        file_type = file_type.lower().lstrip(".")
        if file_type == "pdf":
            return cls.extract_text_from_pdf(file_path)
        elif file_type in ["docx", "doc"]:
            return cls.extract_text_from_docx(file_path)
        elif file_type == "txt":
            return cls.extract_text_from_txt(file_path)
        else:
            raise ValueError(f"Unsupported file type: {file_type}. Supported types are PDF, DOCX, TXT.")

    @staticmethod
    def chunk_text(
        pages_data: List[Dict[str, Any]],
        chunk_size: int = 800,
        chunk_overlap: int = 150
    ) -> List[Dict[str, Any]]:
        """
        Splits extracted pages into overlapping chunks while preserving page numbers and section metadata.
        """
        if chunk_size <= 0:
            raise ValueError("chunk_size must be greater than zero.")
        if chunk_overlap < 0 or chunk_overlap >= chunk_size:
            raise ValueError("chunk_overlap must be between zero and chunk_size - 1.")

        chunks = []
        chunk_index = 0

        for page_data in pages_data:
            text = page_data["text"]
            page_num = page_data.get("page", 1)
            section = page_data.get("section", "")

            if not text:
                continue

            # If text is smaller than chunk_size, keep as a single chunk
            if len(text) <= chunk_size:
                chunks.append({
                    "chunk_index": chunk_index,
                    "text": text,
                    "page": page_num,
                    "section": section,
                    "char_count": len(text)
                })
                chunk_index += 1
                continue

            # Split by sentences or paragraph breaks to avoid cutting mid-word
            start = 0
            while start < len(text):
                end = min(start + chunk_size, len(text))
                
                # If we're not at the very end of the text, try to find a natural break
                if end < len(text):
                    # Look backwards for a sentence period or newline
                    break_point = max(
                        text.rfind(". ", start, end),
                        text.rfind("\n", start, end),
                        text.rfind("? ", start, end),
                        text.rfind("! ", start, end)
                    )
                    if break_point != -1 and break_point > start + (chunk_size // 2):
                        end = break_point + 1
                    else:
                        # Fallback to nearest whitespace
                        space_break = text.rfind(" ", start, end)
                        if space_break != -1 and space_break > start + (chunk_size // 2):
                            end = space_break

                chunk_str = text[start:end].strip()
                if chunk_str:
                    chunks.append({
                        "chunk_index": chunk_index,
                        "text": chunk_str,
                        "page": page_num,
                        "section": section,
                        "char_count": len(chunk_str)
                    })
                    chunk_index += 1

                if end >= len(text):
                    break
                
                next_start = max(start + 1, end - chunk_overlap)
                while (
                    next_start < end
                    and next_start > 0
                    and not text[next_start - 1].isspace()
                    and not text[next_start].isspace()
                ):
                    next_start += 1
                while next_start < end and text[next_start].isspace():
                    next_start += 1
                start = next_start

        return chunks
