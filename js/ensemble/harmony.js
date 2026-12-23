// What the band plays its notes from. Chords belong to song rows: p.band.chords[row] = { len (bars),
// list: [{ at (in 16ths from the start of the row), r (root 0-11), n (name of chords.js) }] }. A row
// without chords goes on with those of the nearest row above it in the same block. Without any chords the
// song's key counts, and without a key the notes the user wrote.
import { CHORDS } from '../state/chords.js';
import { SCALES, NOTE_NAMES } from '../state/scale.js';

export const CHORD_NAMES = CHORDS.map(([n]) => n).filter((n) => n !== 'ONE');
const SHAPE = new Map(CHORDS);
export const mod12 = (n) => ((n % 12) + 12) % 12;
const SCALE = (name) => SCALES.find((s) => s.name === name).steps;
/** The scale that goes with a chord when the song's key does not hold it. */
const FITS = {
  '5TH': SCALE('PENTA MIN'), MAJ: SCALE('MAJOR'), MIN: SCALE('DORIAN'), SUS2: SCALE('MIXOLYDIAN'), SUS4: SCALE('MIXOLYDIAN'),
  DIM: [0, 2, 3, 5, 6, 8, 9, 11], '6TH': SCALE('MAJOR'), MAJ7: SCALE('MAJOR'), MIN7: SCALE('DORIAN'), DOM7: SCALE('MIXOLYDIAN'),
  M7B5: [0, 1, 3, 5, 6, 8, 10], ADD9: SCALE('MAJOR'), MAJ9: SCALE('MAJOR'), MIN9: SCALE('DORIAN'),
};
export const chordLabel = (c) => (c ? `${NOTE_NAMES[c.r]} ${c.n}` : '---');

/**
 * A chord as the musicians use it: { root, name, tones (pitch classes, root first), scale (pitch classes),
 * third, fifth, seventh (or null), given (true: the user's chord) }.
 */
export function chordOn(r, name, key = null, given = true) {
  const shape = SHAPE.get(name) ?? SHAPE.get('5TH');
  const tones = [...new Set(shape.map((o) => mod12(r + o)))];
  const has = (...os) => { const o = shape.map((x) => x % 12).find((x) => os.includes(x)); return o === undefined ? null : mod12(r + o); };
  // the song's key where it holds the chord, else the scale that belongs to the chord
  const song = key?.scale ? SCALES[key.scale].steps.map((s) => mod12(s + key.root)) : null;
  const scale = song && tones.every((t) => song.includes(t)) ? song : (FITS[name] ?? FITS.MAJ).map((s) => mod12(r + s));
  return { root: mod12(r), name, tones, scale, third: has(3, 4), fifth: has(7, 6), seventh: has(10, 11, 9), given };
}

/** The song row whose chords count at `row` (the row itself or the nearest above it in its block), or null. */
export function chordRow(p, row) {
  const chords = p.band?.chords ?? {};
  for (let r = row; r >= 0; r--) {
    if (chords[r]?.list?.length) return r;
    if (r !== row && !(p.song[r] ?? []).some((c) => c !== null)) return null;
  }
  return null;
}
const rowBars = (p, row) => Math.max(1, ...(p.song[row] ?? []).map((c) => {
  let last = 0;
  if (c !== null && c !== undefined) p.chains[c]?.forEach((x, i) => { if (x.p !== null) last = i + 1; });
  return last;
}));

/** Chords as one line over the bars of their row: [{ at, r, n }] in order, and the length in 16ths. */
export function progression(p, row) {
  const c = p.band?.chords?.[row];
  if (!c?.list?.length) return null;
  const len = Math.max(1, c.len ?? 4) * 16;
  const list = c.list.filter((x) => x.at < len).sort((a, b) => a.at - b.at);
  return list.length ? { len, list } : null;
}

/**
 * The chord at a place of the song: row, bar (inside the row, counted on) and step; and the next change:
 * { now, next, left (16ths until it) }. next is the chord that follows, left Infinity without a change.
 */
export function chordsAt(p, row, bar, step) {
  const from = chordRow(p, row);
  const prog = from === null ? null : progression(p, from);
  if (!prog) return null;
  let bars = bar;
  for (let r = from; r < row; r++) bars += rowBars(p, r);
  const at = (((bars * 16 + step) % prog.len) + prog.len) % prog.len;
  const { list, len } = prog;
  let i = -1;
  for (let k = 0; k < list.length; k++) if (list[k].at <= at) i = k;
  const now = i < 0 ? list.at(-1) : list[i];
  const nextIn = list[(i + 1) % list.length];
  const next = i + 1 < list.length ? nextIn.at - at : len - at + list[0].at;
  const same = nextIn.r === now.r && nextIn.n === now.n;
  return { now, next: nextIn, left: same && list.length === 1 ? Infinity : next };
}

/**
 * Without chords: the song's key as a resting chord, or what the user's notes say (pcs: weight per pitch
 * class of the written and played notes, low: the pitch class of the lowest ones).
 */
export function restingChord(key, pcs = null, low = null) {
  if (key?.scale) {
    const steps = SCALES[key.scale].steps;
    const minor = steps.includes(3) && !steps.includes(4);
    const seventh = steps.includes(10) ? 10 : steps.includes(11) ? 11 : null;
    const name = minor ? (seventh === 10 ? 'MIN7' : 'MIN') : seventh === 10 ? 'DOM7' : seventh === 11 ? 'MAJ7' : 'MAJ';
    return chordOn(key.root, name, key, false);
  }
  const sum = pcs ? pcs.reduce((a, b) => a + b, 0) : 0;
  if (!sum) return chordOn(0, 'MIN7', null, false);
  // the user's own notes: the root is the low note that carries most, the third decides the kind
  const score = (r) => pcs[r] + 0.6 * pcs[mod12(r + 7)] + 0.3 * Math.max(pcs[mod12(r + 3)], pcs[mod12(r + 4)]) + (r === low ? sum * 0.5 : 0);
  let root = 0;
  for (let r = 1; r < 12; r++) if (score(r) > score(root) + 1e-9) root = r;
  const min = pcs[mod12(root + 3)], maj = pcs[mod12(root + 4)];
  const c = chordOn(root, min === maj ? '5TH' : min > maj ? 'MIN' : 'MAJ', null, false);
  // the scale is the material itself where it has enough notes to play with
  const own = pcs.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  if (own.length >= 5) c.scale = [...new Set([...own, ...c.tones])].sort((a, b) => a - b);
  return c;
}

/* ---------- notes of a chord ---------- */
/** The note of pitch class pc nearest to n. */
export function nearest(pc, n) {
  const d = mod12(pc - n);
  return d > 6 ? n + d - 12 : n + d;
}
/** The note nearest to n whose pitch class is in pcs (the lower one on a tie). */
export function snap(n, pcs) {
  for (let d = 0; d < 12; d++) {
    if (pcs.includes(mod12(n - d))) return n - d;
    if (pcs.includes(mod12(n + d))) return n + d;
  }
  return n;
}
/** n moved k notes of the scale up or down (n is snapped to it first). */
export function walk(n, k, scale) {
  let x = snap(n, scale);
  for (let left = Math.abs(k); left > 0;) { x += Math.sign(k); if (scale.includes(mod12(x))) left--; }
  return x;
}
/** How many notes of the scale lie between two notes (signed). */
export function degrees(from, to, scale) {
  const a = snap(from, scale), b = snap(to, scale);
  let k = 0;
  for (let x = a; x !== b;) { x += Math.sign(b - a); if (scale.includes(mod12(x))) k += Math.sign(b - a); }
  return k;
}
