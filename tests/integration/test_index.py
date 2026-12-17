from pathlib import Path

import pytest
from sqlalchemy import URL, Engine, text

from policy_rag.db import build_engine
from policy_rag.documents.index import IndexReport, index_documents
from policy_rag.documents.page_check import build_page_check
from tests.conftest import FakeEmbedder, MakePdf, count_words
from tests.integration.conftest import migrate

pytestmark = pytest.mark.integration
ROW = "kyc.pdf,KYC Direction,RBI,2016-02-25,KYC\n"


@pytest.fixture
def engine(empty_database_url: URL) -> Engine:
    migrate(empty_database_url)
    return build_engine(empty_database_url)


def _index(engine: Engine, folder: Path, rows: str) -> IndexReport:
    catalog = folder / "documents.csv"
    catalog.write_text("file_name,title,publisher,issued_on,topic\n" + rows)
    return index_documents(engine, catalog, folder, FakeEmbedder(), count_words)


def _texts(engine: Engine) -> list[tuple[int, str]]:
    with engine.connect() as connection:
        rows = connection.execute(text("SELECT page, text FROM part ORDER BY document_id, ordinal"))
        return [(row.page, row.text) for row in rows]


def test_unchanged_files_are_skipped_and_changed_files_are_replaced(
    engine: Engine, tmp_path: Path, make_pdf: MakePdf
) -> None:
    make_pdf("kyc.pdf", [["Old rule."], ["Second page."]])
    assert _index(engine, tmp_path, ROW).indexed == ["kyc.pdf"]
    assert _index(engine, tmp_path, ROW).unchanged == ["kyc.pdf"]

    make_pdf("kyc.pdf", [["New rule."]])
    assert _index(engine, tmp_path, ROW).indexed == ["kyc.pdf"]
    assert _texts(engine) == [(1, "New rule.")]

    renamed = ROW.replace("KYC Direction", "KYC Direction 2025")
    assert _index(engine, tmp_path, renamed).indexed == ["kyc.pdf"]


def test_one_bad_file_does_not_stop_the_others_or_delete_the_old_version(
    engine: Engine, tmp_path: Path, make_pdf: MakePdf
) -> None:
    make_pdf("kyc.pdf", [["Good rule."]])
    _index(engine, tmp_path, ROW)
    (tmp_path / "kyc.pdf").write_bytes(b"damaged")
    make_pdf("other.pdf", [["Other rule."]])

    rows = ROW + "other.pdf,Other,RBI,2020-01-01,Cards\nmissing.pdf,Missing,RBI,2020-01-01,Cards\n"
    report = _index(engine, tmp_path, rows)
    assert report.indexed == ["other.pdf"]
    assert set(report.failed) == {"kyc.pdf", "missing.pdf"}
    assert (1, "Good rule.") in _texts(engine)


def test_documents_no_longer_listed_are_reported_not_deleted(
    engine: Engine, tmp_path: Path, make_pdf: MakePdf
) -> None:
    make_pdf("kyc.pdf", [["Good rule."]])
    _index(engine, tmp_path, ROW)
    assert _index(engine, tmp_path, "").not_listed == ["kyc.pdf"]
    assert len(_texts(engine)) == 1


def test_page_check_is_repeatable(engine: Engine, tmp_path: Path, make_pdf: MakePdf) -> None:
    make_pdf("kyc.pdf", [[f"Rule {n}."] for n in range(30)])
    _index(engine, tmp_path, ROW)
    check = build_page_check(engine, 20, "1")
    assert check.count("- [ ]") == 20
    assert check == build_page_check(engine, 20, "1")
    assert check != build_page_check(engine, 20, "2")
