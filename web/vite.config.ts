import { defineConfig } from "vite";

// `vite build` → the library (dist/snek.js, wasm inlined).
// `vite build --mode demo` → the demo page (dist-demo/), deployed to Pages.
export default defineConfig(({ mode }) =>
  mode === "demo"
    ? { base: "./", build: { outDir: "dist-demo" } }
    : { build: { lib: { entry: "src/index.ts", formats: ["es"], fileName: "snek" }, copyPublicDir: false } },
);
