from pathlib import Path

from policy_rag.documents.catalog import read_catalog
from policy_rag.documents.extract import read_pdf
from scripts.build_demo import DOCUMENTS, PUBLISHER, write_documents


def test_the_practice_documents_can_be_indexed_and_are_marked_as_invented(tmp_path: Path) -> None:
    write_documents(tmp_path)
    records = read_catalog(tmp_path / "documents.csv")
    assert [record.title for record in records] == list(DOCUMENTS)
    assert {record.publisher for record in records} == {PUBLISHER}
    assert "Invented" in PUBLISHER
    for record in records:
        assert read_pdf(tmp_path / record.file_name).page_count == len(DOCUMENTS[record.title])
