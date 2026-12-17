import json
from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from policy_rag.answers.llm import LanguageModelError
from policy_rag.search.searcher import Filters
from tests.conftest import FakeModel, FakeSearch, app_with, found


def _ask(body: dict[str, Any], model: FakeModel, search: FakeSearch) -> list[dict[str, Any]]:
    response = TestClient(app_with(model=model, search=search)).post("/api/ask", json=body)
    assert response.status_code == 200
    return [json.loads(line) for line in response.text.splitlines()]


def test_ask_sends_sources_then_statements_then_finished() -> None:
    search = FakeSearch([found("Records must be preserved for five years.")])
    messages = _ask({"question": "How long?"}, FakeModel("Five years [1]."), search)
    assert [message["type"] for message in messages] == ["sources", "statement", "finished"]
    source = messages[0]["sources"][0]
    assert (source["number"], source["title"], source["page"]) == (1, "KYC Direction", 4)
    assert source["text"] == "Records must be preserved for five years."
    assert messages[1] == {"type": "statement", "text": "Five years.", "sources": [1]}
    assert messages[2] == {"type": "finished", "outcome": "answered", "removed": 0}


def test_filters_reach_the_search() -> None:
    search = FakeSearch([])
    body = {
        "question": "How?",
        "file_names": ["a.pdf"],
        "topic": "KYC",
        "issued_from": "2020-01-01",
    }
    _ask(body, FakeModel(), search)
    assert search.filters == Filters(("a.pdf",), "KYC", date(2020, 1, 1), None)


def test_a_model_error_is_explained() -> None:
    model = FakeModel("One [1].\n", error=LanguageModelError("Start Ollama and try again."))
    messages = _ask({"question": "How long?"}, model, FakeSearch([found("text")]))
    assert messages[-1] == {"type": "error", "message": "Start Ollama and try again."}


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"question": "  a  "},
        {"question": "a" * 501},
        {"question": "How long?", "issued_from": "2021-01-01", "issued_to": "2020-01-01"},
    ],
)
def test_bad_questions_are_refused(body: dict[str, Any]) -> None:
    assert TestClient(app_with()).post("/api/ask", json=body).status_code == 422


def test_documents() -> None:
    [document] = TestClient(app_with()).get("/api/documents").json()
    assert document["title"] == "KYC Direction"


def test_a_surprise_error_still_ends_with_a_message() -> None:
    model = FakeModel("One [1].\n", error=ValueError("secret detail"))
    messages = _ask({"question": "How long?"}, model, FakeSearch([found("text")]))
    assert messages[-1]["type"] == "error"
    assert "secret" not in messages[-1]["message"]


def test_removed_lines_are_counted() -> None:
    messages = _ask({"question": "How?"}, FakeModel("One [9]."), FakeSearch([found("text")]))
    assert messages[-1] == {"type": "finished", "outcome": "not_supported", "removed": 1}
