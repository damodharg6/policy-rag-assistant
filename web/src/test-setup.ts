import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

Element.prototype.scrollIntoView = vi.fn<() => void>(); // jsdom has no layout
afterEach(cleanup);
