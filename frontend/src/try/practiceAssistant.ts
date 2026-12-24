import type { DocumentPage, Message } from "../api";
import type { Assistant } from "../assistant";
import { documents, matches, type Page, pages } from "./pages";

/** Gives each text a score for how well it answers the question. Higher is better. */
export interface Scorer {
  score(question: string, texts: string[]): Promise<number[]>;
}

const SOURCES = 5;
// Chosen on questions.json: the weakest right page scored -4.1, the best wrong page scored -6.3.
const MINIMUM_EVIDENCE = -5;
// A second sentence is shown only if it is a good answer too, and close to the best one.
const GOOD_SENTENCE = 0;
const CLOSE_TO_BEST = 3;

const LOAD_FAILED =
  "The search model could not load. Check your internet connection, then reload this page.";

/**
 * The public version. It works without a server: a small model in the browser reads every practice page,
 * and the answer is the exact sentence from the best page. It never writes new text.
 */
export function practiceAssistant(scorer: Scorer): Assistant {
  async function* ask(
    question: string,
    filters: Parameters<Assistant["ask"]>[1],
    signal: AbortSignal,
  ): AsyncGenerator<Message> {
    const allowed = pages.filter((page) => matches(page, filters));
    if (allowed.length === 0) {
      yield { type: "sources", sources: [] };
      yield { type: "finished", outcome: "weak_evidence", removed: 0 };
      return;
    }
    try {
      const scores = await scorer.score(
        question,
        allowed.map((page) => `${page.document.title}\n${page.section}\n${page.text}`),
      );
      signal.throwIfAborted();
      const best = allowed
        .map((page, index) => ({ page, score: scores[index]! }))
        .sort((a, b) => b.score - a.score)
        .slice(0, SOURCES);
      yield {
        type: "sources",
        sources: best.map(({ page }, index) => ({ number: index + 1, ...readable(page) })),
      };
      const top = best[0]!;
      if (top.score < MINIMUM_EVIDENCE) {
        yield { type: "finished", outcome: "weak_evidence", removed: 0 };
        return;
      }
      const sentences = splitSentences(top.page.text);
      const values = await scorer.score(
        question,
        sentences.map((sentence) => `${top.page.section}\n${sentence}`),
      );
      signal.throwIfAborted();
      const highest = Math.max(...values);
      for (const [index, text] of sentences.entries()) {
        const value = values[index]!;
        if (value === highest || (value >= GOOD_SENTENCE && highest - value <= CLOSE_TO_BEST))
          yield { type: "statement", text, sources: [1] };
      }
      yield { type: "finished", outcome: "answered", removed: 0 };
    } catch (error) {
      if (signal.aborted) throw error;
      yield { type: "error", message: LOAD_FAILED };
    }
  }

  return { loadDocuments: async () => documents, ask, pages: pages.map(readable) };
}

function readable({ document, number, section, text }: Page): DocumentPage {
  const { title, publisher, issued_on } = document;
  return { title, publisher, issued_on, page: number, section, text: `${section}\n${text}` };
}

/** A full stop ends a sentence only before a capital letter, so "Rs. 500" stays together. */
export function splitSentences(text: string): string[] {
  return text.split(/(?<=\.)\s+(?=[A-Z])/);
}
