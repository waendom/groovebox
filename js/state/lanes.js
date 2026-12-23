// LANES: a rhythm that is patched together and goes on developing, as on a modular system. Up to eight lanes, each one
// a gate for one pad of a kit (or one part of a melody): a source of steps, a cycle of its own length, a delay, a condition
// on another lane (AND, NOT ...), chance, bursts. DRIFT moves its hits a little every time the cycle comes round, and a
// pull brings them back, so a pattern goes somewhere without getting lost. FORM lets the density of all lanes rise and
// fall over some bars. Everything is worked out bar by bar from the seed: the same song plays the same way again.
import { clamp } from './notes.js';
import { roll, bell } from '../ensemble/random.js';
import { slow } from './wander.js';

export const LANES = 8, CYCLE = 32;
export const FROM = ['EUCLID', 'PLACES', 'COINS', 'DIVIDE', 'LANE'];
export const LOGIC = ['ALWAYS', 'AND', 'NOT', 'OR', 'XOR'];
/** What a lane plays on an instrument that is not a kit. */
export const ROLES = ['LINE', 'ROOT', 'THIRD', 'FIFTH', 'OCTAVE'];
export const SPANS = [2, 4, 8, 16, 32];

export const emptyLane = (pad = 0) => ({ on: 0, pad, from: 'EUCLID', hits: 4, cycle: 16, shift: 0, cha: 100, burst: 0, punch: 45, drift: 15, logic: 'ALWAYS', with: 0 });

/* Where a kind of drum is usually hit, per sixteenth of a bar (0 to 1): what PLACES and DRIFT go by. Written down from
   common practice, not measured. */
const WHERE = {
  k: [1, .05, .14, .32, .25, .08, .36, .34, .5, .12, .62, .3, .2, .16, .42, .26], s: [.04, .1, .12, .14, 1, .1, .16, .4, .1, .42, .12, .18, .98, .14, .28, .36],
  h: [.95, .3, .8, .34, .9, .3, .78, .36, .94, .3, .8, .4, .9, .34, .82, .44], o: [.05, .04, .36, .08, .1, .06, .8, .12, .1, .06, .42, .08, .12, .1, 1, .24],
  p: [1, .1, .14, .9, .12, .2, .88, .1, .16, .12, .86, .14, .8, .12, .22, .1], c: [.34, .38, .72, .56, .3, .42, .82, .5, .36, .46, .7, .62, .32, .5, .86, .66],
  r: [1, .12, .5, .3, .9, .14, .5, .6, .96, .12, .5, .3, .9, .14, .52, .62], t: [.12, .06, .12, .14, .18, .1, .14, .24, .22, .22, .32, .38, .52, .58, .72, .82],
  g: [.1, .34, .3, .5, .08, .4, .36, .8, .2, .86, .4, .5, .08, .4, .5, .78], x: [1, .02, .04, .05, .06, .02, .05, .04, .3, .02, .06, .04, .05, .02, .1, .04],
  m: [1, .12, .34, .55, .46, .16, .64, .38, .56, .2, .52, .44, .46, .22, .68, .32],
};
/** Euclidean rhythm, as in rhythm.js (which imports this file). */
const even = (k, n) => { const on = Array(n).fill(false); for (let j = 0; j < k; j++) on[Math.floor((j * n) / k)] = true; return on; };
const place = (part, at) => (WHERE[part] ?? WHERE.c)[((at % 16) + 16) % 16];

export function sanitizeLane(l, i = 0) {
  const x = { ...emptyLane(i), ...(l && typeof l === 'object' ? l : {}) };
  x.on = x.on ? 1 : 0;
  if (!FROM.includes(x.from)) x.from = 'EUCLID';
  if (!LOGIC.includes(x.logic)) x.logic = 'ALWAYS';
  const int = (k, lo, hi) => { x[k] = clamp(Number.isFinite(x[k]) ? Math.round(x[k]) : emptyLane()[k], lo, hi); };
  int('pad', 0, 15); int('cycle', 1, CYCLE); int('hits', 0, x.cycle); int('shift', 0, CYCLE - 1); int('with', 0, LANES - 1);
  for (const k of ['cha', 'burst', 'punch', 'drift']) int(k, 0, 100);
  if (x.with === i) x.with = i ? 0 : 1;
  return Object.fromEntries(Object.keys(emptyLane()).map((k) => [k, x[k]]));
}
/** The lanes of a machine, whole; more than there are pads for is cut. */
export function sanitizeLanes(m) {
  if (m.lanes === undefined) { for (const k of ['form', 'span', 'held', 'dice']) delete m[k]; return; }
  m.lanes = Array.from({ length: LANES }, (_, i) => sanitizeLane(m.lanes?.[i], i));
  m.form = clamp(Number.isFinite(m.form) ? Math.round(m.form) : 30, 0, 100);
  if (!SPANS.includes(m.span)) m.span = 8;
  m.dice = clamp(Number.isFinite(m.dice) ? m.dice | 0 : 0, 0, 9999);
  if (!(Array.isArray(m.held) && m.held.length === LANES && m.held.every((h) => h === null || (Array.isArray(h) && h.length <= CYCLE && h.every((v) => Number.isFinite(v)))))) delete m.held;
}

