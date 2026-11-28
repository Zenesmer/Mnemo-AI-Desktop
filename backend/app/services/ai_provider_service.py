import json
import logging
import re
import time
import urllib.error
import urllib.request
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.core.config import settings

logger = logging.getLogger(__name__)

SUPPORTED_PROVIDERS = ("ollama", "gemini")

LOCAL_MODEL_CATALOG: List[Dict[str, Any]] = [
    {
        "id": "qwen3:8b",
        "name": "Qwen3 8B",
        "tier": "primary",
        "is_default": True,
        "is_lightweight": False,
        "summary": "More capable model recommended for complex reasoning and detailed educational materials.",
        "highlights": [
            "More capable model",
            "Recommended for complex reasoning",
            "Better candidate for generating detailed educational materials",
        ],
    },
    {
        "id": "qwen3:4b",
        "name": "Qwen3 4B",
        "tier": "lightweight",
        "is_default": False,
        "is_lightweight": True,
        "summary": "Lightweight model with faster generation for simpler tasks.",
        "highlights": [
            "Lightweight",
            "Faster generation",
            "Suitable for simpler tasks",
        ],
    },
]

SUPPORTED_LOCAL_MODEL_IDS = {item["id"] for item in LOCAL_MODEL_CATALOG}

TASK_GENERATION_PROFILES: Dict[str, Dict[str, Any]] = {
    "rag": {
        "temperature": 0.1,
        "num_ctx": 8192,
        "num_predict": 1500,
        "repeat_penalty": 1.08,
    },
    "flashcards": {
        "temperature": 0.25,
        "num_ctx": 8192,
        "num_predict": 2048,
        "repeat_penalty": 1.1,
    },
    "quiz": {
        "temperature": 0.25,
        "num_ctx": 8192,
        "num_predict": 2500,
        "repeat_penalty": 1.1,
    },
    "summary": {
        "temperature": 0.25,
        "num_ctx": 8192,
        "num_predict": 2500,
        "repeat_penalty": 1.08,
    },
    "chat": {
        "temperature": 0.3,
        "num_ctx": 8192,
        "num_predict": 2048,
        "repeat_penalty": 1.08,
    },
    "default": {
        "temperature": 0.2,
        "num_ctx": 4096,
        "num_predict": 1500,
        "repeat_penalty": 1.05,
    },
}

_THINK_BLOCK_RE = re.compile(r"<think>[\s\S]*?</think>", re.IGNORECASE)
_UNCLOSED_THINK_RE = re.compile(r"<think>[\s\S]*$", re.IGNORECASE)


def strip_thinking_tags(text: str) -> str:
    """Remove Qwen3 <think>...</think> reasoning blocks (including implicit opening tag) before returning or parsing output."""
    if not text:
        return ""
    cleaned = _THINK_BLOCK_RE.sub("", text)
    lower = cleaned.lower()
    if "</think>" in lower:
        idx = lower.rfind("</think>")
        cleaned = cleaned[idx + len("</think>"):]
    cleaned = _UNCLOSED_THINK_RE.sub("", cleaned)
    return cleaned.strip()


class AIProviderError(RuntimeError):
    pass


class AIProvider(ABC):
    name: str

    @abstractmethod
    def check_availability(self) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        response_mime_type: Optional[str] = None,
        task_type: str = "default",
        model: Optional[str] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        raise NotImplementedError


