import { expect, test } from "vitest";
import type { Filters, Message } from "../api";
import { documents } from "./pages";
import { practiceAssistant, type Scorer, splitSentences } from "./practiceAssistant";

const NO_FILTERS: Filters = { file_names: [], topic: null, issued_from: null, issued_to: null };

/** Gives a high score to every text with the word, and a low score to the others. */
const wordScorer = (word: string): Scorer => ({
  score: async (_, texts) => texts.map((text) => (text.includes(word) ? 5 : -10)),
});

async function ask(scorer: Scorer, filters = NO_FILTERS, signal = new AbortController().signal) {
  const messages: Message[] = [];
  for await (const message of practiceAssistant(scorer).ask("A question?", filters, signal))
    messages.push(message);
  return messages;
}

test("quotes the exact sentence and points to its page", async () => {
  const [sources, ...rest] = await ask(wordScorer("free of charge. The holder"));
  expect(sources).toMatchObject({ sources: [{ number: 1, page: 2, section: "4. Lost Cards" }, {}, {}, {}, {}] });
  expect(rest.at(-1)).toEqual({ type: "finished", outcome: "answered", removed: 0 });
});

test("says I don't know when no page is close enough", async () => {
  const messages = await ask(wordScorer("no page has this"));
  expect(messages.map((message) => message.type)).toEqual(["sources", "finished"]);
  expect(messages[1]).toMatchObject({ outcome: "weak_evidence" });
});

test("filters choose the pages before the search", async () => {
  const filters = { ...NO_FILTERS, topic: "Loans" };
  const [sources] = await ask(wordScorer("shall"), filters);
  expect(sources?.type === "sources" && sources.sources.every((s) => s.title.includes("Loans"))).toBe(true);
  const none = await ask(wordScorer("shall"), { ...NO_FILTERS, issued_from: "2030-01-01" });
  expect(none[0]).toEqual({ type: "sources", sources: [] });
});

test("a model that cannot load becomes a clear message", async () => {
  const broken: Scorer = { score: () => Promise.reject(new Error("no network")) };
  expect(await ask(broken)).toEqual([
    { type: "error", message: expect.stringContaining("could not load") },
  ]);
});

test("a stopped question gives no answer", async () => {
  const stop = new AbortController();
  const slow: Scorer = {
    score: async (_, texts) => {
      stop.abort();
      return texts.map(() => 5);
    },
  };
  await expect(ask(slow, NO_FILTERS, stop.signal)).rejects.toThrow();
});

test("money amounts do not break a sentence", () => {
  expect(splitSentences("It shall pay Rs. 500 a day. The rest is free.")).toHaveLength(2);
});

test("every document says that it is invented", () => {
  expect(documents).toHaveLength(6);
  for (const document of documents) expect(document.publisher).toContain("Invented");
});
