// A knob's way over time, and the points of a curve that play it again. A line is a list of corners [at, value, at, value ...],
// at in steps of the tape (tape.js), straight in between; before the first corner it stands at `from`.
import { thin } from './tape.js';
import { MAX_INSIDE, MAX_LOCKS, instOn, ofTrack } from '../state/steps.js';
import { curveValues, TICKS_IN } from '../sequencer/locks.js';

export const SHAPES = ['ORIGINAL', 'SMOOTH', 'STEPPED', 'QUANTIZED'];
const JUMP = 4 / TICKS_IN; // steps a jump takes

export class Line {
  constructor(from, pts = []) { this.from = from; this.pts = pts; }
  /** The value at a moment (at a jump: where it jumps to). */
  at(x) {
    const { pts } = this, n = pts.length / 2;
    if (!n || x < pts[0]) return this.from;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pts[2 * m] <= x + 1e-9) lo = m; else hi = m - 1; }
    if (lo === n - 1) return pts[2 * lo + 1];
    const a = pts[2 * lo], b = pts[2 * lo + 2], v = pts[2 * lo + 1], w = pts[2 * lo + 3];
    return b > a ? v + (w - v) * (x - a) / (b - a) : w;
  }
  /** Go on from here: hold until at, then stand at v. */
  jump(at, v) {
    const { pts } = this, was = this.end;
    if (v === was) return;
    const before = Math.max(pts.length ? pts.at(-2) : -Infinity, at - JUMP);
    if (before < at) pts.push(before, was);
    pts.push(at, v);
  }
  get end() { return this.pts.length ? this.pts.at(-1) : this.from; }
  get moving() { return this.pts.some((v, i) => i % 2 && v !== this.from); }
}

/** One line from several touches of a knob (in order). */
export function lineOf(moves) {
  const line = new Line(moves[0]?.from ?? 0);
  for (const m of moves) {
    const last = line.pts.at(-2) ?? -Infinity;
    if (m.pts[0] > last) { line.jump(m.pts[0], m.pts[1]); if (line.pts.at(-2) !== m.pts[0]) line.pts.push(m.pts[0], m.pts[1]); }
    for (let i = 2; i < m.pts.length; i += 2) if (m.pts[i] >= line.pts.at(-2)) line.pts.push(m.pts[i], m.pts[i + 1]);
  }
  return line;
}

/** The line as the user wants it: as played, SMOOTH (no shaking, no corners), STEPPED (one value a step), QUANTIZED (corners on the steps). */
export function shaped(line, shape, a, b) {
  const { pts } = line;
  if (shape === 'ORIGINAL' || pts.length < 4) return line;
  if (shape === 'SMOOTH') {
    const from = Math.max(a, pts[0] - 1), to = Math.min(b, pts.at(-2) + 1), out = [], D = 1 / 4, R = 4;
    for (let x = from; x <= to + 1e-9; x += D) {
      let s = 0, w = 0;
      for (let k = -R; k <= R; k++) { const g = Math.exp(-k * k / 6); s += g * line.at(Math.min(to, Math.max(from, x + k * D))); w += g; }
      out.push(x, s / w);
    }
    return new Line(line.at(from - 1e-6), thin(out, 2));
  }
  const out = new Line(line.from);
  if (shape === 'STEPPED') {
    for (let s = Math.floor(pts[0]); s <= Math.ceil(pts.at(-2)); s++) { const v = line.at(s + .5); if (Math.round(v) !== Math.round(out.end)) out.jump(s, v); }
    return out;
  }
  let last = null;
  for (let i = 0; i < pts.length; i += 2) {
    const s = Math.round(pts[i]);
    if (s === last) out.pts[out.pts.length - 1] = pts[i + 1]; else out.pts.push(last = s, pts[i + 1]);
  }
  return out;
}

/**
 * The points that play a line over n steps from a on: [null | { value, mode, sub }]. base: where the knob stands without a
 * curve (null: say the first value in any case); max: the knob's highest value. The last step is brought to where the line is
 * at its end, so the next phrase goes on without a jump.
 */
