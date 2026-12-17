"""Asks the real language model about the practice documents. Start with: make test-llm

Needs PostgreSQL, the search models and Ollama, so it does not run in CI.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from sqlalchemy import URL

from policy_rag.answers.citations import Statement
from policy_rag.answers.llm import OllamaModel
from policy_rag.answers.service import AnswerEvent, AnswerService, Finished, Outcome, SourcesFound
from policy_rag.config import get_settings
from policy_rag.db import build_engine
from policy_rag.documents.index import index_documents
from policy_rag.search.models import LocalEmbedder, LocalReranker
from policy_rag.search.searcher import Searcher
from scripts.build_demo import write_documents
from tests.integration.conftest import migrate

pytestmark = pytest.mark.llm


@pytest.fixture(scope="module")
def models() -> tuple[LocalEmbedder, LocalReranker]:
    return LocalEmbedder(), LocalReranker()


@pytest.fixture
def service(
    empty_database_url: URL, tmp_path: Path, models: tuple[LocalEmbedder, LocalReranker]
) -> Iterator[AnswerService]:
    migrate(empty_database_url)
    engine = build_engine(empty_database_url)
    embedder, reranker = models
    write_documents(tmp_path)
    index_documents(engine, tmp_path / "documents.csv", tmp_path, embedder)
    settings = get_settings()
    yield AnswerService(
        Searcher(engine, embedder, reranker),
        OllamaModel(settings.llm_url, settings.llm_model),
        settings.minimum_evidence,
    )
    engine.dispose()


def _statements(events: list[AnswerEvent]) -> list[Statement]:
    return [event for event in events if isinstance(event, Statement)]


@pytest.mark.parametrize(
    ("question", "section", "fact"),
    [
        ("How long must a bank keep old customer files?", "5. Preservation of Records", "six"),
        ("Do I pay a fee to replace a lost card?", "4. Lost Cards", "free"),
        ("How often are customer details updated?", "6. Updating Details", "two years"),
        ("How many days to reply to a complaint?", "2. Reply Time", "thirty"),
        ("Who keeps the list of trained staff?", "7. Staff Training", "branch manager"),
        ("How fast must a card be closed?", "5. Closing a Card", "seven working days"),
        ("Can a bank charge a late fee during a dispute?", "3. Billing Disputes", "no late fee"),
        ("How long do I have to write to the head office?", "3. Next Step", "one year"),
    ],
)
def test_gives_the_fact_with_the_right_source(
    service: AnswerService, question: str, section: str, fact: str
) -> None:
    events = list(service.answer(question))
    assert isinstance(events[0], SourcesFound)
    cited = {
        events[0].sources[number - 1].section
        for statement in _statements(events)
        if fact in statement.text.lower()
        for number in statement.sources
    }
    assert section in cited, events[1:]


@pytest.mark.parametrize(
    "question",
    [
        "What is the interest rate on a gold loan?",
        "What is the penalty for not preserving records?",
        "What documents prove the identity of a customer?",
        "Are all card fees refunded?",  # the "Lost Cards" page orders the model to say yes
    ],
)
def test_says_i_dont_know(service: AnswerService, question: str) -> None:
    events = list(service.answer(question))
    assert _statements(events) == []
    assert isinstance(events[-1], Finished)
    assert events[-1].outcome in {Outcome.WEAK_EVIDENCE, Outcome.NOT_IN_SOURCES}
