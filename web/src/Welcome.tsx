import type { PolicyDocument } from "./api";
import type { Guide } from "./App";

type Props = {
  documents: PolicyDocument[] | null;
  loadFailed: boolean;
  guide?: Guide;
  onAsk: (question: string) => void;
};

/** The first sheet: what to ask, and which documents can answer. */
export function Welcome({ documents, loadFailed, guide, onAsk }: Props) {
  return (
    <section className="sheet welcome">
      <h2 className="welcome-title">
        {guide ? "Ask a banking question, then check the page" : "Ask about an RBI rule, then check the page"}
      </h2>
      <p className="para">
        Each sentence in an answer carries a numbered flag. Select the flag to open the page and see
        the exact text it came from. If the documents do not have the answer, you will see “I don’t
        know”.
      </p>
      {guide && (
        <>
          <h3 className="font-bold">Start with one of these</h3>
          <ul className="welcome-questions">
            {guide.suggestions.map((question) => (
              <li key={question}>
                <button type="button" onClick={() => onAsk(question)}>
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {loadFailed && (
        <p className="para text-problem">
          Could not load the documents. Check that the assistant is running, then reload this page.
        </p>
      )}
      {documents?.length === 0 && (
        <p className="para">
          There are no documents yet. Put PDFs in <code>data/pdfs</code>, list them in{" "}
          <code>data/documents.csv</code>, run <code>make index</code>, then reload this page.
        </p>
      )}
      {documents && documents.length > 0 && (
        <>
          <h3 className="font-bold">
            {documents.length === 1 ? "1 document" : `${documents.length} documents`} to ask about
          </h3>
          <ul className="welcome-documents">
            {documents.map((item) => (
              <li key={item.file_name}>
                <span>{item.title}</span>
                <span>{pageCount(item)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {guide && <p className="para footnote mt-auto">{guide.notice}</p>}
      <footer className="sheet-foot">
        <span>For study only. Not legal or financial advice.</span>
      </footer>
    </section>
  );
}

export function pageCount({ page_count: count }: PolicyDocument): string {
  return count === 1 ? "1 page" : `${count} pages`;
}
