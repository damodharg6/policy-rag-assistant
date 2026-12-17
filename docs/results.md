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
