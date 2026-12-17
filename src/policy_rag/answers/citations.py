"""Checks each line the model writes. A line without a real source is never shown."""

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass

CITATION = re.compile(r"\[\s*(?:source\s*)?(\d+(?:\s*,\s*\d+)*)\s*\]", re.IGNORECASE)
BULLET = re.compile(r"^(?:[-*•]|\d{1,2}[.)])\s+")
# A citation written after the full stop belongs to the sentence before it.
LATE_CITATION = re.compile(r"([.!?])\s*((?:\[[^\]]*\]\s*)+)")
SENTENCE_END = re.compile(r"(?<=[.!?])\s+(?=[A-Z\"“(])")
SHORT_FORMS = re.compile(r"\b(?:e\.g|i\.e|viz|vs|dr|mr|ms)\.$", re.I)


@dataclass(frozen=True)
class Statement:
    text: str  # without the citation marks
    sources: tuple[int, ...]  # numbers of the retrieved parts, beginning at 1


def lines_of(pieces: Iterable[str]) -> Iterator[str]:
    """Join the small pieces from the model into whole lines."""
    waiting = ""
    for piece in pieces:
        *complete, waiting = (waiting + piece).split("\n")
        yield from complete
    yield waiting


def check_line(line: str, source_count: int) -> Statement | None:
    """Return the statement, or None if any sentence has a missing or made-up source."""
    line = LATE_CITATION.sub(r" \2\1 ", BULLET.sub("", line.strip())).strip()
    used: list[int] = []
    for sentence in _sentences(line):
        numbers = [int(n) for group in CITATION.findall(sentence) for n in group.split(",")]
        if not numbers or any(not 1 <= number <= source_count for number in numbers):
            return None
        used += numbers
    text = re.sub(r"\s+([.,;:!?])", r"\1", re.sub(r"\s+", " ", CITATION.sub("", line))).strip()
    if not re.search(r"\w", text):
        return None
    return Statement(text, tuple(dict.fromkeys(used)))


def _sentences(line: str) -> list[str]:
    sentences: list[str] = []
    for piece in SENTENCE_END.split(line):
        if sentences and SHORT_FORMS.search(sentences[-1]):
            sentences[-1] += " " + piece
        else:
            sentences.append(piece)
    return sentences
