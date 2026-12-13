// Turing machine per track (after Music Thing Modular's Turing Machine): a 16-bit shift register.
// Each clock the bit that falls off at LENGTH comes back in at bit 0; RANDOM is the chance that it
// flips on the way (100 % = half of the bits, pure noise). 0 % locks the loop; DOUBLE feeds the bit back inverted,
// which locks a loop twice as long. The low 8 bits give the pitch, bit 0 the gate.
import { quantize, NOTE_NAMES } from './scale.js';

export const TM_MODES = ['OFF', 'PITCH', 'FREE'];
export const TM_DIVS = [1, 2, 4];
/** The length switch (steps before the loop can repeat). */
export const TM_LENGTHS = [2, 3, 4, 5, 6, 8, 12, 16];

/**
 * The big knob, -100..100, like the hardware's: 7 o'clock (-100) locks a loop twice as long,
 * noon (0) is random, 5 o'clock (+100) locks the loop; in between the loop slips.
 */
export function setKnob(tm, k) {
  tm.knob = Math.max(-100, Math.min(100, Math.round(k)));
  tm.rnd = 100 - Math.abs(tm.knob);
  tm.dbl = tm.knob < 0 ? 1 : 0;
}
export const knobOf = (tm) => tm.knob ?? (tm.dbl ? -(100 - tm.rnd) : 100 - tm.rnd);
/** Clock position of the knob, like "4:30". */
export function knobClock(k) {
  const h = 12 + (k * 1.5) / 30; // 150 degrees each way
  const hh = Math.floor(h + 1e-9), half = h - hh >= 0.5;
  return `${((hh - 1) % 12) + 1}:${half ? '30' : '00'}`;
}
/** What the knob does there, in words. */
export function knobState(k) {
  const a = Math.abs(k);
  if (a >= 97) return k < 0 ? 'DOUBLE LOCK' : 'LOCKED';
  if (a >= 60) return 'SLIPS';
  if (a >= 20) return 'WANDERS';
  return 'RANDOM';
}

export function defaultTuring(seed = 0) {
  // a different start register per track, the same on every device
  let r = (0x9e37 * (seed + 1)) & 0xffff;
  if (!r) r = 0x5a5a;
  return { mode: 0, knob: 80, rnd: 20, len: 8, dbl: 0, key: null, low: 48, range: 2, div: 1, inst: null, reg: r };
}

/** One clock: shift left, the bit at LENGTH comes back at bit 0 (maybe flipped). */
export function clockTuring(tm, rand) {
  const len = Math.max(2, Math.min(16, tm.len));
  const out = (tm.reg >> (len - 1)) & 1;
  let bit = tm.dbl ? out ^ 1 : out;
  // 100 % means a coin toss for every bit (pure noise); always flipping would just lock a double loop
  if (rand() * 200 < tm.rnd) bit ^= 1;
  tm.reg = ((tm.reg << 1) | bit) & 0xffff;
}

/** The note of the register now: low 8 bits over RANGE octaves from LOW, then into the key. */
export function turingNote(tm, songKey) {
  const key = tm.key ?? songKey;
  const span = Math.max(1, tm.range) * 12;
  const n = tm.low + Math.floor(((tm.reg & 0xff) / 256) * span);
  return quantize(n, key);
}
export const turingGate = (tm) => tm.reg & 1;
export const turingVel = (tm) => 0x50 + ((tm.reg >> 4) & 15) * 2;

/** The next `steps` outputs without randomness and without changing the register (for WRITE). */
export function previewTuring(tm, songKey, steps = 16) {
  const t = { ...tm, rnd: 0 };
  const out = [];
  for (let s = 0; s < steps; s++) {
    if (s % t.div === 0) clockTuring(t, () => 1);
    out.push({ n: turingNote(t, songKey), gate: turingGate(t), v: turingVel(t), clock: s % t.div === 0 });
  }
  return out;
}

export const lowName = (n) => `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
