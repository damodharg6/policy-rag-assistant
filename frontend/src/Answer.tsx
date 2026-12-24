import { useEffect, useState } from "react";
import type { Outcome } from "./api";
import { FlagButton } from "./Flag";
import type { Turn } from "./useChat";

const MODELS_DOWNLOAD =
  "The first question downloads the search models (1.1 GB), so it can take minutes.";

const DONT_KNOW: Record<Exclude<Outcome, "answered">, string> = {
  weak_evidence: "The documents have nothing close enough to this question.",
  not_in_sources: "I read the closest pages, but they do not answer this question.",
  not_supported: "I wrote an answer, but it had no real source, so I removed it.",
};

type Opened = { statement: number; number: number };
type Props = {
  turn: Turn;
  slowSearch?: string;
  opened: Opened | null;
  onOpen: (opened: Opened) => void;
};

export function Answer({ turn, slowSearch = MODELS_DOWNLOAD, opened, onOpen }: Props) {
  return (
    <article className="slip">
      <h2 className="slip-question">{turn.question}</h2>
      <div aria-live="polite">
        {turn.statements.map((statement, index) => (
          <p key={index}>
            {statement.text}{" "}
            {statement.sources.map((number) => {
              const page = turn.sources[number - 1]?.page ?? 0;
              return (
                <FlagButton
                  key={number}
                  number={number}
                  page={page}
                  label={`Show source ${number}, page ${page}`}
                  current={opened?.statement === index && opened.number === number}
                  onOpen={() => onOpen({ statement: index, number })}
                />
              );
            })}
          </p>
        ))}
        <Status turn={turn} slowSearch={slowSearch} />
      </div>
    </article>
  );
}

function Status({ turn, slowSearch }: { turn: Turn; slowSearch: string }) {
  if (turn.status === "searching") return <Searching slowSearch={slowSearch} />;
  if (turn.status === "writing")
    return (
      <p className="slip-status">Reading {turn.sources.length} parts and checking sources…</p>
    );
  if (turn.status === "stopped") return <p className="slip-status">You stopped this answer.</p>;
  if (turn.status === "failed") return <p className="text-problem">{turn.error}</p>;
  if (turn.outcome && turn.outcome !== "answered")
    return (
      <p>
        <strong>I don’t know.</strong>{" "}
        {turn.sources.length === 0
          ? "No document matches your filters. Clear a filter and ask again."
          : DONT_KNOW[turn.outcome]}
      </p>
    );
  if (turn.removed > 0)
    return (
      <p className="slip-status">
        {turn.removed === 1 ? "1 line was" : `${turn.removed} lines were`} removed because the
        source was missing or not real.
      </p>
    );
  return null;
}

const SLOW_SEARCH_MS = 8000;

function Searching({ slowSearch }: { slowSearch: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_SEARCH_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p className="slip-status">
      Searching the documents…{slow && ` ${slowSearch}`}
    </p>
  );
}
