# 0004: Keep text when unsure

**Decision:** remove a line only if it is a page number, or if the same line repeats at the top or bottom
of at least half the pages. Otherwise keep it.

**What happened:** the first version ignored all numbers when it compared lines. "The limit for tier 1..."
and "The limit for tier 2..." then looked like one repeated header, and real rules were deleted. A test
caught it.

**Page numbers:** a number is a page number only if it goes up by one from page to page. A "30" or "2016"
alone at the top of a page stays. The first copy of a repeated line also stays, because it can be the column
names of a long table.

**Footnote marks:** PDFs often store "10" followed by a small raised "5" as "105". We read the size and
height of each digit, and keep the mark apart as "10 ⁵".

**Why:** an extra header in the text does little harm. A missing rule can lead to a wrong answer.
