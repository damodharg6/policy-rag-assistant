import { useState } from "react";
import { REPOSITORY } from "./links";
import { Line, Paragraph, Sheet } from "./Sheet";

const COMMANDS = `git clone ${REPOSITORY}.git
cd policy-rag-assistant
make install
ollama pull qwen3.5:4b
make up
make sample`;

export function Start() {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");

  async function copy() {
    try {
      await navigator.clipboard.writeText(COMMANDS);
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <Sheet id="start">
      <Paragraph>
        <Line>
          The full version reads real PDFs and writes answers with a language model, all on your own
          computer.
        </Line>
      </Paragraph>
      <ol>
        <li>
          <Paragraph number={1} title="Get the tools.">
            <Line>You need a Mac computer with an Apple chip and 16 GB of memory.</Line>{" "}
            <Line>Install Docker, uv, Node.js 26 and Ollama.</Line>
          </Paragraph>
        </li>
        <li>
          <Paragraph number={2} title="Run these commands." note="Use a good connection.">
            <Line>The first run downloads about 5 GB.</Line>
          </Paragraph>
          <pre className="commands" tabIndex={0} aria-label="Install commands">
            {COMMANDS}
          </pre>
          <p className="actions">
            <button type="button" onClick={copy} className="paper-key">
              {copied === "yes" ? "Copied" : "Copy the commands"}
            </button>
            {copied === "failed" && (
              <span role="status">Could not copy. Select the text instead.</span>
            )}
          </p>
        </li>
        <li>
          <Paragraph number={3} title="Ask a question.">
            <Line>
              Open <code>http://127.0.0.1:8010</code> in your browser.
            </Line>{" "}
            <Line>The practice documents are ready.</Line>
          </Paragraph>
        </li>
        <li>
          <Paragraph number={4} title="Add real documents.">
            <Line>
              The <a href={`${REPOSITORY}#add-documents`}>README shows how to add RBI PDFs</a>.
            </Line>
          </Paragraph>
        </li>
      </ol>
      <Paragraph title="Memory and downloads.">
        <Line>Give Docker at least 4 GB of memory.</Line>{" "}
        <Line>The language model alone is 3.3 GB, and each download happens once.</Line>{" "}
        <Line>
          Ollama runs outside Docker, because Docker on a Mac cannot use the Apple graphics chip.
        </Line>
      </Paragraph>
    </Sheet>
  );
}
