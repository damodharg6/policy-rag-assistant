from datetime import date
from pathlib import Path

import pytest

from policy_rag.answers.service import Outcome
from policy_rag.evaluation.answer_scores import AnswerResult, has_fact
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


HEADER = "id,split,question,file_name,pages,answer,key\n"


def test_reads_answerable_and_unanswerable_questions(tmp_path: Path) -> None:
    path = tmp_path / "q.csv"
    path.write_text(HEADER + "q1,dev,What?,a.pdf,4;5,Yes,yes\nq2,test,Weather?,,,,\n")
    first, second = read_questions(path)
    assert first.pages == {4, 5} and first.answerable
    assert not second.answerable and second.split is Split.TEST


@pytest.mark.parametrize(
    "row",
    [
        "q1,dev,What?,a.pdf,,Yes,yes\n",
        "q1,dev,What?,a.pdf,4,Yes,\n",
        "q1,other,What?,a.pdf,4,Yes,yes\n",
        "q1,dev,What?,a.pdf,four,Yes,yes\n",
    ],
)
def test_refuses_wrong_rows(tmp_path: Path, row: str) -> None:
    path = tmp_path / "q.csv"
    path.write_text(HEADER + row)
    with pytest.raises(QuestionError, match="Line 2"):
        read_questions(path)


def test_the_questions_in_the_repository_are_valid() -> None:
    read_questions(Path(__file__).resolve().parents[2] / "eval" / "questions.csv")


@pytest.mark.parametrize(
    ("text", "key", "expected"),
    [
        ("The limit is Rs.2,00,000/-.", "2,00,000", True),
        ("The limit is Rs.1,20,000.", "2,00,000", False),  # a real wrong answer
        ("Up to Rs. 12,000.", "2,000", False),
        ("Up to Rs. 2,000,000.", "2,000", False),
        ("Within Three working days.", "3 working days|three working days", True),
        ("", "escrow", False),
    ],
)
def test_the_fact_must_be_in_the_answer(text: str, key: str, expected: bool) -> None:
    assert has_fact(text, key) is expected


def _answer(page: int, text: str) -> AnswerResult:
    question = Question("q1", Split.DEV, "?", "a.pdf", frozenset({4}), "Rs. 5", "5")
    return AnswerResult(question, Outcome.ANSWERED, text, page == 4, 1.0, 1.0)


def test_a_right_page_with_a_wrong_fact_is_not_a_right_answer() -> None:
    assert _answer(4, "Rs. 5").right
    assert not _answer(4, "Rs. 6").right
    assert not _answer(9, "Rs. 5").right
