WASM := web/src/snek.wasm
TARGET := wasm32-unknown-unknown

.PHONY: dev build preview test clean

dev: $(WASM) web/node_modules
	pnpm -C web dev

build: $(WASM) web/node_modules
	pnpm -C web build

preview: build
	pnpm -C web preview

test:
	cargo test

$(WASM): Cargo.toml $(wildcard src/*.rs)
	cargo build --release --target $(TARGET)
	cp target/$(TARGET)/release/snek.wasm $@

web/node_modules: web/package.json
	pnpm -C web install
	@touch $@

clean:
	cargo clean
	rm -rf $(WASM) web/dist web/node_modules
