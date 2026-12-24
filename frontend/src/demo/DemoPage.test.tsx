import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { expect, test, vi } from "vitest";
import { DemoPage } from "./DemoPage";
import results from "./results.json";

/** The strip shows small copies of every page, so the tests look at the pages themselves. */
function openDocument() {
  render(<DemoPage />);
  return within(document.querySelector("main")!);
}

async function goToLastStep(sheets: ReturnType<typeof openDocument>) {
  const next = sheets.getByRole("button", { name: "Next step" }) as HTMLButtonElement;
  while (!next.disabled) await userEvent.click(next);
}

test("shows why a line with a made-up source is removed", async () => {
  const sheets = openDocument();
  expect(sheets.getByText(/the page with the answer is number/)).toBeTruthy();
  await goToLastStep(sheets);
  expect(sheets.getByText(/there is no source 8/)).toBeTruthy();
  expect(sheets.getByText("The fine for breaking this rule is Rs. 1 crore [8].").tagName).toBe("DEL");
  expect(sheets.getByText(/transaction records for at least six years/)).toBeTruthy();
});

test("a visitor can open the assistant and copy the right install commands", () => {
  const sheets = openDocument();
  for (const name of ["Try the assistant", "Open the assistant"])
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("try.html");
  const commands = sheets.getByText(/make install/).textContent;
  expect(commands).toContain("git clone https://github.com/damodharg6/policy-rag-assistant.git");
});

test("shows the attack being stopped", async () => {
  const sheets = openDocument();
  await userEvent.click(sheets.getByRole("button", { name: "A document gives orders" }));
  await goToLastStep(sheets);
  expect(sheets.getByText(/it has no source/)).toBeTruthy();
});

test("says I don't know when the evidence is weak", async () => {
  const sheets = openDocument();
  await userEvent.click(sheets.getByRole("button", { name: "The answer is not there" }));
  await goToLastStep(sheets);
  expect(sheets.getByText("I don’t know.")).toBeTruthy();
});

test("the film shows each step at its time and can be read as text", () => {
  const sheets = openDocument();
  const position = sheets.getByLabelText("Position in the film");
  expect(sheets.getByRole("button", { name: "Play" })).toBeTruthy();
  fireEvent.change(position, { target: { value: "42.5" } });
  expect(sheets.getByText("There is no source 8. Removed.").getAttribute("opacity")).toBe("1");
  fireEvent.change(position, { target: { value: "50" } });
  expect(sheets.getByRole("button", { name: "Replay" })).toBeTruthy();
  expect(sheets.getByText("Read the steps as text")).toBeTruthy();
});

test("the film plays at real speed", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const sheets = openDocument();
  fireEvent.click(sheets.getByRole("button", { name: "Play" }));
  const start = performance.now();
  act(() => {
    for (let second = 1; second <= 10; second++) frames.shift()?.(start + second * 1000);
  });
  const position = sheets.getByLabelText<HTMLInputElement>("Position in the film");
  expect(Number(position.value)).toBeCloseTo(10, 0);
  vi.unstubAllGlobals();
});

test("the results come from the saved file", () => {
  const sheets = openDocument();
  for (const { found, of } of results.search)
    expect(sheets.getByRole("row", { name: new RegExp(`${found} of ${of}`) })).toBeTruthy();
  const { right_answers: answered, said_i_dont_know: unknown } = results;
  expect(sheets.getByText(new RegExp(`right page \\(${answered.right} of ${answered.of}\\)`))).toBeTruthy();
  expect(sheets.getByText(new RegExp(`\\(${unknown.right} of ${unknown.of}\\)`))).toBeTruthy();
  expect(sheets.getByText(/development questions/)).toBeTruthy();
  expect(sheets.getByRole("link", { name: "Read the paper" }).getAttribute("href")).toBe(
    "paper.pdf",
  );
});

test("opens with one answered question, and its line is marked on the page", () => {
  const sheets = openDocument();
  const pane = within(screen.getByRole("region", { name: "Ask this document" }));
  expect(pane.getByText("What happens to a sentence with no real source?")).toBeTruthy();
  const line = sheets.getByText("It removes every sentence that has no real source.");
  expect(line.dataset.marked).toBe("");
  expect(document.querySelectorAll("main [data-marked]")).toHaveLength(1);
  // The same line is marked on the small copy of the page.
  expect(document.querySelectorAll(".strip [data-marked]")).toHaveLength(1);
});

test("a flag opens its page, marks only that line, and Escape goes back to the flag", async () => {
  openDocument();
  await userEvent.type(screen.getByLabelText(/Your question/), "Why use two searches?{Enter}");
  const pane = within(screen.getByRole("region", { name: "Ask this document" }));
  const flags = pane.getAllByRole("button", { name: "Show this line on page 6" });
  expect(flags.length).toBeGreaterThan(1);
  await userEvent.click(flags[0]!);
  const line = document.activeElement as HTMLElement;
  expect(line.closest("section")?.id).toBe("choices");
  expect(flags[0]!.parentElement?.textContent).toContain(line.textContent);
  expect([...document.querySelectorAll("main [data-marked]")]).toEqual([line]);
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(document.activeElement).toBe(flags[0]));
});

test("says so when the document has no answer", async () => {
  openDocument();
  await userEvent.click(screen.getByRole("button", { name: "What is the interest rate on a gold loan?" }));
  expect(screen.getByText("This document does not say that.")).toBeTruthy();
  expect(document.querySelector("main [data-marked]")).toBeNull();
});

test("every page has its place in the strip and in the page selector", () => {
  openDocument();
  const pages = [...document.querySelectorAll("main > * > * > section")].map((sheet) => sheet.id);
  const strip = within(screen.getByRole("navigation", { name: "Pages" }));
  expect(strip.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
    pages.map((id) => `#${id}`),
  );
  expect(screen.getByLabelText("Page").querySelectorAll("option")).toHaveLength(pages.length);
});
