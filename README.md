# Policy RAG Assistant

Ask a question about RBI rules in plain English and get an answer with the exact document and
page, or an honest "I don't know".

> For study only. This is not legal or financial advice. Source documents: Reserve Bank of India.

## The problem

RBI rules are long documents. Finding one rule takes time, and a normal chatbot may invent an
answer. This assistant searches the real documents first. A language model then answers only from
what was found, and code checks every source it gives.

## Progress

| Phase | What it adds | Status |
| --- | --- | --- |
| 1. Setup | Database, API, health check, tests, CI | Done on my Mac; CI runs after the first push |
| 2. Document pipeline | Read PDFs, split them, keep page numbers | Next |
| 3. Search | Keyword, meaning and hybrid search, then re-ranking | Planned |
| 4. Answers | Cited answers, citation check, "I don't know" | Planned |
| 5. Website | Chat with a source panel | Planned |
| 6. Evaluation | Real scores on 100 questions | Planned |

## Workflow

```mermaid
flowchart LR
    PDF["RBI PDFs"] --> SPLIT["Read and split<br/>(phase 2)"]
    SPLIT --> DB[("PostgreSQL + pgvector<br/>(phase 1)")]
    Q["Question"] --> SEARCH["Keyword + meaning search<br/>(phase 3)"]
    DB --> SEARCH --> RERANK["Re-rank, keep best 5<br/>(phase 3)"]
    RERANK --> LLM["Local LLM answers<br/>(phase 4)"]
    LLM --> CHECK["Check every citation<br/>(phase 4)"]
    CHECK --> ANSWER["Answer + page,<br/>or I don't know"]
```

## Start it

You need Docker with Compose, Python 3 and `make`.

```bash
make up
```

This creates `.env` with a random database password, builds the app, prepares the database and
waits until everything is healthy. Then open <http://127.0.0.1:8010/docs>.

| Command | What it does |
| --- | --- |
| `make up` / `make down` | Start or stop everything. Your data is kept |
| `make install` | Install the Python packages for local work (needs [uv](https://docs.astral.sh/uv/)) |
| `make test` | All tests, with a real PostgreSQL |
| `make test-unit` | Fast tests, no database |
| `make check` | Formatting, lint and types |

## Design decisions

- [0001: One database for documents, keywords and meaning](docs/adr/0001-one-database.md)
- [0002: Health checks that tell the truth](docs/adr/0002-health-checks.md)

Measured results go in [docs/results.md](docs/results.md). Nothing is claimed here before it is measured.

## Known limits

- The assistant cannot answer questions yet. Only the base is built.
- Tested on one machine so far: Apple M2, 16 GB RAM.
