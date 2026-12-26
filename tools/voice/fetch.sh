#!/bin/bash
# fetch.sh [vctk] [whisper] [vocalset]: what the tools use and this repository does not hold (without a name: all three, about
# 510 MB to load), into dl/ of the folder it is called from. Every file is checked against the one that was used.
# None of it is needed to run the app, its tests or recordings.py.
set -e
from=https://github.com/k2-fsa/sherpa-onnx/releases/download
get() { mkdir -p "dl/$1/new"; curl -fsSL --retry 3 "$2" | tar xj -C "dl/$1/new"; find "dl/$1/new" -type f -exec mv {} "dl/$1/" \;; rm -r "dl/$1/new"; }
for what in ${@:-vctk whisper vocalset}; do case $what in
  vctk) # speech the mouths were learned from: VITS for the VCTK corpus (code MIT, corpus CC BY 4.0; no licence named for the weights)
    get vctk $from/tts-models/vits-vctk.tar.bz2
    (cd dl/vctk && sha256sum -c - <<< "b70f41c0bbc9cc849778b94ba5a2ee195e80bca16c8f48a4c772ffbae9d3cc0c  vits-vctk.onnx
5fee2c6b238d712287f2ecb08f34a8a8b413bcb7390862ef6fb6fd6f0f8d3a17  tokens.txt")
    python3 "$(dirname "$0")/tap_onnx.py" dl/vctk/vits-vctk.onnx dl/vctk/tap.onnx ;; # the same model, telling how long each sound was
  whisper) # the recogniser that measures clarity (MIT)
    get whisper $from/asr-models/sherpa-onnx-whisper-base.en.tar.bz2
    (cd dl/whisper && sha256sum -c - <<< "ef6b936f4c9b1d90a3b68634b60c4ed8576b26172b33c2535ec0e933c9edb823  base.en-encoder.int8.onnx
f7162ad6db2dbef16cfaeaa7f945b9d7dd9c1b8d472f6aca82f2273d185e4d41  base.en-decoder.int8.onnx
306cd27f03c1a714eca7108e03d66b7dc042abe8c258b44c199a7ed9838dd930  base.en-tokens.txt") ;;
  vocalset) # studio recordings of the six singers, the yardstick of acoustic/ (CC BY 4.0); then: export VOCALSET=$PWD/dl/vocalset
    git clone -q https://github.com/mblackman/vocalset-vowel-voicebanks dl/vocalset && git -C dl/vocalset checkout -q c48ab544e94e9788fec11be52b365026bb4a017c && echo "vocalset: OK" ;;
  *) echo "unknown: $what"; exit 1 ;;
esac; done
