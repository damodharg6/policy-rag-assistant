"""Settings, read from environment variables or the .env file."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    postgres_host: str = "localhost"
    postgres_port: int = Field(default=5442, ge=1, le=65535)
    postgres_db: str = "policy_rag"
    postgres_user: str = "policy_rag"
    # No default: the app must not start with a guessed password.
    postgres_password: SecretStr

    llm_url: str = "http://localhost:11434"
    llm_model: str = "qwen3.5:4b"
    # Re-ranker score of the best part. Below it we say "I don't know" without asking the model.
    # It only stops clearly unrelated questions. On 32 development questions the scores of answerable
    # (-6.3 and up) and unanswerable ones (up to -1.9) overlap, so the model must decide the rest.
    minimum_evidence: float = -7.0

    web_folder: Path | None = None  # the built website; not needed for local API work

    @property
    def database_url(self) -> URL:
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password.get_secret_value(),
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # the password comes from the environment
