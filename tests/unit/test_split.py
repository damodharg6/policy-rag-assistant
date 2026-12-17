import pytest

from policy_rag.documents.models import Page
from policy_rag.documents.split import SplitSettings, is_heading, split_pages
from tests.conftest import count_words

SMALL = SplitSettings(max_tokens=20, overlap_tokens=6, min_tokens=3)


def _text(sentences: int) -> str:
    return " ".join(f"Rule {n} says that banks must check." for n in range(sentences))


def test_every_part_is_an_exact_piece_of_its_own_page() -> None:
    pages = [Page(1, _text(12)), Page(4, _text(9).replace("banks", "lenders"))]
    parts = split_pages(pages, count_words, SMALL)
    by_number = {page.number: page.text for page in pages}
    assert {part.page for part in parts} == {1, 4}
    assert all(part.text in by_number[part.page] for part in parts)
    assert [part.ordinal for part in parts] == list(range(len(parts)))


def test_no_part_is_too_long_and_no_word_is_lost() -> None:
    page = Page(1, _text(30) + " " + "word " * 70 + "end")
    parts = split_pages([page], count_words, SMALL)
    assert max(count_words(part.text) for part in parts) <= SMALL.max_tokens
    assert set(page.text.split()) == {word for part in parts for word in part.text.split()}


def test_neighbours_share_a_short_overlap() -> None:
    settings = SplitSettings(max_tokens=21, overlap_tokens=7, min_tokens=3)
    first, second, *_ = split_pages([Page(1, _text(9))], count_words, settings)
    assert first.text.split(". ")[-1].rstrip(".") in second.text


def test_headings_start_a_new_part_and_carry_over_to_the_next_page() -> None:
    pages = [
        Page(1, "Opening words of the direction.\n3. Customer Due Diligence\nBanks must verify."),
        Page(2, "This page continues the same section."),
    ]
    parts = split_pages(pages, count_words, SMALL)
    assert [part.section for part in parts] == [
        None,
        "3. Customer Due Diligence",
        "3. Customer Due Diligence",
    ]


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        ("Chapter II", True),
        ("Annex I Digital KYC Process", True),
        ("12.3 Periodic Updation", True),
        ("3. Banks shall verify the identity of every customer.", False),
        ("Part of the loan may be repaid early.", False),
        ("2016 was the first year", False),
    ],
)
def test_is_heading(line: str, expected: bool) -> None:
    assert is_heading(line) is expected
