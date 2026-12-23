# The simulated drums

No recordings are played and none are in here. A drum is some hundred numbers that were measured on recordings of real
drums and drum machines (`makes.js`), and an engine that lets a drum with these numbers be hit: anywhere, hard or soft,
with a felt beater or a stick, again while it still rings. Plain arithmetic, one audio worklet per kit and track, nothing
from the net.

## What a drum is made of

| Part | What it is | Where it comes from |
| --- | --- | --- |
| Partials (`struck.js`) | Up to 64 tones that die away, each with pitch, loudness, phase and time to -60 dB. | Measured. |
| Dense part (`dense.js`) | What is too many tones to tell apart (wires against the skin, the high shapes of a bronze plate, the scrape of a stick) as energy in fourteen half octaves from 180 Hz to 16 kHz: some at once, some that first has to spread and then leaks away. | Five measured numbers for each half octave. That it may be treated as noise was checked: snares, hats and cymbals in half octaves have the bell-shaped statistics of noise (kurtosis 2.7 to 3.7, noise has 3). |
| Where it is hit (SPOT) | On a skin every partial gets the shape of a round membrane that lies nearest (zeros of Bessel functions); how far a stick reaches it from the spot follows from that shape. A cymbal goes from bell to bow to edge between three measured states, a hi-hat's pedal through two or three (OPEN). | Worked out for skins, measured for plates. |
| What hits it (HARD) | A soft or slow beater stays longer (Hertz: 1/5 power of the speed) and leaves fewer high tones. | Worked out; how long it stayed in the recording is an estimate. |
| How hard | How much faster the high tones and the dense part grow than the loudness. | Measured where a drum was recorded at several strengths, else typical values. A tom or a crash gets much brighter when it is hit harder; four recorded snares do not, their wires always hiss. |
| BEND | A skin that swings far is tighter and sounds higher until it calms down. | Law worked out, strength measured. |
| HOLD | For so long a hit stays as loud as it was right after the stick, then it dies away as measured. | Not physics: a studio tool. |
| Hit again | What rings goes on ringing under the next hit, energy adds up. | Worked out. |
| SHELL, CLICK, WIRES, STICK, SLAP, BEANS, WASH, LOOSE, RIVETS, HANDS | Turned away from where the make puts them (the middle, WIRES 60 %) a drum differs from its recording: more or less of one part. | Estimates, not measured. |
| The kit (`kit.js`, `room.js`) | Choke groups as a hand on the drum, one room for all, and the air: a kick moves the toms and the snare's wires. One way only, from big to small; machines have no skins and feel nothing. | How strong that is, is an estimate: together some 28 dB or more under the kick, the wires still less. |

**Drum machines** go through the same engine and were measured the same way, with what only circuits do: an oscillator that is
pulled down from above (`fall`), stays loud for a moment (`hold`) and is cut off (`end`), metal made of six square waves
(`osc`; the pitches were measured on a recorded TR-808, TR-606 and DR-110), claps by the clock (`beat`), a converter that lets
nothing high through (`top`). They are likenesses of the recorded machines, not models of their circuits.

## How the numbers were found

For each make one strong hit was taken apart: the fall of the pitch taken out, all partials fitted at once to the wave
itself (least squares), and the rest given to the dense part. Then this engine played it, both were compared, and the numbers
were corrected; seven to fourteen rounds, the best one stays. Loudness in the mix is set for each kind and is not the recordings'.

**Kicks, toms and hand drums are cleaner than their recordings, on purpose.** On a recording a kick has the room, the snare
that rattles along and the microphone in it. Taken over as noise that is what makes a drum scratch, and it would be there twice:
the kit has its own room and its own wires. So kicks and toms were measured on the microphone right at the drum alone, and what is left as noise under
the partials' range, or goes on after the stick, is taken back, and so are the few high tones that would then be left whistling alone (`clear` in `tools/drums/export.py`): 30 ms after the beater the hiss of every acoustic kick lies at
least 36 dB under its body. The stick's own moment stays as measured. Snares, hats and cymbals are noise, they stay whole.

## How close it comes

The yardstick: spectra in 40 and 64 steps on the ear's scale over the first
1.6 seconds, in two time resolutions, brought to the same loudness, and the average difference in dB (0: the same). Within a round the numbers followed the half
octaves; the yardstick only picked the best round and the best of several ways to take a sound apart. In
brackets how far two takes of the same real drum lie apart: closer than that nobody could ask for (a make is fitted to one take, so it can come nearer to that one). 195 sounds; the median of the
real drums is 4.0 dB (two takes: 3.1; the nearest sound of the engine before: 8.9), of the machines 3.6 dB (before: 9.1).

