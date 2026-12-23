export type PageInfo = { number: number; id: string; title: string };

/** The pages of the document, in order. The strip, the page selector and the sheets use this list. */
export const CONTENTS = (
  [
    ["about", "Answers about RBI rules that show their page"],
    ["why", "Why this project exists"],
    ["prepare", "What happens before you ask"],
    ["example", "How an answer is made"],
    ["results", "First results on real RBI documents"],
    ["choices", "Choices and reasons"],
    ["limits", "What is not proven yet"],
    ["start", "Run the full version"],
    ["paper", "The paper"],
  ] as const
).map(([id, title], index): PageInfo => ({ number: index + 1, id, title }));
