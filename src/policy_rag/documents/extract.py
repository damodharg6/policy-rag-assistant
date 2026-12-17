"""Reads the text of a PDF, page by page."""

import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import pypdfium2

from policy_rag.documents.models import Page

EDGE_LINES = 3
MIN_PAGES_FOR_REPEATS = 4
PAGE_NUMBER = re.compile(
    r"^(page\s*)?[-\u2013\s]*\d{1,4}[-\u2013\s]*((of|/)\s*\d{1,4})?$", re.IGNORECASE
)
PAGE_LABEL = re.compile(r"\bpage\s*\d+(\s*(of|/)\s*\d+)?")


@dataclass(frozen=True)
class PdfText:
    page_count: int
    pages: list[Page]
    pages_without_text: list[int]  # blank, or scanned pictures that need OCR


class UnreadablePdfError(ValueError):
    """The file is not a PDF we can read text from."""


def read_pdf(path: Path) -> PdfText:
    try:
        with pypdfium2.PdfDocument(path) as pdf:
            raw = [_page_text(page) for page in pdf]
    except pypdfium2.PdfiumError as error:
        raise UnreadablePdfError(f"{path.name}: damaged or password protected") from error
    if not any(raw):
        raise UnreadablePdfError(f"{path.name}: no text found. It may be a scan and need OCR")

    cleaned = _remove_headers_and_footers(raw)
    return PdfText(
        page_count=len(raw),
        pages=[Page(number, "\n".join(lines)) for number, lines in enumerate(cleaned, 1) if lines],
        pages_without_text=[number for number, lines in enumerate(raw, 1) if not lines],
    )


def _page_text(page: pypdfium2.PdfPage) -> list[str]:
    text = page.get_textpage().get_text_bounded()
    # PDFium marks a word broken at the end of a line with U+FFFE. Join the word again.
    text = re.sub("￾\\s*", "", text).replace("\x00", "")
    lines = (re.sub(r"\s+", " ", line).strip() for line in text.splitlines())
    return [line for line in lines if line]


def _remove_headers_and_footers(pages: list[list[str]]) -> list[list[str]]:
    """Drop page numbers, and lines repeated at the top or bottom of at least half the pages."""
    seen: Counter[str] = Counter()
    for lines in pages:
        seen.update({_shape(line) for line in lines[:EDGE_LINES] + lines[-EDGE_LINES:]})
    needed = max(MIN_PAGES_FOR_REPEATS - 1, len(pages) / 2)
    repeated = (
        {shape for shape, count in seen.items() if count >= needed}
        if len(pages) >= MIN_PAGES_FOR_REPEATS
        else set()
    )

    def is_noise(line: str) -> bool:
        return _shape(line) in repeated or PAGE_NUMBER.match(line) is not None

    result = []
    for lines in pages:
        start, end = 0, len(lines)
        while start < min(EDGE_LINES, end) and is_noise(lines[start]):
            start += 1
        while end > max(start, len(lines) - EDGE_LINES) and is_noise(lines[end - 1]):
            end -= 1
        result.append(lines[start:end])
    return result


def _shape(line: str) -> str:
    """The line with only its page number hidden.

    Other numbers must stay. Hiding them would make "Rule 3 applies" and "Rule 4 applies" look like
    the same repeated header, and real rules would be deleted.
    """
    return PAGE_LABEL.sub("page #", line.casefold())
