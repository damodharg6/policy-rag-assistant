from pathlib import Path

import pytest

from policy_rag.documents.extract import UnreadablePdfError, read_pdf
from tests.conftest import MakePdf


def test_keeps_the_real_page_number_when_a_page_is_blank(make_pdf: MakePdf) -> None:
    pdf = read_pdf(make_pdf("a.pdf", [["First rule."], [], ["Third page rule."], []]))
    assert [(page.number, page.text) for page in pdf.pages] == [
        (1, "First rule."),
        (3, "Third page rule."),
    ]
    assert pdf.page_count == 4
    assert pdf.pages_without_text == [2, 4]


def test_removes_repeated_headers_and_page_numbers(make_pdf: MakePdf) -> None:
    pages = [
        [
            "Reserve Bank of India",
            f"Rule number {n} is here.",
            "KYC Direction | Page " + str(n),
            str(n),
        ]
        for n in range(1, 6)
    ]
    texts = [page.text for page in read_pdf(make_pdf("a.pdf", pages)).pages]
    assert texts == [f"Rule number {n} is here." for n in range(1, 6)]


def test_rules_that_differ_only_by_a_number_are_never_removed(make_pdf: MakePdf) -> None:
    pages = [[f"The limit for tier {n} is Rs. {n}0,000."] for n in range(1, 7)]
    texts = [page.text for page in read_pdf(make_pdf("a.pdf", pages)).pages]
    assert texts == [page[0] for page in pages]


def test_short_documents_keep_repeated_lines(make_pdf: MakePdf) -> None:
    pdf = read_pdf(make_pdf("a.pdf", [["Same line.", "One."], ["Same line.", "Two."]]))
    assert all("Same line." in page.text for page in pdf.pages)


def test_a_scan_or_empty_pdf_is_refused(make_pdf: MakePdf) -> None:
    with pytest.raises(UnreadablePdfError, match="OCR"):
        read_pdf(make_pdf("a.pdf", [[], []]))


def test_a_damaged_file_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "a.pdf"
    path.write_bytes(b"not a pdf")
    with pytest.raises(UnreadablePdfError, match="damaged"):
        read_pdf(path)
