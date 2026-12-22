import type { Scorer } from "./practiceAssistant";
import type { Reply, Request } from "./search.worker";

const MODEL_BYTES = 23_143_499;

export type ModelState =
  | { status: "loading"; percent: number }
  | { status: "ready" }
  | { status: "failed" };

/** Runs the search model in a worker, so the page stays smooth while it thinks. */
export class BrowserScorer implements Scorer {
  #worker: Worker;
  #waiting = new Map<number, { done: (scores: number[]) => void; failed: (e: Error) => void }>();
  #next = 0;

  constructor(onState: (state: ModelState) => void) {
    this.#worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
      type: "module",
      name: new URL("model/", document.baseURI).href,
    });
    this.#worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      switch (data.type) {
        case "progress":
          onState({ status: "loading", percent: Math.min(99, (100 * data.loaded) / MODEL_BYTES) });
          break;
        case "ready":
        case "failed":
          onState({ status: data.type } as ModelState);
          break;
        case "scores":
          this.#take(data.id)?.done(data.scores);
          break;
        case "score-failed":
          this.#take(data.id)?.failed(new Error("The search model failed"));
      }
    };
    this.#worker.onerror = () => {
      onState({ status: "failed" });
      for (const id of this.#waiting.keys())
        this.#take(id)?.failed(new Error("The search model stopped"));
    };
  }

  score(question: string, texts: string[]): Promise<number[]> {
    const request: Request = { id: ++this.#next, question, texts };
    return new Promise((done, failed) => {
      this.#waiting.set(request.id, { done, failed });
      this.#worker.postMessage(request);
    });
  }

  #take(id: number) {
    const waiting = this.#waiting.get(id);
    this.#waiting.delete(id);
    return waiting;
  }
}
