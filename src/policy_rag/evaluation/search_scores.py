"""Command: compare the four search methods on the same questions."""

import argparse
import math
import sys
import time
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.evaluation.questions import Question, QuestionError, Split, read_questions
from policy_rag.search.models import LocalEmbedder, LocalReranker
from policy_rag.search.searcher import Method, Result, Searcher

TOP = 5


@dataclass(frozen=True)
class SearchScore:
    method: Method
    questions: int
    found: int  # questions with a correct page in the top 5
    mean_reciprocal_rank: float  # 1.0 means the correct page is always first
    p95_ms: float
    missed: tuple[str, ...]


def correct_position(question: Question, results: Sequence[Result]) -> int | None:
    """Position of the first result from a correct page of the correct document."""
    for position, result in enumerate(results, 1):
        if result.file_name == question.file_name and result.page in question.pages:
            return position
    return None


def percentile_95(values: Sequence[float]) -> float:
    """The nearest-rank method: 95% of the values are at or below the answer."""
    return sorted(values)[math.ceil(0.95 * len(values)) - 1]


def score_method(searcher: Searcher, method: Method, questions: Sequence[Question]) -> SearchScore:
    if not questions:
        raise QuestionError("There are no answerable questions to score")
    searcher.search(questions[0].question, method, TOP)  # load the models before timing
    positions, times = [], []
    for question in questions:
        started = time.perf_counter()
        results = searcher.search(question.question, method, TOP)
        times.append((time.perf_counter() - started) * 1000)
        positions.append(correct_position(question, results))
    return SearchScore(
        method=method,
        questions=len(questions),
        found=sum(position is not None for position in positions),
        mean_reciprocal_rank=sum(1 / p for p in positions if p) / len(questions),
        p95_ms=percentile_95(times),
        missed=tuple(q.id for q, p in zip(questions, positions, strict=True) if p is None),
    )


def to_markdown(scores: Sequence[SearchScore]) -> str:
    lines = [
        "| Method | Correct source in top 5 | Mean reciprocal rank | Time, p95 |",
        "| --- | --- | --- | --- |",
    ]
    for s in scores:
        share = 100 * s.found / s.questions
        lines.append(
            f"| {s.method} | {s.found} of {s.questions} ({share:.1f}%) "
            f"| {s.mean_reciprocal_rank:.3f} | {s.p95_ms:.0f} ms |"
        )
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--questions", type=Path, default=Path("eval/questions.csv"))
    parser.add_argument(
        "--final", action="store_true", help="score the held-out test questions, only at the end"
    )
    arguments = parser.parse_args()
    split = Split.TEST if arguments.final else Split.DEV

    engine = build_engine(get_settings().database_url)
    try:
        chosen = [
            q for q in read_questions(arguments.questions) if q.split is split and q.answerable
        ]
        searcher = Searcher(engine, LocalEmbedder(), LocalReranker())
        scores = [score_method(searcher, method, chosen) for method in Method]
    except (QuestionError, FileNotFoundError) as error:
        sys.stderr.write(f"{error}\n")
        return 1
    finally:
        engine.dispose()
    sys.stdout.write(f"Questions: {split}\n\n{to_markdown(scores)}\n")
    for score in scores:
        sys.stdout.write(f"Missed by {score.method}: {', '.join(score.missed) or 'none'}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
