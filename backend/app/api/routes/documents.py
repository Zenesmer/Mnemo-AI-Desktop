import os
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Document, DocumentChunk, Subject, Topic
from app.schemas.document import DocumentResponse, DocumentDetailResponse, DocumentChunkResponse
from app.services.document_service import DocumentService
from app.services.retrieval_service import retrieval_service
from app.core.config import settings

router = APIRouter(prefix="/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}

@router.get("", response_model=List[DocumentResponse])
def get_documents(
    subject_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Document)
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

@router.get("/{document_id}", response_model=DocumentDetailResponse)
def get_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    
    doc_res = DocumentDetailResponse.model_validate(doc)
    if doc.subject:
        doc_res.subject_name = doc.subject.name
    if doc.topic:
        doc_res.topic_name = doc.topic.name
    return doc_res

@router.get("/{document_id}/chunks", response_model=List[DocumentChunkResponse])
def get_document_chunks(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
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
    db: Session = Depends(get_db)
):
    # 1. Validate file extension
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file format '{ext}'. Allowed formats are: {', '.join(ALLOWED_EXTENSIONS)}"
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

    # 4. Safe file storage
    safe_filename = f"{uuid.uuid4().hex}_{os.path.basename(file.filename)}"
    stored_path = os.path.join(settings.UPLOAD_DIR, safe_filename)

    with open(stored_path, "wb") as f:
        f.write(content)

    # 5. Create initial document database record (status: processing)
    doc = Document(
        subject_id=subject_id,
        topic_id=topic_id,
        filename=safe_filename,
        original_name=file.filename,
        file_type=ext.lstrip("."),
        file_size=file_size,
        file_path=stored_path,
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
            chunks=chunks_data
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

@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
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
