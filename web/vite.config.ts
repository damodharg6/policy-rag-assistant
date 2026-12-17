import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: "./", // relative links, so the demo page also works in a sub-folder on GitHub Pages
  build: { rolldownOptions: { input: ["index.html", "how-it-works.html"] } },
  server: { port: 5183, strictPort: true, proxy: { "/api": "http://127.0.0.1:8010" } },
  test: { environment: "jsdom", setupFiles: "./src/test-setup.ts" },
});
