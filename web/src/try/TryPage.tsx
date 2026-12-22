import { useState } from "react";
import { App } from "../App";
import { BrowserScorer, type ModelState } from "./browserScorer";
import { practiceAssistant } from "./practiceAssistant";
import { SUGGESTIONS } from "./questions";

export function TryPage() {
  const [model, setModel] = useState<ModelState>({ status: "loading", percent: 0 });
  const [assistant] = useState(() => practiceAssistant(new BrowserScorer(setModel)));

  return (
    <App
      assistant={assistant}
      guide={{
        link: { href: "./", label: "Back to the overview" },
        suggestions: SUGGESTIONS,
        slowSearch: "The search model is still loading. This happens only on the first visit.",
        status: <ModelStatus model={model} />,
        notice: (
          <>
            This public version runs in your browser and uses <strong>invented practice rules</strong>
            , not real RBI rules. It shows the exact sentence it found. The full version on your own
            computer also reads real documents and writes answers with a language model.{" "}
            <a href="./#start" className="link">
              Run the full version
            </a>
          </>
        ),
      }}
    />
  );
}

function ModelStatus({ model }: { model: ModelState }) {
  if (model.status === "failed")
    return (
      <span className="text-problem">
        The search model could not load. Check your connection, then reload this page.
      </span>
    );
  if (model.status === "ready") return <>Ready. Your questions stay in this browser.</>;
  return <>Getting the search model ready: {Math.floor(model.percent)}%. You can already ask.</>;
}
