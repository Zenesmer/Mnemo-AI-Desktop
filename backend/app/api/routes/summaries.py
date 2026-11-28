from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Summary, Document, DocumentChunk
from app.schemas.summary import SummaryGenerateRequest, SummaryResponse
from app.services.ai_content_service import ai_content_service

router = APIRouter(prefix="/summaries", tags=["AI Summaries"])

@router.get("", response_model=List[SummaryResponse])
def get_summaries(document_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(Summary)
    if document_id:
        query = query.filter(Summary.document_id == document_id)
    summaries = query.order_by(Summary.created_at.desc()).all()

    results = []
    for s in summaries:
        res = SummaryResponse.model_validate(s)
        if s.document:
            res.document_name = s.document.original_name
        results.append(res)
    return results

@router.post("/generate", response_model=SummaryResponse, status_code=status.HTTP_201_CREATED)
def generate_summary(payload: SummaryGenerateRequest, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == payload.document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    
    # Collect extracted text from chunks
    chunks = db.query(DocumentChunk).filter(
        DocumentChunk.document_id == payload.document_id
    ).order_by(DocumentChunk.chunk_index.asc()).all()
    
    if not chunks:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This document has no extracted text to summarize."
        )

    full_text = "\n\n".join(c.text_content for c in chunks)

    try:
        content = ai_content_service.generate_summary(
            text=full_text,
            summary_type=payload.summary_type
        )
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    type_titles = {
        "short": f"Short Summary: {doc.original_name}",
        "detailed": f"Detailed Summary: {doc.original_name}",
        "key_concepts": f"Key Concepts: {doc.original_name}",
        "revision_notes": f"Revision Notes: {doc.original_name}",
    }
    title = type_titles.get(payload.summary_type, f"Summary: {doc.original_name}")

    summary_record = Summary(
        document_id=doc.id,
        title=title,
        summary_type=payload.summary_type,
        content=content
    )
    db.add(summary_record)
    db.commit()
    db.refresh(summary_record)

    res = SummaryResponse.model_validate(summary_record)
    res.document_name = doc.original_name
    return res

@router.delete("/{summary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_summary(summary_id: int, db: Session = Depends(get_db)):
    summary = db.query(Summary).filter(Summary.id == summary_id).first()
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Summary not found")
    db.delete(summary)
    db.commit()
    return None

