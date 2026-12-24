import { type ReactNode, useEffect, useRef, useState } from "react";
import { Answer } from "./Answer";
import type { DocumentPage, Filters, PolicyDocument } from "./api";
import { type Assistant, serverAssistant } from "./assistant";
import { Composer } from "./Composer";
import { PageSelect } from "./PageSelect";
import { Answers, type Panel, Reader } from "./reader/Reader";
import { SourceSheet } from "./SourceSheet";
import { Strip } from "./Strip";
import { type Turn, useChat } from "./useChat";
import { Welcome } from "./Welcome";

/** Extra help for a visitor who did not install the assistant. The local app does not need it. */
export type Guide = {
  link: { href: string; label: string };
  notice: ReactNode;
  status: ReactNode;
  suggestions: string[];
  slowSearch: string;
};

/** What lies open in the middle: a page that an answer points to, any page, or the start page. */
export type Place =
  | { turn: number; number: number; statement: number | null }
  | { page: DocumentPage }
  | "start";

type Props = { assistant?: Assistant; guide?: Guide };

const NO_FILTERS: Filters = { file_names: [], topic: null, issued_from: null, issued_to: null };

export function App({ assistant = serverAssistant, guide }: Props) {
  const [documents, setDocuments] = useState<PolicyDocument[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [chosen, setChosen] = useState<Place | null>(null); // null follows the newest answer
  const [panel, setPanel] = useState<Panel>("closed");
  const { turns, busy, send, stop } = useChat(assistant);
  const marked = useRef<HTMLElement>(null);
  const flag = useRef<HTMLElement | null>(null); // what opened the page, to go back to it

  useEffect(() => {
    assistant.loadDocuments().then(setDocuments, () => setLoadFailed(true));
  }, [assistant]);

  const place = chosen ?? newest(turns);
  const isFound = typeof place === "object" && "turn" in place;
  const turn = isFound ? turns.find((item) => item.id === place.turn)! : newestWithPages(turns);
  const source = isFound ? turn!.sources[place.number - 1]! : null;
  const statement = isFound && place.statement !== null ? turn!.statements[place.statement] : undefined;
  const page = source ?? (typeof place === "object" && "page" in place ? place.page : null);

  // Put the marked line in view. A reader who opened it also gets the focus there.
  useEffect(() => {
    marked.current?.scrollIntoView({ block: chosen ? "center" : "nearest" });
    if (chosen) marked.current?.focus({ preventScroll: true });
  }, [chosen, statement]);

  function ask(question: string, filters: Filters) {
    setChosen(null);
    setPanel("answer");
    void send(question, filters);
  }

  function open(next: Place) {
    flag.current = document.activeElement as HTMLElement;
    setChosen(next);
    setPanel("closed");
    if (next === "start" || "page" in next) window.scrollTo({ top: 0 });
  }

  function backToFlag() {
    if (turns.length > 0) setPanel("answer");
    requestAnimationFrame(() => flag.current?.focus());
  }

  const welcome = (
    <Welcome
      documents={documents}
      loadFailed={loadFailed}
      guide={guide}
      onAsk={(question) => ask(question, NO_FILTERS)}
    />
  );

  return (
    <Reader
      title={<h1 className="bar-title">Policy RAG Assistant</h1>}
      place={page ? `${page.title}, page ${page.page}` : undefined}
      links={
        <>
          <span className="bar-notice">For study only. Not legal or financial advice.</span>
          {guide ? (
            <a href={guide.link.href} className="bar-keep">
              {guide.link.label}
            </a>
          ) : (
            <a href="how-it-works.html" target="_blank" rel="noopener" className="bar-keep">
              How it works (new tab)
            </a>
          )}
        </>
      }
      selector={<PageSelect turn={turn} pages={assistant.pages} shown={page} onOpen={open} />}
      strip={
        <Strip
          start={welcome}
          documents={documents ?? []}
          pages={assistant.pages}
          turn={turn}
          shown={page}
          onOpen={open}
        />
      }
      paneLabel="Questions and answers"
      pane={
        <>
          <div className="pane-ask">
            <h2 className="pane-title">{guide ? "Ask a banking question" : "Ask about an RBI rule"}</h2>
            <Composer documents={documents ?? []} busy={busy} onAsk={ask} onStop={stop} />
            {guide && (
              <p className="pane-text mt-2" aria-live="polite">
                {guide.status}
              </p>
            )}
          </div>
          <Answers
            panel={panel}
            onPanel={setPanel}
            answer={
              turns.length > 0 && (
                <div className="slips">
                  {turns.toReversed().map((item) => (
                    <Answer
                      key={item.id}
                      turn={item}
                      slowSearch={guide?.slowSearch}
                      opened={
                        isFound && place.turn === item.id && place.statement !== null
                          ? { statement: place.statement, number: place.number }
                          : null
                      }
                      onOpen={(next) => open({ turn: item.id, ...next })}
                    />
                  ))}
                </div>
              )
            }
            questions={
              guide && turns.length > 0 && (
                <>
                  <h3 className="ready-title">Questions to try</h3>
                  <ul className="ready">
                    {guide.suggestions.map((question) => (
                      <li key={question}>
                        <button type="button" onClick={() => ask(question, NO_FILTERS)}>
                          {question}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )
            }
          />
        </>
      }
      onLeavePage={backToFlag}
    >
      {page ? (
        <SourceSheet
          key={`${turn?.id}-${page.title}-${page.page}`}
          page={page}
          statement={statement?.text}
          note={source ? remark(turn!, source.text, statement?.text) : undefined}
          isPart={assistant.pages === undefined}
          marked={marked}
        />
      ) : (
        welcome
      )}
    </Reader>
  );
}

/** The newest question that found pages. While the next one is still searching, its page stays open. */
function newestWithPages(turns: Turn[]): Turn | null {
  const last = turns.at(-1);
  return (last?.status === "searching" ? turns.at(-2) : last) ?? null;
}

function newest(turns: Turn[]): Place {
  const turn = newestWithPages(turns);
  if (!turn || turn.sources.length === 0) return "start";
  const first = turn.statements[0];
  return { turn: turn.id, number: first?.sources[0] ?? 1, statement: first ? 0 : null };
}

/** The remark in pen beside the text. */
function remark(turn: Turn, text: string, statement?: string): string | undefined {
  if (statement)
    return text.includes(statement)
      ? undefined
      : "The answer uses new words. Check it against this part.";
  if (turn.status !== "done") return undefined;
  return turn.outcome === "answered"
    ? "Not used in the answer."
    : "One of the closest pages. It does not have the answer.";
}
