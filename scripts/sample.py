"""Add three invented practice documents to the app, or remove them again with --remove."""

import sys
import tempfile
from pathlib import Path

from sqlalchemy import text

from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.documents.index import index_documents
from policy_rag.search.models import LocalEmbedder
from scripts.build_demo import TOPIC, write_documents


def main() -> int:
    engine = build_engine(get_settings().database_url)
    if "--remove" in sys.argv[1:]:
        with engine.begin() as connection:
            removed = connection.execute(
                text("DELETE FROM document WHERE topic = :topic"), {"topic": TOPIC}
            ).rowcount
        sys.stdout.write(f"Removed {removed} practice documents\n")
    else:
        with tempfile.TemporaryDirectory() as name:
            folder = Path(name)
            write_documents(folder)
            report = index_documents(engine, folder / "documents.csv", folder, LocalEmbedder())
        ready = len(report.indexed) + len(report.unchanged)
        sys.stdout.write(f"{ready} practice documents are ready. Reload the website and ask.\n")
    engine.dispose()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