class OllamaProvider(AIProvider):
    name = "ollama"

    def __init__(self) -> None:
        self.base_url = settings.OLLAMA_BASE_URL.rstrip("/")
        self._model_override: Optional[str] = None
        self.timeout_seconds = settings.OLLAMA_TIMEOUT_SECONDS
        self.retries = max(0, settings.OLLAMA_RETRIES)

    @property
    def model(self) -> str:
        if self._model_override:
            return self._model_override
        return settings.OLLAMA_MODEL

    @model.setter
    def model(self, value: str) -> None:
        self._model_override = value

    def _request_json(
        self,
        path: str,
        payload: Optional[Dict[str, Any]] = None,
        timeout: Optional[int] = None,
    ) -> Dict[str, Any]:
        url = f"{self.base_url}{path}"
        data = None
        headers = {"Accept": "application/json"}
        if payload is not None:
            data = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"

        request = urllib.request.Request(
            url,
            data=data,
            headers=headers,
            method="POST" if payload is not None else "GET",
        )
        effective_timeout = timeout or self.timeout_seconds
        try:
            with urllib.request.urlopen(request, timeout=effective_timeout) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                body = exc.read().decode("utf-8", errors="ignore")
                parsed = json.loads(body) if body else {}
                detail = parsed.get("error") or body
            except Exception:
                detail = str(exc)
            raise AIProviderError(f"Ollama request failed ({exc.code}): {detail}") from exc
        except urllib.error.URLError as exc:
            reason = getattr(exc, "reason", exc)
            raise AIProviderError(
                f"Cannot connect to Ollama at {self.base_url}. "
                "Start Ollama and verify the local Ollama service."
            ) from reason
        except TimeoutError as exc:
            raise AIProviderError(
                f"Ollama did not respond within {effective_timeout} seconds."
            ) from exc
        except json.JSONDecodeError as exc:
            raise AIProviderError("Ollama returned an invalid response.") from exc

    def list_installed_models(self) -> List[str]:
        payload = self._request_json("/api/tags", timeout=5)
        return [
            str(model.get("name", "")).strip()
            for model in payload.get("models", [])
            if isinstance(model, dict) and str(model.get("name", "")).strip()
        ]

    @staticmethod
    def is_model_in_tags(target_model: str, installed_models: List[str]) -> bool:
        target = target_model.strip().lower()
        return any(
            name.strip().lower() == target
            or (":" not in target and name.strip().lower().split(":")[0] == target)
            for name in installed_models
        )

    def unload_model(self, model_name: str) -> None:
        """Best-effort unload of a model so two large models are not kept in memory simultaneously."""
        if not model_name:
            return
        try:
            self._request_json(
                "/api/generate",
                {"model": model_name, "keep_alive": 0},
                timeout=5,
            )
            logger.info("Unloaded Ollama model '%s' from memory.", model_name)
        except Exception as exc:
            logger.debug("Skipping unload for '%s': %s", model_name, exc)

    def check_availability(self, target_model: Optional[str] = None) -> Dict[str, Any]:
        active_model = target_model or self.model
        try:
            models = self.list_installed_models()
        except AIProviderError as exc:
            return {
                "provider": self.name,
                "available": False,
                "model_installed": False,
                "model": active_model,
                "installed_models": [],
                "message": str(exc),
            }

        model_installed = self.is_model_in_tags(active_model, models)
        if not model_installed:
            return {
                "provider": self.name,
                "available": True,
                "model_installed": False,
                "model": active_model,
                "installed_models": models,
                "message": f"Ollama is running, but model '{active_model}' is not installed.",
            }

        return {
            "provider": self.name,
            "available": True,
            "model_installed": True,
            "model": active_model,
            "installed_models": models,
            "message": f"Ollama is ready with model '{active_model}'.",
        }

    def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        response_mime_type: Optional[str] = None,
        task_type: str = "default",
        model: Optional[str] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        if not prompt.strip():
            raise AIProviderError("The generation prompt cannot be empty.")

        active_model = model or self.model
        availability = self.check_availability(target_model=active_model)
        if not availability["available"]:
            raise AIProviderError(availability["message"])
        if not availability["model_installed"]:
            raise AIProviderError(availability["message"])

        profile = dict(TASK_GENERATION_PROFILES.get(task_type, TASK_GENERATION_PROFILES["default"]))
        if temperature is not None:
            profile["temperature"] = temperature
        if max_tokens is not None:
            profile["num_predict"] = max_tokens

        effective_prompt = prompt
        if active_model.lower().startswith("qwen3") and "/no_think" not in prompt:
            effective_prompt = f"/no_think\n{prompt}"

        payload: Dict[str, Any] = {
            "model": active_model,
            "prompt": effective_prompt,
            "stream": False,
            "think": False,
            "keep_alive": settings.OLLAMA_KEEP_ALIVE,
            "options": profile,
        }
        if system:
            payload["system"] = system
        if response_mime_type == "application/json":
            payload["format"] = "json"

        last_error: Optional[AIProviderError] = None
        for attempt in range(self.retries + 1):
            try:
                result = self._request_json("/api/generate", payload)
                raw_text = result.get("response")
                if not isinstance(raw_text, str):
                    message = result.get("message")
                    if isinstance(message, dict):
                        raw_text = message.get("content")
                cleaned = strip_thinking_tags(raw_text if isinstance(raw_text, str) else "")
                if not cleaned:
                    raise AIProviderError("Ollama returned an empty generation response.")
                return cleaned
            except AIProviderError as exc:
                last_error = exc
                if attempt < self.retries:
                    logger.warning("Ollama generation attempt %s failed; retrying.", attempt + 1)

        raise last_error or AIProviderError("Ollama generation failed.")