/** A first patch for a kit: its own drums in the roles they are made for. parts: ensemble/drums.js kitParts. */
export function lanesForKit(parts) {
  const at = (p, k = 0) => parts[p]?.[Math.min(k, parts[p].length - 1)], out = [];
  const add = (pad, x) => { if (pad !== undefined && out.length < LANES) out.push({ ...emptyLane(pad), on: 1, ...x }); return out.length - 1; };
  const kick = add(at('k'), { from: 'PLACES', hits: 4, drift: 22, punch: 40 });
  const snare = add(at('s'), { from: 'PLACES', hits: 2, drift: 6, punch: 30 });
  const hat = add(at('h') ?? at('r'), { from: 'PLACES', hits: 9, drift: 16, punch: 65, burst: 6 });
  if (at('o') !== undefined) add(at('o'), { from: 'COINS', hits: 1, drift: 40, logic: 'NOT', with: snare });
  add(at('g') ?? at('p'), { from: 'COINS', hits: 4, cycle: 14, drift: 30, punch: 55, logic: 'NOT', with: snare });
  add(at('c'), { from: 'EUCLID', hits: 5, cycle: 13, drift: 12, punch: 60 });
  add(at('p') ?? at('c', 1), { from: 'LANE', hits: 1, shift: 3, cha: 55, with: kick, punch: 30 });
  add(at('t', 1) ?? at('c', 2), { from: 'PLACES', hits: 2, cycle: 32, drift: 35, cha: 60, burst: 20 });
  while (out.length < LANES) out.push(emptyLane(out.length));
  void hat;
  return out.map((l, i) => sanitizeLane(l, i));
}
/** A first patch for a melody: the machine's line, and an octave that falls into its gaps. */
export const lanesForLine = () => Array.from({ length: LANES }, (_, i) => sanitizeLane(i === 0 ? { ...emptyLane(0), on: 1, from: 'PLACES', hits: 6, drift: 20, punch: 40 } : i === 1 ? { ...emptyLane(4), on: 1, from: 'COINS', hits: 2, cycle: 12, drift: 35, logic: 'NOT', with: 0, cha: 70 } : emptyLane(0), i));

const RING = 128; // steps a lane remembers (32 steps of delay, four echoes)
/**
 * One playing of a machine's lanes. bar(b) gives the sixteen steps of bar b, each a list of hits { lane, pad, v,
 * rep, up, pr, moved (it was not in the pattern the lane started from) }.
 * Bars come one after another; a jump back starts over. ctx: { seed, inst, part(pad): the kind of drum a pad is }.
 */
export class LaneRun {
  constructor(ctx) { this.ctx = ctx; this.reset(); }
  reset() { this.at = -1; this.key = ''; this.before = this.fresh(); this.now = null; this.out = null; }
  fresh() { return { cells: Array(LANES).fill(null), base: Array(LANES).fill(''), home: Array(LANES).fill(null), c: new Int32Array(LANES).fill(-1), ring: Array.from({ length: LANES }, () => new Uint8Array(RING)) }; }
  copy(s) { return { cells: s.cells.map((x) => (x ? Float32Array.from(x) : null)), base: [...s.base], home: [...s.home], c: Int32Array.from(s.c), ring: s.ring.map((x) => Uint8Array.from(x)) }; }

  bar(m, b) {
    this.dice = m.dice ?? 0;
    const key = JSON.stringify([m.lanes, m.form, m.span, m.held ?? 0, this.dice]);
    if (b === this.at && key === this.key) return this.out;
    if (b < this.at || b > this.at + 64) this.reset();
    // a knob was turned in this bar: the bar once more from its start, with the new setting
    if (b === this.at) { this.now = this.copy(this.before); this.at--; }
    while (this.at < b) { this.at++; this.before = this.now ?? this.fresh(); this.now = this.copy(this.before); this.out = this.play(m, this.at, this.now); }
    this.key = key;
    return this.out;
  }
  /** The song's seed, and how often NEW was thrown. */
  seed(m = this) { return (this.ctx.seed ?? 1) + (m.dice ?? 0) * 7919; }
  hits(m, abs) { return this.bar(m, abs >> 4)[abs & 15]; }

