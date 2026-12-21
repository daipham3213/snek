import "./style.css";

// Mirrors the extern "C" functions in ../../src/lib.rs.
interface SnekExports {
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

const STEP_MS = 125; // 8 ticks/s
const SWIPE_PX = 24;
const DEAD = 1;
const KEYS: Record<string, Dir> = {
  ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3,
};

const { instance } = await WebAssembly.instantiateStreaming(
  fetch(new URL("./snek.wasm", import.meta.url)),
);
const wasm = instance.exports as unknown as SnekExports;
const W = wasm.width(), H = wasm.height();

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>("board");
const ctx = canvas.getContext("2d")!;
const scoreEl = el("score");
const bestEl = el("best");
const statusEl = el("status");
const css = getComputedStyle(document.documentElement);
const color = (name: string) => css.getPropertyValue(name).trim();
const COLORS = [color("--ghost"), color("--snake"), color("--head"), color("--food")];

let best = Number(localStorage.getItem("snek-best")) || 0;
let state: State = "ready";
let acc = 0, last = 0;

function counter(target: HTMLElement, n: number) {
  const s = String(n).padStart(3, "0");
  const lit = s.replace(/^0+(?=.)/, "");
  target.innerHTML = `<span class="off">${s.slice(0, s.length - lit.length)}</span>${lit}`;
}

function reset() {
  wasm.init((Math.random() * 2 ** 32) >>> 0);
  state = "ready";
  acc = 0;
  counter(scoreEl, 0);
  counter(bestEl, best);
  statusEl.textContent = "Swipe or use arrow keys";
}

function input(dir: Dir) {
  if (state === "over") return;
  if (state === "ready") {
    state = "play";
    statusEl.textContent = "";
  }
  wasm.turn(dir);
}

function gameOver() {
  state = "over";
  const s = wasm.score();
  if (s > best) {
    best = s;
    localStorage.setItem("snek-best", String(best));
    counter(bestEl, best);
  }
  statusEl.textContent = "Game over · tap or press Space";
}

addEventListener("keydown", (e) => {
  if (e.code in KEYS) {
    e.preventDefault();
    input(KEYS[e.code]);
  } else if ((e.code === "Space" || e.code === "Enter") && state === "over") {
    e.preventDefault();
    reset();
  }
});

// Swipe: each 24px of travel along the dominant axis is one turn,
// so a single drag can chain turns without lifting the finger.
let touch: { x: number; y: number; moved: boolean } | null = null;
addEventListener("pointerdown", (e) => {
  touch = { x: e.clientX, y: e.clientY, moved: false };
});
addEventListener("pointermove", (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
  input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  touch = { x: e.clientX, y: e.clientY, moved: true };
});
addEventListener("pointerup", () => {
  if (touch && !touch.moved && state === "over") reset();
  touch = null;
});
addEventListener("pointercancel", () => (touch = null));

function resize() {
  const px = Math.round(canvas.clientWidth * devicePixelRatio);
  if (canvas.width !== px) canvas.width = canvas.height = px;
}
new ResizeObserver(resize).observe(canvas);

function draw() {
  // Re-create the view each frame: wasm memory may have grown.
  const cells = new Uint8Array(wasm.memory.buffer, wasm.cells_ptr(), W * H);
  const pad = canvas.width * 0.03;
  const size = (canvas.width - pad * 2) / W;
  const gap = Math.max(1, size * 0.1);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = cells[y * W + x];
      ctx.fillStyle = COLORS[c];
      const inset = c === 3 ? size * 0.18 : gap / 2; // food sits smaller in its cell
      ctx.beginPath();
      ctx.roundRect(pad + x * size + inset, pad + y * size + inset,
        size - inset * 2, size - inset * 2, size * 0.12);
      ctx.fill();
    }
  }
}

function frame(t: number) {
  acc += Math.min(t - last, 250); // don't fast-forward after a background tab
  last = t;
  if (state !== "play") acc = 0;
  while (state === "play" && acc >= STEP_MS) {
    acc -= STEP_MS;
    if (wasm.tick() === DEAD) gameOver();
    else counter(scoreEl, wasm.score());
  }
  draw();
  requestAnimationFrame(frame);
}

reset();
resize();
requestAnimationFrame((t) => { last = t; frame(t); });
