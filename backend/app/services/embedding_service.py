import logging
import json
import urllib.error
import urllib.request
from typing import List
from app.core.config import settings

logger = logging.getLogger(__name__)

class EmbeddingService:
    EMBEDDING_DIMENSION = 768
    MAX_BATCH_SIZE = 100

    def __init__(self):
        self.api_key = settings.GEMINI_API_KEY
        self._provider_override = None
        self.ollama_model = settings.OLLAMA_EMBEDDING_MODEL
        self.ollama_url = settings.OLLAMA_BASE_URL.rstrip("/")
        self.ollama_timeout = settings.OLLAMA_TIMEOUT_SECONDS
        self._client = None

    @property
    def provider(self) -> str:
        if self._provider_override is not None:
            return self._provider_override
        return settings.AI_PROVIDER.strip().lower()

    @provider.setter
    def provider(self, value: str) -> None:
        self._provider_override = value.strip().lower() if value else None

    @property
    def model(self) -> str:
        return (
            self.ollama_model
            if self.provider == "ollama"
            else settings.EMBEDDING_MODEL
        )

    def check_availability(self):
        if self.provider == "ollama":
            try:
                request = urllib.request.Request(
                    f"{self.ollama_url}/api/tags",
                    headers={"Accept": "application/json"},
                    method="GET",
                )
                with urllib.request.urlopen(request, timeout=self.ollama_timeout) as response:
                    payload = json.loads(response.read().decode("utf-8"))
            except (urllib.error.URLError, TimeoutError) as exc:
                return {
                    "provider": "ollama",
                    "available": False,
                    "model_installed": False,
                    "model": self.ollama_model,
                    "message": "Cannot connect to Ollama.",
                    "error": str(exc),
                }

            names = {
                str(model.get("name", ""))
                for model in payload.get("models", [])
                if isinstance(model, dict)
            }
            installed = self.ollama_model in names or any(
                name.split(":")[0] == self.ollama_model.split(":")[0]
                for name in names
            )
            return {
                "provider": "ollama",
                "available": True,
                "model_installed": installed,
                "model": self.ollama_model,
                "message": (
                    f"Ollama embedding model '{self.ollama_model}' is ready."
                    if installed
                    else f"Ollama embedding model '{self.ollama_model}' is not installed."
                ),
            }

        return {
            "provider": "gemini",
            "available": bool(
                self.api_key
                and self.api_key.strip()
                and self.api_key.strip() != "your_gemini_api_key_here"
            ),
            "model_installed": bool(
                self.api_key
                and self.api_key.strip()
                and self.api_key.strip() != "your_gemini_api_key_here"
            ),
            "model": self.model,
            "message": (
                f"Gemini embedding model '{self.model}' is configured."
                if self.api_key and self.api_key.strip() not in ("", "your_gemini_api_key_here")
                else "Gemini embedding model is not configured."
            ),
        }

    def _get_client(self):
        if self._client:
            return self._client

        if not self.api_key or self.api_key.strip() in ("", "your_gemini_api_key_here"):
            raise ValueError(
                "GEMINI_API_KEY is not configured. Add a valid key to backend/.env to index or search study materials."
            )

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
        Generates a semantic embedding vector for one string.
        """
        vectors = self.embed_texts([text])
        return vectors[0]

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """
        Batch embed texts to avoid one API request per indexed chunk.
        """
        if not texts:
            return []

        if self.provider == "ollama":
            return self._embed_texts_ollama(texts)
        if self.provider == "gemini":
            return self._embed_texts_gemini(texts)
        raise ValueError(
            f"Unknown AI_PROVIDER '{self.provider}'. Use 'ollama' or 'gemini'."
        )

    def _embed_texts_ollama(self, texts: List[str]) -> List[List[float]]:
        availability = self.check_availability()
        if not availability["available"]:
            raise ValueError(availability["message"])
        if not availability["model_installed"]:
            raise ValueError(availability["message"])

        vectors: List[List[float]] = []
        for start in range(0, len(texts), self.MAX_BATCH_SIZE):
            batch = texts[start:start + self.MAX_BATCH_SIZE]
            payload = json.dumps({
                "model": self.ollama_model,
                "input": batch,
            }).encode("utf-8")
            request = urllib.request.Request(
                f"{self.ollama_url}/api/embed",
                data=payload,
                headers={
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=self.ollama_timeout) as response:
                    result = json.loads(response.read().decode("utf-8"))
            except urllib.error.URLError as exc:
                raise ValueError(
                    f"Could not reach Ollama at {self.ollama_url} for local embeddings."
                ) from exc
            except TimeoutError as exc:
                raise ValueError(
                    f"Ollama embedding timed out after {self.ollama_timeout} seconds."
                ) from exc
            except json.JSONDecodeError as exc:
                raise ValueError("Ollama returned an invalid embedding response.") from exc

            embeddings = result.get("embeddings")
            if not isinstance(embeddings, list) or len(embeddings) != len(batch):
                actual_count = len(embeddings) if isinstance(embeddings, list) else 0
                raise ValueError(
                    f"Ollama returned {actual_count} embeddings for {len(batch)} input texts."
                )

            for embedding in embeddings:
                if not isinstance(embedding, list):
                    raise ValueError("Ollama returned an embedding without vector values.")
                vector = [float(value) for value in embedding]
                if len(vector) != self.EMBEDDING_DIMENSION:
                    raise ValueError(
                        f"Ollama returned an embedding with {len(vector)} dimensions; "
                        f"expected {self.EMBEDDING_DIMENSION}."
                    )
                vectors.append(vector)

        return vectors

    def _embed_texts_gemini(self, texts: List[str]) -> List[List[float]]:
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