  /* ---------- the places a lane may hit, from its source: [0 to 1] per step of the cycle, 0 nothing ---------- */
  source(l, i) {
    const { inst } = this.ctx, seed = this.seed(), n = l.cycle, part = this.ctx.part(l.pad), out = new Float32Array(n);
    if (l.from === 'EUCLID') even(l.hits, n).forEach((on, k) => { if (on) out[k] = k ? 0.45 + 0.3 * place(part, k) : 1; });
    else if (l.from === 'DIVIDE') { if (l.hits) for (let k = 0; k < n; k += l.hits) out[k] = k ? 0.55 + 0.25 * place(part, k) : 1; }
    else if (l.from === 'COINS') { for (let k = 0; k < n; k++) if (roll(seed, inst, i, 'coin', k) * n < l.hits) out[k] = 0.35 + 0.6 * roll(seed, inst, i, 'loud', k); }
    else if (l.from === 'PLACES') {
      const w = Array.from({ length: n }, (_, k) => [k, place(part, k) * (0.88 + 0.24 * roll(seed, inst, i, 'place', k)) * (k >= 16 ? 0.97 : 1)]).sort((a, b) => b[1] - a[1]);
      w.slice(0, l.hits).forEach(([k, v]) => { out[k] = clamp(0.3 + 0.7 * v, 0.3, 1); });
    }
    return out;
  }
  /** The cycle comes round again: some of its hits move, and some find their way home. */
  drift(l, i, cells, home, c) {
    const { inst } = this.ctx, seed = this.seed(), n = l.cycle, d = l.drift / 100;
    if (!d || n < 2) return;
    const part = this.ctx.part(l.pad), R = (k, what) => roll(seed, inst, i, 'drift', c, k, what), want = Math.max(1, home.reduce((a, v) => a + (v > 0), 0));
    const amount = d ** 1.4 * Math.max(1.2, want * 0.9), times = Math.floor(amount) + (R(99, 'more') < amount % 1 ? 1 : 0);
    for (let k = 0; k < times; k++) {
      const on = [], off = [];
      let away = 0;
      for (let s = 0; s < n; s++) { (cells[s] > 0 ? on : off).push(s); if ((cells[s] > 0) !== (home[s] > 0)) away++; }
      // the farther it has gone, the stronger it is pulled back; at DRIFT 100 nothing pulls
      const pull = (1 - d) * clamp(away / Math.max(2, want * 1.2 * (0.35 + d)), 0, 1), u = R(k, 'what');
      if (away && u < pull) {
        const lost = []; for (let s = 0; s < n; s++) if ((cells[s] > 0) !== (home[s] > 0)) lost.push(s);
        const s = lost[Math.floor(R(k, 'home') * lost.length)];
        cells[s] = home[s];
        continue;
      }
      const v = (u - pull) / Math.max(1e-6, 1 - pull);
      if (v < 0.5 && on.length && off.length) { // a hit goes to a free step beside it
        const s = on[Math.floor(R(k, 'who') * on.length)], by = (R(k, 'far') < 0.75 ? 1 : 2) * (R(k, 'way') < 0.5 ? -1 : 1), to = (s + by + n) % n;
        if (!cells[to]) { cells[to] = cells[s] * (0.8 + 0.2 * R(k, 'soft')); cells[s] = 0; }
      } else if (v < 0.76 && off.length && on.length < want + 1 + Math.floor(d * 3)) { // one more, where such a drum likes to be hit
        let best = off[0], top = -1;
        for (const s of off) { const x = place(part, s) + 0.7 * roll(seed, inst, i, 'add', c, k, s); if (x > top) { top = x; best = s; } }
        cells[best] = 0.3 + 0.4 * R(k, 'loud');
      } else if (on.length > Math.max(1, want - 1 - Math.floor(d * 3))) { // one less: a quiet one goes first
        let best = on[0], top = -1;
        for (const s of on) { const x = 1 - cells[s] + 0.6 * roll(seed, inst, i, 'drop', c, k, s); if (x > top) { top = x; best = s; } }
        cells[best] = 0;
      } else if (on.length) { const s = on[Math.floor(R(k, 'who') * on.length)]; cells[s] = clamp(cells[s] + 0.5 * bell(seed, inst, i, c, k), 0.25, 1); }
    }
  }

