import type { ReactNode } from "react";

type Props = {
  title: ReactNode;
  place?: string;
  links: ReactNode;
  selector: ReactNode;
  strip: ReactNode;
  pane: ReactNode;
  paneLabel: string;
  onLeavePage: () => void;
  children: ReactNode;
};

/** The document reader: pages on the left, the open page in the middle, the question on the right. */
export function Reader(props: Props) {
  return (
    <div className="reader">
      <a href="#question" className="skip">
        Go to the question field
      </a>
      <header className="bar">
        {props.title}
        {props.place && <p className="bar-place">{props.place}</p>}
        <div className="bar-links">{props.links}</div>
        {props.selector}
      </header>
      <nav className="strip" aria-label="Pages">
        {props.strip}
      </nav>
      <main
        className="desk"
        onKeyDown={(event) => {
          if (event.key === "Escape") props.onLeavePage();
        }}
      >
        <div className="desk-column">{props.children}</div>
      </main>
      <section className="pane" aria-label={props.paneLabel}>
        {props.pane}
      </section>
    </div>
  );
}

/** What lies over the page on a phone. A large screen has room for everything and shows it always. */
export type Panel = "answer" | "questions" | "closed";

type AnswersProps = {
  panel: Panel;
  onPanel: (panel: Panel) => void;
  answer?: ReactNode;
  questions?: ReactNode;
};

export function Answers({ panel, onPanel, answer, questions }: AnswersProps) {
  const key = (name: "answer" | "questions", words: string) => (
    <button
      type="button"
      aria-expanded={panel === name}
      onClick={() => onPanel(panel === name ? "closed" : name)}
    >
      {panel === name ? "Close" : words}
    </button>
  );
  return (
    <>
      <div className="pane-keys">
        {answer && key("answer", "Show the answer")}
        {questions && key("questions", "Questions to try")}
      </div>
      <div className="pane-answers" data-panel={panel}>
        {answer && <div className="pane-answer">{answer}</div>}
        {questions && <div className="pane-questions">{questions}</div>}
      </div>
    </>
  );
}
