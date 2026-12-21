LIB := packages/snek-wasm
DEMO := apps/demo
WASM := $(LIB)/src/snek.wasm
TARGET := wasm32-unknown-unknown

.PHONY: dev build demo preview pack test clean

dev: $(WASM) node_modules                ## demo with hot reload (library from source)
	pnpm --filter demo dev

build: $(WASM) node_modules              ## library → packages/snek-wasm/dist
	pnpm --filter snek-wasm build

demo: build                              ## demo → apps/demo/dist (Pages)
	pnpm --filter demo build

preview: demo
	pnpm --filter demo preview

pack: build                              ## npm tarball → packages/snek-wasm/snek-wasm-<version>.tgz
	cd $(LIB) && pnpm pack

test:
	cargo test

$(WASM): Cargo.toml $(wildcard crates/snek/Cargo.toml crates/snek/src/*.rs)
	cargo build --release --target $(TARGET) -p snek
	cp target/$(TARGET)/release/snek.wasm $@

node_modules: package.json pnpm-workspace.yaml $(LIB)/package.json $(DEMO)/package.json
	pnpm install
	@touch $@

clean:
	cargo clean
	rm -rf $(WASM) $(LIB)/dist $(LIB)/*.tgz $(DEMO)/dist node_modules $(LIB)/node_modules $(DEMO)/node_modules
