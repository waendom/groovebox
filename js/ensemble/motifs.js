// Motifs: the short ideas a piece is made of. The band writes down the phrases it hears (written by the user, played
// live, or a soloist's own), knows one again when it comes back in another key, shorter or stretched, and has ways to
// go on with it: move it, turn it over, give it another end, take only its head and climb with it.
// A motif is free of key and place: on (16ths from its first note), iv (semitones from its first note), len, acc.
import { alike, contour, line } from './memory.js';
import { degrees } from './harmony.js';

const KEPT = 12;                       // motifs remembered
const FROM = { L: 3, W: 2, G: 1 };     // whose idea counts more: played live, written, made up by a musician
const near = (a, b) => { const n = Math.min(a.length, b.length); let s = 0; for (let i = 1; i < n; i++) s += Math.max(0, 1 - Math.abs(a[i] - b[i]) / 5); return n > 1 ? s / (n - 1) : 0; };
const same = (a, b) => .5 * alike(a.on, b.on) + .22 * contour(a.iv, b.iv) + .28 * near(a.iv, b.iv);
const part = (m, i, n) => ({ on: m.on.slice(i, i + n).map((x) => x - m.on[i]), iv: m.iv.slice(i, i + n).map((x) => x - m.iv[i]) });

/** How much one phrase is another, 0..1: as it is, a part of it, or twice or half as fast. */
export function kin(a, b) {
  let best = same(a, b);
  const [s, l] = a.on.length <= b.on.length ? [a, b] : [b, a];
  if (s.on.length >= 3) for (let i = 0; i + s.on.length <= l.on.length && l.on.length > s.on.length; i++) best = Math.max(best, .94 * same(s, part(l, i, s.on.length)));
  for (const f of [2, .5]) best = Math.max(best, .9 * same({ on: a.on.map((x) => x * f), iv: a.iv }, b));
  return best;
}
export const KNOWN = .74; // from here on it is the same idea

export class Motifs {
  constructor() { this.clear(); }
  clear() { this.list = []; this.until = new Map(); this.id = 0; }
  /** A phrase was heard. Returns { motif, gone: for how many bars it was not heard (0: it is new) }. bar: when, letter: in which section. */
  hear(m, { inst, src, bar, letter }) {
    let hit = null, top = KNOWN;
    for (const x of this.list) { const k = kin(m, x); if (k > top || (k === top && !hit)) { top = k; hit = x; } }
    if (hit) {
      const gone = bar - hit.last;
      hit.seen++; hit.last = bar;
      if (!hit.where.includes(letter)) hit.where.push(letter);
      // the user's own form of it is the one that counts
      if (FROM[src] > FROM[hit.src]) Object.assign(hit, { on: m.on, iv: m.iv, len: m.len, acc: m.acc, start: m.start, src, inst });
      return { motif: hit, gone };
    }
    const motif = { id: ++this.id, on: m.on, iv: m.iv, len: m.len, acc: m.acc, start: m.start, inst, src, seen: 1, first: bar, last: bar, where: [letter] };
    this.list.push(motif);
    if (this.list.length > KEPT) this.list.splice(this.list.reduce((w, x, i, l) => (this.weight(x, bar) < this.weight(l[w], bar) ? i : w), 0), 1);
    return { motif, gone: 0 };
  }
  /** How present it is now: whose it is, how often it came, how long ago. */
  weight(m, bar) { return FROM[m.src] * (1 + .5 * Math.min(4, m.seen - 1)) * .5 ** (Math.max(0, bar - m.last) / 16) * (m.on.length > 7 ? .7 : 1); }
  /** The idea everybody has in the ear. not: nobody's own (instrument); user: only the user's. */
  best(bar, { not = null, user = false } = {}) {
    let out = null, top = 0;
    for (const m of this.list) { const w = m.inst === not || (user && m.src === 'G') ? 0 : this.weight(m, bar); if (w > top) { top = w; out = m; } }
    return out;
  }
  /**
   * Reads what an instrument played from where it was read last up to `now`: [phrases that are over], each with 3 to 8
   * notes. A pause of a beat ends a phrase; one that never pauses is cut at the bar.
   */
  phrases(inst, events, now) {
    const from = this.until.get(inst) ?? -Infinity, notes = line(events).filter((x) => x.at >= from), out = [];
    let list = [];
    const close = (at) => {
      if (list.length >= 3) {
        const m = list.slice(0, 8), mean = m.reduce((a, x) => a + x.v, 0) / m.length;
        out.push({ on: m.map((x) => x.at - m[0].at), iv: m.map((x) => x.n - m[0].n), len: m.map((x) => x.len ?? 1), acc: m.map((x) => x.v - mean), start: m[0].at & 15, src: m.some((x) => x.src === 'L') ? 'L' : m.some((x) => x.src === 'W') ? 'W' : 'G', at: m[0].at });
      }
      if (list.length) this.until.set(inst, at);
      list = [];
    };
    notes.forEach((x, i) => {
      const last = list.at(-1);
      if (last && (x.at - last.at >= 5 || (list.length >= 5 && x.at >> 4 !== list[0].at >> 4) || list.length >= 8)) close(x.at);
      list.push(x);
      if (i === notes.length - 1 && now - x.at >= 4) close(x.at + 1);
    });
    return out;
  }
}

