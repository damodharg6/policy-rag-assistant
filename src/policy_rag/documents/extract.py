"""Reads the text of a PDF, page by page."""

import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import pypdfium2
import pypdfium2.raw as pdfium

from policy_rag.documents.models import Page

EDGE_LINES = 3
MIN_PAGES_FOR_REPEATS = 4
PAGE_LABEL = re.compile(r"^page \d+( (of|/) \d+)?$", re.IGNORECASE)
NUMBER_AT_AN_END = re.compile(r"^\d{1,4}\b|\b\d{1,4}$|(?<=\bpage )\d{1,4}\b")

BROKEN_WORD = "\x02"  # how PDFium marks a hyphen at the end of a line
RAISED = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")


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

    pages = _remove_headers_and_footers(
        [_lines(text) for text in _join_broken_words(raw)],
    )
    if not any(pages):
        raise UnreadablePdfError(f"{path.name}: no text found. It may be a scan and need OCR")
    return PdfText(
        page_count=len(pages),
        pages=[Page(number, "\n".join(lines)) for number, lines in enumerate(pages, 1) if lines],
        pages_without_text=[number for number, lines in enumerate(pages, 1) if not lines],
    )


def _page_text(page: pypdfium2.PdfPage) -> str:
    """Read letter by letter, so a raised footnote mark never joins the number before it.

    Without this, "a limit of 10" with a footnote 5 becomes "a limit of 105".
    """
    text_page = page.get_textpage()
    letters: list[str] = []
    normal: tuple[float, float] | None = None  # bottom and height of the last normal letter
    raised = False
    for index in range(text_page.count_chars()):
        letter = chr(pdfium.FPDFText_GetUnicode(text_page, index))
        if letter in "\r\n":
            normal, raised = None, False
        elif letter.isspace() or pdfium.FPDFText_GetCharAngle(text_page, index) != 0:
            raised = False
        else:
            _, bottom, _, top = text_page.get_charbox(index, loose=True)
            height = top - bottom
            if normal and letter in "0123456789" and _is_raised(bottom, height, normal):
                letters.append(("" if raised else " ") + letter.translate(RAISED))
                raised = True
                continue
            normal, raised = (bottom, height), False
        letters.append(letter)
    return "".join(letters).replace("\x00", "")


def _is_raised(bottom: float, height: float, normal: tuple[float, float]) -> bool:
    normal_bottom, normal_height = normal
    return height < 0.8 * normal_height and bottom > normal_bottom + 0.1 * normal_height


def _join_broken_words(pages: list[str]) -> list[str]:
    """Join a word cut at the end of a line, and keep the hyphen if we cannot be sure.

    "cus-tomer" becomes "customer" only if the document also has "customer" in one piece.
    A real hyphen, as in "non-resident", stays.
    """
    known = {word.casefold() for text in pages for word in re.findall(r"[^\W\d_]+", text)}

    def join(match: re.Match[str]) -> str:
        first, second = match.groups()
        whole = first + second
        return whole if whole.casefold() in known else f"{first}-{second}"

    pattern = re.compile(rf"([^\W\d_]+){BROKEN_WORD}\s*([^\W\d_]+)")
    return [re.sub(rf"{BROKEN_WORD}\s*", "-", pattern.sub(join, text)) for text in pages]


def _lines(text: str) -> list[str]:
    lines = (re.sub(r"\s+", " ", line).strip() for line in text.splitlines())
    return [line for line in lines if line]


def _remove_headers_and_footers(pages: list[list[str]]) -> list[list[str]]:
    """Drop lines repeated at the top or bottom of at least half the pages.

    The first copy of a repeated line stays, because it can hold something useful, such as the
    column names of a table.
    """
    seen: Counter[str] = Counter()
    for number, lines in enumerate(pages, 1):
        seen.update({_shape(line, number) for line in lines[:EDGE_LINES] + lines[-EDGE_LINES:]})
    needed = max(MIN_PAGES_FOR_REPEATS - 1, len(pages) / 2)
    repeated = {shape for shape, count in seen.items() if count >= needed}
    if len(pages) < MIN_PAGES_FOR_REPEATS:
        repeated = set()
    kept: set[str] = set()

    def is_noise(line: str, number: int) -> bool:
        if PAGE_LABEL.match(line):
            return True
        shape = _shape(line, number)
        if shape not in repeated:
            return False
        if "#" in shape or shape in kept:
            return True
        kept.add(shape)
        return False

    result = []
    for number, lines in enumerate(pages, 1):
        top = lines[:EDGE_LINES]
        bottom = lines[max(EDGE_LINES, len(lines) - EDGE_LINES) :]
        middle = lines[len(top) : len(lines) - len(bottom)]
        result.append(
            [
                *(line for line in top if not is_noise(line, number)),
                *middle,
                *(line for line in bottom if not is_noise(line, number)),
            ]
        )
    return result


def _shape(line: str, page: int) -> str:
    """The line with its page number replaced by the distance to the real page.

    A printed page number goes up by one on every page, so the distance stays the same and the lines
    match. Numbers that belong to a rule, such as "30" or "tier 2", do not follow the pages.
    """
    return NUMBER_AT_AN_END.sub(lambda match: f"#{int(match[0]) - page}", line.casefold(), count=1)
