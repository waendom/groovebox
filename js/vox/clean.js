// Between the learned mouth and the voice: what the network cannot know, because the speech it learned from was made at
// 22 kHz and its measured breath also holds every small move of the tone. A voiced sound is tone, and hiss only where a
// narrow place in the mouth makes some: at the teeth, at the lips, in the throat. Runs beside the audio thread.
import { BANDS, GRID } from './tract.js';
import { HISS_BANDS } from './mouth.js';
import { PHONES } from './phones.js';

// Share of hiss in a voiced sound (0-1 k, 1-2 k, 2-4 k, 4-7 k, 7-11 k); what is not named has none. The little air every
// voice loses between the folds is not in here, that belongs to the voice (core.js, CLEAR).
const HISS = {
  V: [0.01, 0.12, 0.4, 0.6, 0.7], DH: [0.01, 0.1, 0.35, 0.5, 0.6], Z: [0.01, 0.15, 0.55, 0.92, 0.95], ZH: [0.01, 0.2, 0.8, 0.92, 0.95], JH: [0.02, 0.3, 0.8, 0.92, 0.95],
  HH: [0.25, 0.5, 0.7, 0.8, 0.85], B: [0.03, 0.15, 0.3, 0.4, 0.5], D: [0.03, 0.2, 0.45, 0.6, 0.65], G: [0.03, 0.25, 0.4, 0.5, 0.5], DX: [0.01, 0.05, 0.1, 0.2, 0.3], T: [0.3, 0.6, 0.8, 0.9, 0.9], K: [0.3, 0.6, 0.8, 0.85, 0.85], P: [0.3, 0.6, 0.75, 0.8, 0.8],
};
const NONE = [0, 0, 0, 0, 0], BUZZ = new Set(['V', 'DH', 'Z', 'ZH']);
/** Sounds made at the teeth: the mouth behind them hardly sounds, so there is little below 3 kHz. */
const TEETH = { S: 1.2, Z: 1.2, SH: 0.9, ZH: 0.9, CH: 0.8, JH: 0.8 };
const at = (f) => { let j = 0; while (j < BANDS - 1 && GRID[j] < f) j++; return j; };
const LOW = Float64Array.from(GRID, (f) => Math.min(1, Math.max(0, (3200 - f) / 2200))), BAR = [at(90), at(560)], TOP = 41, FILL = [at(3500), at(8000)], HIGH = [at(4200), at(6200), at(7000), at(9700)];
const mean = (S, o, a, b) => { let s = 0; for (let j = a; j <= b; j++) s += S[o + j]; return s / (b - a + 1); };
const sounding = (id) => id !== undefined && id !== '_' && PHONES[id]?.voiced !== false && !['stop', 'affr'].includes(PHONES[id]?.type);

/** What was measured ends at 10 kHz, a mouth does not: the last points go on as studio recordings do. */
export function open(S, o = 0) { const m = mean(S, o, TOP - 2, TOP); for (let j = TOP + 1; j < BANDS; j++) S[o + j] = Math.max(S[o + j], m - 0.19 * (GRID[j] - GRID[TOP - 1]) / 1000); }

/** S, A, V of a way through `ids` (who: which of them each frame belongs to), put right in place. */
export function clean(S, A, V, n, who, ids) {
  for (let f = 0, a = 0; f < n; a = f) {
    const u = who[f], id = ids[u]; while (f < n && who[f] === u) f++;
    const len = f - a, teeth = TEETH[id] ?? 0;
    if (BUZZ.has(id) && sounding(ids[u - 1]) && (sounding(ids[u + 1]) || u === ids.length - 1)) V.fill(1, a, f); // the folds go on under v, th and z between voiced sounds
    for (let g = a; g < f; g++) {
      const o = g * BANDS, mute = 1 - V[g];
      if (teeth) {
        const cut = teeth * mute; for (let j = 0; j < BANDS; j++) S[o + j] -= cut * LOW[j];
        if (teeth >= 0.8) { const lack = mean(S, o, HIGH[0], HIGH[1]) - mean(S, o, HIGH[2], HIGH[3]) - 0.9; if (lack > 0) for (let j = HIGH[1] - 1; j < BANDS; j++) S[o + j] += 0.6 * lack * Math.min(1, (j - HIGH[1] + 2) / 4); } // (a whistle becomes an s)
      }
      // between 3.5 and 8 kHz the network digs holes deeper than any recorded voice has
      if (!mute) for (let j = FILL[0]; j <= FILL[1]; j++) { const lack = mean(S, o, j - 3, j + 3) - S[o + j]; if (lack > 0) S[o + j] += 0.5 * lack; }
      open(S, o);
      // where a tone begins or ends without its folds it is a breath through an open throat: softer than the tone, without its lowest part
      if (mute && !HISS[id] && PHONES[id]?.voiced) for (let j = 0; j < BANDS; j++) S[o + j] -= mute * (0.1 + 0.7 * LOW[j]);
      A.set(HISS[id] ?? NONE, g * HISS_BANDS);
    }
  }
  // the murmur of the folds under a voiced hiss: as in the sound beside it, softer
  for (let f = 0; f < n; f++) {
    if (!BUZZ.has(ids[who[f]]) || V[f] < 0.5) continue; let l = f, r = f; while (l >= 0 && !(V[l] > 0.9 && sounding(ids[who[l]]) && !BUZZ.has(ids[who[l]]))) l--; while (r < n && !(V[r] > 0.9 && sounding(ids[who[r]]) && !BUZZ.has(ids[who[r]]))) r++;
    if (l < 0 && r >= n) continue; const o = f * BANDS, side = l < 0 ? r : r >= n || f - l < r - f ? l : r, p = side * BANDS;
    for (let j = 0; j <= BAR[1]; j++) { const x = Math.max(0, (GRID[j] - 280) / 280), y = Math.min(S[p + j], mean(S, p, BAR[0], BAR[1])) - 1.3 - 0.9 * x * x; if (y > S[o + j]) S[o + j] = y; }
  }
  // no switch from one to the next: 25 ms
  const B = A.slice(); for (let f = 0; f < n; f++) for (let b = 0; b < HISS_BANDS; b++) { let s = 0; for (let d = -2; d <= 2; d++) s += B[Math.min(n - 1, Math.max(0, f + d)) * HISS_BANDS + b]; A[f * HISS_BANDS + b] = s / 5; }
}
