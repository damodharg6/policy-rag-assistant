"""Four ways to search, from simple to best, so the evaluation can compare them."""

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from typing import Any

from sqlalchemy import Engine, RowMapping, text

from policy_rag.search.models import Embedder, Reranker

CANDIDATES = 20  # how many each search passes on to the next step
# The re-ranker is slow, so it reads only the best of them. On 26 development questions, the
# first 10 held the right page as often as the first 20.
RERANKED = 10
RRF_CONSTANT = 60  # the usual value: stops first place in one list from winning alone


class Method(StrEnum):
    KEYWORD = "keyword"
    VECTOR = "vector"
    HYBRID = "hybrid"
    RERANKED = "reranked"


@dataclass(frozen=True)
class Filters:
    file_names: tuple[str, ...] = ()
    topic: str | None = None
    issued_from: date | None = None
    issued_to: date | None = None


@dataclass(frozen=True)
class Result:
    part_id: int
    file_name: str
    title: str
    publisher: str
    issued_on: date
    page: int
    section: str | None
    text: str
    score: float  # only comparable with scores from the same method


def passage(title: str, section: str | None, part_text: str) -> str:
    """What the models read. The title and section tell them what a short rule is about."""
    return "\n".join(filter(None, [title, section, part_text]))


def merge_rankings(rankings: Sequence[Sequence[int]]) -> list[tuple[int, float]]:
    """Reciprocal rank fusion: uses only positions, so different kinds of score can be mixed."""
    scores: defaultdict[int, float] = defaultdict(float)
    for ranking in rankings:
        for position, part_id in enumerate(ranking, 1):
            scores[part_id] += 1 / (RRF_CONSTANT + position)
    return sorted(scores.items(), key=lambda item: (-item[1], item[0]))


class Searcher:
    def __init__(self, engine: Engine, embedder: Embedder, reranker: Reranker) -> None:
        self._engine = engine
        self._embedder = embedder
        self._reranker = reranker

    def search(
        self,
        question: str,
        method: Method = Method.RERANKED,
        limit: int = 5,
        filters: Filters | None = None,
    ) -> list[Result]:
        filters = filters or Filters()
        match method:
            case Method.KEYWORD:
                return self._keyword(question, filters)[:limit]
            case Method.VECTOR:
                return self._vector(question, filters)[:limit]
            case Method.HYBRID:
                return self._hybrid(question, filters)[:limit]
            case Method.RERANKED:
                return self._rerank(question, self._hybrid(question, filters)[:RERANKED])[:limit]

    def _hybrid(self, question: str, filters: Filters) -> list[Result]:
        lists = [self._keyword(question, filters), self._vector(question, filters)]
        found = {result.part_id: result for results in lists for result in results}
        merged = merge_rankings([[result.part_id for result in results] for results in lists])
        return [_with_score(found[part_id], score) for part_id, score in merged]

    def _rerank(self, question: str, results: list[Result]) -> list[Result]:
        if not results:
            return []
        passages = [passage(r.title, r.section, r.text) for r in results]
        scores = self._reranker.score(question, passages)
        scored = [_with_score(r, s) for r, s in zip(results, scores, strict=True)]
        return sorted(scored, key=lambda r: (-r.score, r.part_id))

    def _keyword(self, question: str, filters: Filters) -> list[Result]:
        # plainto_tsquery asks for every word. A question rarely shares every word with the rule,
        # so any word may match. ts_rank puts parts with more different words first. ts_rank_cd does
        # not: a part that repeats "bank" eight times would beat the part with the answer.
        return self._query(
            """
            SELECT {columns}, ts_rank(p.keywords, q.query, 1) AS score
            FROM part p
            JOIN document d ON d.id = p.document_id
            CROSS JOIN (
                SELECT replace(plainto_tsquery('english', :question)::text, '&', '|')::tsquery
                    AS query
            ) q
            WHERE p.keywords @@ q.query {filters}
            ORDER BY score DESC, p.id
            LIMIT :candidates
            """,
            {"question": question},
            filters,
        )

    def _vector(self, question: str, filters: Filters) -> list[Result]:
        return self._query(
            """
            SELECT {columns}, 1 - (p.embedding <=> CAST(:vector AS vector)) AS score
            FROM part p
            JOIN document d ON d.id = p.document_id
            WHERE true {filters}
            ORDER BY p.embedding <=> CAST(:vector AS vector), p.id
            LIMIT :candidates
            """,
            {"vector": str(self._embedder.embed_question(question))},
            filters,
        )

    def _query(self, template: str, values: dict[str, Any], filters: Filters) -> list[Result]:
        conditions, filter_values = _filter_sql(filters)
        # Only fixed text from this file is put into the SQL. Every user value is a parameter.
        sql = template.format(
            columns="p.id, p.page, p.section, p.text, "
            "d.file_name, d.title, d.publisher, d.issued_on",
            filters=conditions,
        )
        with self._engine.connect() as connection:
            rows = connection.execute(
                text(sql), {**values, **filter_values, "candidates": CANDIDATES}
            ).mappings()
            return [_to_result(row) for row in rows]


def _filter_sql(filters: Filters) -> tuple[str, dict[str, Any]]:
    options: list[tuple[str, str, Any]] = [
        ("d.file_name = ANY(:file_names)", "file_names", list(filters.file_names) or None),
        ("d.topic = :topic", "topic", filters.topic),
        ("d.issued_on >= :issued_from", "issued_from", filters.issued_from),
        ("d.issued_on <= :issued_to", "issued_to", filters.issued_to),
    ]
    used = [(sql, name, value) for sql, name, value in options if value is not None]
    return "".join(f" AND {sql}" for sql, _, _ in used), {name: value for _, name, value in used}


def _to_result(row: RowMapping) -> Result:
    return Result(
        part_id=row["id"],
        file_name=row["file_name"],
        title=row["title"],
        publisher=row["publisher"],
        issued_on=row["issued_on"],
        page=row["page"],
        section=row["section"],
        text=row["text"],
        score=float(row["score"]),
    )


def _with_score(result: Result, score: float) -> Result:
    return Result(**{**result.__dict__, "score": score})
