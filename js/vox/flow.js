// Rhythmic speech: which syllable comes on which step. Every way to flow is a pattern of strong and weak places in a
// bar; stressed syllables look for the strong ones, the density says how close together they come, a pause in the text is
// a rest, and nothing gets less time than it needs to be understood. Found by comparing all ways (dynamic programming),
// so the same text always gets the same rhythm.
import { lengthsOf } from './lengths.js';

const S = (s) => s.split(' ').map((x) => +x / 10);
/** name, grid = steps between two places, w = weight of the places of a bar (or of a beat, repeated), gap = × distance, late = seconds behind. */
export const FLOWS = [
  { name: 'NOTES' },                                                            // no pattern: every note says one syllable
  { name: 'STRAIGHT', grid: 1, w: S('10 1 5 1 8 1 5 1 9 1 5 1 8 1 5 1') },
  { name: 'OFFBEAT', grid: 1, w: S('3 1 9 2 3 1 10 2 3 1 9 2 3 1 10 2') },
  { name: 'TRIPLET', grid: 4 / 3, w: S('10 4 6 8 4 6 9 4 6 8 4 6') },
  { name: 'DOUBLE', grid: 1, w: S('10 4 7 4 9 4 7 4 10 4 7 4 9 4 7 4'), gap: 0.5 },
  { name: 'SYNCOPE', grid: 1, w: S('10 1 1 9 1 1 9 1 5 1 1 9 1 1 9 1') },
  { name: 'LAZY', grid: 1, w: S('9 1 5 1 9 1 5 1 9 1 5 1 9 1 5 1'), gap: 1.15, late: 0.034 },
];
const RESTS = { ',': 2, '/': 3, '.': 4, '!': 4, '?': 4 };

/**
 * syl (syllables.js) → { at: step of each syllable (fractions with TRIPLET), steps: whole length, tight: numbers of syllables
 * that have less time than they need }. density: syllables per beat (1 to 4), stepS: length of a step in seconds.
 */
export function flowOf(syl, { flow = 1, density = 2, stepS = 0.125 } = {}) {
  const F = FLOWS[flow] ?? FLOWS[1], grid = F.grid ?? 1, w = F.w ?? FLOWS[1].w, n = syl.length; if (!n) return { at: [], steps: 0, tight: [], late: 0 };
  const aim = Math.max(1, 4 / density / grid * (F.gap ?? 1)), far = Math.max(6, Math.ceil(aim * 3) + 4), bar = Math.round(16 / grid), K = Math.min(1600, Math.ceil(n * (aim + 1.5)) + bar + 8);
  const strong = syl.map((s) => (s.stress >= 1 ? 1 : s.stress ? 0.65 : s.weak ? 0.1 : 0.25)), L = syl.map(lengthsOf);
  const need = syl.map((s, i) => (i + 1 < n ? 0.55 * (Math.min(L[i].core, 0.09) + [...L[i].off, ...L[i + 1].on].reduce((a, b) => a + b, 0)) + 0.02 : 0));
  const place = (i, k) => 2.2 * (w[k % w.length] - strong[i]) ** 2 * (strong[i] > 0.5 ? 1.4 : 0.7);
  let cost = new Float64Array(K).fill(1e9); const from = Array.from({ length: n }, () => new Int16Array(K));
  for (let k = 0; k < Math.min(bar / 2, K); k++) cost[k] = place(0, k) + 0.9 * k;
  for (let i = 1; i < n; i++) {
    const next = new Float64Array(K).fill(1e9), rest = RESTS[syl[i - 1].punct] ?? 0, want = Math.max(1, aim * (0.8 + 0.4 * strong[i - 1]) + rest / grid);
    for (let k = 1; k < K; k++) for (let d = 1; d <= Math.min(k, far + (rest ? 8 : 0)); d++) {
      const c = cost[k - d]; if (c >= 1e8) continue;
      const short = need[i - 1] - d * grid * stepS, t = c + place(i, k) + 0.8 * ((d - want) / Math.max(1, want * 0.7)) ** 2 + (short > 0 ? 3 + 40 * short : 0) + (rest && k % (bar / 4) ? 0.25 : 0);
      if (t < next[k]) { next[k] = t; from[i][k] = k - d; }
    }
    cost = next;
  }
  let k = 0; for (let i = 0; i < K; i++) if (cost[i] < cost[k]) k = i;
  const at = Array(n); for (let i = n - 1; i >= 0; i--) { at[i] = k * grid; k = from[i][k]; }
  const last = at[n - 1] + Math.max(2, aim * grid), tight = []; for (let i = 0; i + 1 < n; i++) if ((at[i + 1] - at[i]) * stepS < need[i]) tight.push(i);
  return { at, steps: Math.ceil(last / 4) * 4, tight, late: F.late ?? 0 };
}
