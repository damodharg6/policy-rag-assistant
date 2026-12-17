"""Question in, checked answer out."""

from collections.abc import Iterator
from dataclasses import dataclass
from enum import StrEnum
from typing import Protocol

from policy_rag.answers.citations import Statement, check_line, lines_of
from policy_rag.answers.llm import LanguageModel
from policy_rag.answers.prompt import NO_ANSWER, RULES, build_prompt
from policy_rag.search.searcher import Filters, Method, Result

SOURCES = 5


class Search(Protocol):
    def search(
        self, question: str, method: Method, limit: int, filters: Filters | None
    ) -> list[Result]: ...


class Outcome(StrEnum):
    ANSWERED = "answered"
    WEAK_EVIDENCE = "weak_evidence"  # nothing close enough was found, so the model was not asked
    NOT_IN_SOURCES = "not_in_sources"  # the model said the sources do not answer it
    NOT_SUPPORTED = "not_supported"  # every line the model wrote failed the citation check


@dataclass(frozen=True)
class SourcesFound:
    sources: list[Result]


@dataclass(frozen=True)
class Finished:
    outcome: Outcome
    removed: int  # lines that failed the citation check


AnswerEvent = SourcesFound | Statement | Finished


class AnswerService:
    def __init__(self, search: Search, model: LanguageModel, minimum_evidence: float) -> None:
        self._search = search
        self._model = model
        self._minimum_evidence = minimum_evidence

    def answer(self, question: str, filters: Filters | None = None) -> Iterator[AnswerEvent]:
        """Give each line as soon as it is written and checked."""
        sources = self._search.search(question, Method.RERANKED, SOURCES, filters)
        yield SourcesFound(sources)
        if not sources or sources[0].score < self._minimum_evidence:
            yield Finished(Outcome.WEAK_EVIDENCE, removed=0)
            return

        shown = removed = 0
        refused = False
        for line in lines_of(self._model.stream(RULES, build_prompt(question, sources))):
            if not line.strip():
                continue
            if NO_ANSWER in line:
                refused = True
                break
            statement = check_line(line, len(sources))
            if statement is None:
                removed += 1
            else:
                shown += 1
                yield statement
        if shown:
            yield Finished(Outcome.ANSWERED, removed)
        else:
            yield Finished(Outcome.NOT_IN_SOURCES if refused else Outcome.NOT_SUPPORTED, removed)
