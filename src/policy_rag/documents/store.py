"""Saves documents and their parts. A document is always replaced as a whole."""

import hashlib
from pathlib import Path

from sqlalchemy import Connection, text

from policy_rag.documents.models import DocumentRecord, Part
from policy_rag.documents.split import SplitSettings

# Raise this when reading or splitting changes, so every document is indexed again.
PIPELINE_VERSION = 1


def fingerprint(path: Path, record: DocumentRecord, settings: SplitSettings) -> str:
    """Changes when the file, its details or the way we split it changes."""
    digest = hashlib.sha256(path.read_bytes())
    digest.update(repr((record, settings, PIPELINE_VERSION)).encode())
    return digest.hexdigest()


def stored_fingerprint(connection: Connection, file_name: str) -> str | None:
    return connection.execute(
        text("SELECT fingerprint FROM document WHERE file_name = :file_name"),
        {"file_name": file_name},
    ).scalar_one_or_none()


def replace_document(
    connection: Connection,
    record: DocumentRecord,
    document_fingerprint: str,
    page_count: int,
    parts: list[Part],
) -> None:
    """Remove the old version and save the new one. Run this inside one transaction."""
    connection.execute(
        text("DELETE FROM document WHERE file_name = :file_name"), {"file_name": record.file_name}
    )
    document_id = connection.execute(
        text(
            """
            INSERT INTO document (file_name, title, issued_on, topic, fingerprint, page_count)
            VALUES (:file_name, :title, :issued_on, :topic, :fingerprint, :page_count)
            RETURNING id
            """
        ),
        {
            "file_name": record.file_name,
            "title": record.title,
            "issued_on": record.issued_on,
            "topic": record.topic,
            "fingerprint": document_fingerprint,
            "page_count": page_count,
        },
    ).scalar_one()
    connection.execute(
        text(
            """
            INSERT INTO part (document_id, ordinal, page, section, text)
            VALUES (:document_id, :ordinal, :page, :section, :text)
            """
        ),
        [
            {
                "document_id": document_id,
                "ordinal": part.ordinal,
                "page": part.page,
                "section": part.section,
                "text": part.text,
            }
            for part in parts
        ],
    )


def files_not_listed(connection: Connection, listed: set[str]) -> list[str]:
    stored = connection.execute(text("SELECT file_name FROM document ORDER BY file_name")).scalars()
    return [name for name in stored if name not in listed]
