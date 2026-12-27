# SINGER: how it is built, and how to compare its versions

| Version | Commit | What it was |
| --- | --- | --- |
| A | `14de0c5`, branch `singer-development` | Mouth learned from synthetic speech, pulse model, two rounds of refinement |
| B to F | in `c1094f6` (one patch) | Held notes shaped after measured singers: balance, long tones, movement of pitch and level. Its own `SINGER.md` describes each step |
| G | this branch, `singer-g` | Three networks learned from people; new way to make the sound |

Nothing of this is on groovebox.waendom.com: that is the branch `main`.

## Why F still sounded like a machine

Ten passages of songs that no network had seen were taken apart and put together again, one stage of F at a time. The judge is a
network that knows "singing" and "synthetic singing" from recordings of the world (`tools/voice/g/README.md`, "Measuring"); higher is more human.

| What is still human | F | G |
| --- | ---: | ---: |
| Everything (the recording) | 3.82 | 3.82 |
| Everything measured, only the sound is made by the engine | 2.62 | 3.22 |
| Sounds, times and pitch; the mouth is the engine's | 1.29 | 2.73 |
| Only the text, the times of the vowels and the written notes | -0.22 | 1.44 |

So the pulse and its filter, on which most rounds had been spent, were the smaller part. The larger ones: a mouth that had learned
from another synthesiser reading sentences and had never heard anyone sing; averaged movements (it moved a third as much as people do); a
pitch made of rules.

## How G works

```mermaid
flowchart TD
  T["Text of the instrument"] --> W
  subgraph W["Worker, once per text and voice: js/vox/words.js"]
    direction TB
    A["text.js, g2p.js<br/>words → sounds"] --> B["syllables.js, lengths.js, sung-data.js<br/>syllables, stress, length"]
    B --> C["mouth.js + mouth-data / said-data<br/>network: hidden numbers every 5 ms"]
    C --> E["pieces.js<br/>ways from syllable to syllable, held vowels"]
  end
  S["Sequencer, piano, export<br/>lyrics.js: which syllable a note sings"] --> P["Page: js/audio/singer.js, perform.js<br/>notes → commands with times"]
  K["Knobs, moods, macros<br/>express.js"] --> P
  W -- "finished pieces" --> V
  P -- "AudioParams" --> V
  subgraph V["Audio thread: worklet gb-vox, processor.js, core.js, wasm.js"]
    direction TB
    F["pitch net<br/>next value of pitch and effort"] --> G["last product of the mouth<br/>with this pitch and effort: tone and hiss, 80 places"]
    G --> N["sound net<br/>phase, corrections, hiss in the period"] --> O["one period of the tone + coloured hiss"]
  end
  V --> M["Track, effects, mixer"]
```

- **Pitch and effort are live.** The big part of the mouth's network only hears sounds, lengths and the singer. What depends on
  pitch and loudness comes out as learned factors, multiplied in the audio thread 200 times a second.
- **A held vowel** is one the network goes on saying, with the pitch, level and colour movement of that singer's own long notes on top.
- **Always the same.** Every chance comes from a seed; an export equals the live sound. Songs keep text and knobs, nothing to migrate.
- **Older songs sound different.** The six voices have the same names, ranges and loudness as in F, but they are new voices.

## F beside G

```
git worktree add ../singer-f c1094f6
node tools/voice/g/listen.mjs ../singer-f /tmp/F; node tools/voice/g/listen.mjs . /tmp/G      # vowels, lines, long notes, speech: the same notes and seeds
python3 tools/voice/examples.py /tmp/songG song; python3 ../singer-f/tools/voice/examples.py /tmp/songF song   # the same song, the app's own export
```

`listen.py` puts them side by side at one loudness (for the human examples it needs the recordings, see `tools/voice/g/README.md`). The first reference
recordings (`33d8585` against `9ff6f4d`): `tools/voice/recordings.py` in a checkout of `singer-development`.

## Setting up

The app needs nothing but a browser: `python3 -m http.server`, no build step. Tests: Node 22, Python 3 with `tools/voice/requirements.txt`, Chrome;
`python3 tests/check.py`. Teaching the networks again: `tools/voice/g/README.md`.

## Known limits

LIMITS
