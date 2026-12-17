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
  const { answered_with_right_page: answered, said_i_dont_know: unknown } = results;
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
            of the answerable questions got an answer that cites the right page ({answered.right} of{" "}
            {answered.of})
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
    </section>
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
