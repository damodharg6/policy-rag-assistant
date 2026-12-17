from datetime import date
from pathlib import Path

import pytest

from policy_rag.evaluation.questions import Question, QuestionError, Split, read_questions
from policy_rag.evaluation.search_scores import correct_position, percentile_95
from policy_rag.search.searcher import Result, merge_rankings


def test_a_part_found_by_both_searches_beats_first_place_in_one() -> None:
    merged = merge_rankings([[1, 2, 3], [4, 2, 5]])
    assert merged[0][0] == 2
    assert {part_id for part_id, _ in merged} == {1, 2, 3, 4, 5}


def test_merging_is_repeatable_when_scores_are_equal() -> None:
    assert [part_id for part_id, _ in merge_rankings([[9], [3]])] == [3, 9]


def _result(file_name: str, page: int) -> Result:
    return Result(1, file_name, "T", "RBI", date(2020, 1, 1), page, None, "text", 1.0)


def test_the_right_page_of_the_wrong_document_does_not_count() -> None:
    question = Question("q1", Split.DEV, "?", "a.pdf", frozenset({4, 5}), "")
    assert correct_position(question, [_result("b.pdf", 4), _result("a.pdf", 5)]) == 2
    assert correct_position(question, [_result("b.pdf", 4), _result("a.pdf", 6)]) is None


def test_percentile() -> None:
    assert percentile_95([float(n) for n in range(1, 101)]) == 95
    assert percentile_95([7.0]) == 7


HEADER = "id,split,question,file_name,pages,answer\n"


def test_reads_answerable_and_unanswerable_questions(tmp_path: Path) -> None:
    path = tmp_path / "q.csv"
    path.write_text(HEADER + "q1,dev,What?,a.pdf,4;5,Yes\nq2,test,Weather?,,,\n")
    first, second = read_questions(path)
    assert first.pages == {4, 5} and first.answerable
    assert not second.answerable and second.split is Split.TEST


@pytest.mark.parametrize(
    "row",
    ["q1,dev,What?,a.pdf,,\n", "q1,other,What?,a.pdf,4,\n", "q1,dev,What?,a.pdf,four,\n"],
)
def test_refuses_wrong_rows(tmp_path: Path, row: str) -> None:
    path = tmp_path / "q.csv"
    path.write_text(HEADER + row)
    with pytest.raises(QuestionError, match="Line 2"):
        read_questions(path)


def test_the_questions_in_the_repository_are_valid() -> None:
    read_questions(Path(__file__).resolve().parents[2] / "eval" / "questions.csv")
