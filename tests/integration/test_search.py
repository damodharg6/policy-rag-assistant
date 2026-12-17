from collections.abc import Iterator
from datetime import date
from pathlib import Path

import pytest
from sqlalchemy import URL, Engine

from policy_rag.db import build_engine
from policy_rag.documents.index import index_documents
from policy_rag.evaluation.questions import Question, Split
from policy_rag.evaluation.search_scores import score_method, to_markdown
from policy_rag.search.searcher import CANDIDATES, Filters, Method, Searcher
from tests.conftest import FakeEmbedder, FakeReranker, MakePdf, count_words
from tests.integration.conftest import migrate

pytestmark = pytest.mark.integration


@pytest.fixture
def engine(empty_database_url: URL, tmp_path: Path, make_pdf: MakePdf) -> Iterator[Engine]:
    migrate(empty_database_url)
    engine = build_engine(empty_database_url)
    make_pdf("kyc.pdf", [["Banks verify customer identity."], ["Records are kept for five years."]])
    make_pdf("cards.pdf", [["Lost card liability is zero."], ["Card fees need consent."]])
    make_pdf("many.pdf", [[f"Filler page about audits {n}."] for n in range(30)])
    (tmp_path / "list.csv").write_text(
        "file_name,title,publisher,issued_on,topic\n"
        "kyc.pdf,KYC,RBI,2016-02-25,KYC\ncards.pdf,Cards,RBI,2022-04-21,Cards\n"
        "many.pdf,Audit,RBI,2010-01-01,Audit\n"
    )
    report = index_documents(engine, tmp_path / "list.csv", tmp_path, FakeEmbedder(), count_words)
    assert not report.failed
    yield engine
    engine.dispose()


@pytest.mark.parametrize("method", list(Method))
def test_every_method_finds_the_right_page(engine: Engine, method: Method) -> None:
    searcher = Searcher(engine, FakeEmbedder(), FakeReranker("five years"))
    best = searcher.search("How many years are records kept?", method)[0]
    assert (best.file_name, best.page) == ("kyc.pdf", 2)


@pytest.mark.parametrize("method", list(Method))
def test_filters_apply_to_every_method(engine: Engine, method: Method) -> None:
    searcher = Searcher(engine, FakeEmbedder(), FakeReranker("x"))
    question = "customer records card audits"
    for filters in (
        Filters(topic="Cards"),
        Filters(file_names=("cards.pdf",)),
        Filters(issued_from=date(2020, 1, 1)),
    ):
        results = searcher.search(question, method, filters=filters)
        assert {result.file_name for result in results} == {"cards.pdf"}
    old = searcher.search(question, method, filters=Filters(issued_to=date(2015, 1, 1)))
    assert {result.file_name for result in old} == {"many.pdf"}


def test_the_reranker_sees_a_fixed_number_of_parts(engine: Engine) -> None:
    reranker = FakeReranker("x")
    results = Searcher(engine, FakeEmbedder(), reranker).search("audits and records", limit=5)
    assert len(results) == 5
    assert reranker.calls == [CANDIDATES]


@pytest.mark.parametrize(
    "question", ["the of and", "'; DROP TABLE part; --", "a & | ! ( :*", "₹ ?"]
)
@pytest.mark.parametrize("method", list(Method))
def test_strange_questions_are_safe(engine: Engine, method: Method, question: str) -> None:
    searcher = Searcher(engine, FakeEmbedder(), FakeReranker("x"))
    searcher.search(question, method)
    assert searcher.search("records", Method.KEYWORD)


def test_more_matching_words_beat_one_repeated_word(
    empty_database_url: URL, tmp_path: Path, make_pdf: MakePdf
) -> None:
    migrate(empty_database_url)
    engine = build_engine(empty_database_url)
    repeated = " ".join(["The bank met the bank near the other bank."] * 3)
    make_pdf(
        "a.pdf", [[repeated], ["A bank shall keep each record as long as", "the account is open."]]
    )
    (tmp_path / "list.csv").write_text(
        "file_name,title,publisher,issued_on,topic\na.pdf,A,RBI,2020-01-01,A\n"
    )
    index_documents(engine, tmp_path / "list.csv", tmp_path, FakeEmbedder(), count_words)
    searcher = Searcher(engine, FakeEmbedder(), FakeReranker("x"))
    [first, _] = searcher.search("How long must a bank keep records?", Method.KEYWORD)
    engine.dispose()
    assert first.page == 2


def test_scores(engine: Engine) -> None:
    questions = [
        Question("q1", Split.DEV, "How long are records kept?", "kyc.pdf", frozenset({2}), ""),
        Question("q2", Split.DEV, "records", "cards.pdf", frozenset({99}), ""),
    ]
    searcher = Searcher(engine, FakeEmbedder(), FakeReranker("five years"))
    score = score_method(searcher, Method.RERANKED, questions)
    assert (score.found, score.questions, score.missed) == (1, 2, ("q2",))
    assert score.mean_reciprocal_rank == 0.5
    assert "1 of 2 (50.0%)" in to_markdown([score])
