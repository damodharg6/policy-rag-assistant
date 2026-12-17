import { useState } from "react";
import { Flag } from "../Flag";
import { answerPart, type Example, examples } from "./examples";

const STEPS = [
  {
    name: "Keyword search",
    list: "keyword",
    about:
      "Finds pages that share words with the question. It is weak when the rule uses other words.",
  },
  {
    name: "Meaning search",
    list: "vector",
    about: "Finds pages that say a similar thing, even in different words.",
  },
  {
    name: "Merge",
    list: "hybrid",
    about: "Joins both lists by position. A page that is high in both lists moves up.",
  },
  {
    name: "Re-rank",
    list: "reranked",
    about:
      "A slower, more careful model reads the question together with each page and sorts again.",
  },
  {
    name: "Write",
    list: "reranked",
    about: "The language model gets only these pages. It must end each line with a source number.",
  },
  {
    name: "Check",
    list: "reranked",
    about: "Code looks up every source number. A line with a missing or made-up source is removed.",
  },
] as const;
const WRITE = 4;
const CHECK = 5;
const SLIP_HEIGHT = 3.75; // rem, with the gap

export function Walkthrough() {
  const [example, setExample] = useState(examples[0]!);
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;

  function choose(next: Example) {
    setExample(next);
    setStep(0);
  }

  return (
    <section
      id="example"
      aria-labelledby="example-title"
      className="rounded-xl bg-paper p-5 shadow-lift sm:p-8"
    >
      <h2 id="example-title" className="text-2xl font-bold">
        Step through an example
      </h2>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Choose an example">
        {examples.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === example.id}
            onClick={() => choose(item)}
            className="rounded-lg border border-muted px-3 py-1.5 font-medium hover:bg-desk aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="mt-5 text-xl">
        Question: <strong>{example.question}</strong>
      </p>

      <ol className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-b border-line" aria-label="Steps">
        {STEPS.map(({ name }, index) => (
          <li key={name}>
            <button
              type="button"
              aria-current={index === step ? "step" : undefined}
              onClick={() => setStep(index)}
              className="border-b-4 border-transparent py-1.5 text-muted hover:text-ink aria-[current=step]:border-flag-1 aria-[current=step]:font-semibold aria-[current=step]:text-ink"
            >
              {index + 1}. {name}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <p className="max-w-prose flex-1 basis-80" aria-live="polite">
          {current.about} {position(example, current.list, step)}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="button button-quiet"
            onClick={() => setStep(step - 1)}
            disabled={step === 0}
          >
            Back
          </button>
          <button
            type="button"
            className="button"
            onClick={() => setStep(step + 1)}
            disabled={step === CHECK}
          >
            Next step
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <Ranking example={example} list={current.list} flagged={step >= 3} />
        <Lines example={example} step={step} />
      </div>
      <p className="mt-6 text-sm text-muted">
        The pages are invented practice text, not real RBI rules. The search order and the check are
        real output from this project’s code. The model’s lines are written by hand, so that you can
        see a line being removed.
      </p>
    </section>
  );
}

function position(example: Example, list: keyof Example["found"], step: number): string {
  if (step > 3) return "";
  const part = answerPart(example);
  if (part === undefined)
    return example.found[list].length === 0
      ? "Here it finds nothing."
      : "None of these pages has the answer.";
  const index = example.found[list].findIndex((item) => item.part === part);
  return `Here the page with the answer is number ${index + 1}.`;
}

type RankingProps = { example: Example; list: keyof Example["found"]; flagged: boolean };

function Ranking({ example, list, flagged }: RankingProps) {
  const order = example.found[list].map((item) => item.part);
  const answer = answerPart(example);
  return (
    <div>
      <h3 className="font-semibold">Pages found, best first</h3>
      <ol
        className="relative mt-3"
        style={{ height: `${5 * SLIP_HEIGHT}rem` }}
        aria-label="Pages found, best first"
      >
        {example.parts.map((part) => {
          const index = order.indexOf(part.id);
          return (
            <li
              key={part.id}
              aria-hidden={index < 0}
              className="slip flex items-center gap-3 rounded-md border border-line bg-desk px-3"
              style={{
                transform: `translateY(${(index < 0 ? 4.6 : index) * SLIP_HEIGHT}rem)`,
                opacity: index < 0 ? 0 : 1,
              }}
            >
              {flagged && index >= 0 ? (
                <Flag number={index + 1} />
              ) : (
                <span className="w-5 text-center font-semibold">{index + 1}</span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{part.section}</span>
                <span className="block truncate text-sm text-muted">
                  {part.title}, page {part.page}
                </span>
              </span>
              {part.id === answer && (
                <span className="rounded bg-ink px-2 py-0.5 text-sm font-medium text-white">
                  Answer here
                </span>
              )}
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
    return source ? (
      <div>
        <h3 className="font-semibold">The page with the answer</h3>
        <blockquote className="mt-3 border-l-4 border-flag-1 pl-4 font-document">
          {source.text}
        </blockquote>
      </div>
    ) : (
      <div>
        <h3 className="font-semibold">The page with the answer</h3>
        <p className="mt-3">There is none. A careless assistant would still give you a number.</p>
      </div>
    );

  if (example.lines.length === 0)
    return (
      <div aria-live="polite">
        <h3 className="font-semibold">
          {step === WRITE ? "What the model writes" : "After the check"}
        </h3>
        {step === WRITE ? (
          <p className="mt-3">
            Nothing. The best page scored {example.best_score}, and the limit is{" "}
            {example.minimum_evidence}. The evidence is too weak, so the model is not asked.
          </p>
        ) : (
          <p className="mt-3 text-lg">
            <strong>I don’t know.</strong> The documents have nothing close enough to this question.
          </p>
        )}
      </div>
    );

  return (
    <div aria-live="polite">
      <h3 className="font-semibold">
        {step === WRITE ? "What the model writes" : "After the check"}
      </h3>
      <ul className="mt-3 space-y-3 text-lg">
        {example.lines.map((line) =>
          step === CHECK && line.text ? (
            <li key={line.written}>
              {line.text}{" "}
              {line.sources.map((number) => (
                <Flag key={number} number={number} />
              ))}
            </li>
          ) : step === CHECK ? (
            <li key={line.written} className="text-problem">
              <del>{line.written}</del>
              <span className="block text-base">Removed: {reason(line.written)}</span>
            </li>
          ) : (
            <li key={line.written}>{line.written}</li>
          ),
        )}
      </ul>
    </div>
  );
}

function reason(written: string): string {
  const number = /\[(\d+)\]/.exec(written)?.[1];
  return number ? `there is no source ${number}, only 1 to 5.` : "it has no source.";
}
