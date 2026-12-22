/// <reference lib="webworker" />
import { Tokenizer } from "@huggingface/tokenizers";
import * as runtime from "onnxruntime-web/wasm";
import loader from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import wasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { scoreTexts } from "./crossEncoder";

export type Request = { id: number; question: string; texts: string[] };
export type Reply =
  | { type: "progress"; loaded: number }
  | { type: "ready" }
  | { type: "failed" }
  | { type: "scores"; id: number; scores: number[] }
  | { type: "score-failed"; id: number };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const reply = (message: Reply) => scope.postMessage(message);
const folder = new URL(self.name); // the page puts the address of the model in the worker's name

// Several threads are faster, but a browser allows them only when the server sends two security headers.
// Vercel sends them (vercel.json). GitHub Pages cannot, so there it uses one thread.
runtime.env.wasm.numThreads = scope.crossOriginIsolated
  ? Math.max(1, Math.min(4, Math.floor(navigator.hardwareConcurrency / 2)))
  : 1;
runtime.env.wasm.wasmPaths = { mjs: loader, wasm };

const model = load();
model.then(
  () => reply({ type: "ready" }),
  () => reply({ type: "failed" }),
);

async function load() {
  const [words, settings, weights] = await Promise.all([
    json("tokenizer.json"),
    json("tokenizer_config.json"),
    bytes("model_quantized.onnx"),
  ]);
  const session = await runtime.InferenceSession.create(weights, { executionProviders: ["wasm"] });
  return { session, tokenizer: new Tokenizer(words, settings) };
}

async function get(name: string): Promise<Response> {
  const response = await fetch(new URL(name, folder));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response;
}

async function json(name: string): Promise<object> {
  return (await get(name)).json();
}

async function bytes(name: string): Promise<Uint8Array> {
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  const reader = (await get(name)).body!.getReader();
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    pieces.push(step.value);
    loaded += step.value.length;
    reply({ type: "progress", loaded });
  }
  return new Uint8Array(await new Blob(pieces).arrayBuffer());
}

scope.onmessage = async ({ data: { id, question, texts } }: MessageEvent<Request>) => {
  try {
    const { session, tokenizer } = await model;
    const scores = await scoreTexts(runtime, session, tokenizer, question, texts);
    reply({ type: "scores", id, scores });
  } catch {
    reply({ type: "score-failed", id });
  }
};
