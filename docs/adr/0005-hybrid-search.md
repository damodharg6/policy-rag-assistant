# 0005: Merge by position and search every vector

**Decision:** merge keyword and meaning results with reciprocal rank fusion, then re-rank the best 10.
Compare the question with every stored vector, without an approximate index.

**Why merge by position:** the two searches give scores on different scales, so adding them means
nothing. Position is comparable.

**Why the best 10:** each search passes on 20 parts, and re-ranking is the slow step. On 26 development questions,
the first 10 held the right page as often as the first 20.

**Why any word may match:** PostgreSQL normally asks for every word of the question. A question such as
"How long must a bank keep records?" rarely shares every word with the rule. So one shared word is
enough, and parts that match more
different words come first. This needs `ts_rank`. With `ts_rank_cd`, a part that says "bank" eight times
beats the part with the answer.

**Why no vector index:** 20 to 30 documents give a few thousand parts. Checking all of them is fast and
never misses one. An approximate index (HNSW) is faster on millions of rows, but it can miss results,
mostly when a filter is used.

**Change it when:** the p95 time in `docs/results.md` shows that this step is slow.
