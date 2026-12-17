"""Checks each line the model writes. A line without a real source is never shown.

The rule is strict on purpose: every sentence must end with its own source, and nothing may follow
the last source. If we are not sure where a sentence ends, the line is removed.
"""

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass

_NUMBER = r"[0-9]{1,3}"
_NEXT = r"\s*(?:,|;|&|and)\s*"
_ONE = rf"\[\s*(?:sources?\s*:?\s*)?{_NUMBER}(?:{_NEXT}(?:source\s*)?{_NUMBER})*\s*\]"
CITATIONS = re.compile(rf"{_ONE}(?:(?:{_NEXT}|\s*){_ONE})*", re.IGNORECASE)

BULLET = re.compile(r"^(?:[-\u2022\u2013]|[0-9]{1,2}[.)])\s+")
MARKDOWN = re.compile(r"[*`]|^#+\s*|(?<!\w)_|_(?!\w)")
END_MARKS = ".!?\u0964"  # the last one is the Hindi full stop
# The end of a sentence inside the text: "... crore. Banks", "... crore.) Banks", "... crore.Banks"
INNER_END = re.compile(
    rf"(\S*)[{END_MARKS}][\"\u201d'\u2019)]*\s+(?=\S)|([a-z]{{2,}})[{END_MARKS}](?=[A-Z][a-z])"
)
NOT_AN_END = re.compile(
    r"^\W*(?:rs|nos?|paras?|secs?|cl|art|ltd|pvt|co|govt|smt|shri|dr|mr|ms|mrs|vs|viz|etc|e\.g|i\.e"
    r"|[A-Z](?:\.[A-Z])*)$",
    re.IGNORECASE,
)
# Any other bracket or "(Source ...)" may be a made-up reference.
OTHER_REFERENCE = re.compile(r"[\[\]\u3010\u3011]|\(\s*sources?\b", re.IGNORECASE)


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
    line = BULLET.sub("", MARKDOWN.sub("", line.strip())).strip()
    sentences: list[str] = []
    used: list[int] = []
    position = 0
    for match in CITATIONS.finditer(line):
        sentence = line[position : match.start()].strip()
        numbers = [int(number) for number in re.findall(_NUMBER, match[0])]
        if not _is_one_sentence(sentence) or any(not 1 <= n <= source_count for n in numbers):
            return None
        position = match.end()
        if line[position : position + 1] in tuple(END_MARKS):
            sentence = sentence.rstrip(END_MARKS) + line[position]
            position += 1
        sentences.append(sentence)
        used += numbers
    if not sentences or re.search(r"\w", line[position:]):
        return None
    text = re.sub(r"\s+", " ", " ".join(sentences))
    if OTHER_REFERENCE.search(text + line[position:]):
        return None
    return Statement(text, tuple(dict.fromkeys(used)))


def _is_one_sentence(text: str) -> bool:
    if not re.search(r"\w", text) or re.fullmatch(r"sources?\W*", text, re.IGNORECASE):
        return False
    return all(
        match[1] is not None and NOT_AN_END.match(match[1]) for match in INNER_END.finditer(text)
    )
