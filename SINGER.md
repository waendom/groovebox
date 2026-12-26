# SINGER: how it is built, and how to make the reference recordings again

## Acoustic listening branch

`singer-acoustic-lab` is an audition branch based on `singer-development` at `14de0c5`.
The historical recording instructions below refer to that original branch. Keep
`reference.json` unchanged. To verify the original lines from here run
`python3 tools/voice/recordings.py REF --only lines --new 14de0c5`.

### F · Held notes and pitch motion

The current renderer is F. For the historical E listening scripts and
training commands below, use E (f862e08). The 161-parameter network is
unchanged. F adds a stable two-channel autoregression in `motion.js`, with
12 steps of pitch and level history at 100 Hz at neutral rate. There is
a private seeded generator per performer. On a tied vowel both the moving
spectrum and the delayed vibrato envelope continue. A slow drift is separate
from the regular vibrato requested near the top of VIB. The nominal VIB
range remains 0–1, with less periodic motion at the centre than before.
Existing sung projects therefore sound different. Spoken lines use the
old path. There is no new runtime model download or calibration audio.

The joint motion fit uses 204 sustained notes from 14 VocalSet singers.
The six cast identities are excluded from that fit. Their existing measured
profiles, including pitch/level correlation per vowel and register, and
hand-tuned expression ranges are used for rendering. The 90 cast notes
are development references, not a held-out test of identity. The independent
vocobox check is one other singer, 97 notes of sufficient duration. Use it
to check the scale of the movement, not as a universal timbre target.

