# 0004: Keep text when unsure

**Decision:** remove a line only if it is a page number, or if the same line repeats at the top or bottom
of at least half the pages. Otherwise keep it.

**What happened:** the first version ignored all numbers when it compared lines. "The limit for tier 1..."
and "The limit for tier 2..." then looked like one repeated header, and real rules were deleted. A test
caught it.

**Why:** an extra header in the text does little harm. A missing rule can lead to a wrong answer.
