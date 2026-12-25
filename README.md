# Policy RAG Assistant

[![CI](https://github.com/damodharg6/policy-rag-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/damodharg6/policy-rag-assistant/actions/workflows/ci.yml)

Developed by [Giddaluru Damodhar](https://github.com/damodharg6) · [MIT License](LICENSE)

Ask a question about Reserve Bank of India (RBI) rules in plain English. Get an answer with the exact
document and page for every sentence, or an honest "I don't know".

The full version runs on your own computer: the database, the search models and the language model.

> For study only. This is not legal or financial advice, and it is not connected to the RBI.

**[Try it in your browser](https://policy-rag-assistant-topaz.vercel.app/try.html)** (practice documents, no account)
or **[read how it works and watch the 50-second film](https://policy-rag-assistant-topaz.vercel.app/)**.

![The assistant: the question and its answer on the right, and the source page in the middle with the exact line marked in pink](docs/images/assistant.png)

## Why I built it

RBI rules are long documents, and finding one rule takes time. A general chatbot answers quickly, but it
can invent a rule or a page number. This project searches the real documents first, lets a language model
answer only from what was found, and then checks every source in code before anything is shown.

## What it does

- **Reads PDFs page by page**, so each piece of text keeps its exact page number.
- **Combines keyword and meaning search**, then re-ranks the results and keeps the best five.
- **Checks every sentence.** Each one must end with its own real source, or it is removed before you see it.
- **Says "I don't know"** when the evidence is weak or the documents do not answer the question.
- **Shows the source text** next to the answer with the used part marked, so you can check it in one click.
- **Filters** by document, topic and date.
- **Treats documents as data.** Tests include a PDF that tries to give the model new orders.

## How it works

```mermaid
flowchart LR
    subgraph Prepare
        PDF["RBI PDFs"] --> SPLIT["Read pages,<br/>split into parts"]
        SPLIT --> EMBED["Make vectors"]
    end
    EMBED --> DB[("PostgreSQL<br/>+ pgvector")]
    subgraph Ask
        Q["Question"] --> SEARCH["Keyword search +<br/>meaning search"]
        SEARCH --> RERANK["Re-rank,<br/>keep best 5"]
        RERANK -->|strong evidence| LLM["Local LLM<br/>writes lines"]
        LLM --> CHECK{"Every source<br/>real?"}
    end
    DB --> SEARCH
    CHECK -->|yes| ANSWER["Show the line<br/>with its page"]
    CHECK -->|no| REMOVE["Remove the line"]
    RERANK -->|weak evidence| IDK["I don't know"]
    REMOVE -->|nothing left| IDK
```

| Part | Technology |
| --- | --- |
| API | Python 3.12, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Storage and search | PostgreSQL 18, pgvector, full-text search |
| Models | `BAAI/bge-small-en-v1.5` (vectors), `BAAI/bge-reranker-base` (re-ranking), `qwen3.5:4b` in Ollama (answers) |
| Website | React, TypeScript, Vite, Tailwind CSS |
| Quality | pytest, Vitest, mypy (strict), Ruff, Docker Compose, GitHub Actions |

## The folders

```text
policy-rag-assistant/
├── frontend/      the document reader: overview, public demo and assistant (React)
├── backend/       the API, settings, database and its migrations (FastAPI, PostgreSQL)
├── ai/            everything that thinks: reads PDFs, searches, writes answers, checks them
│   ├── src/rag/       documents, search, answers and evaluation, one folder for each
│   └── scripts/       practice documents, comparisons, and the program that writes the paper
├── data/          the list of documents, the test questions, and a place for your own PDFs
├── tests/         fast tests, and tests with a real database
├── docs/          results and design decisions
├── compose.yaml   starts everything together
├── Makefile       one short command for every job
└── .env.example   the names of the settings; your own .env stays on your computer
```

## The website

The website looks and works like a document reader, because the point of the project is to check an answer
on its page. Small pictures of the pages are on the left, the page is in the middle, and questions and answers
are on the right. Every sentence of an answer has a flag with its page number. Select the flag and the page
opens with the line marked.

- **The assistant** opens the source page. If the answer repeats a line of the page word for word, only that
  line is marked. If the language model used new words, the whole part is marked, so that you compare it
  yourself.
- **The overview** is a document of nine pages about this project, and it answers questions about itself. A
  small keyword search in the browser picks sentences from the pages. It writes nothing new, and it says so when
  the document has no answer.

![The overview: page 1 of the document with the line that answers a question marked in pink](docs/images/demo.png)

I test the overview's search with 52 questions. It marks the right line, or correctly finds none, for 36 of the 38 that
I used to improve it, and for 10 of the 14 that I kept aside. The questions are in
[selfQuestions.json](frontend/src/demo/selfQuestions.json).

## Start it

The steps are for a Mac with an Apple chip and 16 GB RAM. You need Docker with Compose, Python 3, `make`, [uv](https://docs.astral.sh/uv/), Node.js 26 and
[Ollama](https://ollama.com).

```bash
git clone https://github.com/damodharg6/policy-rag-assistant.git
cd policy-rag-assistant
make install
ollama pull qwen3.5:4b
make up
```

`make up` creates `.env` with a random database password, builds the app, prepares the database and waits
until everything is healthy. Then open <http://127.0.0.1:8010>. The API documentation is at `/docs`.

- **Memory:** give Docker at least 4 GB. Colima starts with 2 GB, which is too little:
  `colima start --memory 4`.
- **Downloads:** about 1.1 GB of search models for `make index`, the same again for the app on the first
  question, and 3.3 GB for the language model. Each one happens once.
- **Ollama** runs outside Docker because Docker on a Mac cannot use the Apple GPU.
- **Keep your `.env`.** The database remembers its first password. If `.env` is lost,
  `docker compose down --volumes` starts again with an empty database.
- **Linux:** set `LLM_URL_FROM_DOCKER` in `.env` to an address where Docker can reach Ollama. This is not
  tested yet.

### Try it without RBI files

`make sample` adds three short practice documents. The text is invented and marked as such. Then ask, for
example, "How long must a bank keep old customer files?" Remove them with `make sample-remove`.

### Keep everything on an external disk

Models, caches and packages need about 6 GB, and Docker needs about the same again. To keep them off your
main disk, write the path of a settings file in `local.mk`, which Git ignores:

```make
STORAGE_ENV := /Volumes/PROJECTS/policy-rag-assistant/env.sh
```

The Makefile loads that file before every command. If the disk is not connected, `make` stops with a
message and does not use the main disk. The file should set:

| For | Settings |
| --- | --- |
| Language model | `OLLAMA_MODELS`, `OLLAMA_KV_CACHE_DIR` |
| Search models | `HF_HOME`, `FASTEMBED_CACHE_PATH` |
| Python | `UV_CACHE_DIR`, `UV_PYTHON_INSTALL_DIR`, `UV_PROJECT_ENVIRONMENT` |
| Website packages | `npm_config_cache` |
| Docker with Colima | `COLIMA_HOME`, `COLIMA_CACHE_HOME`, `DOCKER_CONFIG`, `DOCKER_HOST` |

I develop the project this way, on an external SSD:

```text
/Volumes/PROJECTS/
  policy-rag-assistant/
    code/      this repository
    tools/     models, Python and caches
    env.sh     the settings above, no passwords
  _shared/
    docker/    Colima: the database and the app images
```

After a restart, connect the disk and start Docker, the language model and the app:

```bash
source /Volumes/PROJECTS/policy-rag-assistant/env.sh
colima start
make llm   # keep this window open
make up    # in a second window
```

### Add documents

The PDFs are not in this repository. RBI's [website policy](https://www.rbi.org.in) lets you reproduce its material
accurately and without changes if you name RBI as the source. The app shows the text unchanged, with its
publisher, title and page.

1. Download the PDFs by hand from the RBI website and put them in `data/pdfs`.
2. Add one line per file to `data/documents.csv`. Write the date as year-month-day:

   ```csv
   file_name,title,publisher,issued_on,topic
   kyc.pdf,Master Direction on Know Your Customer,Reserve Bank of India,2016-02-25,KYC
   ```

3. Run `make index`. Files that have not changed are skipped.
4. Run `make page-check` to get 20 random parts, and check by hand that each page is right.

The page number is counted from the first page of the file. It can differ from the number printed on the
paper.

## Commands

| Command | What it does |
| --- | --- |
| `make llm` | Start the language model server. Keep the window open |
| `make up` / `make down` | Start or stop everything. Your data is kept |
| `make index` | Read, split and store new or changed PDFs |
| `make sample` / `make sample-remove` | Add or remove three invented practice documents |
| `make eval` | Ask every development question and save the scores |
| `make paper` | Write the paper and the results table from the saved scores |
| `make page-check` | Pick 20 random parts to check by hand |
| `make eval-search` | Compare the four search methods on the development questions |
| `make check` | Formatting, lint and types |
| `make test` | All Python tests, with a real PostgreSQL |
| `make test-unit` | Fast Python tests, no database |
| `make test-web` | Website tests |
| `make test-try` | Public page with its real search model (24 MB download) |
| `make test-models` | Tests with the real search models |
| `make demo-data` | Make the examples and the film's numbers on the demo page again |
| `make test-llm` | Ask the real language model 12 practice questions |
| `make web-dev` | Website with live reload |

## Status and results

| Phase | Status |
| --- | --- |
| 1. Setup, database, health checks | Done |
| 2. Read and split PDFs with exact pages | Works on 5 real RBI documents (334 pages). The check of 20 parts by hand is next |
| 3. Keyword, meaning, hybrid and re-ranked search | Done and measured |
| 4. Cited answers with checks | Done and measured with the real language model |
| 5. Website and demo page | Done |
| 6. Evaluation | First results below. The final score needs separate questions, checked by hand |

First results on 32 development questions about real RBI documents:

<!-- results: written by make paper -->
| Measure | Goal | First result |
| --- | --- | --- |
| Right page in the top 5 | 90% or more | 24 of 26 (92.3%) |
| Right fact with the right page | 95% or more | 22 of 26 (84.6%) |
| Correct "I don't know" | 90% or more | 5 of 6 (83.3%) |
| Answer time | Record it | 12.0 s in the middle, 17.6 s at p95 |
<!-- end of results -->

These questions were drafted with an AI tool and used to improve the system, so they flatter it. The expected
pages still need a check by hand. All answers, right and wrong, are in
[docs/answers-dev.md](docs/answers-dev.md).

**Paper:** [Checked Citations: A Local Question-Answering Assistant for Banking
Regulations](frontend/public/paper.pdf) explains the method, the results and what broke on real documents. It is a
technical report and not peer reviewed.

## Design decisions

- [0001: One database for documents, keywords and meaning](docs/adr/0001-one-database.md)
- [0002: Health checks that tell the truth](docs/adr/0002-health-checks.md)
- [0003: A part never crosses a page](docs/adr/0003-parts-stay-on-one-page.md)
- [0004: Keep text when unsure](docs/adr/0004-keep-text-when-unsure.md)
- [0005: Merge by position and search every vector](docs/adr/0005-hybrid-search.md)
- [0006: Check every sentence before showing it](docs/adr/0006-check-before-showing.md)
- [0007: A local language model, run outside Docker](docs/adr/0007-local-language-model.md)
- [0008: Count facts, not only citations](docs/adr/0008-count-facts-not-only-citations.md)

## Known limits

- The check proves that a source is real, not that the sentence is right. In one test the app cited the right
  page and still gave a wrong amount. Read the source too.
- Each question is answered on its own. The assistant does not remember the question before it.
- Scanned PDFs are refused, because reading pictures (OCR) is not built.
- Tables are read as plain lines of text, so their columns are lost.
- It is a single-user app for your own computer. It has no login.
- Tested on one Mac so far: Apple M2, 16 GB RAM.

## License

The code has the [MIT License](LICENSE). The RBI documents are not part of it and are not in this repository: they
belong to the Reserve Bank of India, and you download them from its website. The language and search models are downloaded
too, and each has its own license.

Developed by [Giddaluru Damodhar](https://github.com/damodharg6), final-year B.Tech student in Computer Science.
