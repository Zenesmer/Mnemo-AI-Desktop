from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import FlashcardDeck, Flashcard, Document, DocumentChunk
from app.schemas.flashcard import (
    FlashcardGenerateRequest, FlashcardResponse, FlashcardDeckResponse, FlashcardReviewUpdate
)
from app.services.gemini_service import gemini_service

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
        chunks = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == payload.document_id
        ).order_by(DocumentChunk.chunk_index.asc()).all()
        if not chunks:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected document has no extracted text.")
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

    # 2. Call Gemini
    try:
        raw_cards = gemini_service.generate_flashcards(text=text_corpus, count=payload.count)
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

