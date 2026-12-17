"""Write the paper as a PDF: web/public/paper.pdf

Every result is read from a file that a script has written. No number is typed here by hand, apart
from the settings of the system itself.
"""

import json
import re
import sys
from datetime import date
from pathlib import Path
from typing import Any

import pypdfium2
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    BaseDocTemplate,
    Flowable,
    Frame,
    FrameBreak,
    KeepTogether,
    NextPageTemplate,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from policy_rag.documents.catalog import read_catalog
from policy_rag.documents.extract import read_pdf

ROOT = Path(__file__).resolve().parent.parent
PAPER = ROOT / "docs" / "paper"
OUTPUT = ROOT / "web" / "public" / "paper.pdf"
TITLE = "Checked Citations: A Local Question-Answering Assistant for Banking Regulations"

INK, MUTED, LINE, ACCENT = map(HexColor, ("#17322f", "#506461", "#c3d0cd", "#0a6255"))
FLAG, DESK = HexColor("#f3c63a"), HexColor("#e9efee")
WIDTH, HEIGHT = A4
MARGIN, GAP = 18 * mm, 7 * mm
COLUMN = (WIDTH - 2 * MARGIN - GAP) / 2

BODY = ParagraphStyle(
    "body", fontName="Times-Roman", fontSize=9.6, leading=12.1, alignment=TA_JUSTIFY, spaceAfter=5
)
HEADING = ParagraphStyle(
    "heading",
    keepWithNext=1,
    fontName="Helvetica-Bold",
    fontSize=10.6,
    leading=13,
    textColor=INK,
    spaceBefore=7,
    spaceAfter=3,
)
SMALL = ParagraphStyle("small", parent=BODY, fontSize=8.2, leading=10.2, spaceAfter=3)
CAPTION = ParagraphStyle("caption", parent=SMALL, textColor=MUTED, spaceBefore=3, spaceAfter=8)
CELL = ParagraphStyle("cell", fontName="Times-Roman", fontSize=8.8, leading=10.6)

METHODS = {
    "keyword": "Keyword",
    "vector": "Meaning (vectors)",
    "hybrid": "Merged",
    "reranked": "Merged, re-ranked",
}

REFERENCES = [
    "P. Lewis et al. Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks. NeurIPS, "
    "2020. arXiv:2005.11401.",
    "Z. Ji et al. Survey of Hallucination in Natural Language Generation. ACM Computing Surveys, "
    "2023. arXiv:2202.03629.",
    "T. Gao, H. Yen, J. Yu, D. Chen. Enabling Large Language Models to Generate Text with "
    "Citations. EMNLP, 2023. arXiv:2305.14627.",
    "N. F. Liu, T. Zhang, P. Liang. Evaluating Verifiability in Generative Search Engines. 2023. "
    "arXiv:2304.09848.",
    "G. V. Cormack, C. L. A. Clarke, S. Buettcher. Reciprocal Rank Fusion Outperforms Condorcet "
    "and Individual Rank Learning Methods. SIGIR, 2009. doi:10.1145/1571941.1572114.",
    "R. Nogueira, K. Cho. Passage Re-ranking with BERT. 2019. arXiv:1901.04085.",
    "S. Xiao et al. C-Pack: Packed Resources For General Chinese Embeddings. 2023. "
    "arXiv:2309.07597.",
    "K. Greshake et al. Not What You've Signed Up For: Compromising Real-World LLM-Integrated "
    "Applications with Indirect Prompt Injection. 2023. arXiv:2302.12173.",
]


def percent(part: int, whole: int) -> str:
    return f"{100 * part / whole:.1f}%"