| Kind | Real drums: name, distance (two takes of the same drum) | Machines |
| --- | --- | --- |
| KICK | STUDIO 5.1 (3.1), ROCK 22 3.6 (1.6), BIG 24 2.6 (1.9), OPEN 24 5.3 (0.9), JAZZ 1.2 (0.6), FUNK 20 3.3 (2.9), DUSTY 3.6 (2.7), BOOM 2.7 (4.1), CONCERT 4.8 (2.0) | 808 1.3, 909 1.8, 909 HRD 2.9, 707 3.3, 606 2.6, CR-78 2.7, LINN 3.1, DMX 3.2, SIMMONS 2.6, DR-110 2.1, SP-12 4.0 |
| SNARE | STUDIO 2.5 (2.4), MAPLE 3.0 (2.6), MUTED 3.2 (1.5), ALU 2.8 (1.9), ALU RIM 3.0 (2.6), SLIM 3.1 (2.4), BIRCH 2.9 (3.4), OLD 2.7 (2.6), THUMP 2.8 (2.2), RIM 13 3.0 (2.8), STEEL12 3.0 (1.9), POPCORN 3.1 (2.0), BIG 14 3.3 (2.5), DUSTY 3.4 (2.4), JAZZ 3.1 (2.4), JAZZRIM 3.4 (2.7) | 808 2.1, 909 2.8, 707 3.1, 606 3.0, CR-78 4.0, LINN 2.4, LM-1 2.9, DMX 2.7, SP-12 3.0, SIMMONS 5.4, DR-110 2.8 |
| TOM | STUD HI 3.7 (2.9), STUD MI 3.6 (2.1), STUD LO 4.5 (3.5), ROCK 1 4.1 (2.5), ROCK 2 4.2 (3.4), ROCK 3 7.0 (2.9), ROCK 4 5.5 (3.7), JAZZ HI 5.6 (2.8), JAZZ LO 5.3 (3.1), BIG 14 4.8 (4.4), BIG 18 3.8 (2.6), BIG 22 4.5 (3.1), DUST HI 4.3 (2.2), DUST MI 4.0 (1.8), DUST LO 3.2 (0.7) | 808 2.4, 909 2.4, 707 2.7, 606 2.6, LINN 3.0, DMX 2.8, SIMMONS 4.5, TIMBALE 2.9 |
| HAT | STUDIO 3.9 (3.1), BIG 14 3.6 (3.0), JAZZ 4.0 (3.2), DUSTY 4.2 (3.5), PEDAL 5.0 (4.4) | 808 3.8, 606 4.2, DR-110 4.4, 909 3.3, 707 4.3, CR-78 4.0, LINN 4.2, DMX 3.8 |
| CYMBAL | RIDE 4.4 (3.8), RIDE 22 4.0 (2.7), JAZZ 4.1 (2.2), FLAT 4.1 (3.4), SIZZLE 4.0 (2.6), CRASH L 4.1 (3.4), CRASH R 4.1 (3.4), CRASH17 3.6 (3.5), JAZZ CR 3.8 (3.2), CHINA 3.5 (1.4), MALLET 4.3 | 808 4.7, 606 4.3, 909 CR 4.2, 909 RD 3.9, 707 CR 4.4, LINN CR 3.7, LINN RD 4.7 |
| CLAP | SOLO 4.8 (4.7), GROUP 4.5 (5.0) | 808 5.3, 909 4.0, 707 4.0, LINN 3.5, DR-110 4.2 |
| SKIN | CONGA 2.5 (3.2), CNG MUT 4.8 (4.8), QUINTO 2.6 (5.2), TUMBA 3.2 (3.2), BONGO H 4.0 (3.2), BONGO L 3.0 (4.0), BNG MUT 4.0 (5.3), DJEMBE 2.7 (5.5), DARBUKA 1.6 (1.5), DRB RIM 4.1 (2.9), CAJON 2.8 (3.5), CAJ SLP 2.3 (2.2), FRAME 6.4 (4.6) | 808 1.9, LINN 2.1, CR-78 3.4, 727 BNG 3.5, 727 TMB 3.2 |
| WOOD | CLAVES 4.9 (4.9), BLOCK 4.9 (2.7), BLOCK 2 3.8 (5.5), SIDE ST 3.5 (2.9), LOG LOW 3.3 (2.9), MARIMBA 6.1 (3.0) | 808 RIM 5.6, 808 CLV 3.9, 909 RIM 3.4, LINN SS 3.5, CR78 WB 5.9, 707 RIM 4.1 |
| METAL | COWBELL 5.2 (5.4), COWBL 2 5.3 (5.7), AGOGO H 3.9 (4.4), AGOGO L 6.2 (4.6), TRIANGL 5.5 (5.2), TRI MUT 6.9 (8.1), ANVIL 3.8 (2.6), BRAKE 5.3 (5.1), HAND BL 4.3 | 808 CB 1.3, 707 CB 4.0, CR78 CB 3.7, LINN CB 4.8, 727 AGO 4.6 |
| SHAKER | SHAKER 5.0 (5.0), EGG 5.7 (6.5), BIG SHK 5.3 (3.4), CABASA 3.5 (2.8), TAMB 5.3 (4.4), TAMBSHK 8.9 (6.6), SLEIGH 7.9 (4.4) | 808 MA 3.1, LINN CB 5.4, LINN TB 5.5, 707 TB 4.9, CR78 TB 7.2, 727 MA 3.6 |

