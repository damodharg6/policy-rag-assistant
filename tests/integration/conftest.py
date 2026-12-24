"""Integration tests use their own database, so they can never touch your real data."""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from pydantic import ValidationError
from sqlalchemy import URL, create_engine, text
from sqlalchemy.exc import OperationalError

from policy_rag.config import Settings

TEST_DATABASE = "policy_rag_test"


def alembic_config(url: URL) -> Config:
    config = Config(Path(__file__).resolve().parents[2] / "backend" / "alembic.ini")
    config.attributes["database_url"] = url
    return config


def migrate(url: URL) -> None:
    command.upgrade(alembic_config(url), "head")


def _unavailable(reason: str) -> None:
    if os.environ.get("REQUIRE_DATABASE"):
        pytest.fail(reason)
    pytest.skip(reason)


@pytest.fixture
def empty_database_url() -> Iterator[URL]:
    try:
        url = Settings().database_url  # type: ignore[call-arg]
        admin = create_engine(
            url, isolation_level="AUTOCOMMIT", connect_args={"connect_timeout": 3}
        )
        with admin.connect() as connection:
            connection.execute(text(f"DROP DATABASE IF EXISTS {TEST_DATABASE} WITH (FORCE)"))
            connection.execute(text(f"CREATE DATABASE {TEST_DATABASE}"))
    except (ValidationError, OperationalError) as error:
        _unavailable(f"PostgreSQL is not available ({type(error).__name__}). Run: make test")
    yield url.set(database=TEST_DATABASE)
    with admin.connect() as connection:
        connection.execute(text(f"DROP DATABASE IF EXISTS {TEST_DATABASE} WITH (FORCE)"))
    admin.dispose()
