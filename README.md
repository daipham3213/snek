# snek

A snake game for the browser. The game logic is written in Rust and compiled to WebAssembly. It ships as `snek-wasm`, a `<snek-game>` web component that works in plain HTML, React, Vue and other frameworks. It plays with the keyboard or with swipes on a phone.

Play it at **[daipham3213.github.io/snek](https://daipham3213.github.io/snek/)**. To use it in an app, see the [package README](packages/snek-wasm/README.md).

## Layout

```
crates/snek/          Rust game core: board, snake, food, collisions (cargo tests)
packages/snek-wasm/   npm package: <snek-game> element and mount(), with the wasm inlined
apps/demo/            demo page, deployed to GitHub Pages
```

The demo depends on the package through the pnpm workspace, the same way an outside app would. In `make dev` it loads the package from source, so edits reload right away.

## Requirements

- Rust with the `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`)
- Node 24 and pnpm 12
- make

## Commands

```sh
make dev       # demo at http://localhost:5173, reloads on changes
make test      # Rust tests
make build     # package → packages/snek-wasm/dist
make pack      # npm tarball → packages/snek-wasm/snek-wasm-<version>.tgz
make demo      # demo → apps/demo/dist
make preview   # serve the built demo
make clean     # remove all build output
```

`make` rebuilds the wasm only when the Rust code changes, and runs `pnpm install` when a `package.json` changes.

## Deploy

Every push to `main` runs [`.github/workflows/pages.yml`](.github/workflows/pages.yml): it runs the tests, builds the demo and publishes it to GitHub Pages. To turn this on, set **Settings → Pages → Source** to **GitHub Actions** in the repository. The demo uses relative paths, so it works under `/<repo-name>/`.

## Release

1. Set the same version in `packages/snek-wasm/package.json` and `crates/snek/Cargo.toml`, and commit it to `main`.
2. Tag that commit and push the tag:
   ```sh
   git tag v0.2.0 && git push origin v0.2.0
   ```

[`.github/workflows/release.yml`](.github/workflows/release.yml) checks that the tag matches both versions, runs the tests and creates a GitHub Release with two files attached:

- `snek-wasm-<version>.tgz`, the npm package. Install it with `npm i https://github.com/daipham3213/snek/releases/download/v<version>/snek-wasm-<version>.tgz`
- `snek-<version>.wasm`, the game core built from Rust

## License

[MIT](LICENSE)
