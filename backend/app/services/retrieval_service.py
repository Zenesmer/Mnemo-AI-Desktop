import logging
from typing import List, Dict, Any, Optional
import chromadb
from app.core.config import settings
from app.services.embedding_service import embedding_service

logger = logging.getLogger(__name__)

class RetrievalService:
    def __init__(self):
        self.chroma_path = settings.CHROMA_PATH
        self._client = None
        self._collection = None

    def _get_collection(self):
        if self._collection is None:
            self._client = chromadb.PersistentClient(path=self.chroma_path)
            # Use cosine space for normalized embeddings
            self._collection = self._client.get_or_create_collection(
                name="mnemo_chunks",
                metadata={"hnsw:space": "cosine"}
            )
        return self._collection

    def add_chunks(
        self,
        document_id: int,
        subject_id: Optional[int],
        source_filename: str,
        chunks: List[Dict[str, Any]]
    ) -> List[str]:
        """
        Store chunks in ChromaDB with their embeddings and metadata.
        Returns the list of generated Chroma IDs.
        """
        if not chunks:
            return []

        collection = self._get_collection()

        ids = []
        documents = []
        metadatas = []

        for chunk in chunks:
            chroma_id = f"doc_{document_id}_chunk_{chunk['chunk_index']}"
            ids.append(chroma_id)
            documents.append(chunk["text"])
            
            meta = {
                "document_id": document_id,
                "chunk_index": chunk["chunk_index"],
                "page_number": chunk.get("page", 1),
                "section_title": chunk.get("section", "") or "",
                "source_filename": source_filename,
            }
            if subject_id is not None:
                meta["subject_id"] = subject_id
                
            metadatas.append(meta)

        # Generate embeddings
        embeddings = embedding_service.embed_texts(documents)

        # Add to Chroma
        collection.add(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas
        )

        logger.info(f"Successfully indexed {len(ids)} chunks into ChromaDB for document {document_id}")
        return ids

    def delete_document_chunks(self, document_id: int) -> None:
        """
        Remove all vector records for a deleted document.
        """
        try:
            collection = self._get_collection()
            collection.delete(where={"document_id": document_id})
            logger.info(f"Deleted vector chunks for document {document_id}")
        except Exception as e:
            logger.error(f"Error deleting chunks from Chroma for document {document_id}: {e}")

    def query_similar_chunks(
        self,
        query: str,
        subject_id: Optional[int] = None,
        document_id: Optional[int] = None,
        top_k: int = 5,
        similarity_threshold: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Perform semantic search against ChromaDB chunks.
        Filters by document_id or subject_id when provided.
        Returns a list of structured chunk matches with similarity score.
        """
        collection = self._get_collection()
        if collection.count() == 0:
            return []

        if similarity_threshold is None:
            similarity_threshold = settings.SIMILARITY_THRESHOLD

        # Build filter
        where_clause = None
        if document_id is not None:
            where_clause = {"document_id": document_id}
        elif subject_id is not None:
            where_clause = {"subject_id": subject_id}

        # Embed query
        query_vec = embedding_service.embed_text(query)

        results = collection.query(
            query_embeddings=[query_vec],
            n_results=min(top_k, max(1, collection.count())),
            where=where_clause
        )

        matches = []
        if not results or not results.get("ids") or not results["ids"][0]:
            return matches

        ids = results["ids"][0]
        distances = results["distances"][0] if "distances" in results and results["distances"] else [0.0] * len(ids)
        documents = results["documents"][0] if "documents" in results and results["documents"] else [""] * len(ids)
        metadatas = results["metadatas"][0] if "metadatas" in results and results["metadatas"] else [{}] * len(ids)

        for i, cid in enumerate(ids):
            dist = distances[i] if i < len(distances) else 1.0
            # Cosine distance: similarity = 1 - distance
            similarity = round(1.0 - dist, 4)

            # Skip matches below threshold
            if similarity < similarity_threshold:
                continue

            meta = metadatas[i] if i < len(metadatas) else {}
            matches.append({
                "chroma_id": cid,
                "similarity_score": similarity,
                "text": documents[i],
                "document_id": meta.get("document_id"),
                "source_filename": meta.get("source_filename", "Uploaded Document"),
                "page_number": meta.get("page_number", 1),
                "section_title": meta.get("section_title", ""),
                "chunk_index": meta.get("chunk_index", 0),
            })

        # Sort by similarity descending
        matches.sort(key=lambda x: x["similarity_score"], reverse=True)
        return matches

retrieval_service = RetrievalService()