export function pointsOf(line, a, n, { base = null, max = 255 } = {}) {
  const out = Array(n).fill(null), whole = (v) => Math.max(0, Math.min(max, Math.round(v))), { pts } = line;
  const inside = Array.from({ length: n }, () => []); // corners by step
  for (let i = cornerAt(pts, a - 1e-9); i < pts.length && pts[i] < a + n; i += 2) { const s = Math.floor(pts[i] + 1e-9) - a; if (s >= 0 && s < n) inside[s].push(pts[i] - a - s, pts[i + 1]); }
  let still = true; // the line lies on base so far
  for (let s = 0; s < n; s++) {
    const here = inside[s], v = whole(line.at(a + s));
    if (s === 0 ? base === null || v !== base || line.at(a + 1 - 1e-6) !== line.at(a) : here.length) {
      const point = { value: v, mode: 'HOLD' };
      let corners = here;
      for (let tol = 1; corners.length > 2 * (MAX_INSIDE - 2); tol *= 1.6) corners = thin(here, tol);
      const sub = [];
      for (let i = 0; i < corners.length; i += 2) {
        const t = Math.min(TICKS_IN - 1, Math.round(corners[i] * TICKS_IN)), w = whole(corners[i + 1]);
        if (t < 1) { point.value = w; continue; }
        if (sub.length && t <= sub.at(-2)) { if (sub.at(-2) < TICKS_IN - 1) sub.push(sub.at(-2) + 1, w); else sub[sub.length - 1] = w; } else sub.push(t, w);
      }
      // does it move on from the last corner?
      const x = a + s + (corners.length ? corners.at(-2) : 0), next = nextCorner(pts, x);
      if (next && whole(next[1]) !== (sub.at(-1) ?? point.value)) point.mode = 'SLIDE';
      // corners that say nothing go
      else if (!sub.some((x, i) => i % 2 && x !== point.value)) sub.length = 0;
      if (sub.length) point.sub = sub;
      if (still && base !== null && point.value === base && !sub.length && point.mode === 'HOLD') continue;
      still = false;
      out[s] = point;
    }
  }
  // the way out of the last step
  const l = out.findLastIndex(Boolean);
  if (l >= 0 && out[l].mode === 'SLIDE') {
    const x = l === n - 1 ? out[l] : (out[n - 1] = { value: whole(line.at(a + n - 1)), mode: 'HOLD' }), end = whole(line.at(a + n - 1 / TICKS_IN));
    x.mode = 'HOLD';
    const s = x.sub ?? [];
    if (s.at(-2) === TICKS_IN - 1) s[s.length - 1] = end; else s.push(TICKS_IN - 1, end);
    if (s.length > 2 || s[1] !== x.value) x.sub = s;
  }
  return out;
}
/** Where in the list the first corner after x stands (its length: there is none). */
export function cornerAt(pts, x) {
  let lo = 0, hi = pts.length / 2;
  while (lo < hi) { const m = (lo + hi) >> 1; if (pts[2 * m] > x) hi = m; else lo = m + 1; }
  return 2 * lo;
}
const nextCorner = (pts, x) => { const i = cornerAt(pts, x + 1e-9); return i < pts.length ? [pts[i], pts[i + 1]] : null; };

/** The curves a phrase has over n steps from `from` on, as lines: Map scoped key -> { key, inst, from, n (steps), line (from 0) }. */
export function linesOf(ph, from = 0, n = ph.length) {
  const out = new Map();
  for (let s = 0; s < n && from + s < ph.length; s++) for (const [id, q] of curveValues(ph, from + s)) {
    if (!out.has(id)) { const c = id.indexOf(':'); out.set(id, { key: id.slice(c + 1), inst: c < 0 ? null : Number(id.slice(0, c)), from: s, n: 0, line: new Line(q.value, []) }); }
    const l = out.get(id);
    if (l.from + l.n !== s) continue; // (a curve with a hole in it keeps its first part)
    l.n++;
    for (const [f, v] of [[0, q.value], ...(q.sub ?? [[1, q.value + q.delta]])]) l.line.pts.push(s + Math.min(f, 1 - 1e-6), v);
  }
  return out;
}
/** A phrase back to front. A knob that was moved by hand (corners inside its steps) runs backwards too. */
export function reversed(ph) {
  const n = ph.length, moved = [...linesOf(ph).values()].filter((l) => ph.some((st) => st.locks?.some((q) => q.key === l.key && q.sub)));
  ph.reverse();
  for (const l of moved) {
    const { pts } = l.line, back = new Line(pts.at(-1), []);
    for (let i = pts.length - 2; i >= 0; i -= 2) back.pts.push(Math.max(0, n - pts[i] - 1e-6), pts[i + 1]);
    putPoints(ph, 0, l.key, l.inst, pointsOf(back, 0, n));
  }
  return ph;
}

/** Write points of one knob into a phrase from step `at` on; what it had there goes. Returns how many found no place. */
export function putPoints(ph, at, key, inst, points) {
  let left = 0;
  points.forEach((x, i) => {
    const row = at + i, st = ph[row];
    if (!st) return;
    if (!ofTrack(key) && instOn(ph, row, inst) !== inst) { if (x) left++; return; }
    if (st.locks) { st.locks = st.locks.filter((q) => q.key !== key); if (!st.locks.length) delete st.locks; }
    if (!x) return;
    if ((st.locks?.length ?? 0) >= MAX_LOCKS) { left++; return; }
    (st.locks ??= []).push({ key, mode: x.mode, value: x.value, ...(x.sub?.length ? { sub: [...x.sub] } : {}) });
  });
  return left;
}
