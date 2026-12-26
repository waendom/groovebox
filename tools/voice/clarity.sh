#!/bin/bash
# clarity.sh: how much of the voice the recogniser gets wrong, for the engine this folder belongs to (at.sh: another one).
# Spoken: 40 Harvard sentences, female and male, three seeds. Sung: ten lines by each of the six voices. CER = share of wrong
# letters, fit = mean log probability of the true text (nearer to 0 is better). Run it where dl/whisper/ lies. About ten minutes.
T="$(cd "$(dirname "$0")" && pwd)"; export PYTHONPATH="$T:$PYTHONPATH"
for v in f m; do for seed in 7 8 9; do V=$v NOTE=46 SEED=$seed node "$T/lab/abl2.mjs" P; echo "spoken $v seed $seed: $(python3 "$T/hscore.py" out/x_P | grep WER) fit $(python3 "$T/lab/hfit.py" out/x_P)"; done; done
bash "$T/lab/all6.sh" sung
