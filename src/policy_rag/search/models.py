"""The two local models behind small interfaces, so each can be swapped or faked in a test."""

import os
from collections.abc import Sequence
from functools import cached_property
from pathlib import Path
from typing import Protocol

from fastembed import TextEmbedding
from fastembed.rerank.cross_encoder import TextCrossEncoder

from policy_rag.documents.tokens import EMBEDDING_MODEL

RERANKER_MODEL = "BAAI/bge-reranker-base"
EMBEDDING_SIZE = 384
# The makers of the embedding model say to put this before a question, but not before a document.
QUESTION_PREFIX = "Represent this sentence for searching relevant passages: "
BATCH_SIZE = 16
# The library's own default is a temporary folder, so it would download the models again and again.
MODEL_FOLDER = os.environ.get("FASTEMBED_CACHE_PATH", str(Path.home() / ".cache" / "fastembed"))

Vector = list[float]


class Embedder(Protocol):
    @property
    def name(self) -> str: ...
    def embed_passages(self, passages: Sequence[str]) -> list[Vector]: ...
    def embed_question(self, question: str) -> Vector: ...


class Reranker(Protocol):
    def score(self, question: str, passages: Sequence[str]) -> list[float]:
        """One number per passage. Higher means it answers the question better."""
        ...


class LocalEmbedder:
    name = EMBEDDING_MODEL

    @cached_property
    def _model(self) -> TextEmbedding:
        return TextEmbedding(EMBEDDING_MODEL, cache_dir=MODEL_FOLDER)

    def embed_passages(self, passages: Sequence[str]) -> list[Vector]:
        return [vector.tolist() for vector in self._model.embed(passages, batch_size=BATCH_SIZE)]

    def embed_question(self, question: str) -> Vector:
        return self.embed_passages([QUESTION_PREFIX + question])[0]


class LocalReranker:
    @cached_property
    def _model(self) -> TextCrossEncoder:
        return TextCrossEncoder(RERANKER_MODEL, cache_dir=MODEL_FOLDER)

    def score(self, question: str, passages: Sequence[str]) -> list[float]:
        return [float(s) for s in self._model.rerank(question, passages, batch_size=BATCH_SIZE)]
