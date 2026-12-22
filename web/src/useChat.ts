import { useRef, useState } from "react";
import type { Filters, Outcome, Source } from "./api";
import type { Assistant } from "./assistant";

export type Turn = {
  id: number;
  question: string;
  status: "searching" | "writing" | "done" | "stopped" | "failed";
  sources: Source[];
  statements: { text: string; sources: number[] }[];
  outcome: Outcome | null;
  removed: number;
  error: string | null;
};

const STOPPED_EARLY = "The answer stopped early. Please ask again.";
const NO_CONNECTION = "Could not reach the assistant. Check that it is running, then ask again.";

export function useChat(assistant: Assistant) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const request = useRef<AbortController | null>(null);
  const last = turns.at(-1);
  const busy = last?.status === "searching" || last?.status === "writing";

  async function send(question: string, filters: Filters) {
    const id = (last?.id ?? 0) + 1;
    const controller = new AbortController();
    request.current = controller;
    const change = (update: (turn: Turn) => Partial<Turn>) =>
      setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, ...update(turn) } : turn)));

    setTurns((all) => [
      ...all,
      {
        id,
        question,
        status: "searching",
        sources: [],
        statements: [],
        outcome: null,
        removed: 0,
        error: null,
      },
    ]);

    let ended = false;
    try {
      for await (const message of assistant.ask(question, filters, controller.signal)) {
        switch (message.type) {
          case "sources":
            change(() => ({ status: "writing", sources: message.sources }));
            break;
          case "statement":
            change((turn) => ({ statements: [...turn.statements, message] }));
            break;
          case "finished":
            ended = true;
            change(() => ({
              status: "done",
              outcome: message.outcome,
              removed: message.removed,
            }));
            break;
          case "error":
            ended = true;
            change(() => ({ status: "failed", error: message.message }));
        }
      }
      if (!ended) change(() => ({ status: "failed", error: STOPPED_EARLY }));
    } catch {
      if (controller.signal.aborted) change(() => ({ status: "stopped" }));
      else
        change((turn) => ({
          status: "failed",
          error: turn.status === "writing" ? STOPPED_EARLY : NO_CONNECTION,
        }));
    }
  }

  return { turns, busy, send, stop: () => request.current?.abort() };
}
