import type { ReactNode } from "react";
import type { DocumentPage, PolicyDocument, Source } from "./api";
import type { Place } from "./App";
import { Flag } from "./Flag";
import { SourceSheet } from "./SourceSheet";
import { pageCount } from "./Welcome";
import type { Turn } from "./useChat";

type Props = {
  start: ReactNode;
  documents: PolicyDocument[];
  pages?: DocumentPage[];
  turn: Turn | null;
  shown: DocumentPage | null; // null is the start page
  onOpen: (place: Place) => void;
};

/** The pages that the answer comes from, then all documents. */
export function Strip({ start, documents, pages, turn, shown, onOpen }: Props) {
  return (
    <>
      <Thumb label="Start page" current={shown === null} onOpen={() => onOpen("start")}>
        {start}
      </Thumb>
      {turn && turn.sources.length > 0 && (
        <section aria-label="Pages found">
          <h2 className="strip-title">Pages found, best first</h2>
          <ol>
            {turn.sources.map((source) => {
              const cited = citedBy(turn, source);
              return (
                <li key={source.number}>
                  <Thumb
                    label={`Page found ${source.number}: ${source.title}, page ${source.page}`}
                    caption={
                      <Flag number={source.number} page={source.page} unused={cited < 0} />
                    }
                    current={shown === source}
                    onOpen={() => onOpen(foundPlace(turn, source))}
                  >
                    <SourceSheet page={source} statement={turn.statements[cited]?.text} />
                  </Thumb>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {documents.map((item) => (
        <section key={item.file_name} aria-label={item.title}>
          <h2 className="strip-title">{item.title}</h2>
          {pages ? (
            <ol>
              {pages
                .filter((page) => page.title === item.title)
                .map((page) => (
                  <li key={page.page}>
                    <Thumb
                      label={`${page.title}, page ${page.page}`}
                      caption={`p. ${page.page}`}
                      current={shown === page}
                      onOpen={() => onOpen({ page })}
                    >
                      <SourceSheet page={page} />
                    </Thumb>
                  </li>
                ))}
            </ol>
          ) : (
            <p className="strip-text">{pageCount(item)}</p>
          )}
        </section>
      ))}
    </>
  );
}

/** Which sentence of the answer points to this source? -1 if none does. */
export function citedBy(turn: Turn, source: Source): number {
  return turn.statements.findIndex(({ sources }) => sources.includes(source.number));
}

export function foundPlace(turn: Turn, source: Source): Place {
  const cited = citedBy(turn, source);
  return { turn: turn.id, number: source.number, statement: cited < 0 ? null : cited };
}

type ThumbProps = {
  label: string;
  caption?: ReactNode;
  current: boolean;
  onOpen: () => void;
  children: ReactNode;
};

function Thumb({ label, caption, current, onOpen, children }: ThumbProps) {
  return (
    <div className="thumb">
      <div className="thumb-paper" aria-hidden="true" inert>
        <div className="thumb-scale">{children}</div>
      </div>
      <button
        type="button"
        className="thumb-open"
        aria-label={label}
        aria-current={current || undefined}
        onClick={onOpen}
      >
        {caption ?? label}
      </button>
    </div>
  );
}
