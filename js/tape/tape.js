// The tape: what the song has just played, bar by bar, whether REC was on or not. The player writes every step it plays on
// it, with everything decided (chance, musicians, machines), main.js the keys that were played, watch.js every knob that
// was turned. TAKE reads its last two bars, JAM HISTORY all of them (js/screens/history.js), a MOMENT and a PERFORMANCE are
// pieces of it that stay. Nothing here plays, draws or decides anything.
//
// Time on the tape is counted in steps: bar number x 16 + step, with the part of the step behind the point. Bar numbers go on
// from start to start of the song and are never used twice, so a repeated row or loop stands there as often as it was heard.
//   bar    { no, run (the PLAY it belongs to), bar (its number in that run), bpm, row, crow, mode, full, from (first step), len (steps played),
//            tracks[tr], state } + pass, round ... of the band's form
//   track  { p, cid, crow, page, t, live, loud, ph (the phrase as text), mo (its old knob lanes), steps[16], insts }
//   step   { st, transpose, fired: { n, vel } or { skip }, gen, ps, inst }: what take.js makes phrases of
//   move   { id, tr, key, inst, src, of, max, from, start, end, pts: [at, value, at, value ...] } one touch of one knob, whole however
//            many bars it took; src: HAND, or MACRO for a knob that went along with one (of: its key, 'mac.0')
//   event  { at, tr, inst, key, from, to, src }                           a switch: mute, solo, an effect on or off, another type
//   note   { at, tr, inst, n, v, len (steps, null while held) }         a key or pad played by hand and not recorded
//   state  every sound, effect, level and musician as text; a text that did not change is the same one
import { NOTE_OFF } from '../state/notes.js';

export const LENGTHS = [16, 32, 64, 128]; // bars JAM HISTORY can hold
export const HOLD = 0.045;                // s: a hand that rests longer than this holds the value until it moves on
const TICK = 1 / 96, round = (x) => Math.round(x * 1e4) / 1e4;

/** Texts of objects that rarely change: the same object asked again is not written again until it was touched, or anything may have changed (all). */
export class Texts {
  constructor() { this.rev = 1; this.all = 1; this.touched = new Map(); this.last = new Map(); }
  change() { this.all = ++this.rev; }
  touch(key) { this.touched.set(key, ++this.rev); }
  of(key, obj) {
    const x = this.last.get(key);
    if (x && x.obj === obj && x.rev >= this.all && x.rev >= (this.touched.get(key) ?? 0)) return x.text;
    const text = JSON.stringify(obj) ?? 'null';
    if (x?.text === text) { x.rev = this.rev; x.obj = obj; return x.text; }
    this.last.set(key, { rev: this.rev, obj, text });
    return text;
  }
}

const sameList = (a, b, f) => a === b || (!a?.length && !b?.length) || (a?.length === b?.length && a.every((x, i) => f(x, b[i])));
const sameFx = (a, b) => a === b || (!!a && !!b && a.c === b.c && a.a === b.a);
const sameNote = (a, b) => a.n === b.n && a.v === b.v && a.len === b.len && a.rep === b.rep && a.up === b.up;
const sameLock = (a, b) => a.key === b.key && a.value === b.value && a.mode === b.mode && sameList(a.sub, b.sub, (x, y) => x === y);
const same = (a, b) => a.n === b.n && a.v === b.v && a.i === b.i && a.len === b.len && a.micro === b.micro && a.rep === b.rep && a.up === b.up
  && sameList(a.fx, b.fx, sameFx) && sameList(a.notes, b.notes, sameNote) && sameList(a.locks, b.locks, sameLock);
const copy = (st) => ({ ...st, fx: st.fx.map((f) => (f ? { ...f } : null)), ...(st.notes ? { notes: st.notes.map((x) => ({ ...x })) } : {}), ...(st.locks ? { locks: st.locks.map((x) => ({ ...x })) } : {}) });
const blank = (st) => st.n === null && st.v === null && st.i === null && !st.fx.some(Boolean) && !st.locks?.length;

/** What a state is made of: [name, part of the song]. Instruments are kept one by one. */
const PARTS = ['tracks', 'master', 'groups', 'morphs', 'band', 'machines', 'turing', 'key', 'bpm', 'swing', 'grooves', 'seed'];

export class Tape {
  constructor() {
    this.on = false;   // JAM HISTORY: knobs, states and more than the bars TAKE needs
    this.length = 64;  // bars it keeps then
    this.motion = true; // knob moves as well
    this.held = new Set(); // { from }: whoever needs everything from a bar on (a PERFORMANCE that is being recorded)
    this.no = 0; this.run = 0;
    this.clear();
  }
  clear() {
    this.bars = []; this.moves = []; this.events = []; this.notes = [];
    this.cur = null; // the bar that is played now
    this.texts = new Texts();
    this.seen = new WeakMap();
    this.lastState = null;
    this.moveId = 0;
    this.base = this.no; // the number of the running song's bar 0
  }
  /** Something in the song may have changed: texts are written anew when they are needed next. keys: only these (names in stateOf). */
  changed(keys = null) { if (keys) for (const k of keys) this.texts.touch(k); else this.texts.change(); }

