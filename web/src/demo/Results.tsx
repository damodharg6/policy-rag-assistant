import results from "./results.json";

const NAMES: Record<string, string> = {
  keyword: "Keyword search",
  vector: "Meaning search",
  hybrid: "Both, merged",
  reranked: "Merged and re-ranked",
};

const percent = (right: number, of: number) => `${((100 * right) / of).toFixed(1)}%`;

/** The numbers come from results.json, which "make eval" writes. Nothing here is typed by hand. */
export function Results() {
  const { right_answers: answered, cites_right_page: cited, said_i_dont_know: unknown } = results;
  const day = new Date(`${results.date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <section className="border-t border-line py-14" aria-labelledby="results-title">
      <h2 id="results-title" className="text-3xl font-bold">
        First results on real RBI documents
      </h2>
      <p className="mt-3 max-w-prose text-lg">
        Five RBI documents, 334 pages, {answered.of + unknown.of} questions. Measured on {day} on a
        laptop.
      </p>
      <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">Is the right page in the top five?</h3>
          <dl className="mt-4 space-y-4">
            {results.search.map(({ method, found, of }) => (
              <div key={method}>
                <div className="flex justify-between gap-4 text-lg">
                  <dt>{NAMES[method]}</dt>
                  <dd className="font-semibold">
                    {percent(found, of)}{" "}
                    <span className="font-normal text-muted">
                      ({found} of {of})
                    </span>
                  </dd>
                </div>
                <div className="mt-1 h-3 rounded-full bg-line">
                  <div
                    className={`h-3 rounded-full ${method === "reranked" ? "bg-accent" : "bg-muted"}`}
                    style={{ width: percent(found, of) }}
                  />
                </div>
              </div>
            ))}
          </dl>
        </div>
        <dl className="grid content-start gap-6 text-lg">
          <Measure value={percent(answered.right, answered.of)}>
            of the answerable questions got the right fact with the right page ({answered.right} of{" "}
            {answered.of}). {cited.right} cite the right page
          </Measure>
          <Measure value={percent(unknown.right, unknown.of)}>
            of the questions without an answer got “I don’t know” ({unknown.right} of {unknown.of})
          </Measure>
          <Measure value={`${results.median_seconds} s`}>
            is the middle answer time. 95% are done within {results.p95_seconds} s
          </Measure>
        </dl>
      </div>
      <p className="mt-8 max-w-prose text-muted">
        These are development questions, used to improve the system, so they flatter it. The
        expected pages still need a check by hand. The final score will come from separate questions
        that are kept aside.
      </p>
      <PaperCard />
    </section>
  );
}

/** The paper as a card: read it in the browser, save it, or send a comment. */
function PaperCard() {
  return (
    <article className="mt-12 grid gap-6 rounded-xl bg-paper p-6 shadow-lift sm:grid-cols-[9rem_1fr] sm:p-8">
      <a href="paper.pdf" target="_blank" rel="noopener" aria-label="Open the paper">
        <img
          src="paper.png"
          alt="First page of the paper"
          width="288"
          height="407"
          loading="lazy"
          className="w-36 border border-line"
        />
      </a>
      <div>
        <h3 className="text-2xl font-bold text-balance">
          Checked Citations: A Local Question-Answering Assistant for Banking Regulations
        </h3>
        <p className="mt-1 text-muted">
          Giddaluru Damodhar. Technical report, not peer reviewed. PDF.
        </p>
        <p className="mt-3 max-w-prose text-lg">
          The method, the first results, what broke on real documents, and what the system still
          gets wrong.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a href="paper.pdf" target="_blank" rel="noopener" className="button">
            Read the paper
          </a>
          <a href="paper.pdf" download="checked-citations.pdf" className="link">
            Save the PDF
          </a>
          <a
            href="https://github.com/damodharg6/policy-rag-assistant/issues/new?title=Paper%20review:%20"
            className="link"
          >
            Send a review on GitHub
          </a>
        </div>
      </div>
    </article>
  );
}

function Measure({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] items-baseline gap-4">
      <dt className="text-3xl font-bold">{value}</dt>
      <dd>{children}</dd>
    </div>
  );
}
