#!/bin/sh
# Builds everything into dist/.
# Needs: rustup targets wasm32-unknown-unknown, x86_64- and aarch64-unknown-linux-gnu, x86_64- and
# i686-pc-windows-gnu, aarch64-pc-windows-gnullvm, x86_64- and aarch64-apple-darwin; cargo-zigbuild with
# zig; MinGW-w64 for both Windows processors;
# and NODE_MODULES, a node_modules folder with binaryen, terser and acorn.
set -e
cd "$(dirname "$0")"
N=${NODE_MODULES:-node_modules}
T=target/wasm32-unknown-unknown/release
mkdir -p dist
cargo build --release --target wasm32-unknown-unknown
for a in x86_64 aarch64; do
  cargo zigbuild --release --target $a-unknown-linux-gnu.2.17
  cp target/$a-unknown-linux-gnu/release/libberumus.so dist/libberumus-$a.so
done
for a in x86_64 i686; do
  cargo build --release --target $a-pc-windows-gnu
  cp target/$a-pc-windows-gnu/release/berumus.dll dist/berumus-$a.dll
done
# Without the linker flag the name of this folder ends up in the file.
for a in x86_64 aarch64; do
  MACOSX_DEPLOYMENT_TARGET=11.0 RUSTFLAGS="-C link-arg=-Wl,-install_name,@rpath/libberumus.dylib" \
    cargo zigbuild --release --target $a-apple-darwin
  cp target/$a-apple-darwin/release/libberumus.dylib dist/libberumus-$a.dylib
done
cargo zigbuild --release --target aarch64-pc-windows-gnullvm
cp target/aarch64-pc-windows-gnullvm/release/berumus.dll dist/berumus-aarch64.dll
F="--enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int --enable-mutable-globals --enable-multivalue --enable-reference-types"
"$N/.bin/wasm-opt" $F -Os $T/berumus.wasm -o dist/berumus.wasm
"$N/.bin/wasm-opt" $F --signext-lowering --llvm-memory-copy-fill-lowering --llvm-nontrapping-fptoint-lowering -O1 $T/berumus.wasm -o $T/lowered.wasm
"$N/.bin/wasm-opt" --mvp-features --enable-mutable-globals -Os $T/lowered.wasm -o $T/mvp.wasm
"$N/.bin/wasm2js" --enable-mutable-globals -O $T/mvp.wasm -o $T/fallback.js
node tools/wrap_fallback.mjs "$N" $T/fallback.js dist/berumus-fallback.js
ls -l dist
