from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import URL, text

from policy_rag.api.app import create_app
from policy_rag.db import Database, DatabaseNotReadyError, build_engine

pytestmark = pytest.mark.integration
ROOT = Path(__file__).resolve().parents[2]


def _alembic(url: URL) -> Config:
    config = Config(ROOT / "alembic.ini")
    config.attributes["database_url"] = url
    return config


def test_health_fails_before_the_migration_and_works_after(empty_database_url: URL) -> None:
    database = Database(build_engine(empty_database_url))
    client = TestClient(create_app(database))
    with pytest.raises(DatabaseNotReadyError):
        database.check()
    assert client.get("/health").status_code == 503

    command.upgrade(_alembic(empty_database_url), "head")
    assert client.get("/health").status_code == 200
    database.close()


def test_migrations_can_be_undone_and_applied_again(empty_database_url: URL) -> None:
    config = _alembic(empty_database_url)
    command.upgrade(config, "head")
    command.downgrade(config, "base")
    command.upgrade(config, "head")


def test_pgvector_finds_the_nearest_vector(empty_database_url: URL) -> None:
    command.upgrade(_alembic(empty_database_url), "head")
    engine = build_engine(empty_database_url)
    with engine.begin() as connection:
        connection.execute(text("CREATE TEMP TABLE item (name text, embedding vector(3))"))
        connection.execute(text("INSERT INTO item VALUES ('a', '[1,0,0]'), ('b', '[0,1,0]')"))
        nearest = connection.execute(
            text("SELECT name FROM item ORDER BY embedding <=> '[0.1,0.9,0]' LIMIT 1")
        ).scalar_one()
    engine.dispose()
    assert nearest == "b"
