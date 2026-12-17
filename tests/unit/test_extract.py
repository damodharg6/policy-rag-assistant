from collections.abc import Callable
from pathlib import Path

import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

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
            f"{n + 1} KYC Direction",
            f"Rule number {n} is here.",
            f"KYC | Page {n} of 6",
            str(n),
        ]
        for n in range(1, 7)
    ]
    texts = [page.text for page in read_pdf(make_pdf("a.pdf", pages)).pages]
    # The first copy of a plain line stays. Page numbers always go.
    assert texts[0] == "Reserve Bank of India\nRule number 1 is here."
    assert texts[1:] == [f"Rule number {n} is here." for n in range(2, 7)]


def test_numbers_that_do_not_follow_the_pages_stay(make_pdf: MakePdf) -> None:
    ends = [["within a period of", "30"], ["February 25,", "2016"], ["Unrated", "100", "150"]]
    pages = [*ends, *([f"Filler {word}."] for word in ("one", "two", "three"))]
    texts = [page.text for page in read_pdf(make_pdf("a.pdf", pages)).pages]
    assert texts == ["\n".join(page) for page in pages]


def test_the_names_of_table_columns_stay_once(make_pdf: MakePdf) -> None:
    pages = [["(Amount in Rs. crore)", f"Row {word} 100 150"] for word in ("a", "b", "c", "d", "e")]
    texts = [page.text for page in read_pdf(make_pdf("a.pdf", pages)).pages]
    assert texts[0] == "(Amount in Rs. crore)\nRow a 100 150"
    assert texts[1] == "Row b 100 150"


def test_a_scanned_page_with_a_typed_header_is_reported(make_pdf: MakePdf) -> None:
    pages = [["RBI Direction", f"Text {word}."] for word in ("a", "b", "c", "d", "e")]
    pages[2] = ["RBI Direction", "Page 3 of 5"]
    assert read_pdf(make_pdf("a.pdf", pages)).pages_without_text == [3]


def test_words_cut_at_the_end_of_a_line(make_pdf: MakePdf) -> None:
    lines = [
        "A customer pays. Every cus-",
        "tomer who is a non-",
        "resident files the e-",
        "KYC form.",
    ]
    [page] = read_pdf(make_pdf("a.pdf", [lines])).pages
    assert (
        page.text == "A customer pays. Every customer who is a non-resident files the e-KYC form."
    )


def _draw(path: Path, draw: Callable[[Canvas], None]) -> str:
    canvas = Canvas(str(path), pagesize=A4)
    draw(canvas)
    canvas.save()
    return read_pdf(path).pages[0].text


def test_a_footnote_mark_does_not_change_an_amount(tmp_path: Path) -> None:
    def draw(canvas: Canvas) -> None:
        canvas.setFont("Helvetica", 12)
        canvas.drawString(50, 740, "The limit is 10")
        end = 50 + canvas.stringWidth("The limit is 10", "Helvetica", 12)
        canvas.setFont("Helvetica", 7)
        canvas.drawString(end, 745, "12")
        canvas.setFont("Helvetica", 12)
        canvas.drawString(end + 10, 740, "per cent of 500.")

    assert _draw(tmp_path / "a.pdf", draw) == "The limit is 10 ¹² per cent of 500."


def test_rows_on_a_sideways_page_stay_apart(tmp_path: Path) -> None:
    def draw(canvas: Canvas) -> None:
        canvas.setPageRotation(90)
        canvas.rotate(90)
        canvas.drawString(50, -100, "1 Cheque return Rs. 500")
        canvas.drawString(50, -116, "2 Duplicate statement Rs. 100")

    text = _draw(tmp_path / "a.pdf", draw)
    assert text == "1 Cheque return Rs. 500\n2 Duplicate statement Rs. 100"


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
