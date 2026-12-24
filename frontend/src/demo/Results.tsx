import { percent } from "./numbers";
import results from "./results.json";
import { Line, Paragraph, Sheet } from "./Sheet";

const NAMES: Record<string, string> = {
  keyword: "Keyword search",
  vector: "Meaning search",
  hybrid: "Both, merged",
  reranked: "Merged and re-ranked",
};

/** The numbers come from results.json, which "make eval" writes. Nothing here is typed by hand. */
export function Results() {
  const { right_answers: answered, cites_right_page: cited, said_i_dont_know: unknown } = results;
  const best = results.search.find((item) => item.method === "reranked")!;
  const day = new Date(`${results.date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <Sheet id="results">
      <Paragraph>
        <Line>
          The test used five RBI documents, 334 pages and {answered.of + unknown.of} questions.
        </Line>{" "}
        <Line>It was measured on {day} on a laptop.</Line>
      </Paragraph>

      <figure className="figure">
        <table className="search-table">
          <caption className="sr-only">Is the right page in the top five?</caption>
          <tbody>
            {results.search.map(({ method, found, of }) => (
              <tr key={method} data-best={method === "reranked" || undefined}>
                <th scope="row">{NAMES[method]}</th>
                <td className="squares">
                  <Squares filled={found} of={of} />
                </td>
                <td>
                  {found} of {of}
                </td>
                <td>{percent(found, of)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <figcaption className="caption">
          <b>Figure 4.</b> Is the right page in the top five? One square is one question that has an
          answer. A black square means the page was found.
        </figcaption>
      </figure>

      <Paragraph title="Search.">
        <Line>
          After merging and re-ranking, the right page was in the top five for {best.found} of{" "}
          {best.of} questions ({percent(best.found, best.of)}).
        </Line>
      </Paragraph>
      <Paragraph title="Answers.">
        <Line>
          {percent(answered.right, answered.of)} of the answerable questions got the right fact with
          the right page ({answered.right} of {answered.of}).
        </Line>{" "}
        <Line>
          {cited.right} of {cited.of} answers cite the right page.
        </Line>
      </Paragraph>
      <Paragraph title="No answer in the documents.">
        <Line>
          {percent(unknown.right, unknown.of)} of the questions without an answer got “I don’t know”
          ({unknown.right} of {unknown.of}).
        </Line>
      </Paragraph>
      <Paragraph title="Speed.">
        <Line>The middle answer time is {results.median_seconds} s.</Line>{" "}
        <Line>95% of the answers are done within {results.p95_seconds} s.</Line>
      </Paragraph>
      <Paragraph title="How far to trust this." note="Read these numbers with care.">
        <Line>These are development questions, used to improve the system, so they flatter it.</Line>{" "}
        <Line>The expected pages still need a check by hand.</Line>{" "}
        <Line>The final score will come from separate questions that are kept aside.</Line>
      </Paragraph>
    </Sheet>
  );
}

/** One square for each question, so a small test looks as small as it is. */
function Squares({ filled, of }: { filled: number; of: number }) {
  return (
    <svg viewBox={`0 0 ${of * 12 - 2} 10`} aria-hidden="true">
      {Array.from({ length: of }, (_, index) => (
        <rect
          key={index}
          x={index * 12 + 0.5}
          y="0.5"
          width="9"
          height="9"
          fill={index < filled ? "currentColor" : "none"}
          stroke="currentColor"
        />
      ))}
    </svg>
  );
}
