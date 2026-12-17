import { useEffect, useRef } from "react";
import { formatDate } from "./api";
import { Flag } from "./Flag";
import type { Turn } from "./useChat";

type Props = { turn: Turn; opened: { number: number } | null };

export function SourcePanel({ turn, opened }: Props) {
  const used = new Set(turn.statements.flatMap((statement) => statement.sources));
  const answered = turn.status === "done" && turn.outcome === "answered";
  return (
    <section aria-label="Sources">
      <h2 className="font-semibold">
        {answered ? "Check the answer" : "Closest parts found"}
      </h2>
      <p className="mt-1 text-sm text-muted">For: {turn.question}</p>
      <ol className="mt-4 space-y-4">
        {turn.sources.map((source) => (
          <SourceCard
            key={source.number}
            source={source}
            unused={answered && !used.has(source.number)}
            opened={opened?.number === source.number ? opened : null}
          />
        ))}
      </ol>
    </section>
  );
}

type CardProps = {
  source: Turn["sources"][number];
  unused: boolean;
  opened: { number: number } | null;
};

function SourceCard({ source, unused, opened }: CardProps) {
  const card = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!opened) return;
    card.current?.scrollIntoView({ block: "nearest" });
    card.current?.focus({ preventScroll: true });
  }, [opened]);

  return (
    <li ref={card} tabIndex={-1} className="source" data-opened={opened !== null}>
      <div className="flex items-start gap-3">
        <Flag number={source.number} />
        <div className="min-w-0">
          <h3 className="leading-snug font-semibold">{source.title}</h3>
          <p className="text-sm text-muted">
            Page {source.page} of the PDF, issued {formatDate(source.issued_on)}
          </p>
        </div>
      </div>
      <blockquote className="mt-3 font-document whitespace-pre-line">{source.text}</blockquote>
      <p className="mt-3 text-sm text-muted">
        Source: Reserve Bank of India{unused && ". Not used in the answer"}
      </p>
    </li>
  );
}
