"""The language model behind a small interface, so it can be swapped or faked in a test."""

from collections.abc import Iterator
from typing import Protocol

import httpx
import ollama

CONTEXT_TOKENS = 4096  # five parts, the rules and the answer fit; more would only use memory
MAX_ANSWER_TOKENS = 500
TIMEOUT_SECONDS = 120
CUT_SHORT = "The answer was cut short, so it may be incomplete. Try a narrower question."


class LanguageModelError(RuntimeError):
    """The model could not answer. The message is safe to show to the user."""


class LanguageModel(Protocol):
    def stream(self, rules: str, prompt: str) -> Iterator[str]:
        """Give the answer in small pieces, as the model writes it."""
        ...


class OllamaModel:
    def __init__(self, url: str, model: str) -> None:
        self._client = ollama.Client(host=url, timeout=TIMEOUT_SECONDS)
        self._model = model

    def stream(self, rules: str, prompt: str) -> Iterator[str]:
        finished = False
        try:
            for piece in self._client.chat(
                model=self._model,
                messages=[
                    {"role": "system", "content": rules},
                    {"role": "user", "content": prompt},
                ],
                stream=True,
                think=False,
                options={
                    "temperature": 0,
                    "num_ctx": CONTEXT_TOKENS,
                    "num_predict": MAX_ANSWER_TOKENS,
                },
            ):
                yield piece.message.content or ""
                finished = piece.done is True and piece.done_reason != "length"
        except ollama.ResponseError as error:
            if error.status_code == 404:
                raise LanguageModelError(
                    f"The language model is missing. Run: ollama pull {self._model}"
                ) from error
            raise LanguageModelError("The language model failed. Please try again.") from error
        except httpx.TimeoutException as error:
            raise LanguageModelError(
                "The language model took too long. Please try again."
            ) from error
        except httpx.RemoteProtocolError as error:
            raise LanguageModelError(CUT_SHORT) from error
        except (ConnectionError, httpx.HTTPError) as error:
            raise LanguageModelError(
                "The language model is not running. Start Ollama and try again."
            ) from error
        if not finished:
            # The last line may be half a rule, so this error stops it from being shown.
            raise LanguageModelError(CUT_SHORT)
