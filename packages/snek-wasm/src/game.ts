import wasmUrl from "./snek.wasm?url";
import css from "./style.css?inline";
import { sfx, unlock } from "./sound";

// Mirrors the extern "C" functions in ../../src/lib.rs.
interface Exports {
  memory: WebAssembly.Memory;
  init(seed: number): void;
  turn(dir: Dir): void;
  tick(): number; // 0 alive, 1 dead, 2 ate
  score(): number;
  width(): number;
  height(): number;
  cells_ptr(): number; // W*H bytes: 0 empty, 1 body, 2 head, 3 food
}

type Dir = 0 | 1 | 2 | 3; // up, right, down, left
type State = "ready" | "play" | "over";

export interface SnekOptions {
  /** localStorage key for the best score; `null` keeps it in memory only. Default `"snek-best"`. */
  storageKey?: string | null;
  /** Milliseconds per move. Default 125 (8 moves/s). */
  tickMs?: number;
}

export interface SnekGame {
  readonly score: number;
  readonly best: number;
  /** Start a new round. */
  reset(): void;
  /** Stop the game and remove everything `mount` added. */
  destroy(): void;
}

export interface SnekScoreDetail { score: number }
export interface SnekOverDetail { score: number; best: number }

const DEAD = 1;
const ATE = 2;
const SWIPE_PX = 24;
const KEYS: Record<string, Dir> = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};
const TEMPLATE = `<style>${css}</style>
<dl>
  <div><dt>Score</dt><dd class="score"></dd></div>
  <div><dt>Best</dt><dd class="best"></dd></div>
</dl>
<div class="board" part="board">
  <canvas role="img" aria-label="Snake board"></canvas>
  <div class="over" role="status" hidden>
    <p class="over-title">Game over</p>
    <p class="over-score"></p>
    <p class="over-best"></p>
    <p class="over-hint">Space or tap to play again</p>
  </div>
</div>
<p class="status" aria-live="polite"></p>`;

