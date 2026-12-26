# abl.sh NAME: score one state on the 40 sentences, short
T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
node $T/say.mjs ${2:-f} out/h 1 >/dev/null; echo "$1 $(python3 $T/hscore.py out/h | head -1)"
