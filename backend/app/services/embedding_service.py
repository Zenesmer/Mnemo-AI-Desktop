import logging
from typing import List
from app.core.config import settings

logger = logging.getLogger(__name__)

class EmbeddingService:
    EMBEDDING_DIMENSION = 768
    MAX_BATCH_SIZE = 100

    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        self.model = settings.EMBEDDING_MODEL
        self._client = None

    def _get_client(self):
        if not self.api_key or self.api_key.strip() in ("", "your_gemini_api_key_here"):
            raise ValueError(
                "GEMINI_API_KEY is not configured. Add a valid key to backend/.env to index or search study materials."
            )

        if not self._client:
            try:
                from google import genai
                self._client = genai.Client(api_key=self.api_key.strip())
                logger.info(f"Gemini embedding client initialized with model: {self.model}")
            except Exception as exc:
                logger.exception("Failed to initialize Gemini Client for embeddings.")
                raise ValueError(f"Gemini embedding client initialization failed: {exc}") from exc
        return self._client

    def embed_text(self, text: str) -> List[float]:
        """
        Generates a semantic embedding vector for one string using Gemini.
        """
        vectors = self.embed_texts([text])
        return vectors[0]

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Batch embed texts to avoid one API request per indexed chunk.
        """
        if not texts:
            return []

        client = self._get_client()
        vectors = []
        for start in range(0, len(texts), self.MAX_BATCH_SIZE):
            batch = texts[start:start + self.MAX_BATCH_SIZE]
            try:
                response = client.models.embed_content(
                    model=self.model,
                    contents=batch[0] if len(batch) == 1 else batch,
                    config={
                        "output_dimensionality": self.EMBEDDING_DIMENSION,
                        "task_type": "SEMANTIC_SIMILARITY",
                    },
                )
            except Exception as exc:
                logger.exception("Gemini API embedding request failed.")
                raise ValueError(f"Gemini embedding failed: {exc}") from exc

            embeddings = getattr(response, "embeddings", None)
            if not embeddings and len(batch) == 1:
                embedding = getattr(response, "embedding", None)
                embeddings = [embedding] if embedding else None
            if not embeddings or len(embeddings) != len(batch):
                actual_count = len(embeddings) if embeddings else 0
                raise ValueError(
                    f"Gemini returned {actual_count} embeddings for {len(batch)} input texts."
                )

            for embedding in embeddings:
                values = getattr(embedding, "values", None)
                if values is None and isinstance(embedding, dict):
                    values = embedding.get("values")
                if values is None:
                    raise ValueError("Gemini returned an embedding without vector values.")

                vector = [float(value) for value in values]
                if len(vector) != self.EMBEDDING_DIMENSION:
                    raise ValueError(
                        f"Gemini returned an embedding with {len(vector)} dimensions; "
                        f"expected {self.EMBEDDING_DIMENSION}."
                    )
                vectors.append(vector)

        return vectors

embedding_service = EmbeddingService()
