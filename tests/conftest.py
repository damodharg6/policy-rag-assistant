"""Shared helpers. The test PDFs are made here, so no RBI file is needed."""

import math
import re
import zlib
from collections.abc import Callable, Sequence
from pathlib import Path

import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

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
