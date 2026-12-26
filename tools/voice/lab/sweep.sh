# sweep.sh TAG 'opts json'
T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
o=${2:-"{}"}; node $T/var.mjs "{\"$1a\":[0,$o],\"$1b\":[1,$o],\"$1c\":[2,$o],\"$1d\":[3,$o],\"$1e\":[4,$o],\"$1f\":[5,$o]}"; python3 $T/fit.py $1a $1b $1c $1d $1e $1f | awk -v n="$1 $BOOST $2" '{s+=$2; a=a" "$2} END{print n, "MEAN", s/NR, a}'
