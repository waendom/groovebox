// Which drums there are. Every line is one instrument or one voice of a drum machine as measured on recordings: its
// partials (pitch against the lowest strong one, loudness, phase, seconds to -60 dB) and, for what is too
// dense to tell apart, five numbers for each of fourteen half octaves (dense.js). No recording is in here
// and none can be got back from it: a drum is some hundred numbers. Where the recordings come from, how the numbers were
// found and how close the simulation comes to each: README.md.
//
// Songs hold the place in the list (MAKE of a pad): new ones only at the end of a kind.
// A line: name, pitch (Hz), RING (s), where it was hit, BEND, seed of its first moment, width, how much louder a harder hit makes
// [low partials, more per octave, stick, per octave, dense part, per octave], its peculiarities, partials, their shapes on
// the skin, and its states [place on the knob, loudness, phase, seconds, bands, s until it has all but gone, its peak, and s
// when a machine lets go and how fast]. One character
// is one number, see read().
// Peculiarities: rise (s until all of it swings), fall [how far above, s, s it stays there] of a machine's oscillator, hold (s it stays
// loud), osc (Hz of the square waves its metal is made of), beat [[s, how loud]] of a machine's clap, top (Hz, nothing
// above it: the machine's converter), ax (the knob that goes through the states), mach (a machine's voice).
import { NB } from './dense.js';

export const KINDS = ['kick', 'snare', 'tom', 'hat', 'cymbal', 'clap', 'skin', 'wood', 'metal', 'shaker'];
