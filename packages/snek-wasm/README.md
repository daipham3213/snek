# snek-wasm

A snake game as a web component. The game logic is written in Rust and compiled to WebAssembly. The wasm is inlined in the package, so it needs no bundler config and no extra files to serve.

[Play the demo](https://daipham3213.github.io/snek/)

```sh
pnpm add snek-wasm
```

## Use it

Importing the package registers `<snek-game>`. Size the element and the board fills its width.

```html
<script type="module">import "snek-wasm";</script>
<snek-game style="width: 360px"></snek-game>
```

Arrow keys and WASD work while the game is focused; click it or Tab to it. Swipes work on touch screens. When the snake dies the board shows the score and best; tap or press Space to play again.

The game plays short synthesized sounds for start, eat, game over and a new best. They begin with the player's first key or swipe, as browsers require. Add `muted` to silence them.

### React 19+

```tsx
import "snek-wasm";
import type {} from "snek-wasm/react"; // JSX types for <snek-game>

<snek-game tick-ms={100} onsnek-over={(e) => console.log(e.detail.score)} />
```

### Vue 3

```ts
// vite.config.ts
vue({ template: { compilerOptions: { isCustomElement: (t) => t === "snek-game" } } })
```

```vue
<script setup lang="ts">import "snek-wasm";</script>
<template><snek-game @snek-over="(e: CustomEvent) => console.log(e.detail.score)" /></template>
```

### Without the element

```ts
import { mount } from "snek-wasm";

const game = await mount(document.querySelector("#host")!, { tickMs: 100 });
game.reset();
game.destroy(); // call this when the host is removed
```

`<snek-game>` calls `destroy()` for you when it leaves the DOM. Importing the package during server rendering is safe. The game only starts in the browser.

## API

| Element attribute | `mount` option | Default | |
| --- | --- | --- | --- |
| `storage-key` | `storageKey` | `"snek-best"` | localStorage key for the best score. `""` on the element, or `null` for `mount`, keeps it in memory only |
| `tick-ms` | `tickMs` | `125` | Milliseconds per move |
| `theme` | | | `"pixel"` for the pixel theme, see [Theming](#theming). With `mount`, set the attribute on the host |
| `muted` | | | Present = no sound. Works at any time. With `mount`, set the attribute on the host |

Element and game object: `score`, `best` (read only), `reset()`. `mount()` also returns `destroy()`.

Events (bubble, composed):

- `snek-score`, with `{ score }`, fires each time the snake eats
- `snek-over`, with `{ score, best }`, fires on game over

## Theming

Two built-in looks: the default, and `theme="pixel"`, an amber phosphor screen with square cells. The attribute can change at any time.

```html
<snek-game theme="pixel"></snek-game>
```

The pixel theme uses [Departure Mono](https://departuremono.com) when the page has it loaded (`pnpm add @fontsource/departure-mono`, then `import "@fontsource/departure-mono"`), and falls back to the system monospace.

To make your own, set any of these on the element:

```css
snek-game {
  --snek-bg: #1b1e1b;      /* board */
  --snek-snake: #8fb070;
  --snek-head: #b9d49c;
  --snek-food: #e4e7e1;
  --snek-ghost: rgb(228 231 225 / 0.035); /* empty cells */
  --snek-text: #e4e7e1;
  --snek-text-2: #9aa196;
  --snek-text-3: #5d635a;  /* unlit leading zeros */
  --snek-line: rgb(228 231 225 / 0.08);
  --snek-radius: 0.12;     /* cell corners, as a fraction of a cell */
  --snek-wave: triangle;   /* sound: sine, triangle, square (pixel) or sawtooth */
  --snek-mono: ui-monospace, monospace;
}
snek-game::part(board) { border-radius: 4px; }
```

## Develop

Run from the repo root. You need Rust with the `wasm32-unknown-unknown` target, and pnpm.

```sh
make dev     # demo (apps/demo) with hot reload, library from source
make test    # Rust game logic tests
make build   # library → packages/snek-wasm/dist
make pack    # npm tarball → packages/snek-wasm/snek-wasm-<version>.tgz
make demo    # demo → apps/demo/dist (deployed to GitHub Pages)
```

## License

MIT
