// WANDER: a drum that never sounds twice the same. Every knob of the pad gets a slow, smooth line of its own (they are of
// different length, so together they never come back) and a small push at every hit, as from a hand
// (the pitch the least: a hand does not retune a drum). Low it is the
// difference between two hits of a drummer, high the drum turns into another one and back, like a patch with slow random
// voltages on every input. A pure function of the seed and the step: it plays the same in an export and in a take.
import { DRUM_SAMPLE, isRealDrum } from './schema.js';
import { roll } from '../ensemble/random.js';

/** How far each knob goes at most (bytes, both ways) and over how many steps its line turns. */
const REAL = { spot: [115, 23], tone: [95, 37], tune: [15, 61], decay: [44, 47], noise: [70, 31], body: [60, 71], pitch: [90, 43] };
const ELECTRIC = { tune: [14, 61], tone: [70, 37], decay: [48, 47], cutoff: [70, 29], pitch: [60, 43], noise: [70, 31], drive: [50, 71] };
const SAMPLE = { cutoff: [90, 37], reso: [60, 53], drive: [50, 71] };
const FIXED = new Set([16, 17, 18]); // their BODY is the kind of instrument: it stays what it is
const smooth = (x) => x * x * (3 - 2 * x);

/** A smooth line through random points, -1 to 1. */
export function slow(at, every, ...keys) {
  const x = at / every, i = Math.floor(x), a = roll(...keys, i), b = roll(...keys, i + 1);
  return (a + (b - a) * smooth(x - i)) * 2 - 1;
}
/** The pad's knobs at step `at`: { knob: byte } on top of locks (what curves make of it), or locks as they are. */
export function wandered(pad, locks, { seed = 1, inst = 0, i = 0, at = 0 } = {}) {
  const amount = (locks?.wander ?? pad.p.wander ?? 0) / 255;
  if (amount < 0.004) return locks;
  const far = amount ** 1.3, hand = Math.min(amount, 0.3) * 0.45;
  const set = pad.model === DRUM_SAMPLE ? SAMPLE : isRealDrum(pad.model) ? REAL : ELECTRIC, out = { ...locks };
  for (const [k, [range, every]] of Object.entries(set)) {
    if (k === 'body' && FIXED.has(pad.model)) continue;
    const base = out[k] ?? pad.p[k];
    if (base === undefined) continue;
    const d = range * (far * slow(at, every, seed, inst, i, k) + hand * (k === 'tune' ? 0.35 : 1) * (roll(seed, inst, i, k, 'hit', Math.round(at * 24)) * 2 - 1));
    out[k] = Math.max(0, Math.min(255, Math.round(base + d)));
  }
  return out;
}
