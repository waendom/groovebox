// Building blocks of the ACOUSTIC engine (physical modelling), shared by the models in models.js.
// They run inside the AudioWorklet (processor.js): no allocation while sound is made, plain numbers
// and preallocated typed arrays only.

/** C-4 (note 60), the pitch the engine counts cents from (the same F0 as every other voice). */
export const F0 = 440 * 2 ** (-9 / 12);
export const hzOf = (cents) => F0 * 2 ** (cents / 1200);

/** Decay factor per sample for a level that falls by 60 dB in t60 seconds. */
export const decayPerSample = (t60, sr) => Math.exp(-6.907755278982137 / (Math.max(1e-4, t60) * sr));

/**
 * A two-pole resonator ("mode"): y[n] = a1 y[n-1] - a2 y[n-2] + b x[n]. Struck by a unit impulse it
 * rings at w with amplitude about 1 and falls as r^n. Coefficients live in the caller's arrays, so a
 * bank of modes is a few Float64Arrays (see modal() below).
 */
export function setMode(bank, m, w, r) {
  bank.w[m] = w; bank.r[m] = r;
  bank.a1[m] = 2 * r * Math.cos(w);
  bank.a2[m] = r * r;
  bank.b[m] = Math.sin(w);
}

/** A bank of n modes with its own state; allocated once per voice slot. */
export function modal(n) {
  return { n, w: new Float64Array(n), r: new Float64Array(n), a1: new Float64Array(n), a2: new Float64Array(n),
    b: new Float64Array(n), g: new Float64Array(n), y1: new Float64Array(n), y2: new Float64Array(n) };
}
export function clearModal(bank) { bank.y1.fill(0); bank.y2.fill(0); }

/**
 * Seeded noise (a 32-bit LCG, the same numbers on every run): the engine plays the same notes the
 * same way every time. state is a Uint32Array(1) the caller keeps.
 */
export function noise(state) {
  state[0] = (Math.imul(state[0], 1664525) + 1013904223) >>> 0;
  return state[0] / 2147483648 - 1;
}
