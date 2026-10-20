import logging
import hashlib
import math
from typing import List
from app.core.config import settings

logger = logging.getLogger(__name__)

class EmbeddingService:
    EMBEDDING_DIMENSION = 768

    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        self.model = settings.EMBEDDING_MODEL
        self._client = None

    def _get_client(self):
        if not self._client and self.api_key and self.api_key.strip() not in ("", "your_gemini_api_key_here"):
            try:
                from google import genai
                self._client = genai.Client(api_key=self.api_key.strip())
                logger.info(f"Gemini embedding client initialized with model: {self.model}")
            except Exception as e:
                logger.error(f"Failed to initialize Gemini Client for embeddings: {e}")
                self._client = None
        return self._client

    def _generate_fallback_vector(
        self, text: str, dim: int = EMBEDDING_DIMENSION
    ) -> List[float]:
        """
        Generates a deterministic pseudo-random unit vector based on text hash.
        Used for local offline testing when GEMINI_API_KEY is not yet supplied.
        NOTE: These vectors have no semantic meaning — RAG will not work correctly.
        """
        vec = []
        for i in range(dim):
            h = hashlib.sha256(f"{text}_{i}".encode("utf-8")).hexdigest()
            val = (int(h[:8], 16) / 0xFFFFFFFF) * 2.0 - 1.0
            vec.append(val)
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [x / norm for x in vec]

    def embed_text(self, text: str) -> List[float]:
        """
        Generates an embedding vector for a single string using Gemini embedding API.
        Falls back to deterministic hash-based vector if API is unavailable.
        """
        client = self._get_client()
        if client:
            try:
                response = client.models.embed_content(
                    model=self.model,
                    contents=text,
                    config={"output_dimensionality": self.EMBEDDING_DIMENSION},
                )
                # Handle both response formats from different Gemini SDK versions
                if hasattr(response, "embeddings") and response.embeddings:
                    vector = list(response.embeddings[0].values)
                elif hasattr(response, "embedding") and response.embedding:
                    vector = list(response.embedding.values)
                else:
                    raise ValueError("Gemini returned an unexpected embedding response.")

                if len(vector) != self.EMBEDDING_DIMENSION:
                    raise ValueError(
                        f"Gemini returned an embedding with {len(vector)} dimensions; "
                        f"expected {self.EMBEDDING_DIMENSION}."
                    )
                return vector
            except ValueError:
                raise
            except Exception as e:
                logger.warning(f"Gemini API embed call failed ({e}). Using deterministic fallback vector.")

        logger.warning("Using hash-based fallback embeddings — RAG semantic search will not function correctly!")
        return self._generate_fallback_vector(text)

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Batch embed multiple texts.
        """
        return [self.embed_text(t) for t in texts]

embedding_service = EmbeddingService()
