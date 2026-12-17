import pytest

from policy_rag.answers.citations import Statement, check_line, lines_of


@pytest.mark.parametrize(
    ("line", "expected"),
    [
        (
            "Records are kept for five years [2].",
            Statement("Records are kept for five years.", (2,)),
        ),
        ("Records are kept. [2]", Statement("Records are kept.", (2,))),
        ("- Banks must check [1][3].", Statement("Banks must check.", (1, 3))),
        ("2. Banks must check [1, 3].", Statement("Banks must check.", (1, 3))),
        ("Banks must check [Source 1].", Statement("Banks must check.", (1,))),
        ("First rule [1]. Second rule [2].", Statement("First rule. Second rule.", (1, 2))),
        ("The fee is Rs. 500 under No. 5 [1].", Statement("The fee is Rs. 500 under No. 5.", (1,))),
        ("Use an ID, e.g. Aadhaar [1].", Statement("Use an ID, e.g. Aadhaar.", (1,))),
    ],
)
def test_accepts_real_sources(line: str, expected: Statement) -> None:
    assert check_line(line, source_count=5) == expected


@pytest.mark.parametrize(
    "line",
    [
        "Records are kept for five years.",  # no source
        "Records are kept for five years [6].",  # only five parts were found
        "Records are kept for five years [0].",
        "Records are kept for five years [1][99].",  # one real, one made up
        "Records are kept for five years [1, 99].",
        "Made up first sentence. Real second sentence [1].",
        "Real first sentence [1]. Made up second sentence.",
        "Real first sentence. [1] Made up second sentence.",
        "Records are kept [1-99].",
        "Records are kept [RBI 2016].",
        "Records are kept (1).",
        "[1]",
        "",
    ],
)
def test_rejects_missing_and_made_up_sources(line: str) -> None:
    assert check_line(line, source_count=5) is None


def test_nothing_is_accepted_when_nothing_was_found() -> None:
    assert check_line("Records are kept [1].", source_count=0) is None


def test_lines_are_joined_from_pieces() -> None:
    assert list(lines_of(["Fir", "st\nSec", "ond", "\n", "Last"])) == ["First", "Second", "Last"]
