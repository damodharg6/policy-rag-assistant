/** Where every part is at each moment of the film. Pure functions of time, so a frame can be repeated. */
import { examples } from "./examples";
import data from "./film.json";

export const parts = data.parts;
export const question = data.question;
export const questionNumbers = data.question_numbers;
const example = examples[0]!;
export const merged = example.found.hybrid.map((item) => item.part);
export const reranked = example.found.reranked.map((item) => item.part);
export const lines = example.lines;
export const scores = new Map(example.found.reranked.map((item) => [item.part, item.score]));

export const CHAPTERS = [
  { at: 0, name: "Read", text: "The system reads every document, page by page." },
  { at: 6, name: "Split", text: "Each page becomes a small part that keeps its page number." },
  {
    at: 11,
    name: "Understand",
    text: "AI turns each part into 384 numbers that stand for its meaning.",
  },
  {
    at: 16,
    name: "Ask",
    text: "Your question becomes numbers too. Parts with a close meaning move in.",
  },
  {
    at: 23.5,
    name: "Rank",
    text: "Keyword results join in. A second model reads the best parts and sorts them.",
  },
  {
    at: 30.5,
    name: "Write",
    text: "The language model writes from these parts and names a source on each line.",
  },
  {
    at: 37.5,
    name: "Check",
    text: "Code looks up every source. A line with a made-up source is removed.",
  },
  { at: 43.5, name: "Answer", text: "You get an answer, and the page to check it against." },
] as const;
export const LENGTH = 50;

export function chapterAt(time: number): number {
  return CHAPTERS.findLastIndex((chapter) => time >= chapter.at);
}

/** 0 before the start, 1 after the end, and a smooth move between. */
export function progress(time: number, start: number, end: number): number {
  const x = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return x * x * (3 - 2 * x);
}

type Box = { x: number; y: number; width: number; height: number };

function mix(from: Box, to: Box, amount: number): Box {
  const between = (a: number, b: number) => a + (b - a) * amount;
  return {
    x: between(from.x, to.x),
    y: between(from.y, to.y),
    width: between(from.width, to.width),
    height: between(from.height, to.height),
  };
}

export const titles = [...new Set(parts.map((part) => part.title))];
export const DOCUMENT = { width: 250, height: 330, top: 110 };

export function documentLeft(index: number): number {
  return 155 + index * 360;
}

function onDocument(index: number): Box {
  const part = parts[index]!;
  return {
    x: documentLeft(titles.indexOf(part.title)) + 14,
    y: DOCUMENT.top + 86 + (part.page - 1) * 78,
    width: 222,
    height: 62,
  };
}

function onGrid(index: number): Box {
  return {
    x: 76 + (index % 4) * 286,
    y: 130 + Math.floor(index / 4) * 190,
    width: 270,
    height: 160,
  };
}

export const CENTRE = { x: 640, y: 300 };
const DOT = { width: 196, height: 44 };

/** The real similarity decides the distance: closer to the question means a closer meaning. */
export function distance(closeness: number): number {
  return 120 + ((0.85 - closeness) / (0.85 - 0.58)) * 130;
}

function onMap(index: number): Box {
  const angle = (index / parts.length) * Math.PI * 2 - Math.PI / 2 + 0.4;
  const away = distance(parts[index]!.closeness);
  return {
    x: CENTRE.x + Math.cos(angle) * away * 1.85 - DOT.width / 2,
    y: CENTRE.y + Math.sin(angle) * away * 0.88 - DOT.height / 2,
    ...DOT,
  };
}

function onList(rank: number): Box {
  return { x: 76, y: 112 + rank * 78, width: 470, height: 66 };
}

/** The place of one part, the strength it is drawn with, and what is written on it. */
export function partAt(time: number, index: number) {
  const id = parts[index]!.id;
  const rankMerged = merged.indexOf(id);
  const rank = reranked.indexOf(id);
  const late = index * 0.12;

  let box = mix(onDocument(index), onGrid(index), progress(time, 6.3 + late, 7.8 + late));
  box = mix(box, onMap(index), progress(time, 16 + late / 2, 17.6 + late / 2));
  if (rankMerged >= 0) {
    box = mix(box, onList(rankMerged), progress(time, 23.6, 25));
    box = mix(box, onList(rank), progress(time, 27, 28.4));
  }
  const leaves = rankMerged < 0 ? progress(time, 23.5, 24.2) : 0;
  const appears = progress(
    time,
    1.6 + (parts[index]!.page - 1) * 1.1,
    2.2 + (parts[index]!.page - 1) * 1.1,
  );
  return {
    box,
    opacity: appears * (1 - leaves) * (1 - progress(time, 43.4, 44.1)),
    numbers: progress(time, 11.3 + late, 12.6 + late) * (1 - progress(time, 15.8, 16.4)),
    isDot: progress(time, 16 + late / 2, 17.2 + late / 2) * (1 - progress(time, 23.8, 24.8)),
    flag: rank >= 0 ? progress(time, 28.5 + rank * 0.18, 28.9 + rank * 0.18) : 0,
    rank,
  };
}

export function typed(text: string, time: number, start: number, end: number): string {
  const amount = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return text.slice(0, Math.round(text.length * amount));
}

/** SVG has no line breaks, so cut the text into lines of whole words. */
export function wrap(text: string, letters: number): string[] {
  const rows: string[] = [];
  for (const word of text.split(" ")) {
    const last = rows.at(-1);
    if (last !== undefined && last.length + word.length < letters)
      rows[rows.length - 1] = `${last} ${word}`;
    else rows.push(word);
  }
  return rows;
}
