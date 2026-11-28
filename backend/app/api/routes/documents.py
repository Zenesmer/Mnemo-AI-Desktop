import os
import uuid
import logging
import hashlib
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from app.core.auth import get_current_user
from app.db.database import get_db
from app.db.models import Document, DocumentChunk, Subject, Topic
from app.schemas.document import DocumentResponse, DocumentDetailResponse, DocumentChunkResponse
from app.services.document_service import DocumentService
from app.services.retrieval_service import retrieval_service
from app.core.config import settings

router = APIRouter(prefix="/documents", tags=["Documents"])
logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".pptx", ".txt"}
ALLOWED_MIME_TYPES = {
    ".pdf": {"application/pdf"},
    ".docx": {"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},
    ".pptx": {
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "application/zip",
        "application/x-zip-compressed",
    },
    ".txt": {"text/plain"},
}
GENERIC_MIME_TYPES = {"application/octet-stream", "binary/octet-stream"}


def content_sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def document_content_hash(document: Document) -> Optional[str]:
    if not isinstance(document.source_metadata, dict):
        return None
    return document.source_metadata.get("content_sha256")

@router.get("", response_model=List[DocumentResponse])
def get_documents(
    subject_id: Optional[int] = None,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    query = db.query(Document).filter(Document.owner_user_id == user["id"])
    query = query.filter(Document.file_type.in_(["pdf", "docx", "pptx", "txt"]))
    if subject_id:
        query = query.filter(Document.subject_id == subject_id)
    docs = query.order_by(Document.created_at.desc()).all()

    results = []
    for d in docs:
        d_res = DocumentResponse.model_validate(d)
        if d.subject:
            d_res.subject_name = d.subject.name
        if d.topic:
            d_res.topic_name = d.topic.name
        results.append(d_res)
    return results

    response = DocumentResponse.model_validate(doc)
    if doc.subject:
        response.subject_name = doc.subject.name
    if doc.topic:
        response.topic_name = doc.topic.name
    return response

@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_user_id == user["id"],
    ).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    
    doc_res = DocumentDetailResponse.model_validate(doc)
    if doc.subject:
        doc_res.subject_name = doc.subject.name
    if doc.topic:
        doc_res.topic_name = doc.topic.name
    return doc_res

@router.get("/{document_id}/chunks", response_model=List[DocumentChunkResponse])
def get_document_chunks(
    document_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_user_id == user["id"],
    ).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    
    chunks = db.query(DocumentChunk).filter(
        DocumentChunk.document_id == document_id
    ).order_by(DocumentChunk.chunk_index.asc()).all()
    return chunks

@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    subject_id: Optional[int] = Form(None),
    topic_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    # 1. Validate file extension
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats are: {', '.join(ALLOWED_EXTENSIONS)}"
        )
    content_type = (file.content_type or "").split(";", 1)[0].strip().lower()
    if content_type and content_type not in ALLOWED_MIME_TYPES[ext] | GENERIC_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{content_type}' for '{ext}' files."
        )

    # 2. Validate that the selected topic belongs to the selected subject.
    topic = None
    if topic_id is not None:
        topic = db.query(Topic).filter(Topic.id == topic_id).first()
        if not topic:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Specified topic not found.")
        if subject_id is not None and topic.subject_id != subject_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The selected topic does not belong to the selected subject."
            )
        subject_id = topic.subject_id

    if subject_id is not None:
        subject = db.query(Subject).filter(Subject.id == subject_id).first()
        if not subject:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Specified subject not found.")

    # 3. Read content and validate size (< 25MB)
    content = await file.read()
    file_size = len(content)
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if file_size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB."
        )
    if file_size == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

    content_hash = content_sha256(content)
    existing_documents = db.query(Document).filter(
        Document.owner_user_id == user["id"],
        Document.file_type == ext.lstrip("."),
    ).all()
    duplicate = next(
        (
            document
            for document in existing_documents
            if document_content_hash(document) == content_hash
        ),
        None,
    )
    if duplicate:
        if duplicate.status == "processing":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This document is already being processed.",
            )
        if duplicate.status == "ready":
            response = DocumentResponse.model_validate(duplicate)
            if duplicate.subject:
                response.subject_name = duplicate.subject.name
            if duplicate.topic:
                response.topic_name = duplicate.topic.name
            return response

    # 4. Safe file storage
    safe_filename = f"{uuid.uuid4().hex}_{os.path.basename(file.filename)}"
    stored_path = os.path.join(settings.UPLOAD_DIR, safe_filename)

    with open(stored_path, "wb") as f:
        f.write(content)

    # 5. Create initial document database record (status: processing)
    doc = Document(
        owner_user_id=user["id"],
        subject_id=subject_id,
        topic_id=topic_id,
        filename=safe_filename,
        original_name=file.filename,
        file_type=ext.lstrip("."),
        file_size=file_size,
        file_path=stored_path,
        source_metadata={
            "content_sha256": content_hash,
            "chunk_size": settings.CHUNK_SIZE,
            "chunk_overlap": settings.CHUNK_OVERLAP,
            "embedding_provider": settings.AI_PROVIDER,
            "embedding_model": (
                settings.OLLAMA_EMBEDDING_MODEL
                if settings.AI_PROVIDER.strip().lower() == "ollama"
                else settings.EMBEDDING_MODEL
            ),
        },
        status="processing"
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 6. Extract, Chunk, Embed and Store Vectors
    try:
        pages_data = DocumentService.extract_text(stored_path, ext)
        chunks_data = DocumentService.chunk_text(
            pages_data,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP
        )

        if not chunks_data:
            raise ValueError("No readable text chunks could be generated from this document.")

        # Index vectors into Chroma
        chroma_ids = retrieval_service.add_chunks(
            document_id=doc.id,
            subject_id=subject_id,
            source_filename=doc.original_name,
            chunks=chunks_data,
            source_type=ext.lstrip("."),
            owner_user_id=user["id"],
        )

        # Store chunks in PostgreSQL
        for c in chunks_data:
            c_record = DocumentChunk(
                document_id=doc.id,
                chunk_index=c["chunk_index"],
                text_content=c["text"],
                page_number=c.get("page", 1),
                section_title=c.get("section", ""),
                char_count=c["char_count"],
                chroma_id=f"doc_{doc.id}_chunk_{c['chunk_index']}"
            )
            db.add(c_record)

        # Mark document ready
        doc.status = "ready"
        doc.total_pages = len(pages_data)
        doc.total_chunks = len(chunks_data)
        doc.error_message = None
        db.commit()
        db.refresh(doc)

    except Exception as e:
        db.rollback()
        doc.status = "failed"
        doc.error_message = str(e)
        db.commit()
        db.refresh(doc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Document processing failed: {str(e)}"
        )

    res = DocumentResponse.model_validate(doc)
    if doc.subject:
        res.subject_name = doc.subject.name
    return res

@router.put("/{document_id}/content", response_model=DocumentResponse)
async def update_document_content(
    document_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_user_id == user["id"],
    ).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext.lstrip(".") != doc.file_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Replacement format must remain '{doc.file_type}'.",
        )
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats are: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    content_type = (file.content_type or "").split(";", 1)[0].strip().lower()
    if content_type and content_type not in ALLOWED_MIME_TYPES[ext] | GENERIC_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{content_type}' for '{ext}' files.",
        )

    content = await file.read()
    file_size = len(content)
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if file_size == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if file_size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB.",
        )

    content_hash = content_sha256(content)
    existing_hash = document_content_hash(doc)
    if content_hash == existing_hash:
        return reindex_document(document_id=document_id, db=db, user=user)

    old_content = None
    if os.path.exists(doc.file_path):
        with open(doc.file_path, "rb") as old_file:
            old_content = old_file.read()

    update_path = f"{doc.file_path}.update"
    try:
        with open(update_path, "wb") as update_file:
            update_file.write(content)

        pages_data = DocumentService.extract_text(update_path, ext)
        chunks_data = DocumentService.chunk_text(
            pages_data,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
        )
        if not chunks_data:
            raise ValueError("No readable text chunks could be generated from this document.")

        os.replace(update_path, doc.file_path)

        retrieval_service.delete_document_chunks(doc.id)
        db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()

        retrieval_service.add_chunks(
            document_id=doc.id,
            subject_id=doc.subject_id,
            source_filename=file.filename,
            chunks=chunks_data,
            source_type=doc.file_type,
            owner_user_id=user["id"],
        )

        for chunk in chunks_data:
            db.add(DocumentChunk(
                document_id=doc.id,
                chunk_index=chunk["chunk_index"],
                text_content=chunk["text"],
                page_number=chunk.get("page", 1),
                section_title=chunk.get("section", ""),
                char_count=chunk["char_count"],
                chroma_id=f"doc_{doc.id}_chunk_{chunk['chunk_index']}",
            ))

        doc.original_name = file.filename
        doc.file_size = file_size
        doc.status = "ready"
        doc.error_message = None
        doc.total_pages = len(pages_data)
        doc.total_chunks = len(chunks_data)
        source_metadata = dict(doc.source_metadata or {})
        source_metadata.update({
            "content_sha256": content_hash,
            "chunk_size": settings.CHUNK_SIZE,
            "chunk_overlap": settings.CHUNK_OVERLAP,
            "embedding_provider": settings.AI_PROVIDER,
            "embedding_model": (
                settings.OLLAMA_EMBEDDING_MODEL
                if settings.AI_PROVIDER.strip().lower() == "ollama"
                else settings.EMBEDDING_MODEL
            ),
        })
        doc.source_metadata = source_metadata
        db.commit()
        db.refresh(doc)
    except Exception as exc:
        if os.path.exists(update_path):
            os.remove(update_path)
        if old_content is not None:
            with open(doc.file_path, "wb") as old_file:
                old_file.write(old_content)
        db.rollback()
        doc.status = "failed"
        doc.error_message = str(exc)
        db.commit()
        logger.exception("Document content update failed for document %s", doc.id)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Document update failed: {exc}",
        ) from exc

    response = DocumentResponse.model_validate(doc)
    if doc.subject:
        response.subject_name = doc.subject.name
    if doc.topic:
        response.topic_name = doc.topic.name
    return response

