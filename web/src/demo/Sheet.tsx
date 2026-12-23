import type { ReactNode } from "react";
import { CONTENTS } from "./contents";

type SheetProps = { id: string; children: ReactNode };

/** One page of the document. Page 1 writes its own title, the others get theirs here. */
export function Sheet({ id, children }: SheetProps) {
  const { number, title } = CONTENTS.find((page) => page.id === id)!;
  return (
    <section id={id} className="sheet" data-page={number} aria-labelledby={`${id}-title`}>
      {number > 1 && (
        <h2 id={`${id}-title`} className="sheet-title">
          <span className="sheet-number">{number}</span>{" "}
          {title}
        </h2>
      )}
      {children}
      <footer className="sheet-foot">
        <span>Policy RAG Assistant</span>
        <span>
          Page {number} of {CONTENTS.length}
        </span>
      </footer>
    </section>
  );
}

/** One sentence that the reader can quote. The search reads exactly these. */
export function Line({ children }: { children: ReactNode }) {
  return (
    <span className="line" tabIndex={-1}>
      {children}
    </span>
  );
}

type ParagraphProps = { title?: string; number?: number; note?: string; children: ReactNode };

/** A paragraph, with room for a remark in pen beside it. */
export function Paragraph({ title, number, note, children }: ParagraphProps) {
  return (
    <div className="para" data-about={title}>
      {number !== undefined && <span className="para-number">{number}.</span>}
      {title && <h3 className="run-in">{title} </h3>}
      <p>{children}</p>
      {note && <p className="note">{note}</p>}
    </div>
  );
}
