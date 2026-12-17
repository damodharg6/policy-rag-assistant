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
| 2. Document pipeline | Read PDFs, split them, keep page numbers | Built and tested with made-up PDFs; real RBI files are next |
| 3. Search | Keyword, meaning and hybrid search, then re-ranking | Built and tested; scores need the real questions |
| 4. Answers | Cited answers, citation check, "I don't know" | Built and tested with a fake model; not yet run with a real one |
| 5. Website | Chat with a source panel | In progress |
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

You need Docker with Compose, Python 3 and `make`. For local work you also need
[uv](https://docs.astral.sh/uv/). Python packages go in `~/.venvs`, not in the project, because
iCloud hides `.venv` folders on a Mac and Python then cannot find the app.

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
| `make test-models` | Tests with the real models. Downloads them once |
| `make index` | Read, split and store new or changed PDFs |
| `make page-check` | Pick 20 random parts to check by hand |
| `make eval-search` | Compare the four search methods on the test questions |
| `make check` | Formatting, lint and types |

## Add documents

1. Download the PDFs by hand from the RBI website and put them in `data/pdfs`. Git ignores them.
2. Add one line per file to `data/documents.csv`: `file_name,title,issued_on,topic`.
3. Run `make index`. Files that have not changed are skipped.
4. Run `make page-check` to get 20 random parts, and check by hand that each page is right.

The page number is counted from the first page of the file. It can differ from the number printed
on the paper.

## How search works

1. **Keyword search** finds parts that share words with the question (PostgreSQL full-text search).
2. **Meaning search** finds parts that say the same thing in other words (`BAAI/bge-small-en-v1.5`).
3. **Hybrid** merges both lists by position, so a part found by both moves up.
4. **Re-ranking** reads the question together with each of the best 20 parts and keeps the best 5
   (`BAAI/bge-reranker-base`).

You can filter by document, topic or date. `make eval-search` compares all four on the questions in
`eval/questions.csv`.

## How answers are checked

The model writes one sentence per line and ends it with source numbers. Code checks each line before
it is shown. A line with a missing or made-up source is removed. If nothing is left, or the evidence is
weak, the answer is "I don't know".

The language model runs on your own computer with [Ollama](https://ollama.com), outside Docker:

```bash
ollama pull qwen3.5:4b
```

## Design decisions

- [0001: One database for documents, keywords and meaning](docs/adr/0001-one-database.md)
- [0002: Health checks that tell the truth](docs/adr/0002-health-checks.md)
- [0003: A part never crosses a page](docs/adr/0003-parts-stay-on-one-page.md)
- [0004: Keep text when unsure](docs/adr/0004-keep-text-when-unsure.md)
- [0005: Merge by position and search every vector](docs/adr/0005-hybrid-search.md)
- [0006: Check every sentence before showing it](docs/adr/0006-check-before-showing.md)
- [0007: A local language model, run outside Docker](docs/adr/0007-local-language-model.md)

Measured results go in [docs/results.md](docs/results.md). Nothing is claimed here before it is measured.

## Known limits

- The check proves that a source is real, not that it supports the sentence. Read the source too.
- Scanned PDFs are refused, because reading pictures (OCR) is not built.
- Tables are read as plain lines of text, so their columns are lost.
- Tested on one machine so far: Apple M2, 16 GB RAM.
