from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import FlashcardDeck, Flashcard, Document, DocumentChunk, Topic
from app.schemas.flashcard import (
    FlashcardGenerateRequest, FlashcardResponse, FlashcardDeckResponse, FlashcardReviewUpdate
)
from app.services.ai_content_service import ai_content_service

router = APIRouter(prefix="/flashcards", tags=["Flashcards"])

@router.get("/decks", response_model=List[FlashcardDeckResponse])
def get_decks(subject_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(FlashcardDeck)
    if subject_id:
        query = query.filter(FlashcardDeck.subject_id == subject_id)
    decks = query.order_by(FlashcardDeck.created_at.desc()).all()

    results = []
    for d in decks:
        res = FlashcardDeckResponse.model_validate(d)
        res.card_count = len(d.cards)
        res.known_count = sum(1 for c in d.cards if c.review_status == "known")
        results.append(res)
    return results

@router.get("/decks/{deck_id}/cards", response_model=List[FlashcardResponse])
def get_deck_cards(deck_id: int, db: Session = Depends(get_db)):
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flashcard deck not found")
    cards = db.query(Flashcard).filter(Flashcard.deck_id == deck_id).all()
    return cards

@router.post("/generate", response_model=FlashcardDeckResponse, status_code=status.HTTP_201_CREATED)
def generate_flashcard_deck(payload: FlashcardGenerateRequest, db: Session = Depends(get_db)):
    # 1. Fetch text material
    text_corpus = ""
    if payload.document_id:
        document = db.query(Document).filter(Document.id == payload.document_id).first()
        if not document:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected document not found.")
        if payload.subject_id is not None and document.subject_id != payload.subject_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected document does not belong to that subject.")
        if payload.topic_id is not None and document.topic_id != payload.topic_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected document does not belong to that topic.")
        payload.subject_id = document.subject_id
        payload.topic_id = document.topic_id
        chunks = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == payload.document_id
        ).order_by(DocumentChunk.chunk_index.asc()).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected document has no extracted text.")
        text_corpus = "\n\n".join(c.text_content for c in chunks)
    elif payload.topic_id:
        topic = db.query(Topic).filter(Topic.id == payload.topic_id).first()
        if not topic:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected topic not found.")
        if payload.subject_id is not None and topic.subject_id != payload.subject_id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected topic does not belong to that subject.")
        payload.subject_id = topic.subject_id
        docs = db.query(Document).filter(Document.topic_id == topic.id).all()
        doc_ids = [d.id for d in docs]
        chunks = db.query(DocumentChunk).filter(DocumentChunk.document_id.in_(doc_ids)).limit(20).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected topic has no documents.")
        text_corpus = "\n\n".join(c.text_content for c in chunks)
    elif payload.subject_id:
        docs = db.query(Document).filter(Document.subject_id == payload.subject_id).all()
        doc_ids = [d.id for d in docs]
        chunks = db.query(DocumentChunk).filter(DocumentChunk.document_id.in_(doc_ids)).limit(20).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected subject has no documents.")
        text_corpus = "\n\n".join(c.text_content for c in chunks)
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please select a document or subject.")

    # 2. Generate flashcards via active AI provider
    try:
        raw_cards = ai_content_service.generate_flashcards(text=text_corpus, count=payload.count)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

    if not raw_cards:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Failed to generate flashcards from the provided material."
        )

    # 3. Create Deck in DB
    deck = FlashcardDeck(
        title=payload.title,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        document_id=payload.document_id
    )
    db.add(deck)
    db.commit()
    db.refresh(deck)

    # 4. Create Flashcard items
    created_cards = []
    for c in raw_cards:
        card = Flashcard(
            deck_id=deck.id,
            front=c.get("front", "").strip(),
            back=c.get("back", "").strip(),
            source_reference=c.get("source", "").strip() or None,
            review_status="new"
        )
        db.add(card)
        created_cards.append(card)

    db.commit()
    db.refresh(deck)

    res = FlashcardDeckResponse.model_validate(deck)
    res.card_count = len(created_cards)
    res.known_count = 0
    return res

@router.put("/cards/{card_id}/review", response_model=FlashcardResponse)
def update_card_review(card_id: int, payload: FlashcardReviewUpdate, db: Session = Depends(get_db)):
    card = db.query(Flashcard).filter(Flashcard.id == card_id).first()
    if not card:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flashcard not found")
    
    card.review_status = payload.status
    db.commit()
    db.refresh(card)
    return card

@router.delete("/decks/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deck(deck_id: int, db: Session = Depends(get_db)):
    deck = db.query(FlashcardDeck).filter(FlashcardDeck.id == deck_id).first()
    if not deck:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deck not found")
    db.delete(deck)
    db.commit()
    return None
