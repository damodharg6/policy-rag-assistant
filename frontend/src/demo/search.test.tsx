import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { EXAMPLE, READY_QUESTIONS } from "./AskDocument";
import { DemoPage } from "./DemoPage";
import { findLines, readLines } from "./search";
import questions from "./selfQuestions.json";

const SLOW = 30_000; // many questions on a busy computer

type Question = { question: string; page: number | null; says?: string };

/** Opens the real page, reads its lines once and gives a function that asks it. */
function openDocument() {
  render(<DemoPage />);
  const lines = readLines(document.querySelector("main")!);
  return (question: string) => findLines(question, lines);
}

/** Every question whose marked line is not the right one, or that gets an answer when there is none. */
function missed(list: Question[]): string[] {
  const ask = openDocument();
  return list
    .filter(({ question, page, says }) => {
      const best = ask(question)?.best;
      return says ? !(best?.page === page && best.text.includes(says)) : best !== undefined;
    })
    .map(({ question }) => question);
}

// The search and the text were improved with these questions, so the score is not proof for new ones.
test("the document answers 36 of the 38 questions that were used to improve it", () => {
  expect(questions.used_to_improve).toHaveLength(38);
  expect(missed(questions.used_to_improve)).toEqual([
    "What did the public version leave out?",
    "How often did it say I don’t know when it should?",
  ]);
}, SLOW);

// These were asked once, after the search was finished. New questions can expect about this score.
test("the document answers 10 of the 14 questions that were kept aside", () => {
  expect(questions.kept_aside).toHaveLength(14);
  expect(missed(questions.kept_aside)).toEqual([
    "Who is this for?",
    "What does the check not prove?",
    "Which page has the answer after merging?",
    "Which language models can I install?",
  ]);
}, SLOW);

test("an answer is made of lines that are on the page, word for word", () => {
  const ask = openDocument();
  const text = document.querySelector("main")!.textContent.replace(/\s+/g, " ");
  for (const { question } of [...questions.used_to_improve, ...questions.kept_aside])
    for (const line of ask(question)?.found ?? []) {
      expect(text).toContain(line.text);
      expect(line.element.closest("section")?.dataset.page).toBe(String(line.page));
    }
}, SLOW);

test("the example and the ready questions work, and the last one has no answer", () => {
  const ask = openDocument();
  expect(ask(EXAMPLE)?.best).toMatchObject({ page: 1 });
  expect(READY_QUESTIONS.map((question) => ask(question) !== null)).toEqual([
    true,
    true,
    true,
    true,
    false,
  ]);
});
