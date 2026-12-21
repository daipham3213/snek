import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Build uses the library's published dist/ (what Pages ships is what npm users get);
// dev points at its source so library edits hot-reload.
export default defineConfig(({ command }) => ({
  base: "./",
  resolve: command === "serve"
    ? { alias: { "snek-wasm": fileURLToPath(new URL("../../packages/snek-wasm/src/index.ts", import.meta.url)) } }
    : {},
}));
