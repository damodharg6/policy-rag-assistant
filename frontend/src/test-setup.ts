import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

if (typeof Element !== "undefined")
  Element.prototype.scrollIntoView = vi.fn<() => void>(); // jsdom has no layout
afterEach(cleanup);