def document_facts() -> dict[str, Any]:
    """Count pages and footnote marks. Without the PDFs, use the counts saved last time."""
    saved = PAPER / "documents.json"
    records = read_catalog(ROOT / "data" / "documents.csv")
    files = [ROOT / "data" / "pdfs" / record.file_name for record in records]
    if files and all(file.is_file() for file in files):
        pdfs = [read_pdf(file) for file in files]
        marks = sum(
            len(re.findall(r" [⁰¹²³⁴⁵⁶⁷⁸⁹]+", page.text)) for pdf in pdfs for page in pdf.pages
        )
        facts = {
            "documents": len(pdfs),
            "pages": sum(pdf.page_count for pdf in pdfs),
            "footnote_marks": marks,
        }
        saved.write_text(json.dumps(facts, indent=2) + "\n", encoding="utf-8")
    result: dict[str, Any] = json.loads(saved.read_text(encoding="utf-8"))
    return result


def pipeline() -> Drawing:
    steps = [
        ("Read pages", "exact page numbers"),
        ("Split", "parts stay on one page"),
        ("Search", "keywords and meaning"),
        ("Re-rank", "best 10, keep 5"),
        ("Write", "local language model"),
        ("Check", "every source, in code"),
    ]
    row, height = 25.0, 25.0 * len(steps) + 4
    drawing = Drawing(COLUMN, height)
    for index, (name, detail) in enumerate(steps):
        y = height - (index + 1) * row
        last = index == len(steps) - 1
        drawing.add(
            Rect(0, y + 4, COLUMN, row - 7, fillColor=FLAG if last else DESK, strokeColor=LINE)
        )
        drawing.add(
            String(8, y + 10, f"{index + 1}. {name}", fontName="Helvetica-Bold", fontSize=8.6)
        )
        drawing.add(
            String(
                COLUMN - 8,
                y + 10,
                detail,
                fontName="Helvetica",
                fontSize=8.2,
                textAnchor="end",
                fillColor=MUTED,
            )
        )
        if not last:
            middle = COLUMN / 2
            drawing.add(
                Polygon([middle - 3, y + 3.4, middle + 3, y + 3.4, middle, y - 0.2], fillColor=INK)
            )
    return drawing


def bars(search: list[dict[str, Any]]) -> Drawing:
    row, left = 19.0, 88.0
    drawing = Drawing(COLUMN, row * len(search) + 4)
    room = COLUMN - left - 34
    for index, item in enumerate(search):
        y = row * (len(search) - 1 - index) + 4
        share = item["found"] / item["of"]
        best = item["method"] == "reranked"
        drawing.add(String(0, y + 4, METHODS[item["method"]], fontName="Helvetica", fontSize=8))
        drawing.add(Rect(left, y, room, 11, fillColor=DESK, strokeColor=None))
        drawing.add(
            Rect(left, y, room * share, 11, fillColor=ACCENT if best else MUTED, strokeColor=None)
        )
        drawing.add(
            String(
                left + room + 4,
                y + 3,
                percent(item["found"], item["of"]),
                fontName="Helvetica-Bold",
                fontSize=8,
            )
        )
    goal = left + room * 0.9
    drawing.add(Line(goal, 0, goal, row * len(search) + 1, strokeColor=FLAG, strokeWidth=1.6))
    return drawing


