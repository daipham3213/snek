import { create, load, type SnekGame } from "./game";

// Lets the module be imported during SSR, where HTMLElement doesn't exist.
const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

/**
 * `<snek-game>` — attributes `storage-key` and `tick-ms` are read when it connects;
 * `theme="pixel"` and `muted` take effect at any time.
 * Events: `snek-score` ({ score }) and `snek-over` ({ score, best }).
 */
export class SnekGameElement extends Base {
  #game: SnekGame | undefined;

  get score() { return this.#game?.score ?? 0; }
  get best() { return this.#game?.best ?? 0; }
  reset() { this.#game?.reset(); }

  connectedCallback() {
    load().then((module) => {
      // Skip if removed (or already mounted) while the wasm was compiling.
      if (!this.isConnected || this.#game) return;
      const key = this.getAttribute("storage-key");
      this.#game = create(module, this, {
        storageKey: key === "" ? null : key ?? undefined,
        tickMs: Number(this.getAttribute("tick-ms")) || undefined,
      });
      if (this.hasAttribute("autofocus")) this.focus();
    });
  }

  disconnectedCallback() {
    this.#game?.destroy();
    this.#game = undefined;
  }
}
