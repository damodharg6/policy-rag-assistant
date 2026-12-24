"""Command: pick random parts to check by hand against the PDFs."""

import argparse
import sys
from pathlib import Path

from sqlalchemy import Engine, text

from policy_rag.config import get_settings
from policy_rag.db import build_engine


def build_page_check(engine: Engine, count: int, seed: str) -> str:
    """The same seed always picks the same parts, so a check can be repeated."""
    with engine.connect() as connection:
        rows = connection.execute(
            text(
                """
                SELECT d.title, d.file_name, p.page, p.section, p.text
                FROM part p JOIN document d ON d.id = p.document_id
                ORDER BY md5(:seed || d.file_name || ':' || p.ordinal)
                LIMIT :count
                """
            ),
            {"seed": seed, "count": count},
        ).all()
    lines = [
        f"# Page check: {len(rows)} random parts (seed {seed})",
        "",
        "Open each PDF at the page shown. Change `[ ]` to `[x]` if the text is on that page.",
        "The page is counted from the first page of the file, not the number printed on the paper.",
    ]
    for number, row in enumerate(rows, 1):
        quote = row.text if len(row.text) <= 300 else row.text[:300] + " ..."
        lines += [
            "",
            f"## {number}. {row.title}",
            "",
            f"- [ ] `{row.file_name}`, page **{row.page}**, section: {row.section or 'none'}",
            "",
            f"> {quote}",
        ]
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--count", type=int, default=20)
    parser.add_argument("--seed", default="1")
    parser.add_argument("--output", type=Path, default=Path("data/page-check.md"))
    arguments = parser.parse_args()
    if arguments.output.exists():
        sys.stderr.write(
            f"{arguments.output} already exists. Move it first to keep your answers.\n"
        )
        return 1
    engine = build_engine(get_settings().database_url)
    arguments.output.write_text(
        build_page_check(engine, arguments.count, arguments.seed), encoding="utf-8"
    )
    engine.dispose()
    sys.stdout.write(f"Wrote {arguments.output}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
