import { type ReactNode, useEffect, useRef, useState } from "react";
import { Answer } from "./Answer";
import type { Filters, PolicyDocument } from "./api";
import { type Assistant, serverAssistant } from "./assistant";
import { Composer } from "./Composer";
import { SourcePanel } from "./SourcePanel";
import { useChat } from "./useChat";

/** Extra help for a visitor who did not install the assistant. The local app does not need it. */
export type Guide = {
  link: { href: string; label: string };
  notice: ReactNode;
  status: ReactNode;
  suggestions: string[];
  slowSearch: string;
};

type Props = { assistant?: Assistant; guide?: Guide };

export function App({ assistant = serverAssistant, guide }: Props) {
  const [documents, setDocuments] = useState<PolicyDocument[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [opened, setOpened] = useState<{ turn: number; number: number } | null>(null);
  const { turns, busy, send, stop } = useChat(assistant);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    assistant.loadDocuments().then(setDocuments, () => setLoadFailed(true));
  }, [assistant]);
  const last = turns.at(-1);
  const follow = useRef(0); // the question we last scrolled to
  useEffect(() => {
    if (!last || !end.current) return;
    // Follow the answer as it grows, but leave a reader who scrolled up to read something else.
    const isNew = follow.current !== last.id;
    const isNear = end.current.getBoundingClientRect().top < window.innerHeight + 160;
    if (isNew || isNear) end.current.scrollIntoView({ block: "nearest" });
    follow.current = last.id;
  }, [last]);

  const shown = turns.find((turn) => turn.id === opened?.turn) ?? turns.at(-1);

  function onAsk(question: string, filters: Filters) {
    setOpened(null);
    void send(question, filters);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 sm:px-6 lg:h-dvh">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b-2 border-ink py-4">
        <h1 className="text-2xl font-bold">Policy RAG Assistant</h1>
        <p className="text-sm text-muted">
          For study only. Not legal or financial advice.{" "}
          {guide ? (
            <a href={guide.link.href} className="link ml-3">
              {guide.link.label}
            </a>
          ) : (
            <a href="how-it-works.html" target="_blank" rel="noopener" className="link ml-3">
              How it works (new tab)
            </a>
          )}
        </p>
      </header>
      <div className="grid min-h-0 flex-1 gap-x-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <main className="flex min-h-0 flex-col">
          <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-2">
            {turns.length === 0 && (
              <Welcome documents={documents} loadFailed={loadFailed} guide={guide} onAsk={onAsk} />
            )}
            {turns.map((turn) => (
              <Answer
                key={turn.id}
                turn={turn}
                slowSearch={guide?.slowSearch}
                onOpenSource={(number) => setOpened({ turn: turn.id, number })}
              />
            ))}
            <div ref={end} className="scroll-mb-52 lg:scroll-mb-0" />
          </div>
          <div className="sticky bottom-0 bg-desk py-4">
            <Composer documents={documents ?? []} busy={busy} onAsk={onAsk} onStop={stop} />
            {guide && (
              <p className="mt-2 text-sm text-muted" aria-live="polite">
                {guide.status}
              </p>
            )}
          </div>
        </main>
        <aside className="min-h-0 py-7 lg:overflow-y-auto lg:pr-2">
          {shown && shown.sources.length > 0 && <SourcePanel turn={shown} opened={opened} />}
        </aside>
      </div>
    </div>
  );
}

type WelcomeProps = {
  documents: PolicyDocument[] | null;
  loadFailed: boolean;
  guide?: Guide;
  onAsk: (question: string, filters: Filters) => void;
};

const NO_FILTERS: Filters = { file_names: [], topic: null, issued_from: null, issued_to: null };

function Welcome({ documents, loadFailed, guide, onAsk }: WelcomeProps) {
  return (
    <section className="py-10">
      <h2 className="max-w-[18ch] text-4xl leading-tight font-bold text-balance sm:text-5xl">
        {guide ? "Ask a banking question, then check the page" : "Ask about an RBI rule, then check the page"}
      </h2>
      <p className="mt-4 max-w-prose text-lg">
        Each sentence in an answer carries a numbered flag. Select the flag to read the exact text it
        came from. If the documents do not have the answer, you will see “I don’t know”.
      </p>
      {guide && (
        <>
          <h3 className="mt-6 font-semibold">Start with one of these</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {guide.suggestions.map((question) => (
              <li key={question}>
                <button
                  type="button"
                  className="suggestion"
                  onClick={() => onAsk(question, NO_FILTERS)}
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-prose rounded-lg border-l-4 border-flag-1 bg-paper px-4 py-3">
            {guide.notice}
          </p>
        </>
      )}
      {loadFailed && (
        <p className="mt-6 text-problem">
          Could not load the documents. Check that the assistant is running, then reload this page.
        </p>
      )}
      {documents?.length === 0 && (
        <p className="mt-6">
          There are no documents yet. Put PDFs in <code>data/pdfs</code>, list them in{" "}
          <code>data/documents.csv</code>, run <code>make index</code>, then reload this page.
        </p>
      )}
      {documents && documents.length > 0 && (
        <>
          <h3 className="mt-8 font-semibold">
            {documents.length === 1 ? "1 document" : `${documents.length} documents`} to ask about
          </h3>
          <ul className="mt-2 columns-1 gap-8 text-muted sm:columns-2">
            {documents.map((item) => (
              <li key={item.file_name} className="break-inside-avoid py-1">
                {item.title}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
