"""Command: read the document list and index every new or changed PDF."""

import argparse
import sys
from dataclasses import dataclass, field
from pathlib import Path

from sqlalchemy import Engine

from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.documents.catalog import CatalogError, read_catalog
from policy_rag.documents.extract import UnreadablePdfError, read_pdf
from policy_rag.documents.split import CountTokens, SplitSettings, split_pages
from policy_rag.documents.store import (
    files_not_listed,
    fingerprint,
    replace_document,
    stored_fingerprint,
)
from policy_rag.documents.tokens import count_tokens
from policy_rag.search.models import Embedder, LocalEmbedder
from policy_rag.search.searcher import passage


@dataclass
class IndexReport:
    indexed: list[str] = field(default_factory=list)
    unchanged: list[str] = field(default_factory=list)
    failed: dict[str, str] = field(default_factory=dict)
    pages_without_text: dict[str, list[int]] = field(default_factory=dict)
    not_listed: list[str] = field(default_factory=list)
    parts: int = 0


def index_documents(
    engine: Engine,
    catalog_path: Path,
    pdf_folder: Path,
    embedder: Embedder,
    count: CountTokens = count_tokens,
    settings: SplitSettings | None = None,
) -> IndexReport:
    """Index each document on its own, so one bad file does not stop the others."""
    settings = settings or SplitSettings()
    report = IndexReport()
    records = read_catalog(catalog_path)
    for record in records:
        path = pdf_folder / record.file_name
        if not path.is_file():
            report.failed[record.file_name] = "file not found in the PDF folder"
            continue
        current = fingerprint(path, record, settings, embedder.name)
        with engine.begin() as connection:
            if stored_fingerprint(connection, record.file_name) == current:
                report.unchanged.append(record.file_name)
                continue
            try:
                pdf = read_pdf(path)
            except UnreadablePdfError as error:
                report.failed[record.file_name] = str(error)
                continue
            parts = split_pages(pdf.pages, count, settings)
            if not parts:
                report.failed[record.file_name] = "nothing left after removing headers"
                continue
            vectors = embedder.embed_passages(
                [passage(record.title, part.section, part.text) for part in parts]
            )
            replace_document(connection, record, current, pdf.page_count, parts, vectors)
            report.indexed.append(record.file_name)
            report.parts += len(parts)
            if pdf.pages_without_text:
                report.pages_without_text[record.file_name] = pdf.pages_without_text
    with engine.connect() as connection:
        report.not_listed = files_not_listed(connection, {record.file_name for record in records})
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path("data/documents.csv"))
    parser.add_argument("--pdfs", type=Path, default=Path("data/pdfs"))
    arguments = parser.parse_args()

    engine = build_engine(get_settings().database_url)
    try:
        report = index_documents(engine, arguments.catalog, arguments.pdfs, LocalEmbedder())
    except (CatalogError, FileNotFoundError) as error:
        sys.stderr.write(f"{error}\n")
        return 1
    finally:
        engine.dispose()

    sys.stdout.write(
        f"Indexed {len(report.indexed)} documents ({report.parts} parts), "
        f"{len(report.unchanged)} unchanged, {len(report.failed)} failed\n"
    )
    for name, reason in report.failed.items():
        sys.stdout.write(f"  FAILED {name}: {reason}\n")
    for name, numbers in report.pages_without_text.items():
        sys.stdout.write(f"  No text on pages {numbers} of {name}: blank or scanned\n")
    for name in report.not_listed:
        sys.stdout.write(f"  Still stored but no longer in the list: {name}\n")
    return 1 if report.failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
