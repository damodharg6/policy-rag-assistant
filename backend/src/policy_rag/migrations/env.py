"""Runs the migrations against the database in the settings, or one passed in by a test."""

from alembic import context

from policy_rag.config import get_settings
from policy_rag.db import build_engine

url = context.config.attributes.get("database_url") or get_settings().database_url
engine = build_engine(url)

with engine.connect() as connection:
    context.configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()

engine.dispose()