class GeminiProvider(AIProvider):
    name = "gemini"

    def check_availability(self) -> Dict[str, Any]:
        configured = bool(
            settings.GEMINI_API_KEY.strip()
            and settings.GEMINI_API_KEY.strip() != "your_gemini_api_key_here"
        )
        return {
            "provider": self.name,
            "available": configured,
            "model_installed": configured,
            "model": settings.GEMINI_MODEL,
            "message": (
                "Gemini API key is configured."
                if configured
                else "Gemini is optional and is not configured."
            ),
        }

    def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        response_mime_type: Optional[str] = None,
        task_type: str = "default",
        model: Optional[str] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        availability = self.check_availability()
        if not availability["available"]:
            raise AIProviderError(availability["message"])

        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
        profile = TASK_GENERATION_PROFILES.get(task_type, TASK_GENERATION_PROFILES["default"])
        config: Dict[str, Any] = {
            "temperature": temperature if temperature is not None else profile["temperature"],
        }
        if system:
            config["system_instruction"] = system
        if response_mime_type:
            config["response_mime_type"] = response_mime_type

        try:
            response = client.models.generate_content(
                model=model or settings.GEMINI_MODEL,
                contents=prompt,
                config=config,
            )
        except Exception as exc:
            raise AIProviderError(f"Gemini generation failed: {exc}") from exc

        text = getattr(response, "text", None)
        if not isinstance(text, str) or not text.strip():
            raise AIProviderError("Gemini returned an empty generation response.")
        return text.strip()


