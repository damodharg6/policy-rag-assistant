import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { DemoPage } from "./DemoPage";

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
