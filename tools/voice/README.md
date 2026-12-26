# How the singer's numbers were made

What the app needs is in `js/vox/` and `js/audio/english-words.js`; nothing in this folder is loaded by it. These are the
scripts the numbers came from, as they were used: run them in an empty folder of your own with this folder on
`PYTHONPATH` (Python 3 with numpy, scipy, numba, onnxruntime; Node 22; no GPU, about three hours on two cores).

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
3. Speech: `tap_onnx.py` (makes the model tell how long each sound was), `tts.py`, `synth.py`, `synths.py`.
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
| Buzz of the pulse | Yes. All of its energy came after the closing (minimum phase). In 65 recorded vowels the phase of the Liljencrants-Fant pulse fits better, 0.80 against 0.67 (1 = the same); the period of our lowest notes now fits the singers' 0.85 instead of 0.66. |
| Old microphone | Yes. The learned speech ends at 10 kHz: a wall there, a band of hiss just under it, and up to 12 dB missing above 3 kHz in three of the low voices. |
| Offset | Yes: 20 to 50 % of the level was a constant offset that moved with the loudness. |
| Resonances too narrow | No. They were too wide and flat (230 to 330 Hz where textbooks give a mouth 50 to 150), from the window they were measured with. |
| Aliasing, coefficient steps, clipping | No. Nothing above -57 dB between the harmonics from 130 to 1300 Hz. |
| Jitter, shimmer | Hardly: without the hiss the old pulses alone were already as clean as the singers. |

`refset.mjs` and `refset.py` render thirteen fixed lines by every voice from two states of the repository and measure them.

## Another voice or language

Another speaker: steps 3 to 5 with another number. A real person only with that person's consent. Another language: a text
normaliser, a dictionary and a guesser of its own (`text.js`, `g2p.js`), its sounds in `phones.js`, a speaker who has them.
`pieces.js`, `perform.js` and `core.js` only see sounds and stay as they are.
