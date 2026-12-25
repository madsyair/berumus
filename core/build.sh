#!/bin/sh
# Builds everything into dist/.
# Needs: rustup targets wasm32-unknown-unknown, x86_64- and aarch64-unknown-linux-gnu, x86_64- and
# i686-pc-windows-gnu; cargo-zigbuild with zig; MinGW-w64 for both Windows processors;
# and NODE_MODULES, a node_modules folder with binaryen, terser and acorn.
set -e
cd "$(dirname "$0")"
N=${NODE_MODULES:-node_modules}
T=target/wasm32-unknown-unknown/release
mkdir -p dist
cargo build --release --target wasm32-unknown-unknown
for a in x86_64 aarch64; do
  cargo zigbuild --release --target $a-unknown-linux-gnu.2.17
  cp target/$a-unknown-linux-gnu/release/libformulaink.so dist/libformulaink-$a.so
done
for a in x86_64 i686; do
  cargo build --release --target $a-pc-windows-gnu
  cp target/$a-pc-windows-gnu/release/formulaink.dll dist/formulaink-$a.dll
done
F="--enable-bulk-memory --enable-sign-ext --enable-nontrapping-float-to-int --enable-mutable-globals --enable-multivalue --enable-reference-types"
"$N/.bin/wasm-opt" $F -Os $T/formulaink.wasm -o dist/formulaink.wasm
"$N/.bin/wasm-opt" $F --signext-lowering --llvm-memory-copy-fill-lowering --llvm-nontrapping-fptoint-lowering -O1 $T/formulaink.wasm -o $T/lowered.wasm
"$N/.bin/wasm-opt" --mvp-features --enable-mutable-globals -Os $T/lowered.wasm -o $T/mvp.wasm
"$N/.bin/wasm2js" --enable-mutable-globals -O $T/mvp.wasm -o $T/fallback.js
node tools/wrap_fallback.mjs "$N" $T/fallback.js dist/formulaink-fallback.js
ls -l dist
