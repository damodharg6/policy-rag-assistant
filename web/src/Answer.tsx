import { useEffect, useState } from "react";
import type { Outcome } from "./api";
import { Flag } from "./Flag";
import type { Turn } from "./useChat";

const MODELS_DOWNLOAD =
  "The first question downloads the search models (1.1 GB), so it can take minutes.";

const DONT_KNOW: Record<Exclude<Outcome, "answered">, string> = {
  weak_evidence: "The documents have nothing close enough to this question.",
  not_in_sources: "I read the closest pages, but they do not answer this question.",
  not_supported: "I wrote an answer, but it had no real source, so I removed it.",
};

type Props = { turn: Turn; slowSearch?: string; onOpenSource: (number: number) => void };

export function Answer({ turn, slowSearch = MODELS_DOWNLOAD, onOpenSource }: Props) {
  return (
    <article className="border-t border-line py-7 first:border-t-0">
      <h2 className="text-xl font-semibold text-balance">{turn.question}</h2>
      <div className="mt-3 space-y-2.5 text-lg" aria-live="polite">
        {turn.statements.map((statement, index) => (
          <p key={index}>
            {statement.text}{" "}
            <span className="whitespace-nowrap">
              {statement.sources.map((number) => (
                <button
                  key={number}
                  type="button"
                  className="flag-button"
                  onClick={() => onOpenSource(number)}
                  aria-label={`Show source ${number}, page ${turn.sources[number - 1]?.page}`}
                >
                  <Flag number={number} />
                </button>
              ))}
            </span>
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
    return <p className="text-muted">Reading {turn.sources.length} parts and checking sources…</p>;
  if (turn.status === "stopped") return <p className="text-muted">You stopped this answer.</p>;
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
      <p className="text-base text-muted">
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
    <p className="text-muted">
      Searching the documents…{slow && ` ${slowSearch}`}
    </p>
  );
}
