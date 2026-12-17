"""The HTTP API."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, Response, status
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from policy_rag import __version__
from policy_rag.config import get_settings
from policy_rag.db import Database, DatabaseCheck, DatabaseNotReadyError, build_engine

logger = logging.getLogger(__name__)


class LiveResponse(BaseModel):
    status: Literal["ok"] = "ok"


class HealthResponse(BaseModel):
    status: Literal["ok", "unavailable"]
    version: str
    database: Literal["ok", "unavailable"]
    pgvector_version: str | None = None


def create_app(database: DatabaseCheck) -> FastAPI:
    app = FastAPI(
        title="Policy RAG Assistant",
        version=__version__,
        description="For study only. Not legal or financial advice.",
    )

    @app.get("/health/live", tags=["health"])
    def live() -> LiveResponse:
        """The process is running. Does not touch the database."""
        return LiveResponse()

    @app.get("/health", tags=["health"], responses={503: {"model": HealthResponse}})
    def health(response: Response) -> HealthResponse:
        """The app can do its job: PostgreSQL answers and pgvector is enabled."""
        try:
            database_status = database.check()
        except (SQLAlchemyError, DatabaseNotReadyError):
            # The details go to the log only, because they can include the host and user name.
            logger.exception("Health check failed")
            response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
            return HealthResponse(status="unavailable", version=__version__, database="unavailable")
        return HealthResponse(
            status="ok",
            version=__version__,
            database="ok",
            pgvector_version=database_status.pgvector_version,
        )

    return app


def create_app_from_settings() -> FastAPI:
    """Entry point for uvicorn: connects to the database in the settings."""
    database = Database(build_engine(get_settings().database_url))
    app = create_app(database)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        database.close()

    app.router.lifespan_context = lifespan
    return app
