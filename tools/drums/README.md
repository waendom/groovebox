# Measuring drums

How `js/audio/drum/makes.js` came about, and how to add a drum. Not part of the app: Python 3 (numpy, scipy), ffmpeg and node.

`fits.json` holds the 165 drums as they were fitted (numbers only). `python3 export.py` levels them and writes `makes.js` from it;
that works without any recording.

## Add a drum

1. Put recordings into `refs/` (or a folder named by `DRUM_REFS`), one folder per collection as `specs.py` names them. They are
   only measured and stay out of the repository (`.gitignore`). The collections used so far, and their licences:
   `js/audio/drum/README.md`.
2. A line in `specs.py`: kind, files soft to hard, which of them is the reference, and for hats and cymbals the states.
3. `python3 run.py kind_NAME` fits it (half a minute to two). `MORE="dict(P=32,Q=26)"` tries another number of partials,
   `OUTD=other/` puts it elsewhere, `python3 merge.py other` keeps the better one of both.
4. Its name at the END of its kind in `order.py`: songs hold the place in the list. Up to seven characters.
5. `python3 export.py`, `python3 prints.py` (what the test compares with), then a sound with it in `js/state/realdrums.js`,
   and `node tests/drums-node.mjs`.
6. `node final.mjs`, `python3 report.py`, `python3 readme.py` renew the table in the engine's README (needs all recordings).

| File | What it does |
| --- | --- |
| `lib.py` | Loading, half octaves over time, partials (peaks, least squares, ESPRIT), the fall of the pitch, the yardstick `dist` |
| `fit.py` | One make: recording to numbers, played by the real engine (`rend.mjs`) and corrected |
| `specs.py`, `order.py` | Which recordings; which place and name |
| `export.py`, `makes_head.js`, `makes_tail.js` | Loudness in the mix, then one character for each number |
