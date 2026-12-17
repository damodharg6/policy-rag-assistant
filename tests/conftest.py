"""Shared helpers. The test PDFs are made here, so no RBI file is needed."""

import math
import re
import zlib
from collections.abc import Callable, Iterator, Sequence
from datetime import date
from pathlib import Path

import pytest
from fastapi import FastAPI
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

from policy_rag.answers.service import AnswerService
from policy_rag.api.answers import Document
from policy_rag.api.app import create_app
from policy_rag.db import DatabaseCheck, DatabaseStatus
from policy_rag.search.searcher import Filters, Method, Result

MakePdf = Callable[[str, list[list[str]]], Path]


@pytest.fixture
def make_pdf(tmp_path: Path) -> MakePdf:
    """Write a PDF with the given lines on each page."""

    def make(name: str, pages: list[list[str]]) -> Path:
        path = tmp_path / name
        canvas = Canvas(str(path), pagesize=A4, invariant=1)
        for lines in pages:
            for row, line in enumerate(lines):
                canvas.drawString(50, 800 - row * 16, line)
            canvas.showPage()
        canvas.save()
        return path

    return make


def count_words(text: str) -> int:
    """Stands in for the real tokenizer, so tests need no download."""
    return len(text.split())


class FakeEmbedder:
    """Counts words into 384 boxes. Texts that share words get similar vectors."""

    name = "fake"

    def embed_passages(self, passages: Sequence[str]) -> list[list[float]]:
        return [self.embed_question(text) for text in passages]

    def embed_question(self, question: str) -> list[float]:
        vector = [0.0] * 384
        for word in re.findall(r"[a-z]+", question.lower()):
            vector[zlib.crc32(word.encode()) % 384] += 1.0
        length = math.hypot(*vector) or 1.0
        return [value / length for value in vector]


class FakeReranker:
    """Prefers the passage that contains the wanted word."""

    def __init__(self, wanted: str) -> None:
        self.wanted = wanted
        self.calls: list[int] = []

    def score(self, question: str, passages: Sequence[str]) -> list[float]:
        self.calls.append(len(passages))
        return [float(self.wanted in text) for text in passages]


class FakeModel:
    """Writes a fixed answer in pieces of three letters, and remembers what it was asked."""

    def __init__(self, answer: str = "", error: Exception | None = None) -> None:
        self._answer = answer
        self._error = error
        self.prompts: list[str] = []
        self.rules: list[str] = []

    def stream(self, rules: str, prompt: str) -> Iterator[str]:
        self.prompts.append(prompt)
        self.rules.append(rules)
        for start in range(0, len(self._answer), 3):
            yield self._answer[start : start + 3]
        if self._error:
            raise self._error


class FakeSearch:
    def __init__(self, results: list[Result]) -> None:
        self._results = results
        self.filters: Filters | None = None

    def search(
        self, question: str, method: Method, limit: int, filters: Filters | None
    ) -> list[Result]:
        self.filters = filters
        return self._results[:limit]


class FakeDocuments:
    def all(self) -> list[Document]:
        return [
            Document(
                file_name="kyc.pdf",
                title="KYC Direction",
                publisher="Reserve Bank of India",
                issued_on=date(2016, 2, 25),
                topic="KYC",
                page_count=9,
            )
        ]


class ReadyDatabase:
    def check(self) -> DatabaseStatus:
        return DatabaseStatus("18.0", "1.0.0")


def found(text: str, score: float = 5.0, page: int = 4) -> Result:
    return Result(
        1, "kyc.pdf", "KYC Direction", "RBI", date(2016, 2, 25), page, "Records", text, score
    )


def app_with(
    database: DatabaseCheck | None = None,
    model: FakeModel | None = None,
    search: FakeSearch | None = None,
) -> FastAPI:
    answers = AnswerService(search or FakeSearch([]), model or FakeModel(), minimum_evidence=0.0)
    return create_app(database or ReadyDatabase(), answers, FakeDocuments())
