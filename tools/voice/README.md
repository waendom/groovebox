# How the singer's numbers were made, up to version F

Since version G the voice is learned from recordings of people: `g/README.md`. What follows describes the engine before that
(commit `c1094f6`, where these scripts run); pronunciation, syllables and lengths of spoken sounds are still from here.

What the app needs is in `js/vox/` and `js/audio/english-words.js`; nothing in this folder is loaded by it. The way through the
whole engine, and how to make the reference recordings again: `SINGER.md`. These are the scripts the numbers came from, as they
were used: run them in an empty folder of your own (never in here) with this folder on `PYTHONPATH`, after `bash fetch.sh` there
(Python 3 with `requirements.txt`; Node 22; no GPU, about three hours on two cores). Results of the training: `trained/`;
`trained.py check` writes the app's four data files from them and compares, `trained.py pack .` takes over a new training.

## What it was learned from

| What | From | Licence |
| --- | --- | --- |
| How a mouth moves (two speakers: 103 female, 27 male) | Speech made by the VITS model for the VCTK corpus, [jaywalnut310/vits](https://github.com/jaywalnut310/vits), in its ONNX form (`dl/vctk/`), not the recordings themselves | The repository is MIT, the corpus CC BY 4.0. The authors name no separate licence for the trained weights. |
| The colour of six singers | Vowels of [VocalSet](https://doi.org/10.5281/zenodo.1442513), by way of the VOCAL instrument of this app | CC BY 4.0 |
| Pronunciations, and how letters sound | [CMUdict](https://github.com/cmusphinx/cmudict) | BSD style, notice in `js/audio/english-words.js` |
| Only for measuring: what is understood | [Whisper](https://github.com/openai/whisper) base.en (`dl/whisper/`) | MIT; not part of the app |

## In this order

1. Letters to sounds: `g2p/dump.mjs`, `align.py`, `train.py`, `evalm.py` (words it has not seen: 7 % of the sounds wrong),
   `export.py` → `js/vox/g2p-data.js`.
2. Texts: `texts.mjs` (99 sentences to fit lengths and to test), `gensent.mjs` (sentences and carriers that hold every pair of
   sounds).
3. Speech: `tap_onnx.py` (makes the model tell how long each sound was; `fetch.sh` runs it), `tts.py`, `synth.py`, `synths.py`.
4. Taking it apart: `analyse.py`, `dsp.py`, `fast.py`: pitch, the shape of the mouth without the pitch (44 points up to 11 kHz),
   the share of breath in five bands, every 5 ms. `dataset.py SID` puts sounds beside it, the closure of a stop on its own.
5. The mouth: `trainm.py SID 20 384 384 OUT` learns shape and breath from five sounds of context, place and length;
   `exportm.py SID OUT` → `js/vox/voice-f.js`, `voice-m.js` (8 bits a weight, 200 KB each).
6. Lengths: `fit_lengths.py` → the factors in `js/vox/lengths.js` and the times in `phones.js`.
7. Singers: `cast.mjs`, `castenv.py`, `singers.py` → `js/vox/singers-data.js`.

## What was measured

Nobody listened while this was made. A speech recogniser wrote down what it understood, in per cent of wrong letters. That says
something about clarity and nothing about beauty.

| | 40 Harvard sentences | |
| --- | --- | --- |
| The model it learned from | 3.6 | |
| VOCODER (KAL diphones) | 5.9 | |
| The same shapes and pitch, voice of `core.js` instead of the model's | no loss that could be measured | |
| SINGER, female speaker, spoken | 5.2 | first version, joined from recorded pairs: 14.5 |
| SINGER, male speaker, spoken | 6.2 | |
| SINGER, ten sung lines, six voices | about 7 | first version: 20 |

`hscore.py DIR` (sentences), `say.mjs f|m DIR 1` (makes them), `sing.mjs`, `var.mjs` (sung lines) and `fit.py` (how probable the
true text is, finer than counting errors), `evalnn.py` with `swap.mjs` (the network with the lengths of the original),
`loud.py` (loudness next to the other instruments; all six voices within 2 dB of -22.5 LUFS).

## The sound: second round, 26.12.2026

The first version was understood but sounded like a good voice through an old microphone. What it was, found by taking the signal
apart (`stages.mjs`) and laying it beside the studio recordings of the six singers the voices come from (`acoustic/`, with a clone
of [vocalset-vowel-voicebanks](https://github.com/mblackman/vocalset-vowel-voicebanks), `VOCALSET=` its path):

| Suspected | Found |
| --- | --- |
| Too much noise, melted into the tone | Yes, the main fault. The share of breath had been measured on moving speech, where every glide of the tone counts as noise: up to 90 % "breath" between 2 and 4 kHz in a held A, sent through the whole mouth. Tone over noise below 1 kHz 11 to 19 dB, the singers have 34 to 55. |
| Buzz of the pulse | Yes. All of its energy came after the closing (minimum phase). In 65 recorded vowels the phase of the Liljencrants-Fant pulse fits better, 0.80 against 0.67 (1 = the same); the period of our lowest notes now fits the singers' 0.85 instead of 0.65. |
| Old microphone | Yes. The learned speech ends at 10 kHz: a wall there, a band of hiss just under it, and up to 12 dB missing above 3 kHz in three of the low voices. |
| Offset | Yes: 20 to 50 % of the level was a constant offset that moved with the loudness. |
| Resonances too narrow | No. They were too wide and flat (230 to 330 Hz where textbooks give a mouth 50 to 150), from the window they were measured with. |
| Aliasing, coefficient steps, clipping | No. Nothing above -57 dB between the harmonics from 130 to 1300 Hz. |
| Jitter, shimmer | Hardly: without the hiss the old pulses alone were already as clean as the singers. |

In order, in a folder of its own, OLD being an earlier state (`bash at.sh 33d8585 OLD`), NEW this repository:

1. `acoustic/real.py`: every held note of the six singers, measured → `real.pkl`, `pitch.json`.
2. `node acoustic/vow.mjs OLD md_old`, `… NEW md_new`: the same vowels and notes by our voices.
3. `acoustic/cmp.py md_old md_new` (tone over hiss, balance), `bal.py` (thirds of an octave), `res.py` (hills and valleys), `like.py`
   (the shape of one period), `tone.py md_new` (what a voice lacks beside its singer: where the `tone` curves in `singers.js` are from).
4. `node acoustic/phase.mjs OLD`, `acoustic/phase.py`: which phase recorded vowels have.
5. `node stages.mjs NEW DIR`, `acoustic/stm.py DIR`: folds, air and mouth apart. `alias.mjs`, `bw.mjs`, `fric.mjs`, `mood.mjs`: what lies between
   the harmonics, widths of resonances, shapes of the consonants, moods and knobs one by one.

`recordings.py` makes everything that was handed out to listen to (`refset.mjs` and `refset.py`: thirteen fixed lines by every voice
from two states, measured; `examples.py`: the test song in the app's export). `clarity.sh` asks the recogniser, `heard.py` shows what it
understood of the test song, `cpu.py` and `core-cost.mjs` measure the cost. What was tried and given up: `lab/`.

Clarity in per cent of wrong letters, before → after this round (`33d8585` → `9ff6f4d`):

| | before | after |
| --- | --- | --- |
| Spoken, female / male speaker, mean of three seeds | 5.8 / 6.6 | 7.3 / 6.8 |
| Sung, mean of six voices, ten lines each | 7.3 | 4.4 |
| SOUL F, EDGE F, SOUL M, VELVET M, CLEAR M, SMOKE M | 0, 3, 5, 5, 13, 18 | 2, 2, 10, 9, 0, 3 |

So the mean of the sung lines is better because of CLEAR M and SMOKE M; SOUL M and VELVET M lost some, and the female speaker speaks a
little less clearly. With ten lines a voice a single misheard line moves its number by several per cent.

## Another voice or language

Another speaker: steps 3 to 5 with another number. A real person only with that person's consent. Another language: a text
normaliser, a dictionary and a guesser of its own (`text.js`, `g2p.js`), its sounds in `phones.js`, a speaker who has them.
`pieces.js`, `perform.js` and `core.js` only see sounds and stay as they are.
