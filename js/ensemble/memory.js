// What the band has heard: the notes that really sounded, by musical position. Bounded: BARS bars are kept.
// An event: { at (16ths since the start), off (1/96 of a step), tr, inst, part (kit: k s h c), n, v (0..1),
// len (steps), src: 'W' written, 'G' by a musician, 'L' live }.
export const BARS = 8;

export class Memory {
  constructor() { this.bars = new Map(); }
  clear() { this.bars.clear(); }
  add(x) {
    const b = Math.floor(x.at / 16);
    let list = this.bars.get(b);
    if (!list) {
      this.bars.set(b, list = []);
      for (const k of this.bars.keys()) if (k < b - BARS) this.bars.delete(k);
    }
    if (list.length < 512) list.push(x);
  }
  /** Events from `from` up to before `to` (16ths), in order, that `test` lets through. */
  between(from, to, test = null) {
    const out = [];
    for (let b = Math.floor(from / 16); b <= Math.floor((to - 1) / 16); b++) {
      for (const x of this.bars.get(b) ?? []) if (x.at >= from && x.at < to && (!test || test(x))) out.push(x);
    }
    return out.sort((a, b) => a.at - b.at || a.off - b.off || a.n - b.n);
  }
  get size() { let n = 0; for (const l of this.bars.values()) n += l.length; return n; }
}

/** One onset per step: the highest note leads, the loudest hit counts (for lines and rhythms). */
export function line(events) {
  const out = [];
  for (const x of events) {
    const last = out.at(-1);
    if (last && last.at === x.at) { if (x.n > last.n) Object.assign(last, { n: x.n, len: x.len, off: x.off }); last.v = Math.max(last.v, x.v); }
    else out.push({ ...x });
  }
  return out;
}

/**
 * A motif: what makes a phrase recognisable, free of its key and place. on: onsets from its first one, iv:
 * semitones from its first note, len: gates in steps, acc: accents (loudness against its mean). at: where
 * it began, end: where it was over. null without at least `min` notes.
 */
export function motifOf(events, { min = 2, max = 8, gap = 4 } = {}) {
  const notes = line(events);
  if (notes.length < min) return null;
  // the last phrase: back from the last note as long as no pause of `gap` steps comes between
  let from = notes.length - 1;
  while (from > 0 && notes[from].at - notes[from - 1].at < gap + 1 && notes.length - from < max) from--;
  const m = notes.slice(from);
  if (m.length < min) return null;
  const mean = m.reduce((a, x) => a + x.v, 0) / m.length;
  return {
    on: m.map((x) => x.at - m[0].at), iv: m.map((x) => x.n - m[0].n), len: m.map((x) => x.len ?? 1), acc: m.map((x) => x.v - mean),
    n0: m[0].n, at: m[0].at, end: m.at(-1).at + Math.max(1, Math.min(4, m.at(-1).len ?? 1)), v: mean, kit: m[0].part != null,
  };
}

/** How alike two rhythms are, 0..1: shared onsets against all, best of small shifts (up to `shift` steps). */
export function alike(a, b, shift = 0) {
  if (!a?.length || !b?.length) return 0;
  let best = 0;
  for (let s = -shift; s <= shift; s++) {
    const set = new Set(b.map((x) => x + s));
    const both = a.filter((x) => set.has(x)).length;
    best = Math.max(best, both / (a.length + b.length - both));
  }
  return best;
}
/** How alike two contours are, 0..1: equal directions between neighbouring notes. */
export function contour(a, b) {
  const n = Math.min(a.length, b.length) - 1;
  if (n < 1) return 0;
  let same = 0;
  for (let i = 0; i < n; i++) if (Math.sign(a[i + 1] - a[i]) === Math.sign(b[i + 1] - b[i])) same++;
  return same / n;
}

/* ---------- a player's own figures (DEEP): what it played at this place of the figure when it was new ---------- */
/** { mask (which 16ths), notes: [{ k, d (semitones from the chord's root) }], times } or null. */
export function recall(c, name) { const f = c.S.figs?.get(name + c.fig); return f && f.ver === c.ver ? f : null; }
/** How firmly a player stays with its figure: SURPRISE at 0 holds everybody to it, more or fewer notes (DENSITY, SPACE) loosen it. */
export const firm = (c) => (1 + (c.J.u < 0 ? -1.2 : -.35) * c.J.u) * (1 - .8 * Math.max(Math.abs(c.J.d), Math.abs(c.J.s)));
export function keep(c, name, f) { (c.S.figs ??= new Map()).set(name + c.fig, { ver: c.ver, times: 1, ...f }); }
