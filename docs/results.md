# Results

Every number here comes from a command that can be run again.

| Date | Phase | Command | Machine | Result |
| --- | --- | --- | --- | --- |
| 2026-12-17 | 1 | `make test` | Apple M2, 16 GB | 11 of 11 tests passed |
| 2026-12-17 | 1 | `make up` | Apple M2, 16 GB | Healthy; pgvector 1.0.0 |
| 2026-12-17 | 2 | `make test` | Apple M2, 16 GB | 40 of 40 tests passed |
| 2026-12-17 | 2 | `make test-models` | Apple M2, 16 GB | 1 of 1 test passed |
| 2026-12-17 | 3 | `make test-models` | Apple M2, 16 GB | 3 of 3 tests passed |
| 2026-12-17 | 4 | `make test` | Apple M2, 16 GB | 120 of 120 tests passed |
| 2026-12-17 | 5 | `make test` | Apple M2, 16 GB | 179 of 179 tests passed |
| 2026-12-17 | 4 | `make test-llm` (`qwen3.5:4b`, invented documents) | Apple M2, 16 GB | 12 of 12 tests passed |
| 2026-12-17 | 5 | `make test-web` | Apple M2, 16 GB | 13 of 13 tests passed |
| 2026-12-17 | 2 | `make index` | Apple M2, 16 GB | 5 real RBI documents, 334 pages, 745 parts |
| 2026-12-17 | 6 | `make eval` (32 development questions) | Apple M2, 16 GB | Right page in top 5: 24 of 26. Right fact and page: 22 of 26. Correct "I don't know": 5 of 6 |
| 2026-12-17 | 6 | `make test` | Apple M2, 16 GB | 191 of 191 tests passed |
| 2026-12-17 | 6 | `make test-web` | Apple M2, 16 GB | 16 of 16 tests passed |

## What changed the score

All on the same 26 answerable development questions.

| Change | Before | After |
| --- | --- | --- |
| Find headings of real documents correctly (right page in top 5) | 22 | 24 |
| Evidence limit from 0 to -7 (cites the right page) | 13 | 23 |
| Count an answer as right only if the fact is right too | 23 | 22 |
