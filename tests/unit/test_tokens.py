import pytest

from policy_rag.documents.tokens import count_tokens

pytestmark = pytest.mark.models


def test_counts_like_the_embedding_model_and_never_cuts_off() -> None:
    # 9 words, the full stop, and the two marks the model adds at the start and end
    assert count_tokens("Banks must check the name of every new customer.") == 12
    assert count_tokens("bank " * 900) == 902
