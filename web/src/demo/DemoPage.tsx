import { useEffect, useRef, useState } from "react";
import { type Panel, Reader } from "../reader/Reader";
import { AskDocument, EXAMPLE, type SelfAnswer } from "./AskDocument";
import { CONTENTS } from "./contents";
import { REPOSITORY, TRY } from "./links";
import { Results } from "./Results";
import { findLines, type Line, readLines } from "./search";
import { Start } from "./Start";
import { Strip } from "./Strip";
import { About, Choices, Limits, Paper, Prepare, Why } from "./TextPages";
import { Walkthrough } from "./Walkthrough";

/** The overview is a document that answers questions about itself, in the same way as the assistant. */
export function DemoPage() {
  const sheets = useRef<HTMLDivElement>(null);
  const flag = useRef<HTMLElement | null>(null); // the flag that opened the page, to go back to it
  const [answer, setAnswer] = useState<SelfAnswer | null>(null);
  const [opened, setOpened] = useState<Line | null>(null);
  const [panel, setPanel] = useState<Panel>("answer");
  const current = useCurrentPage(sheets);

  function find(question: string): SelfAnswer {
    const result = findLines(question, readLines(sheets.current!));
    return { question, best: result?.best ?? null, found: result?.found ?? [] };
  }

  // The document opens with one question already answered.
  useEffect(() => {
    const example = find(EXAMPLE);
    setAnswer(example);
    setOpened(example.best);
  }, []);

  // On a phone the example makes room as soon as the reader moves on.
  useEffect(() => {
    if (answer?.question !== EXAMPLE) return;
    const moved = () => {
      if (window.scrollY < 120) return;
      setPanel((now) => (now === "answer" ? "closed" : now));
      window.removeEventListener("scroll", moved);
    };
    window.addEventListener("scroll", moved, { passive: true });
    return () => window.removeEventListener("scroll", moved);
  }, [answer]);

  useEffect(() => {
    if (!opened) return;
    opened.element.dataset.marked = "";
    return () => {
      delete opened.element.dataset.marked;
    };
  }, [opened]);

  function ask(question: string) {
    const next = find(question);
    setAnswer(next);
    setPanel("answer");
    setOpened(next.best);
    next.best?.element.scrollIntoView({ block: "center" });
  }

  function open(line: Line) {
    flag.current = document.activeElement as HTMLElement;
    setOpened(line);
    setPanel("closed");
    line.element.scrollIntoView({ block: "center" });
    line.element.focus({ preventScroll: true });
  }

  function backToFlag() {
    setPanel("answer");
    requestAnimationFrame(() => flag.current?.focus());
  }

  return (
    <Reader
      title={<p className="bar-title">Policy RAG Assistant</p>}
      place={`Page ${current} of ${CONTENTS.length}`}
      links={
        <>
          <a href={REPOSITORY}>Code on GitHub</a>
          <a href={TRY} className="key">
            Open the assistant
          </a>
        </>
      }
      selector={
        <select
          className="bar-select"
          aria-label="Page"
          value={current}
          onChange={(event) =>
            document.getElementById(CONTENTS[Number(event.target.value) - 1]!.id)?.scrollIntoView()
          }
        >
          {CONTENTS.map(({ number, title }) => (
            <option key={number} value={number}>
              Page {number} of {CONTENTS.length}: {title}
            </option>
          ))}
        </select>
      }
      strip={<Strip sheets={sheets} current={current} opened={opened?.element ?? null} />}
      paneLabel="Ask this document"
      pane={
        <AskDocument
          answer={answer}
          opened={opened}
          panel={panel}
          onAsk={ask}
          onOpen={open}
          onPanel={setPanel}
        />
      }
      onLeavePage={backToFlag}
    >
      <div ref={sheets} className="contents">
        <About />
        <Why />
        <Prepare />
        <Walkthrough />
        <Results />
        <Choices />
        <Limits />
        <Start />
        <Paper />
      </div>
    </Reader>
  );
}

/** The page in the middle of the window. */
function useCurrentPage(sheets: React.RefObject<HTMLElement | null>): number {
  const [current, setCurrent] = useState(1);
  useEffect(() => {
    if (!sheets.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries)
          if (isIntersecting) setCurrent(Number((target as HTMLElement).dataset.page));
      },
      { rootMargin: "-45% 0px -55% 0px" },
    );
    for (const sheet of sheets.current.querySelectorAll("[data-page]")) observer.observe(sheet);
    return () => observer.disconnect();
  }, [sheets]);
  return current;
}
