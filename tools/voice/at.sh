#!/bin/bash
# at.sh REF DIR: the state REF of the repository in the new folder DIR, but with today's tools, so that any script here can
# measure an earlier engine: bash at.sh 33d8585 /tmp/old && node /tmp/old/tools/voice/say.mjs f out 1
set -e
root="$(cd "$(dirname "$0")/../.." && pwd)"; [ -e "$2" ] && { echo "$2 is there already"; exit 1; }
mkdir -p "$2"; git -C "$root" archive "$1" | tar x -C "$2"; rm -rf "$2/tools"; cp -r "$root/tools" "$2/tools"
