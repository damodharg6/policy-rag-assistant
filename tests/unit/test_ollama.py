"""Runs the real Ollama client against a small local server that answers like Ollama."""

import json
from collections.abc import Callable, Iterator
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from typing import Any

import pytest

from policy_rag.answers.llm import CONTEXT_TOKENS, LanguageModelError, OllamaModel

Start = Callable[[int, list[dict[str, Any]]], OllamaModel]
received: list[dict[str, Any]] = []


def _piece(text: str, **more: object) -> dict[str, Any]:
    return {"model": "m", "message": {"role": "assistant", "content": text}, "done": False, **more}


@pytest.fixture
def start() -> Iterator[Start]:
    servers: list[HTTPServer] = []
    received.clear()

    def run(status: int, messages: list[dict[str, Any]]) -> OllamaModel:
        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:
                received.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                self.send_response(status)
                self.end_headers()
                self.wfile.writelines(json.dumps(item).encode() + b"\n" for item in messages)

            def log_message(self, format: str, *args: object) -> None:
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        servers.append(server)
        Thread(target=server.serve_forever, daemon=True).start()
        return OllamaModel(f"http://127.0.0.1:{server.server_port}", "m")

    yield run
    for server in servers:
        server.shutdown()
        server.server_close()


def test_sends_the_rules_and_settings_and_returns_the_text(start: Start) -> None:
    model = start(200, [_piece("Five "), _piece("years [1]."), _piece("", done=True)])
    assert list(model.stream("the rules", "the prompt")) == ["Five ", "years [1].", ""]
    [request] = received
    assert request["messages"] == [
        {"role": "system", "content": "the rules"},
        {"role": "user", "content": "the prompt"},
    ]
    assert request["think"] is False
    assert request["options"]["num_ctx"] == CONTEXT_TOKENS
    assert request["options"]["temperature"] == 0


@pytest.mark.parametrize(
    "messages",
    [
        [_piece("Half a"), _piece("", done=True, done_reason="length")],
        [_piece("Half a")],
    ],
)
def test_an_answer_that_is_cut_short_is_an_error(
    start: Start, messages: list[dict[str, Any]]
) -> None:
    with pytest.raises(LanguageModelError, match="cut short"):
        list(start(200, messages).stream("rules", "prompt"))


def test_a_missing_model_says_how_to_get_it(start: Start) -> None:
    with pytest.raises(LanguageModelError, match="ollama pull m"):
        list(start(404, [{"error": "not found"}]).stream("rules", "prompt"))


def test_not_running_gives_a_clear_message() -> None:
    with pytest.raises(LanguageModelError, match="Start Ollama"):
        list(OllamaModel("http://127.0.0.1:9", "m").stream("rules", "prompt"))
