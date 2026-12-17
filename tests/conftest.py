"""Shared helpers. The test PDFs are made here, so no RBI file is needed."""

from collections.abc import Callable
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
