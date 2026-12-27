# Version G: a voice learned from people

Everything the SINGER knows about sound since version G was learned here. The app only loads the results: `js/vox/*-data.js`
(weights as whole numbers of 8 bits) and `js/vox/wasm.js`. The state before, version F, is commit `c1094f6`; the tools in the
folders beside this one (`acoustic/`, `neural/`, `holds/`, `lab/`, `trained/` and the scripts for the VITS teacher) belong to
it and need a checkout of it.

## What it was learned from

| Recordings | What | How much | Licence |
| --- | --- | --- | --- |
| [ACV-001](https://github.com/Archivoice/ACV-001), the English part (YiChen “Jonathan” Huang) | A man, native speaker, sings whole English songs; every sound marked | 54 files, 2.1 h | CC BY-SA 4.0. Its authors say that this covers direct use of the recordings and models that mainly have this voice, not models trained on several voices together |
| [Project AI❤dol Public English Dataset](https://github.com/lottev1991/project-aidol-public-english-dataset) (Lotte V) | A woman sings English songs; marked | 57 files, 1.75 h | CC BY-SA 4.0. Meant for training together with others; a model that *has* this voice needs her permission. So the app has no such voice: her place in the network is taken out before the weights are written |
| [VocalSet](https://doi.org/10.5281/zenodo.1442513) (Wilkins, Seetharaman, Wahl, Pardo), the long straight notes by way of [vocalset-vowel-voicebanks](https://github.com/mblackman/vocalset-vowel-voicebanks) | 20 trained singers hold five vowels | 100 files | CC BY 4.0. The six voices are f1, f8, m1, m5, m6 and m11 |
| [Kathleen](https://github.com/rhasspy/dataset-voice-kathleen) | A woman reads | 1,050 sentences | CC0 |
| [VCTK 0.92](https://datashare.ed.ac.uk/handle/10283/3443) (Yamagishi, Veaux, MacDonald), speakers p311 and p345 | Two men read | 772 sentences | CC BY 4.0 |

Nothing synthetic is in it any more: until F both mouths had been learned from the speech of another synthesiser.
Held back for testing: ten whole songs (`data.py` `TESTS`), and for the sound network the six singers of the app.
Not used: sets that allow only research or no commercial use (OpenCpop, GTSinger, M4Singer, NUS-48E and others), and the
full VocalSet with its techniques, which lies on a server that could not be reached from the machine this was made on.

## The parts

| Part | Script | Size | Learns |
| --- | --- | --- | --- |
| Measuring: pitch, tone and hiss at 80 places up to 18 kHz, 200 times a second | `feats.py` (`ana.py`, `syn.py`), `spk.py` for the readers, `wavs.py` | | |
| The mouth that sings | `ac.py` (first by comparing), then `acg.py` with `SONGS=1` (against judges) | 674,000 numbers | Which sound belongs to which moment, from the sounds around it, their lengths and who sings. Pitch and effort come in as learned factors at the very end, so they can be moved live |
| The mouth that speaks | the same with `READ=1` | 674,000 | The same from people who read. `align.py` finds the sounds in their recordings |
| The six voices in songs | `conv.py` | | How each of them differs from the two song singers (a stretch and a colour); in training the songs are turned into theirs, so that they are heard with consonants too |
| The sound | `voc.py`, `vt.py` | 322,000 | What a filter cannot say: how the closing of the folds is spread in time, how the hiss sits in the period. Learned on the waveform against three judges |
| Pitch and effort | `f0lib.py`, `perf.py`, `pn.py` | 58,000 | How people get to a written note and how loud they are there, one value after the other, 200 times a second |
| Long tones | `perf.py` | | What the six singers' own held notes did, as it was |
| Lengths of sung consonants | `durs.py` | | Counted in the songs, by sound and place |

`nn.py` is the learning library (numpy, gradients checked by `nntest.py`), `cv.c` its convolution
(`clang -O3 -march=native -ffast-math -shared -fPIC cv.c -o cv.so`). No other framework, no graphics card: about five hours on two cores.
`trained/` holds the results: `python3 trained.py unpack DIR`, then `export.py` in DIR writes the app's files again, the same to the byte
(checked; only in `holds-data.js` one number is rounded the other way). Paths begin with `/home/claude`: `sed -i "s#/home/claude#$PWD#g" *.py *.mjs` after putting the
recordings there.

```
python3 feats.py; python3 wavs.py; python3 spk.py 2; python3 perf.py; python3 durs.py
python3 ac.py ac2.pkl 3500                                             # the plain mouth
python3 conv.py                                                         # the six voices against the song singers
SONGS=1 python3 acg.py ac2.pkl acs1.pkl 2400 .15 3e-4; SONGS=1 STRETCH=.4 python3 acg.py acs1.pkl acs2.pkl 2200 .12 3e-4
python3 align.py; python3 acg.py ac2.pkl acg3.pkl 7000 .15 6e-4        # with the readers
READ=1 STRETCH=.6 python3 acg.py acg3.pkl acr1.pkl 5000 .12 4e-4; READ=1 STRETCH=.5 python3 acg.py acr1.pkl acr2.pkl 5500 .08 5e-4
python3 vt.py voc1.pkl 3000 0; python3 vt.py voc3.pkl 3500 1.0 voc1.pkl  # the sound, first without, then with judges
python3 pn.py pn5.pkl 5000
bash build.sh; python3 export.py acs2.pkl acr2.pkl voc3.pkl pn5.pkl     # → js/vox
python3 parity.py acs2.pkl voc3.pkl pn5.pkl                             # the compiled part says the same as the training code
python3 calibrate.py ROOT_OF_F 3                                        # loudness of the six voices
```

## Measuring and listening

| Question | Script |
| --- | --- |
| Which stage loses the human? | `evalvoc.py`, `ev2.py`, `evalac.py`, `metrics.py`; `ladder.py` and `feedt.py` for version F |
| The whole engine sings what a held-back recording sang | `gtest.py` with `feedg.mjs` |
| Held vowels against the same singers' | `held.py`, `balance.py` |
| The colour of whole lines, soft to loud, against people who sing songs | `colour.mjs`, `colour.py` |
| How the pitch moves inside a note; nasals and w | `wiggle.mjs`, `wiggle.py`; `nasal.py` |
| Are the words understood? | `cer.py` with `sayg.mjs`, `spc.py`, `clear.py` (Whisper) |
| Files to listen to | `listen.mjs ROOT DIR` for F and G, `listing_v6.py`, `listen.py` |

The main judge is a network that names sounds in recordings from the street and the web
([CED](https://github.com/RicherMans/CED), trained on AudioSet) and knows "Singing" and "Synthetic singing" as separate
things (`judge.py`, `margin`: the logarithm of their ratio). It never heard our voices. What it is good for was tested first: real singing gets 2.6 to 5.9, and every
stage that takes something away lowers it. What it is not good for: single held vowels (the real ones get no better values than ours) and
read speech (real readers are called "speech synthesizer" with up to 0.76). It is a measure and no listener.
