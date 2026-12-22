import "@fontsource-variable/anek-latin";
import "@fontsource-variable/source-serif-4";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { TryPage } from "./TryPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TryPage />
  </StrictMode>,
);
