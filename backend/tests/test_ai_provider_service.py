from unittest.mock import patch

import pytest

from app.core.config import settings
from app.services.ai_content_service import ai_content_service
from app.services.ai_provider_service import (
    AIProviderError,
    AIProviderManager,
    OllamaProvider,
    ai_provider_service,
    strip_thinking_tags,
)


def test_ollama_availability_reports_missing_model():
    provider = OllamaProvider()
    provider.model = "qwen3:8b"

    with patch.object(provider, "_request_json", return_value={
        "models": [{"name": "llama3.2:3b"}]
    }):
        status = provider.check_availability()

    assert status["available"] is True
    assert status["model_installed"] is False
    assert "not installed" in status["message"]


def test_ollama_availability_reports_installed_model():
    provider = OllamaProvider()
    provider.model = "qwen3:8b"

    with patch.object(provider, "_request_json", return_value={
        "models": [{"name": "qwen3:8b"}]
    }):
        status = provider.check_availability()

    assert status["available"] is True
    assert status["model_installed"] is True


def test_ollama_availability_reports_connection_failure():
    provider = OllamaProvider()

    with patch.object(
        provider,
        "_request_json",
        side_effect=AIProviderError("Cannot connect to Ollama."),
    ):
        status = provider.check_availability()

    assert status["available"] is False
    assert status["model_installed"] is False


def test_ollama_generate_strips_qwen3_thinking_tags():
    provider = OllamaProvider()
    provider.model = "qwen3:8b"

    with patch.object(
        provider,
        "check_availability",
        return_value={
            "available": True,
            "model_installed": True,
            "message": "ready",
        },
    ), patch.object(
        provider,
        "_request_json",
        return_value={"response": "<think>internal reasoning</think>\nA grounded answer."},
    ) as req_mock:
        result = provider.generate("Answer briefly", task_type="rag")

    assert result == "A grounded answer."
    sent_payload = req_mock.call_args.args[1]
    assert sent_payload["think"] is False
    assert sent_payload["model"] == "qwen3:8b"


def test_strip_thinking_tags_handles_unclosed_and_implicit_opening_tag():
    assert strip_thinking_tags("Hello <think>partial") == "Hello"
    assert strip_thinking_tags("reasoning text\n</think>\n\nFinal answer.") == "Final answer."


def test_model_config_switching_and_persistence(tmp_path, monkeypatch):
    settings_file = tmp_path / "ai_settings.json"
    monkeypatch.setattr(settings, "AI_SETTINGS_PATH", str(settings_file))
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(settings, "OLLAMA_MODEL", "qwen3:8b")

    manager = AIProviderManager()
    ollama = manager.providers["ollama"]

    with patch.object(
        ollama,
        "list_installed_models",
        return_value=["qwen3:8b", "qwen3:4b", "nomic-embed-text"],
    ), patch.object(ollama, "unload_model") as unload_mock:
        updated = manager.update_model_config(ai_provider="ollama", ollama_model="qwen3:4b")

    assert updated["selected_local_model"] == "qwen3:4b"
    unload_mock.assert_called_once_with("qwen3:8b")
    assert settings_file.exists()

    # Reloading a new manager should restore qwen3:4b
    monkeypatch.setattr(settings, "OLLAMA_MODEL", "qwen3:8b")
    reloaded = AIProviderManager()
    assert settings.OLLAMA_MODEL == "qwen3:4b"
    assert reloaded.providers["ollama"].model == "qwen3:4b"


def test_model_switch_rejects_uninstalled_model(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "AI_SETTINGS_PATH", str(tmp_path / "ai_settings.json"))
    manager = AIProviderManager()
    ollama = manager.providers["ollama"]

    with patch.object(ollama, "list_installed_models", return_value=["qwen3:8b"]):
        with pytest.raises(AIProviderError, match="not installed"):
            manager.update_model_config(ollama_model="qwen3:4b")


def test_study_generators_use_selected_ollama_provider(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    responses = [
        '[{"front":"What is mitosis?","back":"Cell division producing two identical daughter cells.","source":"Biology"}]',
        (
            '[{"question_text":"What does mitosis produce?",'
            '"question_type":"mcq",'
            '"options":["Two daughter cells","Four haploid cells","One zygote","No new cells"],'
            '"correct_answer":"Two daughter cells","explanation":"Mitosis produces two genetically identical daughter cells.",'
            '"source_reference":"Biology"}]'
        ),
    ]

    with patch.object(
        ai_provider_service,
        "generate",
        side_effect=responses,
    ) as generate:
        cards = ai_content_service.generate_flashcards(
            "Mitosis is cell division.",
            count=1,
        )
        questions = ai_content_service.generate_quiz(
            "Mitosis produces two daughter cells.",
            question_count=1,
        )

    assert cards[0]["front"] == "What is mitosis?"
    assert questions[0]["correct_answer"] == "Two daughter cells"
    assert len(questions[0]["options"]) == 4
    assert [call.kwargs["provider"] for call in generate.call_args_list] == [
        "ollama",
        "ollama",
    ]


def test_quiz_validation_rejects_bad_mcqs_and_normalizes_letter_answers(monkeypatch):
    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    raw_quiz = """
    [
      {
        "question_text": "Invalid MCQ with only 2 options?",
        "question_type": "mcq",
        "options": ["Only one", "Only two"],
        "correct_answer": "Only one",
        "explanation": "Should be rejected."
      },
      {
        "question_text": "Which organelle generates ATP in eukaryotic cells?",
        "question_type": "mcq",
        "options": ["A) Nucleus", "B) Mitochondrion", "C) Ribosome", "D) Golgi apparatus"],
        "correct_answer": "B",
        "explanation": "Mitochondria produce ATP via oxidative phosphorylation.",
        "source_reference": "Cell Biology"
      }
    ]
    """

    with patch.object(ai_provider_service, "generate", return_value=raw_quiz):
        questions = ai_content_service.generate_quiz("Mitochondria generate ATP.", question_count=1)

    assert len(questions) == 1
    assert questions[0]["correct_answer"] == "B) Mitochondrion"
    assert len(questions[0]["options"]) == 4