/* ---------- going on with an idea: { on, deg (steps of the scale from its first note), acc, len, start } ---------- */
/**
 * A motif in the scale that counts now, so that it can be moved and turned. n: about where it will be played. It begins
 * at the same place of the beat, early in the bar (start).
 */
export const ideaOf = (m, scale, n) => ({ on: [...m.on], deg: m.iv.map((d) => degrees(n, n + d, scale)), acc: [...m.acc], len: [...m.len], start: (m.start ?? 0) % 8 > 5 ? m.start % 4 : (m.start ?? 0) % 8 });

const pick = (x, from, to) => ({ ...x, on: x.on.slice(from, to).map((o) => o - x.on[from]), deg: x.deg.slice(from, to).map((d) => d - x.deg[from]), acc: x.acc?.slice(from, to), len: x.len?.slice(from, to) });
export const head = (x, n) => pick(x, 0, Math.max(2, n));
export const tail = (x, n) => pick(x, Math.max(0, x.on.length - Math.max(2, n)), x.on.length);
/** Its mirror: what went up goes down. */
export const inverted = (x) => ({ ...x, deg: x.deg.map((d) => -d) });
/** Twice as slow, as far as it fits; or twice as fast where nothing falls between the 16ths. */
export function stretched(x, f) {
  if (f < 1 && x.on.some((o) => (o * f) % 1)) return x;
  const n = Math.max(2, x.on.filter((o) => o * f < 16).length);
  return { ...head(x, n), on: x.on.slice(0, n).map((o) => o * f), len: x.len?.slice(0, n).map((l) => l * f) };
}
/** Another last note: the question stays open or is answered. */
export const ending = (x, d) => ({ ...x, deg: x.deg.map((y, i) => (i === x.deg.length - 1 ? y + d : y)) });
/** Its head once more behind it, a step further: the phrase goes on. */
export function longer(x, by = 1) {
  const h = head(x, Math.min(3, x.on.length)), at = Math.ceil((x.on.at(-1) + 2) / 2) * 2;
  if (at + h.on.at(-1) > 15) return x;
  return { ...x, on: [...x.on, ...h.on.map((o) => o + at)], deg: [...x.deg, ...h.deg.map((d) => d + by)], acc: [...(x.acc ?? []), ...(h.acc ?? [])], len: null };
}
/** Only its head, again and again, higher every time: this is how a line builds up. room: steps there are. */
export function climbing(x, room, way = 1) {
  const h = head(x, Math.min(3, Math.max(2, x.on.length - 1))), every = Math.max(4, Math.ceil((h.on.at(-1) + 1) / 2) * 2), on = [], deg = [], acc = [];
  for (let i = 0; i * every + h.on.at(-1) < room && i < 5; i++) h.on.forEach((o, j) => { on.push(i * every + o); deg.push(h.deg[j] + i * way); acc.push((h.acc?.[j] ?? 0) * .5 + i * .03); });
  return { ...x, on, deg, acc, len: null };
}
/** Another idea made of the same stuff, for another section: turned over, and slower or cut to its tail. */
export function contrast(x, u) {
  const y = inverted(x);
  return u < .45 && x.on.at(-1) <= 7 ? stretched(y, 2) : u < .75 && y.on.length > 3 ? longer(tail(y, 3), -1) : ending(y, 2);
}
