import data from "./examples.json";

type Found = { part: number; score: number };

export type Example = {
  id: string;
  label: string;
  question: string;
  parts: { id: number; title: string; page: number; section: string | null; text: string }[];
  found: Record<"keyword" | "vector" | "hybrid" | "reranked", Found[]>;
  lines: { written: string; text: string | null; sources: number[] }[];
  best_score: number;
  minimum_evidence: number;
};

export const examples: Example[] = data;

/** The part that the checked lines point to, if the documents have the answer. */
export function answerPart(example: Example): number | undefined {
  const number = example.lines.find((line) => line.text)?.sources[0];
  return number ? example.found.reranked[number - 1]?.part : undefined;
}
