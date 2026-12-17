"""Splits pages into small parts that fit the embedding model."""

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass
from itertools import zip_longest

from policy_rag.documents.models import Page, Part

CountTokens = Callable[[str], int]

SENTENCE_END = re.compile(r"(?<=[.;:?!])\s+(?=[A-Z0-9(\"\u201c])")
# A full stop here does not end a sentence: "Rs. 500", "No. 5", "para. 3", and a rule's own "12."
NOT_AN_END = re.compile(
    r"(?:^|[\s(])(?:rs|nos?|paras?|secs?|cl|e\.g|i\.e|viz|dr|mr|ms|\d{1,3}(?:\.\d+)*)\.$",
    re.IGNORECASE,
)

NAMED_HEADING = re.compile(
    r"^(?:chapter|part|annex|annexure|appendix|schedule)"
    r"(?:\s*[-\u2013]?\s*(?:[IVXL]+|\d{1,3}|[A-Z])\b[^.;,]{0,90})?$"
)
NUMBERED_HEADING = re.compile(r"^(?:\d{1,3}\.(?:\d{1,2}\.?){0,3}|[A-Z]\.)\s+[A-Z][^.;:]{2,90}$")
# Words of a full sentence, an amount such as "10.5 Lakh", or the page number in a list of contents.
NOT_A_HEADING = re.compile(
    r"\b(?:shall|may|must|will|is|are|has|have|of this|of the act)\b"
    r"|^[\d.]+\s+(?:lakh|crore|per cent|days|months|years)\b"
    r"|[^\W\d]\s+\d{1,3}$",
    re.IGNORECASE,
)

# A line from a list of contents, "B. Applicability ..... 4", repeats a heading and has no rule.
CONTENTS_LINE = re.compile(r"(?:\.{5,}|\u2026{2,})[.\u2026\s]*\d{1,3}$")
# The first point of a list, such as "a) Banks" or "ii. Banks", comes after a title.
LIST_ITEM = re.compile(r"[a-z]{1,4}[.)]\s")
# A title does not end with these words, so the sentence goes on in the next line.
UNFINISHED = re.compile(
    r"(?:[,/-]|\b(?:a|an|the|of|to|for|and|or|in|on|by|with|as|at|any|its|from|under|that|which))$",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class SplitSettings:
    max_tokens: int = 320  # the model reads at most 512, and the question needs room too
    overlap_tokens: int = 60  # repeat a little, so a rule cut in two can still be found
    min_tokens: int = 20  # a smaller piece stays together with the next heading


def split_pages(
    pages: list[Page], count_tokens: CountTokens, settings: SplitSettings | None = None
) -> list[Part]:
    settings = settings or SplitSettings()
    parts: list[Part] = []
    section: str | None = None  # a section carries over from the page before
    for page in pages:
        blocks, section = _blocks(page, section, count_tokens, settings.min_tokens)
        for block in blocks:
            for piece in _pack(block.text, count_tokens, settings):
                parts.append(Part(len(parts), page.number, block.section, piece))
    return parts


def is_heading(line: str) -> bool:
    if NOT_A_HEADING.search(line) and not re.fullmatch(r"\w+\s+\d{1,3}", line):
        return False
    # "Part A" is a heading, and "part a" in the middle of a sentence is not.
    first, _, rest = line.partition(" ")
    named = line[:1].isupper() and NAMED_HEADING.match(f"{first.casefold()} {rest}".strip())
    return bool(named or NUMBERED_HEADING.match(line))


def _goes_on(line: str, following: str) -> bool:
    # Lines from a list of contents, "B. Applicability ..... 4", repeat a heading and hold no rule.
    goes_on = following[:1].islower() and not LIST_ITEM.match(following)
    return goes_on or UNFINISHED.search(line) is not None


@dataclass(frozen=True)
class _Block:
    section: str | None
    text: str


def _blocks(
    page: Page, section: str | None, count_tokens: CountTokens, min_tokens: int
) -> tuple[list[_Block], str | None]:
    """Cut one page at its headings. Also return the section that is still open at the end.

    A block belongs to the section of its first words, not to a heading that comes later in it.
    """
    blocks: list[_Block] = []
    lines: list[str] = []
    block_section = latest = section
    only_headings = True
    rows = [line for line in page.text.splitlines() if not CONTENTS_LINE.search(line)]
    for line, following in zip_longest(rows, rows[1:], fillvalue=""):
        heading = is_heading(line) and not _goes_on(line, following)
        if heading:
            if not only_headings and count_tokens(" ".join(lines)) >= min_tokens:
                blocks.append(_Block(block_section, " ".join(lines)))
                lines, only_headings = [], True
            latest = line
        if only_headings or block_section is None:
            block_section = latest
        only_headings = only_headings and heading
        lines.append(line)
    if lines:
        blocks.append(_Block(block_section, " ".join(lines)))
    return blocks, latest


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
    for sentence in _split_sentences(text):
        if count_tokens(sentence) <= max_tokens:
            yield sentence
        else:
            yield from _split_long(sentence.split(" "), count_tokens, max_tokens)


def _split_sentences(text: str) -> list[str]:
    sentences: list[str] = []
    for piece in SENTENCE_END.split(text):
        if sentences and NOT_AN_END.search(sentences[-1]):
            sentences[-1] += " " + piece
        else:
            sentences.append(piece)
    return sentences


def _split_long(words: list[str], count_tokens: CountTokens, max_tokens: int) -> Iterator[str]:
    """Halve a sentence that is too long, such as a table, until each piece fits."""
    text = " ".join(words)
    if len(words) == 1 or count_tokens(text) <= max_tokens:
        yield text
        return
    middle = len(words) // 2
    yield from _split_long(words[:middle], count_tokens, max_tokens)
    yield from _split_long(words[middle:], count_tokens, max_tokens)
