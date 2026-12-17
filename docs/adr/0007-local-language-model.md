# 0007: A local language model, run outside Docker

**Decision:** use Ollama directly on the Mac, with `qwen3.5:4b` as the first choice.

**Why local:** it is free, needs no key, and no question leaves the computer.

**Why not in Docker:** Docker on a Mac cannot use the Apple GPU, so the model would run much slower.

**Why this size:** the download is 3.3 GB. The computer has 16 GB for everything, and Docker already uses
up to 6 GB. The next size (6.6 GB) would leave too little.

**Change it:** set `LLM_MODEL` in `.env`. The model sits behind a small interface, so a hosted one can be
added without changing the rest. Tests use a fake, so CI needs no language model.
