from datetime import date
from pathlib import Path

import pytest

from policy_rag.documents.catalog import CatalogError, read_catalog

HEADER = "file_name,title,issued_on,topic\n"


def _write(folder: Path, rows: str) -> Path:
    path = folder / "documents.csv"
    path.write_text(HEADER + rows)
    return path


def test_reads_a_row(tmp_path: Path) -> None:
    [record] = read_catalog(_write(tmp_path, 'kyc.pdf,"KYC, Master Direction",2016-02-25,KYC\n'))
    assert record.title == "KYC, Master Direction"
    assert record.issued_on == date(2016, 2, 25)


@pytest.mark.parametrize(
    ("rows", "message"),
    [
        ("../secret.pdf,A,2020-01-01,KYC\n", "not a path"),
        ("a.txt,A,2020-01-01,KYC\n", "plain .pdf"),
        ("a.pdf,A,01/02/2020,KYC\n", "issued_on"),
        ("a.pdf,,2020-01-01,KYC\n", "Line 2"),
        ("a.pdf,A,2020-01-01,KYC,extra\n", "Line 2"),
        ("a.pdf,A,2020-01-01,KYC\na.pdf,B,2020-01-01,KYC\n", "more than once"),
    ],
)
def test_explains_mistakes(tmp_path: Path, rows: str, message: str) -> None:
    with pytest.raises(CatalogError, match=message):
        read_catalog(_write(tmp_path, rows))


def test_wrong_first_line(tmp_path: Path) -> None:
    path = tmp_path / "documents.csv"
    path.write_text("name,title\n")
    with pytest.raises(CatalogError, match="first line"):
        read_catalog(path)


def test_the_list_in_the_repository_is_valid() -> None:
    read_catalog(Path(__file__).resolve().parents[2] / "data" / "documents.csv")