  get now() { return this.bars.at(-1) ?? null; }
  /** The last n bars of the run that plays or played last. */
  latest(n) { const r = this.run; return this.bars.slice(-n).filter((b) => b.run === r); }

  /* ---------- the player ---------- */
  begin() { this.close(); this.run++; this.base = this.no; }
  close() { if (this.cur) this.cur.len = this.cur.last + 1; this.cur = null; }
  /** Before the first track of a step. */
  tick(pl) {
    const bar = pl.stepIndex >> 4, step = pl.stepIndex & 15;
    let b = this.cur;
    if (!b || b.bar !== bar) {
      if (b) { b.full = b.bar === bar - 1 && b.from === 0; b.len = 16; }
      b = this.cur = { no: this.base + bar, run: this.run, bar, from: step, pass: 0, pos: 0, round: 0, row: pl.pos.row, crow: pl.pos.crow, mode: pl.mode.mode, bpm: pl.p.bpm, full: false, last: step, len: null, tracks: Array(16).fill(null), state: null };
      this.no = b.no + 1;
      this.bars.push(b);
      this.trim();
    }
    b.last = step;
    return b;
  }
  /** One step of one track, after it was triggered. loud: heard at all (mute, solo). */
  step(pl, tr, { ps, at, st, transpose, gen, fired, inst, loud }) {
    const b = this.cur, step = pl.stepIndex & 15;
    if (!b) return;
    const t = b.tracks[tr] ??= { p: at.p, cid: at.cid, crow: at.crow, page: at.page ?? 0, t: at.t, live: at.live ? { ...pl.live[tr] } : null, loud, ps, ph: null, mo: null, steps: Array(16).fill(null), insts: [] };
    if (loud) t.loud = true; // (heard for a part of the bar at least)
    if (!st || (!gen && blank(st))) return;
    let kept = st;
    // (what a musician or a machine made is its own object; what is written can be changed by the user later)
    if (!st.gen) { kept = this.seen.get(st); if (!kept || !same(kept, st)) this.seen.set(st, kept = copy(st)); }
    t.steps[step] = { st: kept, transpose, fired: fired ? { ...fired } : null, gen: gen ? 1 : 0, ps, inst };
    if (fired && !fired.skip && fired.n !== undefined && fired.n !== NOTE_OFF && inst !== null && !t.insts.includes(inst)) t.insts.push(inst);
  }

  /* ---------- what hands do ---------- */
  /** Where on the tape a time of the audio clock is, on the grid of a track (with its swing or groove). Null while nothing plays. */
  place(pl, time, tr = null) {
    const { events } = pl;
    let first = null;
    for (let i = events.length - 1; i >= 0; i--) {
      const ev = events[i], g = (tr !== null && ev.grid?.[tr]) || { time: ev.t0 ?? ev.time, dur: ev.dur };
      if (ev.index === undefined) continue;
      if (g.time <= time) return this.base * 16 + ev.index + Math.min(1 - 1e-6, (time - g.time) / g.dur);
      first = ev;
    }
    return first ? this.base * 16 + first.index : null;
  }
  /**
   * A knob went from one value to another. who: { tr, key, inst, src, of, max }; hold: the finger is still down.
   * Values that follow each other belong to one touch; a pause (AFTER) or the lifted finger ends it.
   */
  move(who, from, to, at, sd, { hold = false, wall = performance.now() } = {}) {
    if (!this.on || !this.motion || at === null) return null;
    at = round(at);
    let m = null;
    for (let i = this.moves.length - 1, n = 0; i >= 0 && n < 48 && !m; i--, n++) {
      const x = this.moves[i];
      if (x.key !== who.key || x.tr !== who.tr || x.inst !== who.inst || x.src !== who.src) continue;
      if ((x.hold || wall - x.wall < AFTER) && !x.over && x.pts.at(-1) === from && at >= x.end) m = x;
      break;
    }
    if (!m) this.moves.push(m = { id: ++this.moveId, ...who, from, start: at, end: at, pts: [], hold, wall });
    const { pts } = m, gap = HOLD / sd;
    // it stood still before it went on: the value holds until just before
    if (pts.length && at - pts.at(-2) > gap) pts.push(round(Math.max(pts.at(-2), at - Math.min(gap, 4 * TICK))), pts.at(-1));
    if (pts.length && at - pts.at(-2) < 1e-6) pts[pts.length - 1] = to; else pts.push(at, to);
    if (pts.length - (m.done ?? 0) > 2048) slim(m); // (one endless touch)
    m.end = at; m.hold = hold; m.wall = wall;
    return m;
  }
  /** Every finger is off: the touches are over. */
  release(wall = performance.now()) {
    for (let i = this.moves.length - 1, n = 0; i >= 0 && n < 48; i--, n++) { const m = this.moves[i]; if (m.hold) { m.hold = false; m.over = true; m.wall = wall; } }
  }
  /** Touches that ended a while ago lose the points that say nothing. */
  tidy(wall = performance.now()) {
    for (let i = this.moves.length - 1, n = 0; i >= 0 && n < 48; i--, n++) {
      const m = this.moves[i];
      if (!m.thin && !m.hold && wall - m.wall > AFTER) { slim(m); m.thin = m.over = true; }
    }
  }
  /** A switch. */
  event(x) { if (this.on && x.at !== null) this.events.push(x); }
  note(x) { this.notes.push(x); }

