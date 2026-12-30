# SINGER: how it is built, and how to compare its versions

| Version | Commit | What it was |
| --- | --- | --- |
| A | `14de0c5`, branch `singer-development` | Mouth learned from synthetic speech, pulse model, two rounds of refinement |
| B to F | in `c1094f6` (one patch) | Held notes shaped after measured singers: balance, long tones, movement of pitch and level. Its own `SINGER.md` describes each step |
| G | `main` since 27.12.2026, developed on `singer-g` | Three networks learned from people; new way to make the sound |

groovebox.waendom.com is the branch `main`: G is the first SINGER there. A to F were never published.

## Why F still sounded like a machine

Ten passages of songs that no network had seen were taken apart and put together again, one stage of F at a time. The judge is a
network that knows "singing" and "synthetic singing" from recordings of the world (`tools/voice/g/README.md`, "Measuring"); higher is more human.

| What is still human | F | G |
| --- | ---: | ---: |
| Everything (the recording) | 3.82 | 3.82 |
| Everything measured, only the sound is made by the engine | 2.62 | 3.22 |
| Sounds, times and pitch; the mouth is the engine's | 1.29 | 2.73 |
| Only the text, the times of the vowels and the written notes, breaths where the singers took them | -0.22 | 1.67 |
| The same as one of the six voices of the app |  | 1.5 |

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

## What was measured, F against G

| | People | F | G |
| --- | ---: | ---: | ---: |
| Rebuilt from measurements: distance of the spectrum (MCD, dB) | 0 | 5.4 | 2.6 |
| Same sounds, times and pitch as a recording: the same distance | 0 | 13.6 | 7.8 |
| Five new or known lines by six voices: judge | | 0.04 | 1.56 |
| ... called "synthetic singing" | | 0.34 | 0.13 |
| Sung sentences, six voices, 120 lines: letters a speech recogniser gets wrong | | 26.5 % | 14.5 % |
| **Spoken** sentences, two voices, 56 lines: the same | 2 % | **3.6 %** | **8.5 %** |
| Held vowels: pitch between 2 and 8 Hz moves by (cents) | 11.8 | 5.2 | 7.7 |
| Held vowels: change of the spectrum from frame to frame (dB) | 0.60 | 0.15 | 0.37 |
| Held vowels: tone over hiss below 1, to 2.5, to 5 kHz (dB) | 41 / 25 / 14 | 39 / 28 / 25 | 42 / 28 / 18 |
| Pitch: steps of more than a semitone within 5 ms, share of all | 0.13 % | | 0.00 % |
| How far the pitch wanders inside a note, median (semitones) | 1.2 to 1.4 | | 1.3 |
| SOUL F, whole lines, D4 to A#4: 1.4 to 2.6 and 2.6 to 4.5 kHz against 0.2 to 0.7 kHz (dB) | -9 / -10 | -6 / -14 | -11 / -11 |
| One more track with a singer, of real time, Chrome on the test machine | | 2.8 % | 3.8 % (the voice's own arithmetic 2.2 %, and 1.1 % since the weights stay at 8 bits, 30.12.2026) |
| Preparing 32 syllables, first time (ms) | | 968 | 787 |
| Download of the voice when it is first used, compressed (MB) | | 0.4 | 1.5, and 0.6 more for speaking |

## What the first listening found (27.12.2026, `eaab7a9` → the commit after it)

| Heard | Was | Now |
| --- | --- | --- |
| The female voice is nasal and pushes, more so when it gets louder | A colour correction, fitted on held notes alone, had made SOUL F about 8 dB too strong between 1.4 and 4.5 kHz and 6 dB too weak at 400 Hz | Taken out; the colour is what the network learned. `colour.py` compares whole lines with people who sing songs, `voxsound-node` watches it |
| ... with an extra shift in pitch | The pitch net had never learned that a new note does not move the voice: at every change of note it jumped, by up to 3.5 semitones in 5 ms. A dip for SCOOP came on top at the start of every syllable, and long tone and vibrato stopped dead | A new note moves the goal, the pitch goes on from where it is (`pn.py`, `sing` in `core.js`); what a syllable did with pitch and effort goes over into the next. `vox-node` watches it |
| Every voice stumbles over "some-where", as if a filter opened late | That jump lay exactly between the w and the vowel. And m and w were each as long as if they stood alone: 175 ms with a closed mouth, people need about 150 | Consonants are counted across the border of the syllables: 135 ms. How dark and how quiet m and w are was right before and is unchanged (`nasal.py`) |

## F beside G

```
git worktree add ../singer-f c1094f6
node tools/voice/g/listen.mjs ../singer-f /tmp/F; node tools/voice/g/listen.mjs . /tmp/G      # vowels, lines, long notes, speech: the same notes and seeds
python3 tools/voice/examples.py /tmp/songG song; python3 ../singer-f/tools/voice/examples.py /tmp/songF song   # the same song, the app's own export
```

`listen.py` puts them side by side at one loudness (for the human examples it needs the recordings, see `tools/voice/g/README.md`). The first reference
recordings (`33d8585` against `9ff6f4d`): `tools/voice/recordings.py` in a checkout of `singer-development`.

## What is fetched when

Everything comes from the app's own address, nothing from anywhere else, and nobody has to install or confirm anything. Compressed sizes, watched in Chrome:

| When | What | MB |
| --- | --- | ---: |
| The app opens | nothing of the voice | 0 |
| A song has its first SINGER, or one is chosen | mouth, sound, pitch, long tones | 1.5 |
| ... with it | dictionary and guesser of pronunciation | 1.1 |
| Something is spoken for the first time | the mouth that speaks | 0.6 |

After that it sings without a connection as long as the page is open. Like the rest of the app it is not kept for a start without one: there is no service worker.

## Choirs

VOICE 6 to 8 (`CHOIRS` in `js/vox/singers.js`): four voices in one node, no trained data of their own. Everybody gets the orders of
one singer, 10 to 30 ms later than the one before, some cents off, at another place, two with a slightly other head. Cost: a melody
about three times one singer (measured in an offline render here, not on a phone), a chord of three (two voices each) about as much
as the old recorded choir. Judged by a sound classifier (CED) on one line, "choir" got 0.09 against 0.01 for the old one: both low,
no proof. Nobody has compared them by ear for this file.

## Setting up

The app needs nothing but a browser: `python3 -m http.server`, no build step. Tests: Node 22, Python 3 with `tools/voice/requirements.txt`, Chrome;
`python3 tests/check.py`. Teaching the networks again: `tools/voice/g/README.md`.

## Known limits

- Nobody has listened while this was made. All judgements are measurements, and they know less than an ear.
- **From written notes the voice still lies between F and a person, not beside the person.** Half of what is left is how pitch and
  loudness are led through a phrase (with a real singer's the judge says 2.19 instead of 1.67), the other half the mouth: its movement is
  still smoother than people's, most of all in fast lines and in SMOKE M.
- **Speaking is less clear than in F**: twice as many letters are misheard, although it learned from recorded readers now.
- The six singers were only heard with held vowels; their consonants are those of the song singers, bent towards them.
- Belting, growl, falsetto, whisper: no recordings of them could be reached. The moods and ROUGH turn knobs on the sound; nothing about them was learned.
- The download is about four times F's. The load on a phone has not been measured.
