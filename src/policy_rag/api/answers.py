"""The endpoints used by the website."""

import logging
from collections.abc import Generator, Iterator
from datetime import date
from typing import Annotated, Literal, Protocol

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import Engine, text
from starlette.background import BackgroundTask

from policy_rag.answers.citations import Statement
from policy_rag.answers.llm import LanguageModelError
from policy_rag.answers.service import AnswerEvent, Finished, Outcome, SourcesFound
from policy_rag.search.searcher import Filters

logger = logging.getLogger(__name__)


class AskRequest(BaseModel):
    question: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]
    file_names: list[str] = Field(default=[], max_length=100)
    topic: str | None = None
    issued_from: date | None = None
    issued_to: date | None = None

    @model_validator(mode="after")
    def dates_in_order(self) -> "AskRequest":
        if self.issued_from and self.issued_to and self.issued_from > self.issued_to:
            raise ValueError("The first date must not be after the last date")
        return self


class Source(BaseModel):
    number: int
    title: str
    publisher: str
    issued_on: date
    page: int
    section: str | None
    text: str


class SourcesMessage(BaseModel):
    type: Literal["sources"] = "sources"
    sources: list[Source]


class StatementMessage(BaseModel):
    type: Literal["statement"] = "statement"
    text: str
    sources: list[int]


class FinishedMessage(BaseModel):
    type: Literal["finished"] = "finished"
    outcome: Outcome
    removed: int


class ErrorMessage(BaseModel):
    type: Literal["error"] = "error"
    message: str


class Document(BaseModel):
    file_name: str
    title: str
    publisher: str
    issued_on: date
    topic: str
    page_count: int


class Answers(Protocol):
    def answer(self, question: str, filters: Filters | None = None) -> Iterator[AnswerEvent]: ...


class DocumentList(Protocol):
    def all(self) -> list[Document]: ...


class StoredDocuments:
    def __init__(self, engine: Engine) -> None:
        self._engine = engine

    def all(self) -> list[Document]:
        with self._engine.connect() as connection:
            rows = connection.execute(
                text(
                    "SELECT file_name, title, publisher, issued_on, topic, page_count "
                    "FROM document ORDER BY title"
                )
            ).mappings()
            return [Document(**row) for row in rows]


def answers_router(answers: Answers, documents: DocumentList) -> APIRouter:
    router = APIRouter(prefix="/api", tags=["answers"])

    @router.get("/documents")
    def list_documents() -> list[Document]:
        """The documents you can ask about."""
        return documents.all()

    @router.post("/ask", response_class=StreamingResponse)
    def ask(request: AskRequest) -> StreamingResponse:
        """One JSON message per line: sources, then checked statements, then finished."""
        messages = _messages(answers, request)
        return StreamingResponse(
            messages,
            media_type="application/x-ndjson",
            # When the reader leaves, stop the model too. Otherwise the next question has to wait.
            background=BackgroundTask(messages.close),
        )

    return router


def _messages(answers: Answers, request: AskRequest) -> Generator[str]:
    filters = Filters(
        file_names=tuple(request.file_names),
        topic=request.topic,
        issued_from=request.issued_from,
        issued_to=request.issued_to,
    )
    try:
        for event in answers.answer(request.question, filters):
            yield _to_message(event).model_dump_json() + "\n"
    except LanguageModelError as error:
        logger.warning("The language model failed: %s", error)
        yield ErrorMessage(message=str(error)).model_dump_json() + "\n"
    except Exception:
        # The stream has already started, so this is the last chance to tell the reader.
        logger.exception("The question failed")
        message = "Something went wrong while answering. Check the logs, then try again."
        yield ErrorMessage(message=message).model_dump_json() + "\n"


def _to_message(event: AnswerEvent) -> BaseModel:
    match event:
        case SourcesFound(sources):
            return SourcesMessage(
                sources=[
                    Source(
                        number=number,
                        title=source.title,
                        publisher=source.publisher,
                        issued_on=source.issued_on,
                        page=source.page,
                        section=source.section,
                        text=source.text,
                    )
                    for number, source in enumerate(sources, 1)
                ]
            )
        case Statement(text=words, sources=numbers):
            return StatementMessage(text=words, sources=list(numbers))
        case Finished(outcome, removed):
            return FinishedMessage(outcome=outcome, removed=removed)
