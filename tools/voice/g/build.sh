#!/bin/bash
# build.sh: vox.c → js/vox/wasm.js, once with SIMD and once without. Needs clang and wasm-ld (18 was used).
set -e; cd "$(dirname "$0")"; t=$(mktemp -d); F="--target=wasm32 -O3 -ffast-math -fno-builtin -nostdlib -mbulk-memory -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -Wl,--initial-memory=2097152"
clang $F -ffreestanding -msimd128 vox.c -o $t/simd.wasm; clang $F -ffreestanding vox.c -o $t/plain.wasm; ls -l $t | awk 'NR>1{print $5,$9}'
{ echo "// tools/voice/g/vox.c, compiled by build.sh: the networks of the SINGER and its sound. Do not edit."; echo "export const SIMD = '$(base64 -w0 $t/simd.wasm)';"; echo "export const PLAIN = '$(base64 -w0 $t/plain.wasm)';"; } > ../../../js/vox/wasm.js; rm -r $t
