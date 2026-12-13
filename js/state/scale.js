// Key and scale: the song's key (PROJECT), used by the quantizer of random notes, the arpeggio's
// scale triad, the phrase tool FIT TO KEY and the Turing machine. CHROMATIC changes nothing.

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES = [
  { name: 'CHROMATIC', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { name: 'MAJOR', steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'MINOR', steps: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'DORIAN', steps: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'PHRYGIAN', steps: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'HARM MINOR', steps: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'MIXOLYDIAN', steps: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'PENTA MIN', steps: [0, 3, 5, 7, 10] },
  { name: 'PENTA MAJ', steps: [0, 2, 4, 7, 9] },
  { name: 'BLUES', steps: [0, 3, 5, 6, 7, 10] },
];

const pc = (n) => ((n % 12) + 12) % 12;

/** The key as text, like "C MINOR". */
export function keyName(key) {
  return `${NOTE_NAMES[pc(key?.root ?? 0)]} ${SCALES[key?.scale ?? 0]?.name ?? 'CHROMATIC'}`;
}

/** Is note n in the key? */
export function inKey(n, key) {
  const s = SCALES[key?.scale ?? 0]?.steps ?? SCALES[0].steps;
  return s.includes(pc(n - (key?.root ?? 0)));
}

/** The nearest note of the key (on a tie the lower one). */
export function quantize(n, key) {
  if (!key || !key.scale) return n;
  // look outwards, the lower note first, so a tie goes down
  for (let d = 0; d < 12; d++) {
    if (inKey(n - d, key)) return n - d;
    if (inKey(n + d, key)) return n + d;
  }
  return n;
}

/** Note n moved by k steps of the key (n is snapped to the key first). */
export function shiftDegrees(n, k, key) {
  const steps = SCALES[key?.scale ?? 0]?.steps ?? SCALES[0].steps;
  const root = key?.root ?? 0;
  const q = quantize(n, key);
  const rel = q - root;
  const oct = Math.floor(rel / 12);
  let idx = steps.indexOf(pc(rel)) + k;
  const len = steps.length;
  const o = oct + Math.floor(idx / len);
  idx = ((idx % len) + len) % len;
  return root + o * 12 + steps[idx];
}

/** Deterministic random numbers (mulberry32): same seed, same sequence. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
