import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// The public site has no server, so it gets the pages that work without one.
const PUBLIC_SITE = ["how-it-works.html", "try.html"];
// The same headers as in vercel.json. They let the search model use several threads.
const ISOLATED = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};
const LOCAL_APP = ["index.html", "how-it-works.html"];

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  base: "./", // relative links, so the demo page also works in a sub-folder on GitHub Pages
  build: { rolldownOptions: { input: mode === "demo" ? PUBLIC_SITE : LOCAL_APP } },
  server: { port: 5183, strictPort: true, proxy: { "/api": "http://127.0.0.1:8010" } },
  worker: { format: "es" },
  preview: { headers: ISOLATED },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test-setup.ts",
    // The test with the real search model needs a 24 MB download, so it has its own command.
    ...(mode === "model"
      ? { include: ["src/try/realModel.test.ts"] }
      : { exclude: [...configDefaults.exclude, "src/try/realModel.test.ts"] }),
  },
}));
