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
        ("Chapter 5", True),
        ("ANNEX", True),
        ("3. Definitions", True),
        ("31 March 2025 in the case of existing customers", False),
        ("5 Lakh in the case of individuals", False),
        ("10.5 Lakh for a company", False),
        ("Part A of this Direction shall apply mutatis mutandis to", False),
        ("Schedule II of the Act, unless the customer submits", False),
        ("schedule commercial banks shall ensure that", False),
        ("46. Regulated Entities shall take the following steps", False),
        ("Annex IV Digital KYC Process 88", False),
    ],
)
def test_is_heading(line: str, expected: bool) -> None:
    assert is_heading(line) is expected


def test_a_short_clause_keeps_its_own_section() -> None:
    settings = SplitSettings(max_tokens=100, overlap_tokens=6, min_tokens=50)
    pages = [
        Page(1, "Chapter II\n20. Record Retention\nRecords shall be kept for"),
        Page(2, "five years.\n21. Reporting\nBanks shall report."),
        Page(3, "Reports go to the head office."),
    ]
    parts = split_pages(pages, count_words, settings)
    assert [part.section for part in parts] == [
        "20. Record Retention",
        "20. Record Retention",
        "21. Reporting",
    ]


def test_an_amount_stays_with_its_sentence() -> None:
    settings = SplitSettings(max_tokens=12, overlap_tokens=0, min_tokens=3)
    text = (
        "12. The bank shall pay a penalty of Rs. 10,00,000 each day. See No. 5 and para. 3 of it."
    )
    parts = split_pages([Page(1, text)], count_words, settings)
    assert [part.text for part in parts] == [
        "12. The bank shall pay a penalty of Rs. 10,00,000 each day.",
        "See No. 5 and para. 3 of it.",
    ]


def test_a_short_title_before_the_first_heading_does_not_hide_the_section() -> None:
    page = Page(1, "Master Direction.\nChapter I\n1. Records\nBanks shall keep records.")
    settings = SplitSettings(max_tokens=100, overlap_tokens=6, min_tokens=50)
    [part] = split_pages([page], count_words, settings)
    assert part.section == "Chapter I"


def test_the_first_line_of_a_long_rule_is_not_a_heading() -> None:
    # Both are real line breaks from RBI documents.
    page = Page(
        1,
        "A. Role of Board\n15. A detailed memorandum reviewing customer service aspects of a\n"
        "bank shall be sent.\n25. The provisions regarding the obligations to the staff\n"
        "under the rules shall apply.",
    )
    parts = split_pages([page], count_words, SplitSettings(100, 6, 5))
    assert {part.section for part in parts} == {"A. Role of Board"}


def test_a_list_of_contents_is_not_a_source() -> None:
    contents = "B. Applicability........ 4\nChapter III- Policy\u2026\u2026\u2026.21"
    pages = [Page(1, f"Table of Contents\n{contents}"), Page(2, contents), Page(3, "A rule.")]
    parts = split_pages(pages, count_words, SMALL)
    assert [(part.page, part.text) for part in parts] == [(1, "Table of Contents"), (3, "A rule.")]


def test_a_title_may_be_followed_by_a_list() -> None:
    page = Page(
        1, "9.1 Small PPIs\nThe limit is low here.\n9.2 Full-KYC PPIs\na) Banks may issue them."
    )
    parts = split_pages([page], count_words, SplitSettings(100, 6, 5))
    assert [part.section for part in parts] == ["9.1 Small PPIs", "9.2 Full-KYC PPIs"]
