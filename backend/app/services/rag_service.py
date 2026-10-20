import logging
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from app.db.models import Conversation, Message, Document
from app.services.retrieval_service import retrieval_service
from app.services.gemini_service import gemini_service
from app.core.config import settings

logger = logging.getLogger(__name__)

class RAGService:
    def process_chat_message(
        self,
        db: Session,
        message_text: str,
        conversation_id: Optional[int] = None,
        subject_id: Optional[int] = None,
        document_id: Optional[int] = None,
        mode: str = "standard"
    ) -> Dict[str, Any]:
        """
        Executes the complete Retrieval-Augmented Generation (RAG) pipeline:
        1. Ensure or create conversation.
        2. Persist user message.
        3. Semantic retrieval from ChromaDB.
        4. Grounded answer generation via Gemini.
        5. Source citation validation.
        6. Persist assistant message with verified sources.
        """
        # 1. Get or create conversation
        if conversation_id:
            conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
            if not conversation:
                conversation = Conversation(
                    title=message_text[:40] + ("..." if len(message_text) > 40 else ""),
                    subject_id=subject_id,
                    document_id=document_id
                )
                db.add(conversation)
                db.commit()
                db.refresh(conversation)
        else:
            conversation = Conversation(
                title=message_text[:40] + ("..." if len(message_text) > 40 else ""),
                subject_id=subject_id,
                document_id=document_id
            )
            db.add(conversation)
            db.commit()
            db.refresh(conversation)

        # 2. Persist user message
        user_msg = Message(
            conversation_id=conversation.id,
            role="user",
            content=message_text,
            sources=None
        )
        db.add(user_msg)
        db.commit()

        # 3. Retrieve relevant chunks
        matched_chunks = retrieval_service.query_similar_chunks(
            query=message_text,
            subject_id=subject_id or conversation.subject_id,
            document_id=document_id or conversation.document_id,
            top_k=settings.TOP_K_RETRIEVAL
        )

        # 4. Generate grounded answer
        grounded_result = gemini_service.generate_grounded_answer(
            query=message_text,
            context_chunks=matched_chunks,
            mode=mode
        )

        answer_text = grounded_result["answer"]
        cited_ids = set(grounded_result.get("cited_chunk_ids", []))
        evidence_found = grounded_result.get("evidence_found", False)

        # 5. Format validated source citations
        citations = []
        chunk_map = {c["chroma_id"]: c for c in matched_chunks}
        for cid in cited_ids:
            if cid in chunk_map:
                c = chunk_map[cid]
                citations.append({
                    "document_id": c["document_id"],
                    "document_name": c["source_filename"],
                    "chunk_id": c["chunk_index"],
                    "page_number": c.get("page_number", 1),
                    "section_title": c.get("section_title", ""),
                    "excerpt": c["text"][:250] + ("..." if len(c["text"]) > 250 else ""),
                    "similarity_score": c.get("similarity_score", 0.0)
                })

        # 6. Persist assistant message
        assistant_msg = Message(
            conversation_id=conversation.id,
            role="assistant",
            content=answer_text,
            sources=citations
        )
        db.add(assistant_msg)
        db.commit()
        db.refresh(assistant_msg)

        return {
            "conversation_id": conversation.id,
            "message": assistant_msg,
            "grounded": evidence_found and len(citations) > 0,
            "evidence_found": evidence_found
        }

rag_service = RAGService()

