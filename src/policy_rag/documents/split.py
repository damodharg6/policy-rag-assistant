"""Splits pages into small parts that fit the embedding model."""

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass

from policy_rag.documents.models import Page, Part

CountTokens = Callable[[str], int]

SENTENCE_END = re.compile(r"(?<=[.;:?!])\s+(?=[A-Z0-9(\"“])")
NAMED_HEADING = re.compile(r"^(chapter|part|annex|annexure|appendix|schedule)\b[^.;]{0,90}$", re.I)
NUMBERED_HEADING = re.compile(r"^(\d{1,2}(\.\d{1,2}){0,3}\.?|[A-Z]\.)\s+[A-Z][^.;:]{2,90}$")


@dataclass(frozen=True)
class SplitSettings:
    max_tokens: int = 320  # the model reads at most 512, and the question needs room too
    overlap_tokens: int = 60  # repeat a little, so a rule cut in two can still be found
    min_tokens: int = 40  # smaller pieces stay together with the next heading


def split_pages(
    pages: list[Page], count_tokens: CountTokens, settings: SplitSettings | None = None
) -> list[Part]:
    settings = settings or SplitSettings()
    parts: list[Part] = []
    section: str | None = None
    for page in pages:
        for block_section, text in _blocks(page, section, count_tokens, settings.min_tokens):
            section = block_section
            for piece in _pack(text, count_tokens, settings):
                parts.append(Part(len(parts), page.number, section, piece))
    return parts


def is_heading(line: str) -> bool:
    return bool(NAMED_HEADING.match(line) or NUMBERED_HEADING.match(line))


def _blocks(
    page: Page, section: str | None, count_tokens: CountTokens, min_tokens: int
) -> Iterator[tuple[str | None, str]]:
    """Cut one page at its headings. A section carries over from the page before."""
    lines: list[str] = []
    for line in page.text.splitlines():
        if is_heading(line):
            if lines and count_tokens(" ".join(lines)) >= min_tokens:
                yield section, " ".join(lines)
                lines = []
            section = line
        lines.append(line)
    if lines:
        yield section, " ".join(lines)


def _pack(text: str, count_tokens: CountTokens, settings: SplitSettings) -> Iterator[str]:
    """Fill each part with whole sentences, up to the limit."""
    current: list[str] = []
    for sentence in _sentences(text, count_tokens, settings.max_tokens):
        if current and count_tokens(" ".join([*current, sentence])) > settings.max_tokens:
            yield " ".join(current)
            current = _overlap(current, sentence, count_tokens, settings)
        current.append(sentence)
    if current:
        yield " ".join(current)


def _overlap(
    done: list[str], upcoming: str, count_tokens: CountTokens, settings: SplitSettings
) -> list[str]:
    """The last sentences of the finished part, if they are short enough to repeat."""
    kept: list[str] = []
    for sentence in reversed(done[1:]):
        candidate = [sentence, *kept]
        if (
            count_tokens(" ".join(candidate)) > settings.overlap_tokens
            or count_tokens(" ".join([*candidate, upcoming])) > settings.max_tokens
        ):
            break
        kept = candidate
    return kept


def _sentences(text: str, count_tokens: CountTokens, max_tokens: int) -> Iterator[str]:
    for sentence in SENTENCE_END.split(text):
        if count_tokens(sentence) <= max_tokens:
            yield sentence
        else:
            yield from _split_long(sentence.split(" "), count_tokens, max_tokens)


def _split_long(words: list[str], count_tokens: CountTokens, max_tokens: int) -> Iterator[str]:
    """Halve a sentence that is too long, such as a table, until each piece fits."""
    text = " ".join(words)
    if len(words) == 1 or count_tokens(text) <= max_tokens:
        yield text
        return
    middle = len(words) // 2
    yield from _split_long(words[:middle], count_tokens, max_tokens)
    yield from _split_long(words[middle:], count_tokens, max_tokens)
