// Choosing between a few candidates. Every musician scores them (profile, place, chord, what the others
// do), adds a small push of chance that always is the same for the same question, and takes the best.
import { nudge } from './random.js';

export const logit = (p) => Math.log(p / (1 - p));
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, t) => a + (b - a) * t;
const ALL = Array.from({ length: 16 }, (_, i) => i);

/**
 * A rhythm for one beat: which of its four 16ths are played, 16 candidates from a full rest to all four.
 * base: how much the player wants each step (log odds); rel: what the relations add per step; shut: steps
 * that are not free (bits); bonus(mask): anything about the whole figure. Returns { mask, why }: why is
 * true when the relations changed the choice.
 */
export function figure(c, name, base, rel = null, { shut = 0, bonus = null, T = c.T, masks = ALL } = {}) {
  let best = 0, top = -Infinity, plain = 0, plainTop = -Infinity;
  const less = c.sparse ?? 0, push = c.push ?? null; // (push: what COMPLEXITY gives the offbeats, jam.js)
  for (const mask of masks) {
    if (mask & shut) continue;
    let s = T * nudge(c.noise(name, mask)) + (bonus ? bonus(mask) : 0), r = 0;
    for (let k = 0; k < 4; k++) if (mask >> k & 1) { s += base[k] - less; if (push) s += push[k]; if (rel) r += rel[k]; }
    if (s > plainTop) { plainTop = s; plain = mask; }
    if (s + r > top) { top = s + r; best = mask; }
  }
  return { mask: best, changed: best !== plain, plain };
}

/** The best of a list by score(x); the push is asked for with key(x), a small number that names x. */
export function best(c, name, list, score, key, T = c.T) {
  let win = null, top = -Infinity;
  for (const x of list) {
    const s = score(x) + T * nudge(c.noise(name, key(x)));
    if (s > top) { top = s; win = x; }
  }
  return win;
}
export const bits = (mask) => [0, 1, 2, 3].filter((k) => mask >> k & 1);
