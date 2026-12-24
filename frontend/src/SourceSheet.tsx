import type { Ref } from "react";
import { type DocumentPage, formatDate } from "./api";

type Props = {
  page: DocumentPage;
  statement?: string; // the sentence of the answer that points to this page
  note?: string;
  isPart?: boolean;
  marked?: Ref<HTMLElement>;
};

/** The page that an answer points to, with its line marked in place. */
export function SourceSheet({ page, statement, note, isPart, marked }: Props) {
  const { title, publisher, issued_on, section, text } = page;
  const body = section && text.startsWith(section) ? text.slice(section.length).trimStart() : text;
  return (
    <article className="sheet source" aria-label={`${title}, page ${page.page}`}>
      <header className="source-head">
        <p className="source-title">{title}</p>
        <p>
          Page {page.page} of the PDF, issued {formatDate(issued_on)}
        </p>
        <p>Source: {publisher}</p>
      </header>
      {section && section !== text && <h2 className="source-section">{section}</h2>}
      <div className="para">
        <Passage key={statement} {...{ body, statement, marked }} />
        {note && <p className="note">{note}</p>}
      </div>
      {isPart && (
        <p className="para footnote">
          This is the part of the page that the assistant read. The PDF has the full page.
        </p>
      )}
      <footer className="sheet-foot">
        <span>For study only. Not legal or financial advice.</span>
        <span>Page {page.page}</span>
      </footer>
    </article>
  );
}

type PassageProps = { body: string; statement?: string; marked?: Ref<HTMLElement> };

/**
 * An answer that quotes the page gets its exact line marked. The full version writes in new words, so nobody can say
 * which line it means. There the whole passage gets a mark beside it.
 */
function Passage({ body, statement, marked }: PassageProps) {
  if (!statement) return <p className="source-text">{body}</p>;
  const start = body.indexOf(statement);
  if (start < 0)
    return (
      <p className="source-text">
        <mark ref={marked} tabIndex={-1} className="passage" data-marked="">
          {body}
        </mark>
      </p>
    );
  return (
    <p className="source-text">
      {body.slice(0, start)}
      <mark ref={marked} tabIndex={-1} className="line" data-marked="">
        {statement}
      </mark>
      {body.slice(start + statement.length)}
    </p>
  );
}