// In the library build Vite inlines the wasm as a base64 data: URL, so
// consumers need no bundler setup. Decode it directly instead of fetch()
// so a strict CSP (connect-src) can't block it. In dev it is a plain URL.
// Compiled once; every game gets its own instance and memory.
let compiled: Promise<WebAssembly.Module> | undefined;
export function load(): Promise<WebAssembly.Module> {
  return (compiled ??= wasmUrl.startsWith("data:")
    ? WebAssembly.compile(Uint8Array.from(atob(wasmUrl.slice(wasmUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0)))
    : WebAssembly.compileStreaming(fetch(wasmUrl)));
}

/** Render a snake game into `host` (inside its shadow root). */
export async function mount(host: HTMLElement, opts: SnekOptions = {}): Promise<SnekGame> {
  return create(await load(), host, opts);
}

export function create(module: WebAssembly.Module, host: HTMLElement, opts: SnekOptions = {}): SnekGame {
  const { storageKey = "snek-best", tickMs = 125 } = opts;
  const wasm = new WebAssembly.Instance(module).exports as unknown as Exports;
  const W = wasm.width(), H = wasm.height();

  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  root.innerHTML = TEMPLATE;
  if (!host.hasAttribute("tabindex")) host.tabIndex = 0; // keys only while focused
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const canvas = $<HTMLCanvasElement>("canvas");
  const ctx = canvas.getContext("2d")!;
  const scoreEl = $<HTMLElement>(".score");
  const bestEl = $<HTMLElement>(".best");
  const statusEl = $<HTMLElement>(".status");
  const overEl = $<HTMLElement>(".over");
  const overScoreEl = $<HTMLElement>(".over-score");
  const overBestEl = $<HTMLElement>(".over-best");
  const style = getComputedStyle(host); // live, so theme changes apply next frame
  const VARS = ["--snek-ghost", "--snek-snake", "--snek-head", "--snek-food"];

  let best = readBest();
  let state: State = "ready";
  let acc = 0, last = performance.now();
  let raf = 0;
  const ac = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) =>
    host.addEventListener(type, fn, { signal: ac.signal });
  // `muted` is read on every sound, so the attribute works live
  const play = (fn: (wave: OscillatorType) => void) => {
    if (!host.hasAttribute("muted")) fn(style.getPropertyValue("--snek-wave").trim() as OscillatorType);
  };
  const emit = (type: string, detail: object) =>
    host.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));

  function readBest() {
    if (!storageKey) return 0;
    try { return Number(localStorage.getItem(storageKey)) || 0; } catch { return 0; }
  }

  function saveBest() {
    if (!storageKey) return;
    try { localStorage.setItem(storageKey, String(best)); } catch { /* storage blocked: keep in memory */ }
  }

  function counter(el: HTMLElement, n: number) {
    const s = String(n).padStart(3, "0");
    const lit = s.replace(/^0+(?=.)/, "");
    el.innerHTML = `<span class="off">${s.slice(0, s.length - lit.length)}</span>${lit}`;
  }

  function reset() {
    wasm.init((Math.random() * 2 ** 32) >>> 0);
    state = "ready";
    acc = 0;
    counter(scoreEl, 0);
    counter(bestEl, best);
    overEl.hidden = true;
    statusEl.textContent = "Swipe or use arrow keys";
  }

  function input(dir: Dir) {
    if (state === "over") return;
    if (!host.hasAttribute("muted")) unlock(); // inside the gesture: the browser's autoplay rule
    if (state === "ready") {
      state = "play";
      statusEl.textContent = "";
      play(sfx.start);
    }
    wasm.turn(dir);
  }

  function gameOver() {
    state = "over";
    const score = wasm.score();
    const beat = score > best;
    if (beat) {
      best = score;
      saveBest();
      counter(bestEl, best);
    }
    counter(overScoreEl, score);
    if (beat) overBestEl.innerHTML = `<span class="new">New best</span>`;
    else {
      overBestEl.innerHTML = "Best <span></span>";
      counter(overBestEl.lastElementChild as HTMLElement, best);
    }
    statusEl.textContent = "";
    overEl.hidden = false;
    play(sfx.die);
    if (beat) play(sfx.best);
    emit("snek-over", { score, best } satisfies SnekOverDetail);
  }

  on("keydown", (e) => {
    if (e.code in KEYS) {
      e.preventDefault();
      input(KEYS[e.code]);
    } else if ((e.code === "Space" || e.code === "Enter") && state === "over") {
      e.preventDefault();
      reset();
    }
  });

  // Swipe: each 24px along the dominant axis is one turn, so one drag can
  // chain turns. Pointer capture keeps the drag alive outside the element.
  let touch: { x: number; y: number; moved: boolean } | null = null;
  on("pointerdown", (e) => {
    host.setPointerCapture(e.pointerId);
    touch = { x: e.clientX, y: e.clientY, moved: false };
  });
  on("pointermove", (e) => {
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    touch = { x: e.clientX, y: e.clientY, moved: true };
  });
  on("pointerup", () => {
    if (touch && !touch.moved && state === "over") reset();
    touch = null;
  });
  on("pointercancel", () => (touch = null));

  const resize = () => {
    const px = Math.round(canvas.clientWidth * devicePixelRatio);
    if (canvas.width !== px) canvas.width = canvas.height = px;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  function draw() {
    // Re-create the view each frame: wasm memory may have grown.
    const cells = new Uint8Array(wasm.memory.buffer, wasm.cells_ptr(), W * H);
    const colors = VARS.map((v) => style.getPropertyValue(v).trim());
    const radius = parseFloat(style.getPropertyValue("--snek-radius")) || 0;
    const pad = canvas.width * 0.03;
    const size = (canvas.width - pad * 2) / W;
    const gap = Math.max(1, size * 0.1);
    // whole device pixels, so square cells keep hard edges
    const at = (i: number, inset: number) => Math.round(pad + i * size + inset);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const c = cells[y * W + x];
        ctx.fillStyle = colors[c];
        const inset = c === 3 ? size * 0.18 : gap / 2; // food sits smaller in its cell
        const x0 = at(x, inset), y0 = at(y, inset);
        const s = at(x + 1, -inset) - x0;
        ctx.beginPath();
        ctx.roundRect(x0, y0, s, s, size * radius);
        ctx.fill();
      }
    }
  }

  function frame(t: number) {
    acc += Math.min(t - last, 250); // don't fast-forward after a background tab
    last = t;
    if (state !== "play") acc = 0;
    while (state === "play" && acc >= tickMs) {
      acc -= tickMs;
      const r = wasm.tick();
      if (r === DEAD) {
        gameOver();
      } else if (r === ATE) {
        counter(scoreEl, wasm.score());
        play((wave) => sfx.eat(wave, wasm.score()));
        emit("snek-score", { score: wasm.score() } satisfies SnekScoreDetail);
      }
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  reset();
  resize();
  raf = requestAnimationFrame(frame);

  return {
    get score() { return wasm.score(); },
    get best() { return best; },
    reset,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      ac.abort();
      root.innerHTML = "";
    },
  };
}
