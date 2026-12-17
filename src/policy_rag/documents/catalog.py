"""Reads data/documents.csv, the list of documents to index."""

import csv
from datetime import date
from pathlib import Path, PurePath

from policy_rag.documents.models import DocumentRecord

COLUMNS = ["file_name", "title", "publisher", "issued_on", "topic"]


class CatalogError(ValueError):
    """The document list has a mistake. The message says which row and what to fix."""


def read_catalog(path: Path) -> list[DocumentRecord]:
    with path.open(newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != COLUMNS:
            raise CatalogError(f"{path.name}: the first line must be {','.join(COLUMNS)}")
        records = [_read_row(reader.line_num, row) for row in reader]

    seen: set[str] = set()
    for record in records:
        if record.file_name in seen:
            raise CatalogError(f"{record.file_name} is listed more than once")
        seen.add(record.file_name)
    return records


def _read_row(line: int, row: dict[str, str]) -> DocumentRecord:
    values = {column: (row.get(column) or "").strip() for column in COLUMNS}
    empty = [column for column, value in values.items() if not value]
    if empty or None in row:
        raise CatalogError(f"Line {line}: every row needs exactly {', '.join(COLUMNS)}")

    file_name = values["file_name"]
    # Only a plain name is allowed, so the list can never point outside the PDF folder.
    if PurePath(file_name).name != file_name or not file_name.lower().endswith(".pdf"):
        raise CatalogError(f"Line {line}: file_name must be a plain .pdf name, not a path")
    try:
        issued_on = date.fromisoformat(values["issued_on"])
    except ValueError as error:
        raise CatalogError(f"Line {line}: issued_on must look like 2026-12-17") from error
    return DocumentRecord(
        file_name, values["title"], values["publisher"], issued_on, values["topic"]
    )