class AIProviderManager:
    def __init__(self) -> None:
        self.providers: Dict[str, AIProvider] = {
            "ollama": OllamaProvider(),
            "gemini": GeminiProvider(),
        }
        self._load_persisted_settings()

    def _settings_file(self) -> Path:
        return Path(settings.AI_SETTINGS_PATH)

    def _load_persisted_settings(self) -> None:
        if settings.OLLAMA_MODEL not in SUPPORTED_LOCAL_MODEL_IDS:
            settings.OLLAMA_MODEL = settings.OLLAMA_DEFAULT_MODEL

        path = self._settings_file()
        if not path.exists():
            return
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                return
            saved_provider = str(data.get("ai_provider", "")).strip().lower()
            saved_model = str(data.get("ollama_model", "")).strip()
            if saved_provider in SUPPORTED_PROVIDERS:
                settings.AI_PROVIDER = saved_provider
            if saved_model in SUPPORTED_LOCAL_MODEL_IDS:
                settings.OLLAMA_MODEL = saved_model
        except Exception as exc:
            logger.warning("Could not load persisted AI settings from %s: %s", path, exc)

    def _save_persisted_settings(self) -> None:
        path = self._settings_file()
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "ai_provider": settings.AI_PROVIDER.strip().lower(),
                "ollama_model": settings.OLLAMA_MODEL.strip(),
            }
            path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        except Exception as exc:
            logger.warning("Could not persist AI settings to %s: %s", path, exc)

    def get_provider(self, name: Optional[str] = None) -> AIProvider:
        provider_name = (name or settings.AI_PROVIDER).strip().lower()
        provider = self.providers.get(provider_name)
        if provider is None:
            raise AIProviderError(
                f"Unknown AI provider '{provider_name}'. Supported providers: ollama, gemini."
            )
        return provider

    def get_model_catalog(self) -> List[Dict[str, Any]]:
        ollama_provider: OllamaProvider = self.providers["ollama"]  # type: ignore[assignment]
        ollama_status = ollama_provider.check_availability()
        installed_models = ollama_status.get("installed_models", [])
        selected_model = settings.OLLAMA_MODEL

        catalog = []
        for entry in LOCAL_MODEL_CATALOG:
            is_installed = (
                ollama_status["available"]
                and ollama_provider.is_model_in_tags(entry["id"], installed_models)
            )
            catalog.append({
                **entry,
                "installed": is_installed,
                "active": entry["id"] == selected_model,
            })
        return catalog

    def get_model_config(self) -> Dict[str, Any]:
        selected_provider = (settings.AI_PROVIDER or "ollama").strip().lower()
        ollama_provider: OllamaProvider = self.providers["ollama"]  # type: ignore[assignment]
        ollama_status = ollama_provider.check_availability()
        gemini_status = self.providers["gemini"].check_availability()
        catalog = self.get_model_catalog()

        from app.services.embedding_service import embedding_service
        embedding_status = embedding_service.check_availability()

        selected_status = (
            ollama_status
            if selected_provider == "ollama"
            else gemini_status
        )

        return {
            "ai_provider": selected_provider,
            "selected_local_model": settings.OLLAMA_MODEL,
            "default_model": settings.OLLAMA_DEFAULT_MODEL,
            "lightweight_model": settings.OLLAMA_LIGHTWEIGHT_MODEL,
            "embedding_model": settings.OLLAMA_EMBEDDING_MODEL,
            "available_models": catalog,
            "selected_model_available": bool(
                selected_status.get("available") and selected_status.get("model_installed")
            ),
            "ollama_status": ollama_status,
            "gemini_status": gemini_status,
            "embedding_status": embedding_status,
        }

    def update_model_config(
        self,
        *,
        ai_provider: Optional[str] = None,
        ollama_model: Optional[str] = None,
    ) -> Dict[str, Any]:
        previous_model = settings.OLLAMA_MODEL
        ollama_provider: OllamaProvider = self.providers["ollama"]  # type: ignore[assignment]

        if ai_provider is not None:
            normalized_provider = ai_provider.strip().lower()
            if normalized_provider not in SUPPORTED_PROVIDERS:
                raise AIProviderError(
                    f"Unsupported AI provider '{ai_provider}'. Use 'ollama' or 'gemini'."
                )
            if normalized_provider == "gemini":
                gemini_status = self.providers["gemini"].check_availability()
                if not gemini_status["available"]:
                    raise AIProviderError(
                        "Gemini API key is not configured in backend/.env."
                    )
            settings.AI_PROVIDER = normalized_provider

        if ollama_model is not None:
            normalized_model = ollama_model.strip()
            if normalized_model not in SUPPORTED_LOCAL_MODEL_IDS:
                raise AIProviderError(
                    f"Unsupported local model '{ollama_model}'. Supported models: {', '.join(sorted(SUPPORTED_LOCAL_MODEL_IDS))}."
                )
            check = ollama_provider.check_availability(target_model=normalized_model)
            if not check["available"]:
                raise AIProviderError(check["message"])
            if not check["model_installed"]:
                raise AIProviderError(
                    f"Model '{normalized_model}' is not installed in Ollama. Install it first before activating."
                )
            if previous_model and previous_model != normalized_model:
                ollama_provider.unload_model(previous_model)
            settings.OLLAMA_MODEL = normalized_model

        self._save_persisted_settings()
        return self.get_model_config()

    def test_active_model(self) -> Dict[str, Any]:
        provider = self.get_provider()
        started = time.perf_counter()
        response_text = provider.generate(
            "Reply with exactly: Mnemo AI model check passed.",
            task_type="default",
            temperature=0.0,
            max_tokens=512,
        )
        elapsed_ms = round((time.perf_counter() - started) * 1000)
        return {
            "ok": True,
            "provider": provider.name,
            "model": settings.OLLAMA_MODEL if provider.name == "ollama" else settings.GEMINI_MODEL,
            "latency_ms": elapsed_ms,
            "sample_response": response_text[:200],
        }

    def check_availability(self) -> Dict[str, Any]:
        selected = (settings.AI_PROVIDER or "ollama").strip().lower()
        ollama_status = self.providers["ollama"].check_availability()
        gemini_status = self.providers["gemini"].check_availability()
        try:
            selected_status = self.get_provider(selected).check_availability()
        except AIProviderError as exc:
            selected_status = {
                "provider": selected,
                "available": False,
                "model_installed": False,
                "model": "",
                "message": str(exc),
            }
        return {
            "selected_provider": selected,
            "status": selected_status,
            "ollama": ollama_status,
            "gemini": gemini_status,
        }

    def generate(
        self,
        prompt: str,
        *,
        system: Optional[str] = None,
        provider: Optional[str] = None,
        temperature: Optional[float] = None,
        response_mime_type: Optional[str] = None,
        task_type: str = "default",
        model: Optional[str] = None,
        max_tokens: Optional[int] = None,
    ) -> str:
        return self.get_provider(provider).generate(
            prompt,
            system=system,
            temperature=temperature,
            response_mime_type=response_mime_type,
            task_type=task_type,
            model=model,
            max_tokens=max_tokens,
        )


ai_provider_service = AIProviderManager()
