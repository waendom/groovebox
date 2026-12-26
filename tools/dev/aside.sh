#!/bin/bash
# aside.sh OUT.txt [part …]: tests/check.py on a copy of this folder, so that work goes on meanwhile; OUT.txt ends with "done"
root="$(cd "$(dirname "$0")/../.." && pwd)"; out="$(realpath "$1")"; shift; copy="$(mktemp -d)"; cp -a "$root/." "$copy"; cd "$copy" && timeout 900 python3 tests/check.py "$@" > "$out" 2>&1; echo done >> "$out"; rm -rf "$copy"
