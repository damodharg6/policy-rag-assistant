import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fireEvent } from "@testing-library/react";
import { act } from "react";
import { expect, test, vi } from "vitest";
import { DemoPage } from "./DemoPage";
import results from "./results.json";

async function goToLastStep() {
  const next = screen.getByRole("button", { name: "Next step" }) as HTMLButtonElement;
  while (!next.disabled) await userEvent.click(next);
}

test("shows why a line with a made-up source is removed", async () => {
  render(<DemoPage />);
  expect(screen.getByText(/the page with the answer is number/)).toBeTruthy();
  await goToLastStep();
  expect(screen.getByText(/there is no source 8/)).toBeTruthy();
  expect(screen.getByText(/at least six years\./)).toBeTruthy();
});

test("a visitor can open the assistant and copy the right install commands", () => {
  render(<DemoPage />);
  for (const name of ["Try the assistant", "Open the assistant"])
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe("try.html");
  const commands = screen.getByText(/make install/).textContent;
  expect(commands).toContain("git clone https://github.com/damodharg6/policy-rag-assistant.git");
});

test("shows the attack being stopped", async () => {
  render(<DemoPage />);
  await userEvent.click(screen.getByRole("button", { name: "A document gives orders" }));
  await goToLastStep();
  expect(screen.getByText(/it has no source/)).toBeTruthy();
});

test("says I don't know when the evidence is weak", async () => {
  render(<DemoPage />);
  await userEvent.click(screen.getByRole("button", { name: "The answer is not there" }));
  await goToLastStep();
  expect(screen.getByText("I don’t know.")).toBeTruthy();
});

test("the film shows each step at its time and can be read as text", () => {
  render(<DemoPage />);
  const position = screen.getByLabelText("Position in the film");
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  fireEvent.change(position, { target: { value: "42.5" } });
  expect(screen.getByText("There is no source 8. Removed.").getAttribute("opacity")).toBe("1");
  fireEvent.change(position, { target: { value: "50" } });
  expect(screen.getByRole("button", { name: "Replay" })).toBeTruthy();
  expect(screen.getByText("Read the steps as text")).toBeTruthy();
});

test("the film plays at real speed", () => {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  render(<DemoPage />);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  const start = performance.now();
  act(() => {
    for (let second = 1; second <= 10; second++) frames.shift()?.(start + second * 1000);
  });
  const position = screen.getByLabelText<HTMLInputElement>("Position in the film");
  expect(Number(position.value)).toBeCloseTo(10, 0);
  vi.unstubAllGlobals();
});

test("the results come from the saved file", () => {
  render(<DemoPage />);
  const best = results.search.find((item) => item.method === "reranked")!;
  expect(screen.getByText(`(${best.found} of ${best.of})`)).toBeTruthy();
  expect(screen.getByText(/development questions/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Read the paper" }).getAttribute("href")).toBe(
    "paper.pdf",
  );
});