  /* ---------- what stays ---------- */
  /** The song as it is now, for the bars that have none yet. Called between drawings, never while a step is planned. */
  settle(p, wall = performance.now()) {
    if (!this.on) return;
    for (let i = this.bars.length - 1; i >= 0; i--) {
      const b = this.bars[i];
      if (!b.state) b.state = this.stateOf(p);
      let miss = false;
      for (const t of b.tracks) if (t && t.ph === null) { t.ph = this.texts.of(`p${t.p}`, p.phrases[t.p] ?? null); t.mo = p.motion?.[t.p] ? this.texts.of(`o${t.p}`, p.motion[t.p]) : null; miss = true; }
      if (!miss && i < this.bars.length - 2) break;
    }
    this.tidy(wall);
  }
  stateOf(p) {
    const T = this.texts, was = this.lastState;
    if (was && was.rev === T.rev) return was;
    const s = { rev: T.rev, inst: {}, fx: p.fx.map((x, c) => T.of(`x${c}`, x)) };
    for (const k of PARTS) s[k] = T.of(k, p[k] ?? null);
    for (const [id, x] of Object.entries(p.instruments ?? {})) s.inst[id] = T.of(`i${id}`, x);
    if (was && PARTS.every((k) => was[k] === s[k]) && was.fx.length === s.fx.length && was.fx.every((x, i) => x === s.fx[i])
      && Object.keys(was.inst).length === Object.keys(s.inst).length && Object.keys(s.inst).every((k) => was.inst[k] === s.inst[k])) { was.rev = T.rev; return was; }
    return this.lastState = s;
  }
  /** The oldest bar that has to stay. */
  trim() {
    const keep = this.on ? this.length : 2; // (TAKE needs two whole bars behind the one that plays)
    let from = (this.now?.no ?? 0) - keep;
    for (const h of this.held) from = Math.min(from, h.from);
    let n = 0;
    while (n < this.bars.length && this.bars[n].no < from) n++;
    if (!n) return;
    this.bars.splice(0, n);
    const at = (this.bars[0]?.no ?? 0) * 16;
    // (a touch that began before the first bar and goes on into it stays)
    let k = 0;
    while (k < this.moves.length && this.moves[k].end < at) k++;
    if (k) this.moves.splice(0, k);
    // of a touch that has gone on for longer than the tape only the part on it stays
    for (const m of this.moves) {
      if (m.start >= at || m.pts.length < 4096) continue;
      const i = cornerAt(m.pts, at) - 2;
      if (i > 2048) { m.from = m.pts[i + 1]; m.pts.splice(0, i); m.done = Math.max(0, (m.done ?? 0) - i); }
    }
    for (const list of [this.notes, this.events]) { k = 0; while (k < list.length && list[k].at < at) k++; if (k) list.splice(0, k); }
    // texts nobody uses any more: those of songs with many changes would pile up otherwise
    if (this.texts.last.size > 600) { this.texts.last.clear(); this.texts.touched.clear(); }
  }
}
/** ms without a turn after which the next one is another touch (keys repeat every 65 ms, a knob is turned in several pulls). */
export const AFTER = 700;

const fine = (m) => Math.max(.4, (m.max ?? 255) / 340);
/** Points of a touch that say nothing go; what was looked through once (up to done) is not again. */
export function slim(m) {
  const from = Math.max(0, (m.done ?? 0) - 2), tail = thin(m.pts.slice(from), fine(m));
  m.pts.length = from;
  for (const v of tail) m.pts.push(v);
  m.done = m.pts.length;
  return m;
}

/** A line of points [at, value, ...] without those that lie on the way between others, as far as tol. Turns and jumps stay. */
export function thin(pts, tol) {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const keep = new Uint8Array(n), todo = [[0, n - 1]];
  keep[0] = keep[n - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), x0 = pts[2 * a], y0 = pts[2 * a + 1], x1 = pts[2 * b], y1 = pts[2 * b + 1];
    let far = tol, at = -1;
    for (let i = a + 1; i < b; i++) {
      const y = x1 > x0 ? y0 + (y1 - y0) * (pts[2 * i] - x0) / (x1 - x0) : y0, d = Math.abs(pts[2 * i + 1] - y);
      if (d > far) { far = d; at = i; }
    }
    if (at >= 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[2 * i], pts[2 * i + 1]);
  return out;
}

/** Where in the list the first corner after x stands (its length: there is none). */
export function cornerAt(pts, x) {
  let lo = 0, hi = pts.length / 2;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pts[2 * m] > x) hi = m; else lo = m + 1; }
  return 2 * lo;
}
