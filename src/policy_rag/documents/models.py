"""The small data types passed between the steps of the pipeline."""

from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class DocumentRecord:
    """One row of the document list, written by hand."""

    file_name: str
    title: str
    publisher: str
    issued_on: date
    topic: str


@dataclass(frozen=True)
class Page:
    number: int  # as counted from the start of the PDF, beginning at 1
    text: str


@dataclass(frozen=True)
class Part:
    """A piece of one page. It never crosses a page, so its page number is always exact."""

    ordinal: int
    page: int
    section: str | None
    text: str
