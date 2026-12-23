# The simulated drums

No recordings and no fixed waveforms: every drum is a set of shapes that can swing, and something that hits it.
Everything here is plain arithmetic in one audio worklet per kit and track. What it can and cannot claim:

| Model | What is worked out | What is an estimate |
| --- | --- | --- |
| KICK, SNARE, TOM, SKIN (`head.js`) | A round skin in 60 shapes (zeros of Bessel functions), each at the place and with the width it is hit. The beater is a mass with a speed and a soft or hard tip: it presses in, is thrown back and leaves, so force and brightness follow from how hard it lands. The lowest shape is coupled to the lower head (or an open tube) by the air inside. Far swings tighten the skin: the pitch falls (BEND). Nine wires lie under the snare, are thrown off and land again, and every landing hisses. | Damping of the shapes, the noise band of the wires, the few short tones of the stick, where the microphones are, the hollow of the shell as five simple resonances. The air is not simulated in three dimensions. |
| HAT, CYMBAL (`plate.js`) | 176 shapes in eleven bands. Energy wanders from low to high bands when a plate swings far: a crash blooms after the hit, a soft hit stays dark. The hat's pedal presses the plates together: the low shapes die first. | The frequencies of the shapes are spread evenly over the ear's scale, not computed from a cymbal's form. How much energy wanders up is a simple law, not the plate equation. |
| WOOD, METAL (`pieces.js`) | Eight shapes with the ratios of bars, blocks and bells, KIND goes from one to the next. | The ratios of block, rim, cowbell and agogo are typical values, those of free and tuned bars are the known ones. |
| SHAKER (`pieces.js`) | Beans fly and hit the shell at random moments, each time a little of the shake is used up (the PhISEM idea). | The resonances of maraca, egg, beads, jingles, bells. |
| CLAP (`pieces.js`) | One to ten people, each with hands of another size, early or late; every clap is air through a hollow. | Sizes and spread. |
| The kit (`kit.js`) | Choke groups as a hand on the drum, one room for all, and the air between the drums: a kick moves the toms and the snare wires. One way only, from big to small. | How strong that is. |

Literature behind the ideas: P. R. Cook, Physically Informed Sonic Modeling (PhISM), Computer Music Journal 1997, for shakers;
A. Torin, B. Hamilton, S. Bilbao, An Energy Conserving Finite Difference Scheme for the Simulation of Collisions in Snare
Drums, DAFx 2014, for what happens between beater, skin and wires (their model solves the whole field, this one only the
shapes above); N. H. Fletcher, T. D. Rossing, The Physics of Musical Instruments, for the shapes of skins, bars and bells.
No code and no data of these works is used.

## How a hit gets in

A hit is sixteen samples of sound on the pad's own input of the worklet node (`packet.js` writes them, `processor.js` reads
them): 25 numbers, each twice, with a check sum. So it falls on its exact sample, live and in an export, without messages
that could come too late. `node.js` plans the packets and keeps two of one pad apart. The same `Kit` class runs in the
worklet, in the worker that draws DRUM SYNTH's picture (`worker.js`, `one.js`) and in the tests; the results are equal bit for bit.

## Rules that keep it calm

- The contact force is solved for the end of the sample and can never do more than stop the beater.
- Every shape is a rotating pair of numbers with a radius below one: it can only lose energy, whatever the pitch does.
- Air goes one way (kick to toms to snare). In a circle the drums would feed each other and howl.
- A place that is hit faster than it can calm down is limited softly above 1.2.

`node tests/drums-node.mjs` checks all of it at extreme settings, `python3 tests/drums.py` in the browser.
