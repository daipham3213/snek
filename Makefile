WASM := web/snek.wasm
TARGET := wasm32-unknown-unknown

.PHONY: dev build preview test clean

dev: $(WASM) node_modules
	pnpm dev

build: $(WASM) node_modules
	pnpm build

preview: build
	pnpm preview

test:
	cargo test

$(WASM): Cargo.toml $(wildcard src/*.rs)
	cargo build --release --target $(TARGET)
	cp target/$(TARGET)/release/snek.wasm $@

node_modules: package.json
	pnpm install
	@touch $@

clean:
	cargo clean
	rm -rf $(WASM) dist node_modules