So most are near what two hits on the same drum differ by, not identical. Some toms are further off because the rattle on their recording was left out. Furthest off are sounds with few, very pure tones in
a real room (bells, bars) and very short clicks, where a few dB between the tones already count. The number
says nothing about taste, and nobody's ears were part of the measurement.

## Recordings that were measured

Only measured; not a sample of them is in this repository.

| Recordings | By | Licence |
| --- | --- | --- |
| DRSKit | Lars Muldjord, Bent Bisballe Nyeng and others (DrumGizmo) | CC BY 4.0 |
| MuldjordKit | Lars Muldjord (DrumGizmo) | CC BY 4.0 |
| Frankensnare, Big Rusty Drums, Gogodze Phu Vol II, Unruly Drums | Karoryfer Lecolds | CC0 1.0 |
| Swirly Drums | Karoryfer Lecolds | free download, no licence text in it |
| Virtuosity Drums, VCSL | Versilian Studios | CC0 1.0 |
| Drum machines (TR-808, TR-909, TR-707, TR-606, TR-727, CR-78, DR-110, LinnDrum, LM-1, DMX, SDS-V, SP-12) | collection `tidal-drum-machines` (geikha) | no licence text in it |

The names of the machines say which one was measured. They belong to their makers, who have nothing to do with this.

Literature behind the ideas: N. H. Fletcher, T. D. Rossing, The Physics of Musical Instruments, for skins, bars and plates;
K. J. Werner, J. S. Abel, J. O. Smith on the TR-808's bass drum (DAFx 2014), cymbal (ICMC/SMC 2014) and cowbell (AES 137, 2014), for what a
machine does; R. H. Lyon, Statistical Energy Analysis, for the dense part. No code of these works is used.

## How a hit gets in

A hit is sixteen samples of sound on the pad's own input of the worklet node (`packet.js` writes them, `processor.js` reads
them): 27 numbers, each twice, with a check sum. So it falls on its exact sample, live and in an export, without messages
that could come too late. `node.js` plans the packets and keeps two of one pad apart. The same `Kit` class runs in the
worklet, in the worker that draws DRUM SYNTH's picture (`worker.js`, `one.js`) and in the tests; the results are equal bit for bit.

## Rules that keep it calm

- Every partial is a rotating pair of numbers with a radius below one: it can only lose energy, whatever the pitch does.
- The dense part holds energy that only ever leaks; a hit adds a fixed amount.
- Air goes one way (kick to toms to snare). In a circle the drums would feed each other and howl. It pushes at every sample: once per
  block it would be a rasp at 750 Hz and its multiples.
- What changes while a drum rings (pitch, a hand on it, HOLD) glides; a second hit takes away from the first as gently as it comes.
- DRIVE bends the wave between the samples too, so that little folds back as tones that do not belong there.
- A place that is hit faster than it can calm down is limited softly above 1.8, which no single hit of a factory sound reaches.
- Another drum on the same pad: what rang of the old one dies away behind it.

`node tests/drums-node.mjs` checks all of it at extreme settings, and every make against what was heard on its recording
(`tests/drum-prints.json`: loudness of half octaves over time, numbers only); `python3 tests/drums.py` in the browser.
