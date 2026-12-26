# all6.sh NAME ['{"much":..}'] : six singers, ten lines
T="$(cd "$(dirname "$0")/.." && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
o=${2:-{\}}; node $T/var.mjs "{\"$1_0\":[0,$o],\"$1_1\":[1,$o],\"$1_2\":[2,$o],\"$1_3\":[3,$o],\"$1_4\":[4,$o],\"$1_5\":[5,$o]}" && python3 $T/lab/vscore.py $1_0 $1_1 $1_2 $1_3 $1_4 $1_5 | tee /tmp/all6_$1.txt; awk -v n="$1" '{s+=$2} END{print n, "MEAN", s/NR}' /tmp/all6_$1.txt
