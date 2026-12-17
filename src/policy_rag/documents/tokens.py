"""Counts tokens the same way the embedding model does."""

from functools import lru_cache

from tokenizers import Tokenizer

EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"


@lru_cache
def _tokenizer() -> Tokenizer:
    tokenizer = Tokenizer.from_pretrained(EMBEDDING_MODEL)  # downloaded once, then cached
    tokenizer.no_truncation()
    tokenizer.no_padding()
    return tokenizer


def count_tokens(text: str) -> int:
    return len(_tokenizer().encode(text).ids)
