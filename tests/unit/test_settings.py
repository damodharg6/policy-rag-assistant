import pytest
from pydantic import ValidationError

from policy_rag.config import Settings


def test_password_is_required(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("POSTGRES_PASSWORD", raising=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None)  # type: ignore[call-arg]


def test_password_is_hidden_when_printed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("POSTGRES_PASSWORD", "p@ss/word")
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert "p@ss/word" not in repr(settings)
    assert "p@ss/word" not in str(settings.database_url)
    assert settings.database_url.password == "p@ss/word"
