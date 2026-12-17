"""Runs the real models. Start with: make test-models"""

import math

import pytest

from policy_rag.search.models import EMBEDDING_SIZE, LocalEmbedder, LocalReranker

pytestmark = pytest.mark.models

QUESTION = "How long must a bank keep customer records?"
RIGHT = "Regulated entities shall preserve transaction records for at least five years."
WRONG = "The credit card issuer shall not charge a fee without the consent of the cardholder."


def test_embedder_puts_the_right_text_closer() -> None:
    embedder = LocalEmbedder()
    right, wrong = embedder.embed_passages([RIGHT, WRONG])
    question = embedder.embed_question(QUESTION)
    assert len(question) == EMBEDDING_SIZE
    assert math.sumprod(question, right) > math.sumprod(question, wrong)


def test_reranker_scores_the_right_text_higher_and_keeps_the_order() -> None:
    reranker = LocalReranker()
    right, wrong = reranker.score(QUESTION, [RIGHT, WRONG])
    assert right > wrong
    assert reranker.score(QUESTION, [WRONG, RIGHT]) == pytest.approx([wrong, right], abs=0.01)
