import { Fragment, useState } from "react";
import { answerPart, type Example, examples } from "./examples";
import { Line, Sheet } from "./Sheet";

const STEPS = [
  {
    name: "Keyword search",
    list: "keyword",
    about: [
      "Finds pages that share words with the question.",
      "It is weak when the rule uses other words.",
    ],
  },
  {
    name: "Meaning search",
    list: "vector",
    about: ["Finds pages that say a similar thing, even in different words."],
  },
  {
    name: "Merge",
    list: "hybrid",
    about: ["Joins both lists by position.", "A page that is high in both lists moves up."],
  },
  {
    name: "Re-rank",
    list: "reranked",
    about: [
      "A slower, more careful model reads the question together with each page and sorts again.",
    ],
  },
  {
    name: "Write",
    list: "reranked",
    about: [
      "The language model gets only these pages.",
      "It must end each line with a source number.",
    ],
  },
  {
    name: "Check",
    list: "reranked",
    about: [
      "Code looks up every source number.",
      "A line with a missing or made-up source is removed.",
    ],
  },
] as const;
const WRITE = 4;
const CHECK = 5;
const ROW = 1.75; // height of one page in the list, in lines of text

export function Walkthrough() {
  const [example, setExample] = useState(examples[0]!);
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;

  function choose(next: Example) {
    setExample(next);
    setStep(0);
  }

  return (
    <Sheet id="example">
      <ol className="steps">
        {STEPS.map(({ name, about }, index) => (
          <li key={name} className="para" data-about={name} data-current={index === step}>
            <button
              type="button"
              className="step"
              aria-current={index === step ? "step" : undefined}
              onClick={() => setStep(index)}
            >
              <span className="step-number">{index + 1}.</span> {name}.
            </button>
            {about.map((sentence) => (
              <Fragment key={sentence}>
                {" "}
                <Line>{sentence}</Line>
              </Fragment>
            ))}
            {index === CHECK && (
              <p className="note">Done by code, not by the model.</p>
            )}
          </li>
        ))}
      </ol>

      <figure className="figure walk">
        <div className="walk-examples" role="group" aria-label="Choose an example">
          {examples.map((item) => (
            <button
              key={item.id}
              type="button"
              className="paper-key"
              aria-pressed={item.id === example.id}
              onClick={() => choose(item)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="walk-head">
          <p>
            <b>{example.question}</b>
            <span className="block" aria-live="polite">
              Step {step + 1}, {current.name.toLowerCase()}. {position(example, current.list, step)}
            </span>
          </p>
          <div className="walk-keys">
            <button
              type="button"
              className="paper-key"
              onClick={() => setStep(step - 1)}
              disabled={step === 0}
            >
              Back
            </button>
            <button
              type="button"
              className="paper-key paper-key-full"
              onClick={() => setStep(step + 1)}
              disabled={step === CHECK}
            >
              Next step
            </button>
          </div>
        </div>
        <div className="walk-body">
          <Ranking example={example} list={current.list} />
          <Lines example={example} step={step} />
        </div>
        <figcaption className="caption">
          <b>Figure 3.</b> Step through an example. The pages are invented practice text, not real
          RBI rules. The search order and the check are real output from this project’s code. The
          model’s lines are written by hand, so that you can see a line being removed.
        </figcaption>
      </figure>
    </Sheet>
  );
}

function position(example: Example, list: keyof Example["found"], step: number): string {
  if (step >= WRITE && example.lines.length === 0) return "The evidence is too weak.";
  if (step === WRITE) return "The model gets these five pages.";
  if (step === CHECK) return "Every line is looked up.";
  const part = answerPart(example);
  if (part === undefined)
    return example.found[list].length === 0
      ? "Here it finds nothing."
      : "None of these pages has the answer.";
  const index = example.found[list].findIndex((item) => item.part === part);
  return `Here the page with the answer is number ${index + 1}.`;
}

type RankingProps = { example: Example; list: keyof Example["found"] };

function Ranking({ example, list }: RankingProps) {
  const order = example.found[list].map((item) => item.part);
  const answer = answerPart(example);
  return (
    <div>
      <h3 className="walk-title">Pages found, best first</h3>
      <ol className="ranking" style={{ height: `${5 * ROW}lh` }} aria-label="Pages found, best first">
        {example.parts.map((part) => {
          const index = order.indexOf(part.id);
          return (
            <li
              key={part.id}
              aria-hidden={index < 0}
              className="ranked"
              style={{
                transform: `translateY(${(index < 0 ? 4.6 : index) * ROW}lh)`,
                opacity: index < 0 ? 0 : 1,
              }}
            >
              <span className="ranked-number">{index + 1}</span>
              <span className={part.id === answer ? "ranked-name ranked-answer" : "ranked-name"}>
                {part.section?.replace(/^\d+\. /, "")}
              </span>
              <span className="ranked-page">
                {part.title.replace("Practice Rules on ", "")}, p. {part.page}
                {part.id === answer && <span className="sr-only">, the answer is here</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Lines({ example, step }: { example: Example; step: number }) {
  const part = answerPart(example);
  const source = example.parts.find((item) => item.id === part);
  if (step < WRITE)
    return (
      <div>
        <h3 className="walk-title">The page with the answer</h3>
        {source ? (
          <blockquote>{source.text}</blockquote>
        ) : (
          <p>There is none. A careless assistant would still give you a number.</p>
        )}
      </div>
    );

  const title = step === WRITE ? "What the model writes" : "After the check";
  if (example.lines.length === 0)
    return (
      <div aria-live="polite">
        <h3 className="walk-title">{title}</h3>
        {step === WRITE ? (
          <p>
            Nothing. The best page scored {example.best_score}, and the limit is{" "}
            {example.minimum_evidence}. The evidence is too weak, so the model is not asked.
          </p>
        ) : (
          <p>
            <strong>I don’t know.</strong> The documents have nothing close enough to this question.
          </p>
        )}
      </div>
    );

  return (
    <div aria-live="polite">
      <h3 className="walk-title">{title}</h3>
      <ul className="written">
        {example.lines.map((line) => (
          <li key={line.written}>
            {step === WRITE && line.written}
            {step === CHECK && line.text && (
              <>
                {line.written}
                <span className="pen">Source {line.sources.join(", ")} is real. Kept.</span>
              </>
            )}
            {step === CHECK && !line.text && (
              <>
                <del>{line.written}</del>
                <span className="pen">Removed: {reason(line.written)}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function reason(written: string): string {
  const number = /\[(\d+)\]/.exec(written)?.[1];
  return number ? `there is no source ${number}, only 1 to 5.` : "it has no source.";
}
