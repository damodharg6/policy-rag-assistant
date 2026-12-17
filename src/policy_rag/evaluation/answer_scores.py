"""Command: ask every question, score the whole answer, and save the results for the demo page."""

import argparse
import json
import re
import statistics
import sys
import time
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from policy_rag.answers.citations import Statement
from policy_rag.answers.llm import LanguageModelError, OllamaModel
from policy_rag.answers.service import AnswerService, Finished, Outcome, SourcesFound
from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.evaluation.questions import Question, QuestionError, Split, read_questions
from policy_rag.evaluation.search_scores import percentile_95, score_method
from policy_rag.search.models import LocalEmbedder, LocalReranker
from policy_rag.search.searcher import Method, Searcher


@dataclass(frozen=True)
class AnswerResult:
    question: Question
    outcome: Outcome
    text: str
    cites_expected_page: bool
    evidence: float | None
    seconds: float

    @property
    def right(self) -> bool:
        """The right fact with the right page, or "I don't know" when the documents lack it."""
        if self.question.answerable:
            return self.cites_expected_page and has_fact(self.text, self.question.key)
        return self.outcome is not Outcome.ANSWERED


def has_fact(text: str, key: str) -> bool:
    """Look for the expected fact. "2,000" must not match inside "12,000" or "2,000,000"."""
    return any(
        re.search(rf"(?<![\w,]){re.escape(option)}(?![\w]|,\d)", text, re.IGNORECASE)
        for option in key.split("|")
        if option
    )


def ask(service: AnswerService, question: Question) -> AnswerResult:
    started = time.perf_counter()
    events = list(service.answer(question.question))
    seconds = time.perf_counter() - started
    found, finished = events[0], events[-1]
    if not isinstance(found, SourcesFound) or not isinstance(finished, Finished):
        raise TypeError("An answer must start with its sources and end with an outcome")
    statements = [event for event in events if isinstance(event, Statement)]
    cited = [found.sources[number - 1] for line in statements for number in line.sources]
    return AnswerResult(
        question=question,
        outcome=finished.outcome,
        text=" ".join(line.text for line in statements),
        cites_expected_page=any(
            source.file_name == question.file_name and source.page in question.pages
            for source in cited
        ),
        evidence=found.sources[0].score if found.sources else None,
        seconds=seconds,
    )


def share(results: Sequence[AnswerResult]) -> dict[str, int]:
    return {"right": sum(result.right for result in results), "of": len(results)}


def to_markdown(results: Sequence[AnswerResult]) -> str:
    lines = ["| | Question | Expected | The assistant said |", "| --- | --- | --- | --- |"]
    for r in results:
        expected = r.question.answer or "I don't know"
        said = r.text or f"I don't know ({r.outcome})"
        mark = "right" if r.right else "**WRONG**"
        lines.append(f"| {mark} | {r.question.question} | {expected} | {said} |")
    return "\n".join(line.replace("\n", " ") for line in lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--questions", type=Path, default=Path("eval/questions.csv"))
    parser.add_argument("--final", action="store_true", help="use the held-out test questions")
    parser.add_argument("--save", type=Path, default=Path("web/src/demo/results.json"))
    parser.add_argument("--details", type=Path, default=Path("docs/answers-dev.md"))
    arguments = parser.parse_args()
    split = Split.TEST if arguments.final else Split.DEV
    settings = get_settings()
    engine = build_engine(settings.database_url)
    try:
        questions = [q for q in read_questions(arguments.questions) if q.split is split]
        answerable = [q for q in questions if q.answerable]
        searcher = Searcher(engine, LocalEmbedder(), LocalReranker())
        searches = [score_method(searcher, method, answerable) for method in Method]
        model = OllamaModel(settings.llm_url, settings.llm_model)
        service = AnswerService(searcher, model, settings.minimum_evidence)
        ask(service, questions[0])  # load the models before timing
        results = [ask(service, question) for question in questions]
    except (QuestionError, FileNotFoundError, LanguageModelError) as error:
        sys.stderr.write(f"{error}\n")
        return 1
    finally:
        engine.dispose()

    seconds = [result.seconds for result in results]
    summary = {
        "date": date.today().isoformat(),
        "questions": split,
        "search": [
            {
                "method": score.method,
                "found": score.found,
                "of": score.questions,
                "mean_reciprocal_rank": round(score.mean_reciprocal_rank, 3),
                "p95_ms": round(score.p95_ms),
            }
            for score in searches
        ],
        "right_answers": share([r for r in results if r.question.answerable]),
        "cites_right_page": {
            "right": sum(r.cites_expected_page for r in results),
            "of": len(answerable),
        },
        "said_i_dont_know": share([r for r in results if not r.question.answerable]),
        "median_seconds": round(statistics.median(seconds), 1),
        "p95_seconds": round(percentile_95(seconds), 1),
    }
    arguments.save.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    arguments.details.write_text(to_markdown(results), encoding="utf-8")
    sys.stdout.write(json.dumps(summary, indent=2) + "\n")
    for result in results:
        if not result.right:
            sys.stdout.write(
                f"WRONG {result.question.id} evidence {result.evidence}: "
                f"{result.outcome}: {result.text}\n"
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
