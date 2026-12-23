/**
 * The page answers questions about itself. This is the keyword search of the app, made small enough for one page:
 * any word of the question may match, rare words count more, and a line with more of them comes first.
 * It returns lines that are on the page. It never writes a sentence.
 */
export type Line = {
  text: string;
  page: number;
  clause: string; // the heading of its paragraph
  sheet: string; // the title of its page
  element: HTMLElement;
};

const MOST_LINES = 3;
const FROM_HEADING = 0.6; // a word in the heading counts, but less than a word in the line
const FROM_NAMED_HEADING = 1; // unless the question names the whole heading, as in "Why one database?"
const OTHER_WORD = 0.8; // a word that means the same counts a little less
// Both limits were chosen on the questions marked "used_to_improve" in selfQuestions.json.
const ENOUGH = 0.5; // how much of the question a line must cover
const CLOSE_TO_BEST = 0.75;

// The English list that PostgreSQL also uses, and a few words that only make a question sound like one.
const SMALL_WORDS = new Set(
  (
    "i me my myself we our ours you your yours he him his she her it its itself they them their theirs what which who " +
    "whom this that these those am is are was were be been being have has had having do does did doing a an the and " +
    "but if or because as until while of at by for with about against between into through during before after above " +
    "below to from up down in out on off over under again further then once here there when where why how all any both " +
    "each few more most other some such no nor not only own same so than too very can will just should now " +
    "another anyone could get give happen happens many much tell use used uses using without work works would"
  ).split(" "),
);

/** People ask with other words than the page uses. Each row is one meaning. */
const SAME_MEANING = [
  "computer mac laptop hardware machine",
  "long take time fast slow speed quick",
  "free cost price pay money",
  "wrong mistake error incorrect fail",
  "made built created author wrote student",
  "download size big gb",
  "accurate accuracy score correct right",
  "limit limits weak weakness problem",
  "scanned ocr picture image",
  "database postgresql",
  "chatbot chatgpt",
  "sentence line",
  "framework library langchain llamaindex",
  "private privacy leaves leave",
].map((row) => row.split(" ").map(stem));

export function readLines(sheets: ParentNode): Line[] {
  return [...sheets.querySelectorAll<HTMLElement>("[data-page] .line")].map((element) => {
    const sheet = element.closest<HTMLElement>("[data-page]")!;
    return {
      text: element.textContent.replace(/\s+/g, " ").trim(),
      page: Number(sheet.dataset.page),
      clause: element.closest<HTMLElement>("[data-about]")?.dataset.about ?? "",
      sheet: sheet.querySelector("h2")?.textContent ?? "",
      element,
    };
  });
}

/** The best line for the question, and all lines that answer it: the best page first, then page order. */
export function findLines(question: string, lines: Line[]): { best: Line; found: Line[] } | null {
  const asked = meanings(words(question));
  if (asked.length === 0) return null;
  const read = lines.map((line) => ({
    line,
    text: new Set(words(line.text)),
    clause: words(line.clause),
    sheet: words(line.sheet),
  }));
  const weighted = asked.map((meaning) => {
    const count = read.filter(({ text }) => meaning.same.some((word) => text.has(word))).length;
    return { ...meaning, weight: Math.log(1 + (lines.length - count + 0.5) / (count + 0.5)) };
  });
  const whole = weighted.reduce((sum, { weight }) => sum + weight, 0);
  const isAsked = (word: string) => asked.some(({ same }) => same.includes(word));

  const scored = read
    .map(({ line, text, clause, sheet }) => {
      const named = clause.length > 0 && clause.every(isAsked);
      let covered = 0;
      for (const { exact, same, weight } of weighted) {
        if (exact.some((word) => text.has(word))) covered += weight;
        else if (same.some((word) => text.has(word))) covered += weight * OTHER_WORD;
        else if (same.some((word) => clause.includes(word)))
          covered += weight * (named ? FROM_NAMED_HEADING : FROM_HEADING);
        else if (same.some((word) => sheet.includes(word))) covered += weight * FROM_HEADING;
      }
      // As in PostgreSQL's ts_rank: a long line needs more matches than a short one.
      return { line, covered: covered / whole, score: covered / (1 + Math.log(4 + text.size)) };
    })
    .filter(({ covered }) => covered >= ENOUGH)
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) return null;
  const chosen = scored
    .slice(0, MOST_LINES)
    .filter(({ score }) => score >= best.score * CLOSE_TO_BEST)
    .map(({ line }) => line);
  const inOrder = lines.filter((line) => chosen.includes(line));
  const onBestPage = (line: Line) => line.page === best.line.page;
  return {
    best: best.line,
    found: [...inOrder.filter(onBestPage), ...inOrder.filter((line) => !onBestPage(line))],
  };
}

/** Words with the same meaning count once: "how long does it take" asks about one thing, the time. */
function meanings(asked: string[]): { exact: string[]; same: string[] }[] {
  const groups = new Map<string, { exact: string[]; same: string[] }>();
  for (const word of asked) {
    const same = [word, ...SAME_MEANING.filter((row) => row.includes(word)).flat()];
    const key = same[1] ?? word;
    groups.set(key, { exact: [...(groups.get(key)?.exact ?? []), word], same });
  }
  return [...groups.values()];
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[‘’']/g, "")
    .replace(/\bre-/g, "re")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !SMALL_WORDS.has(word))
    .map(stem);
}

/** Cuts the ending, so that "searches", "searching" and "searched" are the same word. */
function stem(word: string): string {
  if (word.length < 4) return word;
  return word
    .replace(/ies$/, "y")
    .replace(/(?<=.{3})(?:ing|ed|er|es|ly|s)$/, "")
    .replace(/(?<=.{3})e$/, "")
    .replace(/(.)\1$/, "$1");
}
