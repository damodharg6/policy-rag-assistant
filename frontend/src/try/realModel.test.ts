// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as runtime from "onnxruntime-web/wasm";
import { beforeAll, expect, test } from "vitest";
import type { Filters } from "../api";
import { scoreTexts } from "./crossEncoder";
import { practiceAssistant } from "./practiceAssistant";
import { SUGGESTIONS } from "./questions";
import questions from "./questions.json";

// Needs "npm run get-model". These are development questions: the limits were chosen on them, so the score is
// not proof for new questions. The test only stops a change that makes the page worse.
const folder = `${process.cwd()}/public/model/`;
const ALL: Filters = { file_names: [], topic: null, issued_from: null, issued_to: null };

type Result = { page: string | undefined; answer: string; outcome: string | undefined };
let ask: (question: string) => Promise<Result>;

beforeAll(async () => {
  if (!existsSync(`${folder}model_quantized.onnx`)) throw new Error("Run: npm run get-model");
  const json = (name: string) => JSON.parse(readFileSync(folder + name, "utf8")) as object;
  runtime.env.wasm.numThreads = 1;
  const session = await runtime.InferenceSession.create(
    new Uint8Array(readFileSync(`${folder}model_quantized.onnx`)),
  );
  const tokenizer = new Tokenizer(json("tokenizer.json"), json("tokenizer_config.json"));
  const assistant = practiceAssistant({
    score: (question, texts) => scoreTexts(runtime, session, tokenizer, question, texts),
  });
  ask = async (question) => {
    const result: Result = { page: undefined, answer: "", outcome: undefined };
    for await (const message of assistant.ask(question, ALL, new AbortController().signal)) {
      if (message.type === "sources") {
        const [first] = message.sources;
        result.page = `${first!.title}, page ${first!.page}`;
      } else if (message.type === "statement") result.answer += `${message.text} `;
      else if (message.type === "finished") result.outcome = message.outcome;
    }
    return result;
  };
});

test("the real model answers 19 of the 20 questions and refuses all 10 without an answer", async () => {
  const missed: string[] = [];
  for (const { question, says } of questions) {
    const { answer, outcome } = await ask(question);
    const right = says ? answer.includes(says) : outcome === "weak_evidence";
    if (!right) missed.push(question);
  }
  expect(missed).toEqual(["What happens if the bank is slow to cancel my credit card?"]);
}, 60_000);

test("every suggested question works, and the last one shows I don't know", async () => {
  const outcomes = [];
  for (const question of SUGGESTIONS) outcomes.push((await ask(question)).outcome);
  expect(outcomes).toEqual([...Array(4).fill("answered"), "weak_evidence"]);
}, 60_000);