  play(m, bar, st) {
    const { inst } = this.ctx, seed = this.seed(m), out = Array.from({ length: 16 }, () => []), depth = m.form / 100, held = m.held;
    const gate = new Float32Array(LANES);
    for (let q = 0; q < 16; q++) {
      const abs = bar * 16 + q, moved = new Uint8Array(LANES);
      for (let i = 0; i < LANES; i++) {
        const l = m.lanes[i];
        gate[i] = 0;
        if (!l.on) { st.ring[i][abs % RING] = 0; continue; }
        const n = l.cycle, x = abs - (l.from === 'LANE' ? 0 : l.shift), pos = ((x % n) + n) % n, c = Math.floor(x / n);
        let v = 0;
        if (l.from === 'LANE') { // so many steps after the other lane, once or more, each time softer
          for (let e = 1; e <= Math.max(1, Math.min(4, l.hits)); e++) { const back = Math.max(1, l.shift) * e; if (back < RING && abs >= back && st.ring[l.with][(abs - back) % RING]) { v = 0.85 * 0.72 ** (e - 1); break; } }
        } else if (held?.[i]) v = held[i][pos % held[i].length] ?? 0;
        else {
          const id = `${l.from}:${l.hits}:${n}:${l.pad}:${this.dice}`;
          if (st.base[i] !== id) { st.base[i] = id; st.home[i] = this.source(l, i); st.cells[i] = Float32Array.from(st.home[i]); st.c[i] = Math.max(st.c[i], c); }
          if (c > st.c[i]) { st.c[i] = c; this.drift(l, i, st.cells[i], st.home[i], c); }
          v = st.cells[i][pos];
          moved[i] = v > 0 && !st.home[i][pos] ? 1 : 0;
        }
        // FORM: the quiet hits of a lane go first when it thins out, some come in between when it fills up
        if (depth && !held) {
          const lift = depth * (i === 0 ? 0.45 : 1) * slow(bar + q / 16, m.span / 2, seed, inst, 'form', i);
          if (v > 0 && lift < 0 && 1 - v > 1 + lift * 1.25) v = 0;
          else if (!v && lift > 0.25 && l.from !== 'LANE' && roll(seed, inst, i, 'fill', abs) < (lift - 0.25) * 0.5 * place(this.ctx.part(l.pad), pos)) { v = 0.32; moved[i] = 1; }
        }
        // chance: held patterns throw the same dice every time round
        if (v > 0 && l.cha < 100 && roll(seed, inst, i, 'cha', held ? pos : abs) * 100 >= l.cha) v = 0;
        gate[i] = v;
        st.ring[i][abs % RING] = v > 0 ? 1 : 0;
      }
      for (let i = 0; i < LANES; i++) {
        const l = m.lanes[i];
        if (!l.on) continue;
        let v = gate[i];
        if (l.from !== 'LANE' && l.logic !== 'ALWAYS') {
          const w = gate[l.with];
          if (l.logic === 'AND') v = v && w ? v : 0;
          else if (l.logic === 'NOT') v = w ? 0 : v;
          else if (l.logic === 'OR') v = v || w * 0.9;
          else v = !v === !w ? 0 : v || w * 0.9;
        }
        if (!v) continue;
        const dice = held ? (((abs - l.shift) % l.cycle) + l.cycle) % l.cycle : abs, p = l.punch / 100, hand = bell(seed, inst, i, 'hand', dice);
        const hit = { lane: i, pad: l.pad, pr: v, v: clamp(Math.round(92 + (v - 0.6) * 2 * p * 62 + hand * (3 + 9 * p)), 18, 127), moved: moved[i] };
        const u = roll(seed, inst, i, 'burst', dice) * 100;
        if (u < l.burst) { hit.rep = u < l.burst * 0.55 ? 2 : u < l.burst * 0.85 ? 3 : 4; hit.up = roll(seed, inst, i, 'up', dice) < 0.45 ? 1 : 0; }
        out[q].push(hit);
      }
    }
    return out;
  }
  /** The patterns as they are now, to be held (HOLD): per lane its hits, null for lanes that follow another. */
  hold(m) { return m.lanes.map((l, i) => (l.from === 'LANE' || !l.on ? null : Array.from(this.now?.cells[i] ?? this.source(l, i), (v) => Math.round(v * 100) / 100))); }
}
/** A pattern as text, for the tests and the info line: X loud, x, . nothing. */
export const barLine = (bar, lane) => bar.map((h) => { const x = h.find((y) => y.lane === lane); return !x ? '.' : x.pr > 0.8 ? 'X' : 'x'; }).join('');
