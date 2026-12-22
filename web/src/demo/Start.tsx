import { useState } from "react";
import { REPOSITORY } from "./links";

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
    <section
      id="start"
      aria-labelledby="start-title"
      className="grid scroll-mt-6 gap-x-12 gap-y-6 border-t border-line py-14 lg:grid-cols-[1fr_2fr]"
    >
      <div>
        <h2 id="start-title" className="text-3xl font-bold text-balance">
          Run the full version
        </h2>
        <p className="mt-3 text-lg">
          It reads real PDFs and writes answers with a language model, all on your own computer.
        </p>
      </div>
      <ol className="max-w-prose list-decimal space-y-5 pl-6 text-lg marker:font-semibold">
        <li>
          <strong>Get the tools.</strong> A Mac with an Apple chip and 16 GB of memory, Docker, uv,
          Node.js 26 and Ollama.
        </li>
        <li>
          <strong>Run these commands.</strong> The first run downloads about 5 GB.
          <pre className="mt-3 overflow-x-auto rounded-lg bg-ink p-4 text-base text-white">
            {COMMANDS}
          </pre>
          <button type="button" onClick={copy} className="button button-quiet mt-3">
            {copied === "yes" ? "Copied" : "Copy the commands"}
          </button>
          {copied === "failed" && (
            <span role="status" className="ml-3 text-problem">
              Could not copy. Select the text instead.
            </span>
          )}
        </li>
        <li>
          <strong>Ask a question.</strong> Open <code>http://127.0.0.1:8010</code> in your browser.
          The practice documents are ready.
        </li>
        <li>
          <strong>Add real documents.</strong> The{" "}
          <a href={`${REPOSITORY}#add-documents`} className="link">
            README shows how to add RBI PDFs
          </a>
          .
        </li>
      </ol>
    </section>
  );
}
