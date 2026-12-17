import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { Message, Outcome } from "./api";
import { App } from "./App";

const source = {
  number: 1,
  title: "KYC Direction",
  publisher: "Reserve Bank of India",
  issued_on: "2016-02-25",
  page: 4,
  section: null,
  text: "Records shall be preserved for five years.",
};
const documents = [
  { file_name: "kyc.pdf", title: "KYC Direction", publisher: "Reserve Bank of India", issued_on: "2016-02-25", topic: "KYC", page_count: 9 },
];
let asked: unknown;

/** Sends the messages cut into small pieces, as a real network can. */
function server(messages: Message[], keepOpen = false) {
  const bytes = new TextEncoder().encode(messages.map((m) => `${JSON.stringify(m)}\n`).join(""));
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, options?: RequestInit) => {
      if (url === "/api/documents") return Response.json(documents);
      asked = JSON.parse(String(options?.body));
      const body = new ReadableStream({
        start(controller) {
          for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
          options?.signal?.addEventListener("abort", () => controller.error(new Error("stopped")));
          if (!keepOpen) controller.close();
        },
      });
      return new Response(body);
    }),
  );
}

async function askQuestion() {
  render(<App />);
  await screen.findByText("1 document to ask about");
  await userEvent.type(screen.getByLabelText("Your question"), "How long?{Enter}");
}

beforeEach(() => {
  asked = undefined;
});

test("shows a checked answer and opens the source text", async () => {
  server([
    { type: "sources", sources: [source] },
    { type: "statement", text: "Records are kept for five years.", sources: [1] },
    { type: "finished", outcome: "answered", removed: 1 },
  ]);
  await askQuestion();
  expect(await screen.findByText(/Records are kept for five years/)).toBeTruthy();
  expect(screen.getByText(/1 line was removed/)).toBeTruthy();
  expect(screen.getByText("Page 4 of the PDF, issued 25 February 2016")).toBeTruthy();
  expect(screen.getByText("Source: Reserve Bank of India")).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Show source 1, page 4" }));
  const card = screen.getByText(source.text).closest("li");
  expect(card?.dataset.opened).toBe("true");
  expect(document.activeElement).toBe(card);
});

test.each<[Outcome, RegExp]>([
  ["weak_evidence", /nothing close enough/],
  ["not_in_sources", /do not answer this question/],
  ["not_supported", /no real source/],
])("says I don't know: %s", async (outcome, reason) => {
  server([
    { type: "sources", sources: [source] },
    { type: "finished", outcome, removed: 0 },
  ]);
  await askQuestion();
  expect(await screen.findByText("I don’t know.")).toBeTruthy();
  expect(screen.getByText(reason)).toBeTruthy();
});

test("explains an error from the server and an answer that is cut off", async () => {
  server([{ type: "error", message: "Start Ollama and try again." }]);
  await askQuestion();
  expect(await screen.findByText("Start Ollama and try again.")).toBeTruthy();

  server([{ type: "sources", sources: [source] }]);
  await userEvent.type(screen.getByLabelText("Your question"), "Again?{Enter}");
  expect(await screen.findByText(/stopped early/)).toBeTruthy();
});

test("sends the filters and can stop an answer", async () => {
  server([{ type: "sources", sources: [source] }], true);
  render(<App />);
  await screen.findByText("1 document to ask about");
  await userEvent.click(screen.getByText("Filters"));
  await userEvent.selectOptions(screen.getByLabelText("Topic"), "KYC");
  await userEvent.type(screen.getByLabelText("Your question"), "How long?{Enter}");
  expect(await screen.findByText(/checking sources/)).toBeTruthy();
  expect(asked).toEqual({
    question: "How long?",
    file_names: [],
    topic: "KYC",
    issued_from: null,
    issued_to: null,
  });

  await userEvent.click(screen.getByRole("button", { name: "Stop" }));
  await waitFor(() => expect(screen.getByText("You stopped this answer.")).toBeTruthy());
});

test("Stop does not send the next question", async () => {
  server([{ type: "sources", sources: [source] }], true);
  await askQuestion();
  const stop = await screen.findByRole("button", { name: "Stop" });
  await userEvent.type(screen.getByLabelText("Your question"), "Half a thought");
  await userEvent.click(stop);
  const askButton = await screen.findByRole("button", { name: "Ask" });
  // A browser submits the form if this is the same button with a new type.
  expect(askButton).not.toBe(stop);
  expect(asked).toMatchObject({ question: "How long?" });
});

test("explains filters that leave nothing", async () => {
  server([
    { type: "sources", sources: [] },
    { type: "finished", outcome: "weak_evidence", removed: 0 },
  ]);
  await askQuestion();
  expect(await screen.findByText(/No document matches your filters/)).toBeTruthy();
});

test("cannot ask when there are no documents", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
  render(<App />);
  await screen.findByText(/There are no documents yet/);
  await userEvent.type(screen.getByLabelText("Your question"), "How long?");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Ask" }).disabled).toBe(true);
});

test("text from a document is never treated as HTML", async () => {
  const attack = '<img src="x" onerror="alert(1)">';
  server([
    { type: "sources", sources: [{ ...source, text: attack }] },
    { type: "finished", outcome: "not_in_sources", removed: 0 },
  ]);
  await askQuestion();
  expect(await screen.findByText(attack)).toBeTruthy();
  expect(document.querySelector("img")).toBeNull();
});
