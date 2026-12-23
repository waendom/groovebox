// Chance for the musicians. There is no running generator here: every question has its own number, made
// from the seed and from what is asked (which musician, what for, where in the form). So a new player, a
// repaint or a render of one track never moves anybody else's choices, and the song's own random numbers
// (CHA, RND, the older Turing machines) are never touched.

const codes = new Map();
/** A word as a number (FNV-1a), remembered. */
export function code(word) {
  let h = codes.get(word);
  if (h === undefined) {
    h = 0x811c9dc5;
    for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 0x01000193);
    codes.set(word, h | 0);
  }
  return h;
}

/** 0 <= x < 1, always the same for the same keys (numbers or words). */
export function roll(...keys) {
  let h = 0x2f6e2b1;
  for (const key of keys) {
    let k = typeof key === 'string' ? code(key) : key | 0;
    k = Math.imul(k, 0xcc9e2d51);
    k = (k << 15) | (k >>> 17);
    h ^= Math.imul(k, 0x1b873593);
    h = (h << 13) | (h >>> 19);
    h = (Math.imul(h, 5) + 0xe6546b64) | 0;
  }
  h ^= keys.length;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A small push for a candidate: the best score plus this picks like a draw weighted by the scores. */
export const nudge = (u) => -Math.log(-Math.log(Math.min(1 - 1e-9, Math.max(1e-9, u))));
/** About -1..1, near 0 most of the time (three throws added). */
export const bell = (...keys) => (roll(...keys, 1) + roll(...keys, 2) + roll(...keys, 3)) / 1.5 - 1;

export const PLAY_MODES = ['REPEAT', 'EVOLVE', 'FREE JAM'];
/**
 * Which version of a decision counts in this pass through the form. REPEAT: always the first. EVOLVE: a
 * decision stays until a pass changes it (chance `rate` per pass), then the new one stays. FREE JAM: every
 * pass its own. keys name the decision.
 */
export function version(mode, pass, rate, ...keys) {
  if (mode === 'REPEAT' || pass <= 0) return 0;
  if (mode === 'FREE JAM') return pass;
  for (let j = pass; j > Math.max(0, pass - 48); j--) if (roll(...keys, 'turn', j) < rate) return j;
  return 0;
}
