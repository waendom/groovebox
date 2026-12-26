# run.sh sid voice: analyse all takes twice (second time with templates), pack, score
T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
sid=$1; v=$2
for t in ${3:-0 1 2}; do [ -f dia/${sid}_$t.syn ] && python3 $T/analyse.py $sid $t; done
python3 $T/lab/pack.py $sid out/voice-$v.js
