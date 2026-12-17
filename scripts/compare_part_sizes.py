"""Compare part sizes on the development questions, in a separate database. Takes several minutes.

The result is written to docs/paper/part-sizes.json, which the paper reads.
"""

import json
import statistics
import sys
import time
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text

from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.documents.index import index_documents
from policy_rag.documents.split import SplitSettings
from policy_rag.documents.tokens import count_tokens
from policy_rag.evaluation.questions import Split, read_questions
from policy_rag.evaluation.search_scores import correct_position
from policy_rag.search.models import LocalEmbedder, LocalReranker
from policy_rag.search.searcher import Method, Searcher

ROOT = Path(__file__).resolve().parent.parent
DATABASE = "policy_rag_sizes"
SIZES = [SplitSettings(320, 60, 20), SplitSettings(220, 40, 20)]


def main() -> int:
    url = get_settings().database_url
    admin = build_engine(url).execution_options(isolation_level="AUTOCOMMIT")
    embedder, reranker = LocalEmbedder(), LocalReranker()
    questions = [
        q
        for q in read_questions(ROOT / "eval" / "questions.csv")
        if q.answerable and q.split is Split.DEV
    ]
    rows = []
    for size in SIZES:
        with admin.connect() as connection:
            connection.execute(text(f"DROP DATABASE IF EXISTS {DATABASE}"))
            connection.execute(text(f"CREATE DATABASE {DATABASE}"))
        engine = build_engine(url.set(database=DATABASE))
        config = Config(ROOT / "alembic.ini")
        config.attributes["database_url"] = engine.url
        command.upgrade(config, "head")
        report = index_documents(
            engine,
            ROOT / "data" / "documents.csv",
            ROOT / "data" / "pdfs",
            embedder,
            count_tokens,
            size,
        )
        searcher = Searcher(engine, embedder, reranker)
        found, seconds = 0, []
        for question in questions:
            started = time.perf_counter()
            results = searcher.search(question.question, Method.RERANKED, 5)
            seconds.append(time.perf_counter() - started)
            found += correct_position(question, results) is not None
        rows.append(
            {
                "max_tokens": size.max_tokens,
                "parts": report.parts,
                "found": found,
                "of": len(questions),
                "median_seconds": round(statistics.median(seconds), 1),
            }
        )
        sys.stdout.write(f"{rows[-1]}\n")
        engine.dispose()
    with admin.connect() as connection:
        connection.execute(text(f"DROP DATABASE IF EXISTS {DATABASE}"))
    admin.dispose()
    target = ROOT / "docs" / "paper" / "part-sizes.json"
    target.write_text(json.dumps(rows, indent=2) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
