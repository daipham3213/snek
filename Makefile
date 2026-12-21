WASM := web/src/snek.wasm
TARGET := wasm32-unknown-unknown

.PHONY: dev build demo preview pack test clean

dev: $(WASM) web/node_modules            ## demo page with HMR
	pnpm -C web dev

build: $(WASM) web/node_modules          ## library → web/dist
	pnpm -C web build

demo: $(WASM) web/node_modules           ## demo page → web/dist-demo (Pages)
	pnpm -C web build:demo

preview: demo
	pnpm -C web preview

pack: build                              ## npm tarball → web/snek-wasm-<version>.tgz
	cd web && pnpm pack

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
	rm -rf $(WASM) web/dist web/dist-demo web/node_modules web/*.tgz