@router.post("/{document_id}/reindex", response_model=DocumentResponse)
def reindex_document(
    document_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_user_id == user["id"],
    ).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    retrieval_service.delete_document_chunks(doc.id)
    db.query(DocumentChunk).filter(DocumentChunk.document_id == doc.id).delete()
    doc.status = "processing"
    doc.error_message = None
    doc.total_chunks = 0
    db.commit()
    db.refresh(doc)

    try:
        if doc.file_type not in {"pdf", "docx", "pptx", "txt"}:
            raise ValueError("Unsupported document source type.")
        if not os.path.exists(doc.file_path):
            raise ValueError("The stored document file is missing.")

        with open(doc.file_path, "rb") as source_file:
            content_hash = content_sha256(source_file.read())

        pages_data = DocumentService.extract_text(
            doc.file_path,
            f".{doc.file_type}",
        )
        chunks_data = DocumentService.chunk_text(
            pages_data,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
        )
        source_filename = doc.original_name
        source_type = doc.file_type
        retrieval_chunks = chunks_data

        source_metadata = dict(doc.source_metadata or {})
        source_metadata.update({
            "content_sha256": content_hash,
            "chunk_size": settings.CHUNK_SIZE,
            "chunk_overlap": settings.CHUNK_OVERLAP,
            "embedding_provider": settings.AI_PROVIDER,
            "embedding_model": (
                settings.OLLAMA_EMBEDDING_MODEL
                if settings.AI_PROVIDER.strip().lower() == "ollama"
                else settings.EMBEDDING_MODEL
            ),
        })
        doc.source_metadata = source_metadata
        doc.total_pages = len(pages_data)

        if not chunks_data:
            raise ValueError("No readable text chunks could be generated from this document.")

        retrieval_service.add_chunks(
            document_id=doc.id,
            subject_id=doc.subject_id,
            source_filename=source_filename,
            chunks=retrieval_chunks,
            source_type=source_type,
            owner_user_id=user["id"],
        )

        for chunk in chunks_data:
            db.add(DocumentChunk(
                document_id=doc.id,
                chunk_index=chunk["chunk_index"],
                text_content=chunk["text"],
                page_number=chunk.get("page", 1),
                section_title=chunk.get("section", ""),
                char_count=chunk["char_count"],
                chroma_id=f"doc_{doc.id}_chunk_{chunk['chunk_index']}",
            ))

        doc.status = "ready"
        doc.total_chunks = len(chunks_data)
        doc.error_message = None
        db.commit()
        db.refresh(doc)
    except ValueError as exc:
        db.rollback()
        retrieval_service.delete_document_chunks(doc.id)
        doc.status = "failed"
        doc.error_message = str(exc)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Document re-indexing failed: {exc}",
        ) from exc
    except Exception:
        db.rollback()
        retrieval_service.delete_document_chunks(doc.id)
        doc.status = "failed"
        doc.error_message = "Document re-indexing failed unexpectedly."
        db.commit()
        logger.exception("Unexpected document re-indexing failure for document %s", doc.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document re-indexing failed unexpectedly. Please retry.",
        )

    response = DocumentResponse.model_validate(doc)
    if doc.subject:
        response.subject_name = doc.subject.name
    if doc.topic:
        response.topic_name = doc.topic.name
    return response

@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    doc = db.query(Document).filter(
        Document.id == document_id,
        Document.owner_user_id == user["id"],
    ).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    # 1. Remove vectors from Chroma
    retrieval_service.delete_document_chunks(document_id)

    # 2. Remove physical file from disk
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception:
            pass

    # 3. Remove from database (cascades chunks, summaries, highlights)
    db.delete(doc)
    db.commit()
    return None
