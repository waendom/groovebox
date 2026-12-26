T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
for x in "$@"; do export X=$x; for v in f m; do V=$v NOTE=46 node $T/lab/abl2.mjs P; echo "$x $v $(python3 $T/hscore.py out/x_P 2>/dev/null| grep WER) fit $(python3 $T/lab/hfit.py out/x_P)"; done; done