def table(rows: list[list[str]], widths: list[float]) -> Table:
    cells = [[Paragraph(text, CELL) for text in row] for row in rows]
    result = Table(cells, colWidths=[COLUMN * width for width in widths])
    result.setStyle(
        TableStyle(
            [
                ("LINEABOVE", (0, 0), (-1, 0), 0.9, INK),
                ("LINEBELOW", (0, 0), (-1, 0), 0.5, INK),
                ("LINEBELOW", (0, -1), (-1, -1), 0.9, INK),
                ("TOPPADDING", (0, 0), (-1, -1), 1.6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2.2),
                ("LEFTPADDING", (0, 0), (-1, -1), 2),
                ("RIGHTPADDING", (0, 0), (-1, -1), 2),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    return result


def example_rows() -> list[list[str]]:
    """Three answers from the saved run: the first two that are right, and one right refusal."""
    rows = [
        [cell.strip() for cell in line.strip("| \n").split(" | ")]
        for line in (ROOT / "docs" / "answers-dev.md").read_text(encoding="utf-8").splitlines()[2:]
    ]
    right = [row for row in rows if row[0] == "right"]
    answers = [row for row in right if not row[3].startswith("I don't know")]
    refusals = [row for row in right if row[3].startswith("I don't know")]
    chosen = [min(answers, key=lambda row: len(row[3])), answers[len(answers) // 2], refusals[0]]
    # The standard PDF fonts have no rupee sign.
    return [[row[1], re.sub(r" \(\w+\)$", "", row[3]).replace("\u20b9", "Rs. ")] for row in chosen]


def content(results: dict[str, Any], sizes: list[dict[str, Any]]) -> list[Flowable]:
    facts = document_facts()
    answered, unknown = results["right_answers"], results["said_i_dont_know"]
    pages = results["cites_right_page"]
    search = {item["method"]: item for item in results["search"]}
    best, meaning, keyword = search["reranked"], search["vector"], search["keyword"]
    history = json.loads((PAPER / "history.json").read_text(encoding="utf-8"))
    total = answered["of"] + unknown["of"]

    def p(words: str) -> Paragraph:
        return Paragraph(words, BODY)

    def h(words: str) -> Paragraph:
        return Paragraph(words, HEADING)

    top5 = percent(best["found"], best["of"])
    cited = percent(answered["right"], answered["of"])
    story: list[Flowable] = [
        Paragraph(
            TITLE,
            ParagraphStyle(
                "title",
                fontName="Helvetica-Bold",
                fontSize=17,
                leading=21,
                alignment=TA_CENTER,
                textColor=INK,
                spaceAfter=7,
            ),
        ),
        Paragraph(
            "Giddaluru Damodhar",
            ParagraphStyle("author", fontName="Times-Roman", fontSize=11.5, alignment=TA_CENTER),
        ),
        Spacer(1, 5),
        Paragraph(
            "B.Tech Computer Science and Engineering, final year &nbsp;|&nbsp; "
            f"Technical report, not peer reviewed &nbsp;|&nbsp; {results['day']}",
            ParagraphStyle("where", parent=SMALL, alignment=TA_CENTER, textColor=MUTED),
        ),
        Spacer(1, 6),
        Paragraph(
            "<b>Abstract.</b> Language models can answer questions about long rule books, but they "
            "can also invent a rule or a page number. This report describes an assistant for "
            "documents of the Reserve Bank of India that runs on one laptop. It finds passages with "
            "keyword and vector search, re-ranks them, and lets a small local model write an answer "
            "in which every sentence names its source. Code then removes each sentence whose source "
            "is missing or was not retrieved, before the reader sees it. On "
            f"{facts['documents']} real documents ({facts['pages']} pages) and {total} development "
            f"questions, the expected page was among the first five results for {top5} of the "
            f"answerable questions. The final answer had the right fact and cited the right page for {cited}, "
            f"and the assistant declined {unknown['right']} of {unknown['of']} questions that the documents do not "
            "answer. These questions were used during development, so the numbers are a first look "
            "and not a final score.",
            ParagraphStyle("abstract", parent=BODY, leftIndent=12 * mm, rightIndent=12 * mm),
        ),
        NextPageTemplate("columns"),
        FrameBreak(),
        h("1. Introduction"),
        p(
            "Banking rules are long, detailed and often changed. Finding one time limit can mean "
            "reading many pages. A general language model answers quickly, but it may state a rule "
            "that does not exist, in the same confident voice [2]. For rules, a wrong number is "
            "worse than no answer."
        ),
        p(
            "The aim of this work is an answer that a reader can check in a few seconds. Three "
            "choices follow. The model may use only passages found in the documents. Every sentence "
            "must name its source. And a program, not the model, decides whether a source is real."
        ),
        h("2. Related work"),
        p(
            "Retrieval-augmented generation gives a model passages from a search step and asks it to "
            "answer from them [1]. Work on citations shows that models often cite badly: sources can "
            "be missing or may not support the sentence [3, 4]. This system combines known parts: "
            "reciprocal rank fusion to merge result lists [5], a cross-encoder to re-rank them [6], "
            "and BGE embeddings [7]. Documents can also carry hidden orders for the model, known as "
            "indirect prompt injection [8]. The contribution here is not a new model. It is a small, "
            "tested system in which simple code enforces the citation rule, and a record of what "
            "broke on real documents."
        ),
        h("3. Method"),
        KeepTogether(
            [
                pipeline(),
                Paragraph("Figure 1. The six steps, from a PDF to a checked answer.", CAPTION),
            ]
        ),
        p(
            "<b>Reading.</b> Text is read letter by letter, with the size and height of each letter. "
            "This keeps a raised footnote mark apart from the number before it. Otherwise a limit of "
            "10 with footnote 5 becomes 105. Printed headers are removed only if they repeat on at "
            "least half of the pages, and a number counts as a page number only if it goes up by one "
            "from page to page."
        ),
        p(
            f"<b>Splitting.</b> Pages are cut at headings and full sentences into parts of at most "
            f"{sizes[0]['max_tokens']} tokens. A part never crosses a page, so its page number is "
            "always exact."
        ),
        p(
            "<b>Search.</b> PostgreSQL runs a keyword search and an exact search over 384-number "
            "vectors (bge-small-en-v1.5). Both lists are merged by position [5]. A cross-encoder "
            "(bge-reranker-base) reads the question with each of the best ten parts and keeps five."
        ),
        p(
            "<b>Writing.</b> A local model with four billion parameters (qwen3.5:4b) gets the five "
            "parts and must write one sentence per line, each ending with source numbers. It may "
            "also say that the sources do not answer the question."
        ),
        p(
            "<b>Checking.</b> A line is shown only if every sentence in it ends with its own source, "
            "every source number was retrieved, and nothing follows the last one. If the program "
            "cannot tell where a sentence ends, the line is removed. Lines are checked before they "
            "are shown, so an invented source never appears on the screen."
        ),
        p(
            "<b>Text as data.</b> Document text cannot close its own tag or use the model's control "
            "words. If the model obeys an order from a document anyway, a line without a real source "
            "is still removed."
        ),
        h("4. Evaluation"),
        p(
            f"The test set has {facts['documents']} documents with {facts['pages']} pages, on "
            "customer identification, business conduct, prepaid wallets, payment aggregators and "
            f"e-mandates. There are {total} questions in everyday words: {answered['of']} with a "
            f"known page and {unknown['of']} that the documents do not answer. A search result is "
            "right if it is the expected page of the expected document. An answer is right only if it cites "
            "that page and contains the expected fact, such as the amount. All runs used one Apple M2 laptop with 16 GB of memory, which was "
            "also running other programs, so the times are upper values."
        ),
        h("5. Results"),
        KeepTogether(
            [
                table(
                    [["<b>Search</b>", "<b>Top 5</b>", "<b>MRR</b>", "<b>p95</b>"]]
                    + [
                        [
                            METHODS[item["method"]],
                            f"{item['found']}/{item['of']} ({percent(item['found'], item['of'])})",
                            f"{item['mean_reciprocal_rank']:.3f}",
                            f"{item['p95_ms'] / 1000:.1f} s"
                            if item["p95_ms"] >= 1000
                            else f"{item['p95_ms']} ms",
                        ]
                        for item in results["search"]
                    ],
                    [0.36, 0.32, 0.15, 0.17],
                ),
                Paragraph(
                    "Table 1. Expected page among the first five results. MRR is the mean of one "
                    "divided by its position.",
                    CAPTION,
                ),
            ]
        ),
        KeepTogether(
            [
                bars(results["search"]),
                Paragraph("Figure 2. The same results. The line marks the goal of 90%.", CAPTION),
            ]
        ),
        p(
            f"Meaning search found the expected page more often than keyword search "
            f"({meaning['found']} against {keyword['found']} of {meaning['of']}), because people do "
            f"not use the words of the rules. Re-ranking gave the best result, {best['found']} of "
            f"{best['of']}, and is by far the slowest step."
        ),
        KeepTogether(
            [
                table(
                    [
                        ["<b>Complete answers</b>", "<b>Result</b>"],
                        [
                            "Right fact and right page",
                            f"{answered['right']}/{answered['of']} ({cited})",
                        ],
                        [
                            "Cites the right page",
                            f"{pages['right']}/{pages['of']} ({percent(pages['right'], pages['of'])})",
                        ],
                        [
                            'Says "I don\'t know" when it should',
                            f"{unknown['right']}/{unknown['of']} "
                            f"({percent(unknown['right'], unknown['of'])})",
                        ],
                        ["Middle answer time", f"{results['median_seconds']} s"],
                        ["95% of answers within", f"{results['p95_seconds']} s"],
                    ],
                    [0.64, 0.36],
                ),
                Paragraph("Table 2. Complete answers with the local language model.", CAPTION),
            ]
        ),
        KeepTogether(
            [
                table(
                    [["<b>Question</b>", "<b>Answer of the system</b>"], *example_rows()],
                    [0.5, 0.5],
                ),
                Paragraph("Table 3. Three examples from the run.", CAPTION),
            ]
        ),
        p(
            f"<b>Part size.</b> Parts of at most {sizes[1]['max_tokens']} tokens were not better "
            f"than {sizes[0]['max_tokens']}: {sizes[1]['found']} against {sizes[0]['found']} of "
            f"{sizes[0]['of']}, when the re-ranker read twenty candidates."
        ),
        h("6. What broke on real documents"),
        p(
            f"<b>Footnotes.</b> The five documents hold {facts['footnote_marks']} raised marks that "
            "directly follow text. Each one could have changed a word or a number."
        ),
        p(
            "<b>Headings.</b> Long rules also start with a number. At first their opening lines were "
            "taken as titles, and real titles before a list were missed. Correcting this moved the "
            f"re-ranked result from {history['headings_before']} to {history['headings_after']} of "
            f"{best['of']}, with the same models."
        ),
        p(
            '<b>When to say "I don\'t know".</b> A limit on the re-ranker score looked like a safe '
            f"way to refuse. With the first limit, only {history['limit_before']} of "
            f"{answered['of']} answers cited the expected page. The scores of answerable and "
            "unanswerable questions overlap, so no limit can separate them. The limit now stops only "
            "unrelated questions, and the model decides the rest."
        ),
        p(
            "<b>A real source with a wrong number.</b> Asked for the highest balance of a full-KYC wallet, the model "
            "cited the right page and gave Rs. 1,20,000. The page says Rs. 2,00,000; the other amount is the "
            "yearly limit of a different wallet. The citation check cannot catch this, and a score that "
            "counts only citations would call it right. This is why the evaluation also looks for the fact."
        ),
        p(
            "<b>The citation check.</b> The first version looked for sentences without a source. A "
            "review found that an uncited sentence could borrow the source of its neighbour. The "
            "rule was turned around: a line is removed unless each sentence proves its source."
        ),
        h("7. Limits"),
        p(
            "An AI tool drafted the questions and the expected pages from the documents, and they were "
            "used to improve the system. They still need an independent check by a person, and a "
            "separate set of questions is planned for the final score. The set is small: one "
            f"question changes a result by about {100 / answered['of']:.0f} points. The check proves "
            "that a source was retrieved. It does not prove that the source supports the sentence, "
            "so the source text is always shown next to the answer. Tables are read as plain text, "
            "and scanned pages are refused."
        ),
        h("8. Conclusion"),
        p(
            "A small local model can answer questions about real banking rules with an exact page, if "
            "the search is good and a program checks every source. The largest gains did not come "
            "from a larger model. They came from reading the documents correctly and from measuring "
            "each choice."
        ),
        h("Code and data"),
        Paragraph(
            "Code, tests and questions: github.com/damodharg6/policy-rag-assistant. The scores are "
            "made by <i>make eval</i> and this paper by <i>make paper</i>. The documents are "
            "published by the Reserve Bank of India and are not part of the repository. This work is "
            "not connected to the Reserve Bank of India and is not legal advice. AI tools helped to "
            "write the code and this text; the author is responsible for both.",
            SMALL,
        ),
        h("References"),
        *[Paragraph(f"[{number}] {text}", SMALL) for number, text in enumerate(REFERENCES, 1)],
    ]
    return story


def build(results: dict[str, Any], sizes: list[dict[str, Any]], output: Path) -> None:
    top = 80 * mm

    def footer(canvas: Any, document: Any) -> None:
        canvas.saveState()
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(MARGIN, 10 * mm, "Checked Citations. Technical report, not peer reviewed")
        canvas.drawRightString(WIDTH - MARGIN, 10 * mm, str(document.page))
        canvas.restoreState()

    def column(left: float, height: float, name: str) -> Frame:
        return Frame(left, 16 * mm, COLUMN, height, 0, 0, 0, 0, id=name)

    tall = HEIGHT - 16 * mm - 16 * mm
    right = MARGIN + COLUMN + GAP
    document = BaseDocTemplate(
        str(output), pagesize=A4, title=TITLE, author="Giddaluru Damodhar", invariant=1
    )
    document.addPageTemplates(
        [
            PageTemplate(
                "first",
                [
                    Frame(MARGIN, HEIGHT - 14 * mm - top, WIDTH - 2 * MARGIN, top, 0, 0, 0, 0),
                    column(MARGIN, HEIGHT - 14 * mm - top - 18 * mm, "a"),
                    column(right, HEIGHT - 14 * mm - top - 18 * mm, "b"),
                ],
                onPage=footer,
            ),
            PageTemplate(
                "columns", [column(MARGIN, tall, "c"), column(right, tall, "d")], onPage=footer
            ),
        ]
    )
    document.build(content(results, sizes))


def results_table(results: dict[str, Any]) -> str:
    """The table in the README, between two marks."""
    best = next(item for item in results["search"] if item["method"] == "reranked")
    right, unknown = results["right_answers"], results["said_i_dont_know"]
    rows = [
        ("Right page in the top 5", "90% or more", best["found"], best["of"]),
        ("Right fact with the right page", "95% or more", right["right"], right["of"]),
        ('Correct "I don\'t know"', "90% or more", unknown["right"], unknown["of"]),
    ]
    lines = ["| Measure | Goal | First result |", "| --- | --- | --- |"]
    lines += [f"| {name} | {goal} | {a} of {b} ({percent(a, b)}) |" for name, goal, a, b in rows]
    lines.append(
        f"| Answer time | Record it | {results['median_seconds']} s in the middle, "
        f"{results['p95_seconds']} s at p95 |"
    )
    return "\n".join(lines)


def update_readme(results: dict[str, Any]) -> None:
    readme = ROOT / "README.md"
    start, end = "<!-- results: written by make paper -->", "<!-- end of results -->"
    before, rest = readme.read_text(encoding="utf-8").split(start)
    _, after = rest.split(end)
    table = results_table(results)
    readme.write_text(f"{before}{start}\n{table}\n{end}{after}", encoding="utf-8")


def main() -> int:
    results = json.loads((ROOT / "web/src/demo/results.json").read_text(encoding="utf-8"))
    day = date.fromisoformat(results["date"])
    results["day"] = f"{day.day} {day:%B %Y}"
    sizes = json.loads((PAPER / "part-sizes.json").read_text(encoding="utf-8"))
    build(results, sizes, OUTPUT)
    with pypdfium2.PdfDocument(OUTPUT) as paper:
        paper[0].render(scale=1.2).to_pil().save(OUTPUT.with_suffix(".png"), optimize=True)
    update_readme(results)
    sys.stdout.write(f"Wrote {OUTPUT.relative_to(ROOT)} and the results in README.md\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
