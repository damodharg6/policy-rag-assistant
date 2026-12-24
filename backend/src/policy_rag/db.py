"""Database connection and the check used by the health endpoint."""

from dataclasses import dataclass
from typing import Protocol

from sqlalchemy import URL, Engine, create_engine, text

CONNECT_TIMEOUT_SECONDS = 3


@dataclass(frozen=True)
class DatabaseStatus:
    postgres_version: str
    pgvector_version: str


class DatabaseCheck(Protocol):
    def check(self) -> DatabaseStatus: ...


class DatabaseNotReadyError(Exception):
    """PostgreSQL answered, but the app's database setup is missing."""


def build_engine(url: URL) -> Engine:
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        connect_args={"connect_timeout": CONNECT_TIMEOUT_SECONDS},
    )


class Database:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def check(self) -> DatabaseStatus:
        with self._engine.connect() as connection:
            postgres = connection.execute(text("SHOW server_version")).scalar_one()
            pgvector = connection.execute(
                text("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
            ).scalar_one_or_none()
        if pgvector is None:
            raise DatabaseNotReadyError(
                "The pgvector extension is not enabled. Run the migrations."
            )
        return DatabaseStatus(postgres_version=postgres, pgvector_version=pgvector)

    def close(self) -> None:
        self._engine.dispose()
