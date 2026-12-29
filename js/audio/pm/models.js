// Instrument models of the ACOUSTIC engine. A model says how one voice slot is excited, how it
// resonates and how it is let go; the processor (processor.js) owns the slots, the notes, stealing
// and the output. TEST is the original struck modal bank retained for regression tests and old saves.
// Playable physical models are defined in instruments.js.
//
// A model is an object with:
//   alloc(sr)                 one slot's state, every buffer it will ever need (no allocation later)
//   control(k, ctl)           the eight knobs m0..m7 (0..1, once per block) into k, its derived values
//   start(s, hz, vel, k, rng) a new note in slot s (rng: Uint32Array(1), seeded per note)
//   pitch(s, hz, k)           the sounding note follows the pitch (glide, PIT, vibrato, MODS)
//   release(s, k)             the key is let go (a damper, a bow lifted, breath stopped)
//   render(s, buf, from, to)  writes (not adds) samples from..to-1 into buf
//   busy(s)                   still exciting (a strike in progress): the slot may not be put to sleep
import { acousticModels } from './instruments.js';
import { setMode, modal, clearModal, decayPerSample } from './dsp.js';

const TWO_PI = 2 * Math.PI;

/* ---------- TEST: four modes of a free bar, struck by a short pulse ---------- */
const TEST_RATIO = [1, 2.756, 5.404, 8.933];
const TEST_GAIN = [1, 0.45, 0.25, 0.12];
const TEST_DECAY = [1, 0.45, 0.22, 0.12]; // higher modes ring shorter
const TEST_OUT = 0.35;

export const test = {
  alloc(sr) {
    return { sr, bank: modal(4), pulse: new Float64Array(Math.ceil(sr * 0.006)), plen: 0, pos: 0, t60: new Float64Array(4) };
  },
  control(k, ctl) {
    k.hard = ctl[0];
    k.decay = 0.05 * 160 ** ctl[1]; // 0.05 .. 8 s
    k.damp = 0.02 * 100 ** ctl[2]; // 0.02 .. 2 s
  },
  start(s, hz, vel, k) {
    clearModal(s.bank);
    // a harder strike and a faster mallet make a shorter pulse: more of the upper modes
    const h = Math.min(1, k.hard * 0.7 + vel * 0.3);
    const len = Math.max(2, Math.min(s.pulse.length, Math.round(s.sr * (0.0004 + (1 - h) * 0.004))));
    const amp = TEST_OUT * vel ** 1.3;
    let sum = 0;
    for (let i = 0; i < len; i++) { s.pulse[i] = 0.5 - 0.5 * Math.cos((TWO_PI * (i + 0.5)) / len); sum += s.pulse[i]; }
    for (let i = 0; i < len; i++) s.pulse[i] *= amp / sum;
    s.plen = len; s.pos = 0;
    for (let m = 0; m < 4; m++) s.t60[m] = k.decay * TEST_DECAY[m];
    this.pitch(s, hz);
  },
  pitch(s, hz) {
    const b = s.bank, nyq = 0.45 * s.sr;
    for (let m = 0; m < 4; m++) {
      const f = hz * TEST_RATIO[m];
      setMode(b, m, (TWO_PI * Math.min(f, nyq)) / s.sr, decayPerSample(s.t60[m], s.sr));
      b.g[m] = f < nyq ? TEST_GAIN[m] : 0;
    }
  },
  release(s, k) {
    const b = s.bank;
    for (let m = 0; m < 4; m++) {
      s.t60[m] = Math.min(s.t60[m], k.damp * TEST_DECAY[m]);
      setMode(b, m, b.w[m], decayPerSample(s.t60[m], s.sr));
    }
  },
  render(s, buf, from, to) {
    const { a1, a2, b, g, y1, y2 } = s.bank;
    for (let i = from; i < to; i++) {
      const x = s.pos < s.plen ? s.pulse[s.pos++] : 0;
      let sum = 0;
      for (let m = 0; m < 4; m++) {
        const y = a1[m] * y1[m] - a2[m] * y2[m] + b[m] * x;
        y2[m] = y1[m]; y1[m] = y;
        sum += g[m] * y;
      }
      buf[i] = sum;
    }
  },
  busy(s) { return s.pos < s.plen; },
};

/** The models by processor name, independent of stored model numbers. `vocal` (older songs) joins with vocal-module.js: its recordings are 10 MB. */
export const MODELS = { test, ...acousticModels };
