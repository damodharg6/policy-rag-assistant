import { type FormEvent, useState } from "react";
import { FlagButton } from "../Flag";
import { Answers, type Panel } from "../reader/Reader";
import { TRY } from "./links";
import type { Line } from "./search";

export const EXAMPLE = "What happens to a sentence with no real source?";
/** Shown as buttons. The last one has no answer in this document on purpose. */
export const READY_QUESTIONS = [
  "How long does an answer take?",
  "Why use two searches?",
  "Can an answer still be wrong?",
  "Do my questions leave the computer?",
  "What is the interest rate on a gold loan?",
];

export type SelfAnswer = { question: string; best: Line | null; found: Line[] };

type Props = {
  answer: SelfAnswer | null;
  opened: Line | null;
  panel: Panel;
  onAsk: (question: string) => void;
  onOpen: (line: Line) => void;
  onPanel: (panel: Panel) => void;
};

export function AskDocument({ answer, opened, panel, onAsk, onOpen, onPanel }: Props) {
  const [question, setQuestion] = useState("");
  const ready = question.trim().length >= 3;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    onAsk(question.trim());
    setQuestion("");
  }

  return (
    <>
      <form onSubmit={submit} className="pane-ask">
        <h2 className="pane-title">Ask this document</h2>
        <div className="ask-field">
          <input
            id="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onFocus={() => onPanel("questions")}
            maxLength={200}
            autoComplete="off"
            aria-label="Your question about this project"
            placeholder="How does it check a source?"
          />
          <button type="submit" className="key" disabled={!ready}>
            Ask
          </button>
        </div>
      </form>
      <Answers
        panel={panel}
        onPanel={onPanel}
        answer={
          <div aria-live="polite">
            {answer && <Slip answer={answer} opened={opened} onOpen={onOpen} />}
          </div>
        }
        questions={
          <>
            <h3 className="ready-title">Questions to try</h3>
            <ul className="ready">
              {READY_QUESTIONS.map((item) => (
                <li key={item}>
                  <button type="button" onClick={() => onAsk(item)}>
                    {item}
                  </button>
                </li>
              ))}
            </ul>
            <p className="pane-text mt-4">
              An answer is made of sentences from these pages, word for word. This small search
              compares words only. The{" "}
              <a href={TRY} className="pane-link">
                assistant
              </a>{" "}
              also compares meaning.
            </p>
          </>
        }
      />
    </>
  );
}

function Slip({ answer, opened, onOpen }: Pick<Props, "opened" | "onOpen"> & { answer: SelfAnswer }) {
  return (
    <article className="slip">
      <h3 className="slip-question">{answer.question}</h3>
      {answer.found.map((line) => (
        <p key={line.text}>
          {line.text}{" "}
          <FlagButton
            page={line.page}
            label={`Show this line on page ${line.page}`}
            current={line === opened}
            onOpen={() => onOpen(line)}
          />
        </p>
      ))}
      {answer.found.length === 0 && (
        <p>
          <strong>This document does not say that.</strong> No line has enough words from your
          question. For a question about a banking rule, <a href={TRY}>open the assistant</a>.
        </p>
      )}
    </article>
  );
}
