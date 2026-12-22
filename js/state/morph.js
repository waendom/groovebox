// Macros (page K): one knob that moves many. Each track has four, kept in project.morphs[track][k]:
//   v     where the knob stands, 0 (A) to 255 (B)
//   t     its knobs: { key, i, a, b }: a knob of targets() (steps.js), its instrument (null: the track's
//         effects), the values at both ends, own: added by hand
//   sa sb the two sounds taken for a morph: every knob's value, by scoped key
// Turned by hand it moves the real knobs. As a curve (key mac.0 to mac.3) it only bends what plays.
import { targets, scoped, ofTrack } from './steps.js';

export const MORPHS = 4;
const ALL_PADS = Array.from({ length: 16 }, (_, i) => i);
const NONE = Object.freeze({ v: 0, t: Object.freeze([]) });

export const morphOf = (p, tr, k) => p.morphs?.[tr]?.[k] ?? NONE;
/** The macro to write into: made on first use, so songs without macros stay as they are. */
export function editMorph(p, tr, k) {
  p.morphs ??= [];
  for (let i = 0; i < 8; i++) p.morphs[i] ??= [];
  for (let i = 0; i < MORPHS; i++) p.morphs[tr][i] ??= { v: 0, t: [] };
  return p.morphs[tr][k];
}
export const between = (t, v) => t.a + (t.b - t.a) * v / 255;

/** The knobs a macro can hold: all of targets() but TUNE (a bend, no knob of its own) and other macros. */
export const morphable = (p, tr, inst) => targets(p, tr, inst, ALL_PADS).filter((d) => d.key !== 'pitch' && !d.key.startsWith('mac.'));

/** Take the sound as it is now for one end ('a' or 'b'). With both ends the macro gets every knob that differs. */
export function takeSound(p, tr, k, end, inst) {
  const m = editMorph(p, tr, k), now = {};
  for (const d of morphable(p, tr, inst)) now[scoped(d.key, inst)] = d.base;
  m['s' + end] = now;
  m.v = end === 'a' ? 0 : 255;
  if (!m.sa || !m.sb) return null;
  const byHand = m.t.filter((t) => t.own);
  m.t = Object.keys(m.sa).filter((id) => m.sb[id] !== undefined && m.sb[id] !== m.sa[id] && !byHand.some((t) => scoped(t.key, t.i) === id)).map((id) => {
    const [i, key] = ofTrack(id) ? [null, id] : [Number(id.slice(0, id.indexOf(':'))), id.slice(id.indexOf(':') + 1)];
    return { key, i, a: m.sa[id], b: m.sb[id] };
  }).concat(byHand);
  return m.t.length;
}

const byte = (v) => Math.min(255, Math.max(0, v | 0));
export function sanitizeMorphs(p) {
  if (p.morphs === undefined) return;
  if (!Array.isArray(p.morphs)) { delete p.morphs; return; }
  const snap = (s) => (s && typeof s === 'object' ? Object.fromEntries(Object.entries(s).slice(0, 400).map(([k, v]) => [k, byte(v)])) : undefined);
  p.morphs = Array.from({ length: 8 }, (_, tr) => (p.morphs[tr] ?? []).slice(0, MORPHS).map((m) => {
    const out = { v: byte(m?.v), t: (m?.t ?? []).slice(0, 400).filter((t) => typeof t?.key === 'string' && /^[a-zA-Z0-9.]{1,48}$/.test(t.key))
      .map((t) => ({ key: t.key, i: Number.isInteger(t.i) ? t.i : null, a: byte(t.a), b: byte(t.b), ...(t.own ? { own: true } : {}) })) };
    for (const s of ['sa', 'sb']) if (snap(m?.[s])) out[s] = snap(m[s]);
    return out;
  }));
}
