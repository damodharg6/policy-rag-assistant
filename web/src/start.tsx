import "@fontsource-variable/public-sans";
import "@fontsource-variable/stix-two-text";
import "@fontsource-variable/stix-two-text/wght-italic.css";
import "@fontsource/kalam/latin-400.css";
import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

export function start(page: ReactNode) {
  createRoot(document.getElementById("root")!).render(<StrictMode>{page}</StrictMode>);
}
