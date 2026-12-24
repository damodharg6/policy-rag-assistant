"""Reads data/questions.csv, the test questions checked by hand."""

import csv
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path

COLUMNS = ["id", "split", "question", "file_name", "pages", "answer", "key"]


class Split(StrEnum):
    DEV = "dev"  # used while building
    TEST = "test"  # kept aside for the final result


class QuestionError(ValueError):
    """The question list has a mistake."""


@dataclass(frozen=True)
class Question:
    id: str
    split: Split
    question: str
    file_name: str | None  # empty when the documents cannot answer it
    pages: frozenset[int]
    answer: str
    key: str = ""  # the fact an answer must contain; "|" separates accepted spellings

    @property
    def answerable(self) -> bool:
        return self.file_name is not None


def read_questions(path: Path) -> list[Question]:
    with path.open(newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != COLUMNS:
            raise QuestionError(f"{path.name}: the first line must be {','.join(COLUMNS)}")
        questions = [_read_row(reader.line_num, row) for row in reader]
    ids = [question.id for question in questions]
    if len(ids) != len(set(ids)):
        raise QuestionError("Every question needs its own id")
    return questions


def _read_row(line: int, row: dict[str, str]) -> Question:
    values = {column: (row.get(column) or "").strip() for column in COLUMNS}
    if not values["id"] or not values["question"]:
        raise QuestionError(f"Line {line}: id and question are required")
    given = {bool(values[name]) for name in ("file_name", "pages", "answer", "key")}
    if len(given) > 1:
        raise QuestionError(f"Line {line}: give file_name, pages, answer and key, or none of them")
    try:
        pages = frozenset(int(page) for page in values["pages"].split(";") if page)
        split = Split(values["split"])
    except ValueError as error:
        raise QuestionError(f"Line {line}: split is dev or test, pages look like 4;5") from error
    return Question(
        id=values["id"],
        split=split,
        question=values["question"],
        file_name=values["file_name"] or None,
        pages=pages,
        answer=values["answer"],
        key=values["key"],
    )