* Wilkins, Seetharaman, Wahl & Pardo (2018), [VocalSet](https://doi.org/10.5281/zenodo.1442513),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Use the 100
  long straight WAVs in [source/vocalset](https://github.com/mblackman/vocalset-vowel-voicebanks/tree/c48ab544e94e9788fec11be52b365026bb4a017c/source/vocalset).
  F derives motion statistics. Reference clips are cut, resampled, faded
  and loudness matched from those recordings.
* [vocobox](https://github.com/vocobox/human-voice-dataset/tree/77248fc69fd93c40a69d49c0cade4144c5d7a9f4/data/voices/martin)
  mono notes only. No audio from this source in the app or listening files.
* Clopper, Pisoni & de Jong (2005), [NSP](https://doi.org/10.1121/1.2000774),
  [nspvowels by Dave Kleinschmidt](https://github.com/kleinschmidt/nspvowels/tree/3b0b0682120f65f7369a276d941ca84166d59cec).
  Aggregate F1/F2 distances from 2,659 speech records guide how strongly
  six neighbouring vowels borrow a sung template. No speech pitch or audio.

From the repo root, set E to a checkout of f862e08, BANK and MARTIN to
the first two source directories above, NSP to data/nsp_vows.rda. Use
Node, NumPy, SciPy, Numba and Playwright, plus rdata 1.1.0 and pandas for the offline fit.
Browser song exports use the usual CHROME and Playwright setup.

```sh
lab=$(mktemp -d)
h=tools/voice/holds
python3 "$h/corpus.py" "$BANK" "$MARTIN" "$lab/pool"
OPENBLAS_NUM_THREADS=1 python3 "$h/fit.py" "$lab/pool" "$NSP" "$lab/weights.js"
cmp "$lab/weights.js" js/vox/motion-data.js
node "$h/render.mjs" "$E" "$lab/pool" "$lab/before"
node "$h/render.mjs" . "$lab/pool" "$lab/after"
node "$h/render.mjs" "$E" "$lab/pool" "$lab/dry" dry
node "$h/render.mjs" "$E" "$lab/pool" "$lab/fixed" fixed
python3 "$h/metrics.py" "$lab/pool" "$lab/before" "$lab/after" "$lab/dry" "$lab/fixed"
node tests/holdmotion-node.mjs
node tools/voice/refset.mjs "$E" "$lab/e"
node tools/voice/refset.mjs . "$lab/f"
python3 "$E/tools/voice/examples.py" "$lab/e" song
python3 tools/voice/examples.py "$lab/f" song
python3 "$h/listen.py" "$lab/out" "$lab/pool" --holds "$lab/before" "$lab/after" --lines "$lab/e" "$lab/f" --songs "$lab/e/song.wav" "$lab/f/song.wav"
```

All hold renders use SEED=13 and MOOD=0 by default. Also try SEED=71,
SEED=427 and MOOD=1. Use fresh directories. The dry run zeroes VIB,
DRIFT and SCOOP on the 30 lower notes. Fixed additionally disables
per-harmonic gain and phase movement. The real CSVs are written to the
working directory. Each row describes a note. Pitch is 3–9 Hz RMS in
cents, level is RMS in dB. The fix columns are power shares near 5.5 Hz
(±0.65 Hz) within that band. Strongest searches the whole band for the
largest seven-bin sum. Sync is absolute normalized zero-lag covariance
of pitch and level there. Slow is the standard deviation of low-passed
pitch below 2.4 Hz. Low and low_sd describe the mean and standard
deviation over time of the strongest low band share (70 Hz wide,
centres 70–950 Hz). Short windows limit frequency resolution.

After 450 ms, ease in a moving target for dominant partials over 360 ms.
This keeps short syllables on the more conservative balance while allowing
low harmonics to exchange energy on a hold. The target moves with the
singer’s measured partials, with the change to the threshold bounded to
12 percentage points. Presence recovery is limited to 2.2 dB.

Neutral medians over 90 matching notes, from 48 kHz waveforms.

| Measure | E | F | Original |
|---|---:|---:|---:|
| Pitch, cents RMS | 25.11 | 7.32 | 6.96 |
| Pitch power near 5.5 Hz | 93.7% | 33.5% | 31.7% |
| Strongest pitch band | 93.7% | 60.2% | 67.2% |
| Level power near 5.5 Hz | 89.2% | 23.8% | 28.7% |
| Pitch and level coupling | 0.95 | 0.57 | 0.77 |

F underestimates natural inflection on SOUL F and SMOKE M. Check those
two in the blind player. The listening order for E/F WAVs is SOUL F,
VELVET M, SMOKE M, EDGE F, SOUL M, CLEAR M. Reference groups are
recording, E, F at two-second intervals. Long vowels and phrases alternate
E then F every five seconds. The stereo song switches at 23 seconds.

### Listen to D and E (historical)

Run `python3 tools/voice/listening.py OUT` with D (`1f08e2f`) in local history,
or add `--previous PATH` for a separate checkout of D. Add `--song` for browser
exports. All listening files are matched within each file before padding, with
levels checked again after PCM conversion.

| File | Order |
| --- | --- |
| SINGER-DE.wav | Six groups of 10 seconds, D then E for 5 seconds each |
| SINGER-Referenz-DE.wav | Per voice, AA, IY, OW. Each group has one second each of VocalSet, D and E. |
| SINGER-Netztest.wav | As in DE, E without and then with the new learned correction |
| SINGER-Song-DE.wav | 23 seconds each for D and E using the app's stereo export |

Voice order is SOUL F, VELVET M, SMOKE M, EDGE F, SOUL M, CLEAR M.
A is the handoff at `14de0c5`. B was the first acoustic revision, C the
offline register fit, and D the first adaptive harmonic balance.
Use D's checkout to reproduce C. Use E’s checkout to reproduce E.

### Changes in E

The two existing mouth networks learned articulation from synthetic speech.
The new network handles only sung vowel colour. It runs once per measured
harmonic in the preparation worker. Eight inputs describe relative level,
local contrast, log pitch and partial number, level and phase dispersion
and changes between frames. The exported 8–16–1 tanh network has 161
parameters and predicts a bounded adjustment to mean harmonic level.
Two auxiliary outputs used in training were dropped at inference after
testing on the rendered audio. With those outputs controlling motion,
the result moved less than the recorded examples.

The renderer follows measured deviations around the level and circular
phase of each harmonic at three registers, suppressing the mean power bias
from log modulation. Each note interpolates in pitch and time. The outgoing
vowel keeps its last frame at the join. The glottal model, consonants and
the user controls remain active. No additional PCM or runtime library is
loaded for SINGER. In sung mode, low predicted voicing no longer prevents
the target vowel from opening. This fixed sustained OW, OY and AX at the
start of an isolated word in both female voices.

Run these from the root, with NumPy and Node. Scratch data contains local
PCM from the adapted VocalSet excerpts in `js/audio/pm/vocal-grains.js`.

```sh
lab=$(mktemp -d)
node tools/voice/neural/pairs.mjs . "$lab/E"
OPENBLAS_NUM_THREADS=1 python3 tools/voice/neural/train.py "$lab/E" "$lab/weights.js"
cmp "$lab/weights.js" js/vox/texture-data.js
DIRECT=1 node tools/voice/neural/pairs.mjs . "$lab/direct"
node tools/voice/neural/pairs.mjs /path/to/checkout-D "$lab/D"
python3 tools/voice/neural/score.py "$lab/D" "$lab/direct" "$lab/E"
node tests/texture-node.mjs
```

Source: Wilkins, Seetharaman, Wahl & Pardo (2018), [VocalSet](https://doi.org/10.5281/zenodo.1442513),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See README for the
adaptations in VOCAL. The new targets are harmonic levels and temporal
statistics from the existing processed audio. The comparison WAV uses
trimmed, resampled, faded and level-matched excerpts. Training uses 90 takes
of m8, f3, m3, f2, f4 and f7. Evaluation uses the other 90 takes of f1, f8,
m1, m5, m6 and m11 (5 vowels × 3 registers each). These identities were
excluded from the new weight fit. The synthesizer already uses their
profiles and the examples were used during development. This measures
reconstruction on familiar vowels, not generalization to unknown singers.

Mean absolute errors against the adapted PCM, averaged equally per clip.
The mask follows reference partials above −36 dB through 4.8 kHz. Level
is relative to the energy of the analysed harmonics. Movement is temporal
standard deviation of the relative dB level. Phase spread is circular,
relative to the fundamental. Expression tests are separate from these
straight notes with zero pitch drift, vibrato and scoop.

| Renderer | Level (dB) | Movement (dB) | Phase spread |
| --- | ---: | ---: | ---: |
| D | 4.575 | 1.982 | 0.382 |
| E without the new network | 2.670 | 0.904 | 0.176 |
| E | 2.566 | 0.909 | 0.175 |

The additional network helps level matching most on CLEAR M. It increases
level error on SMOKE M (2.96 to 3.11 dB) and marginally on SOUL F and
VELVET M. Most improvement over D comes from the synthesis changes.
On the original sentence, the strongest low band described below rises
from 38.8% to 42.8%. Check for drone and excess darkness. No real lyrics
or vowel-to-consonant recordings were available for a matched phrase test.
No claim of studio readiness, intelligibility or mobile performance follows.

### Changes in D

The worker reduces the measured partial powers of each lead to three
register profiles per vowel. They are shared across syllables within a job.
On voiced sung vowels the tract interpolates those profiles at the current
harmonics and measures their predicted levels after glottal tilt. Nearby
vowels borrow half the correction of a direct match. Excessively dominant
low harmonics are eased after matching. The adjustment rolls off through the
upper mids, follows pitch and fades over multiple closures. No output EQ,
gate, reverb, added latency or new controls. The pitch trace follows the
existing sustain clock, scaled by DRIFT and reduced as vibrato develops.
Sung M, N and NG receive a short low-frequency attenuation on the tone path.
Spoken lines do not receive the model.

`node tests/resonance-node.mjs` checks level, pitch, model sharing, sample
rates and partial dominance across five vowels per voice. The listening
script also reports the strongest 70 Hz band centred from 70 to 950 Hz as
a fraction of total frame energy (100 ms Hann windows, 20 ms hop, frames
above 7% of each clip's peak frame energy). Mean shares across all voices
on the rehearsal line were 51.8% in C and 38.8% in D. On the other phrase
the corresponding low and high pairs were 38.7% to 30.6% and 54.4% to 44.8%.
A strong fundamental can be natural, especially for closed vowels. This is
a regression indicator, not a listening score. Monitor loss of body and
vowel identity, especially on high notes. No mobile performance result yet.

### Changes in B

- The LF source loses high harmonics at softer settings. The aspiration path now
  compensates for this independently of the noise needed for diction. Low ROUGH
  settings add less jitter and amplitude scatter. Full roughness remains available.
- Less sharpening of the speech envelope and gentler presence curves on three
  lower voices. A smooth nasal resonance and notch for M, N and NG overlap
  neighbouring sounds. These are approximate spectral corrections.
- Once a sung vowel has reached its last network frame, its spectrum and level
  follow bounded deviations measured from the corresponding VOCAL lead. The
  worker extracts them from the densest register of the existing VocalSet
  profiles (Wilkins, Seetharaman, Wahl & Pardo, 2018, CC BY 4.0, provenance in
  `js/audio/pm/vocal-data.js` and README). No PCM is loaded. Each distinct
  vowel uses one shared array per job. Ties continue the same envelope. A
  change of syllable fades from the moving shape into the next articulation.
  Spoken and rap syllables bypass these contours.
- Tracts at one sample rate share read-only response tables. FFT scratch space,
  phase and audio buffers stay private to each voice.

### Checks and limits

The sustained vowel numbers below use the median of AA, IY and UW from
`refset.py`. In the 4–8 kHz band the estimated harmonic-to-noise ratios were

| Voice | A (dB) | B (dB) |
| --- | ---: | ---: |
| SOUL F | 13.9 | 19.8 |
| EDGE F | 15.0 | 19.8 |
| SOUL M | 6.5 | 11.1 |
| VELVET M | −0.6 | 10.1 |
| CLEAR M | 13.7 | 17.5 |
| SMOKE M | 0.1 | 7.8 |

A higher ratio can also mean too little air. Check sustained vowels, consonants,
voice identity and listening fatigue independently. The offline C experiment
fits harmonics through 4.8 kHz at three pitches per vowel and interpolates
between them. Its error is evaluated on the fitting targets. It cannot establish
a preference or predict performance on new phrases. There is no phone benchmark
or fresh transcription score for this revision.

## Handoff reference

The original branch, `singer-development`, is the whole app with the instrument SINGER as of 26.12.2026. It is not on
groovebox.waendom.com: that is the branch `main`, which has no SINGER yet. The sound is frozen here until the next round is decided.

| State | Commit |
| --- | --- |
| `main`, the live site when this branch was made | `c4a130a` |
| SINGER, first version: "old", `wav_alt`, *vorher* | `33d8585` |
| SINGER, second round (tone and hiss apart, pulse phase, top end): "new", `wav_neu`, *nachher* | `9ff6f4d` |

Everything after `9ff6f4d` is tools and documentation; `js/` is the same to the byte.

## Architecture

A text becomes sounds, the sounds become movements of a mouth, and a model of the vocal folds is sent through that mouth pulse by
pulse. No recording is stored or played, and nothing leaves the browser.

```mermaid
flowchart TD
  T["Text of the instrument"] --> W
  subgraph W["Worker, once per text and voice: js/vox/words.js"]
    direction TB
    A["text.js, g2p.js<br/>words → sounds"] --> B["syllables.js, lengths.js<br/>syllables, stress, length"]
    B --> C["mouth.js + voice-f / voice-m<br/>small network: mouth shape every 5 ms"]
    C --> D["clean.js, singers.js<br/>where it hisses, colour of the six voices"]
    D --> E["pieces.js<br/>ways from syllable to syllable"]
  end
  S["Sequencer, piano, export<br/>lyrics.js: which syllable a note sings"] --> P["Page: js/audio/singer.js, perform.js<br/>notes → commands with times"]
  K["Knobs, moods, macros<br/>express.js"] --> P
  W -- "finished pieces" --> V
  P -- "AudioParams" --> V
  subgraph V["Audio thread: worklet gb-vox, processor.js"]
    direction TB
    F["core.js<br/>pitch, vibrato, breath, grit"] --> G["tract.js<br/>LF pulse with its phase × mouth filter"]
  end
  V --> M["Track, effects, mixer"]
```

- **Three places.** Slow work (pronunciation, network) runs in a worker and is kept per text, voice and mode. The page only turns
  notes into commands. The audio thread gets finished numbers and allocates nothing while it plays.
- **A frame** is 5 ms: the loudness of the mouth in 44 bands up to 11 kHz (above that it is carried on, `clean.js` `open`), the share
  of hiss in five bands, voiced or not.
- **Tone and hiss are separate** up to the output: folds → mouth, and noise → mouth with a weight per sound and band.
- **Always the same.** Every chance (jitter, shimmer, noise) comes from a seed made of track and chord voice; everything that moves
  the voice arrives as an AudioParam. So an export equals the live sound.
- **What is saved** is the text and the knobs. Projects stay small, and a better engine improves old songs without a migration.

Which file holds what, step by step, with search strings: `CODEMAP.md`, "The singer". Where the learned numbers come from, with
licences and what was measured: `tools/voice/README.md`.

## Setting up

```
git clone -b singer-development https://github.com/waendom/groovebox && cd groovebox
python3 -m http.server          # the app: http://localhost:8000, no build step
pip install -r tools/voice/requirements.txt
```

| Needed for | What | Where |
| --- | --- | --- |
| The app | nothing but a browser | all in this repository, no packages |
| Tests, recordings | Node 22, Python 3 with `requirements.txt`, Chrome (`CHROME=` its path), ffmpeg | versions used: Node 22.24, Python 3.13, Chrome 159, ffmpeg 6.1 |
| Writing the app's data files again | the trained networks | `tools/voice/trained/`; `python3 tools/voice/trained.py check` |
| New training, clarity, comparison with real singers | VITS model, Whisper, recordings of VocalSet (766 MB) | not in here (files over GitHub's 100 MB, and other people's work): `tools/voice/fetch.sh` loads them and checks every checksum |

## The reference recordings

```
python3 tools/voice/recordings.py OUT          # everything, about 2 to 4 minutes
python3 tools/voice/recordings.py OUT --only lines      # only the voices alone, without a browser
```

| In `OUT/` | What |
| --- | --- |
| `first/1_vorher_nachher.mp3` … `6_im_song.mp3` | The first set (`33d8585`). 1 is VOCODER, then SINGER, spoken and sung |
| `studio/studio_1` … `studio_4`, `spektrum_vorher_nachher.png` | The second set: old and new at the same loudness, new demos |
| `wav_alt/`, `wav_neu/` | Lossless. `stimmen_einzeln/`: 13 lines by each voice, 24 bit, every line at -26 LUFS. `testsong/`: the app's own export, at its own level |
| `ab/`, `measures.txt` | Every line old then new; the table of measures |

The script takes the old state out of git into a temporary folder, renders both, and compares with `tools/voice/reference.json`.
It ends with code 0 when everything is as it was. How exact that is, checked against the files handed out on 26.12.2026:

- **Voices alone:** all twelve WAV files and all measures are the same to the byte.
- **Test song and MP3:** the voice, notes and timing are the same, the reverb is not. The app makes its reverb from
  `Math.random`, so no two exports are quite equal; the difference is 23 to 26 dB below the signal, as large as between two exports
  of one state. The script starts that chance from a fixed number, so its own results repeat (to the last of 16 bits where drums or
  a mix are in it).
- Another Chrome, Node or processor may round differently. Then the script names what differs and by how much.

The lines and their notes: `tools/voice/refset.mjs`. The song: `tools/voice/testsong.mjs`; `node tools/voice/testsong.mjs FILE`
writes it as a project for PROJECT → TRANSFER → IMPORT. Two other states: `--old REF --new REF`. After a change of sound that is wanted:
`--record`.

## Measuring

| Question | Command |
| --- | --- |
| Does it still work? | `node tests/voxtext-node.mjs`, `lyrics-node`, `vox-node`, `voxsound-node`; all that a change touches: `python3 tests/check.py` |
| How clean, how balanced, beside the real singers? | `tools/voice/acoustic/`, order in `tools/voice/README.md` |
| How well understood? | `tools/voice/clarity.sh` |
| What does it cost? | `python3 tools/voice/cpu.py`, `node tools/voice/core-cost.mjs` |
| The same for an earlier state | `bash tools/voice/at.sh REF DIR`, then the script in `DIR/tools/voice/` |

## Known limits of the handoff

Nobody has listened while this was made; all judgements are measurements. VELVET M and SMOKE M have clearly more hiss between 1 and
8 kHz than their singers. Everything above 10 kHz is carried on, not learned. Nasals have no resonance model of their own. Tones below
about 90 Hz are less clean. The first syllable at the very start of a song can be cut short. The load on a phone has not been
measured.
