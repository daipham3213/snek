import { defineConfig } from "vite";

// Library build: dist/snek.js with the wasm inlined. Types come from `tsc`.
export default defineConfig({
  build: { lib: { entry: "src/index.ts", formats: ["es"], fileName: "snek" } },
});
