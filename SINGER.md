# SINGER: how it is built, and how to make the reference recordings again

This branch, `singer-development`, is the whole app with the instrument SINGER as of 26.12.2026. It is not on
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

## Known limits

Nobody has listened while this was made; all judgements are measurements. VELVET M and SMOKE M have clearly more hiss between 1 and
8 kHz than their singers. Everything above 10 kHz is carried on, not learned. Nasals have no resonance model of their own. Tones below
about 90 Hz are less clean. The first syllable at the very start of a song can be cut short. The load on a phone has not been
measured.
