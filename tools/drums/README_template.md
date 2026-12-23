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
brackets how far two takes of the same real drum lie apart: closer than that nobody could ask for (a make is fitted to one take, so it can come nearer to that one). {n} sounds; the median of the
real drums is {real} dB (two takes: {takes}; the nearest sound of the engine before: 8.9), of the machines {ma} dB (before: 9.1).

{table}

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
