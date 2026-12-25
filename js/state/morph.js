// Macros (page K): one slider that moves many knobs. Each track has four, kept in project.morphs[track][k]:
//   v     where the slider stands, 0 (0%) to 255 (100%)
//   t     its knobs: { key, i, a, b }: a knob of targets() (steps.js), its instrument (null: the track's
//         effects) and its values at 0% and at 100%
//   n s   its preset (macropresets.js): the name, and the effect slots the preset put in
// Turned by hand it moves the real knobs. As a curve (key mac.0 to mac.3) it only bends what plays.
// LEARN fills it: watch() notes where every knob stands, the player turns some on their own pages, learnt()
// makes those the macro's knobs, from where they stood (0%) to where they are now (100%).
import { targets, scoped, ofTrack } from './steps.js';

export const MORPHS = 4;
const ALL_PADS = Array.from({ length: 16 }, (_, i) => i);
const NONE = Object.freeze({ v: 0, t: Object.freeze([]) });

export const morphOf = (p, tr, k) => p.morphs?.[tr]?.[k] ?? NONE;
/** The macro to write into: made on first use, so songs without macros stay as they are. */
export function editMorph(p, tr, k) {
  p.morphs ??= [];
  for (let i = 0; i < p.tracks.length; i++) p.morphs[i] ??= [];
  for (let i = 0; i < MORPHS; i++) p.morphs[tr][i] ??= { v: 0, t: [] };
  return p.morphs[tr][k];
}
export const between = (t, v) => t.a + (t.b - t.a) * v / 255;

/** The knobs a macro can hold: all of targets() but bends (TUNE, MACRYSYN's filter), which are no knobs of their own, and other macros. */
export const morphable = (p, tr, inst) => targets(p, tr, inst, ALL_PADS).filter((d) => d.key !== 'pitch' && !d.bend && !d.key.startsWith('mac.') && !d.key.startsWith('mix.'));

const split = (id) => { const at = id.indexOf(':'); return at < 0 ? [null, id] : [Number(id.slice(0, at)), id.slice(at + 1)]; };
/** Note the knobs of these sounds and of the track's effects that are not in was yet: scoped key -> value. */
export function watch(p, tr, insts, was = {}) {
  for (const i of insts) for (const d of morphable(p, tr, i)) was[scoped(d.key, i)] ??= d.base;
  return was;
}
/** The knobs that stand elsewhere now: [{ key, i, a (before), b (now) }]. */
export function turned(p, tr, was) {
  const out = [], insts = new Set(Object.keys(was).map((id) => split(id)[0]).filter((i) => i !== null));
  const now = watch(p, tr, insts.size ? insts : [null]);
  for (const [id, a] of Object.entries(was)) if (now[id] !== undefined && now[id] !== a) out.push({ key: split(id)[1], i: split(id)[0], a, b: now[id] });
  return out;
}
/** LEARN ends: the macro gets the turned knobs. One it had already keeps its value at 0%. Returns how many. */
export function learn(p, tr, k, list) {
  const m = editMorph(p, tr, k);
  for (const t of list) {
    const had = m.t.find((x) => x.key === t.key && x.i === t.i);
    if (had) had.b = t.b; else m.t.push(t);
  }
  return list.length;
}
/**
 * At 0% the sound as it is counts, at 100% likewise: a knob changed by hand there moves that end along, so
 * the slider never jumps back to an old value. read(track, key, inst): where the knob is now. Knobs that two
 * macros of a track share stay out.
 */
export function followKnobs(p, read) {
  p.morphs?.forEach((list, tr) => list.forEach((m) => {
    if (m.v !== 0 && m.v !== 255) return;
    for (const t of m.t) {
      if (list.some((o) => o !== m && o.t.some((x) => x.key === t.key && x.i === t.i))) continue;
      const now = read(tr, t.key, t.i);
      if (now != null) t[m.v ? 'b' : 'a'] = now;
    }
  }));
}

const byte = (v) => Math.min(255, Math.max(0, v | 0));
/** preset: sanitizePreset of macropresets.js. */
export function sanitizeMorphs(p, preset = () => ({})) {
  if (p.morphs === undefined) return;
  if (!Array.isArray(p.morphs)) { delete p.morphs; return; }
  p.morphs = Array.from({ length: p.tracks?.length ?? 8 }, (_, tr) => (p.morphs[tr] ?? []).slice(0, MORPHS).map((m) => ({
    v: byte(m?.v), t: (m?.t ?? []).slice(0, 400).filter((t) => typeof t?.key === 'string' && /^[a-zA-Z0-9.]{1,48}$/.test(t.key))
      .map((t) => ({ key: t.key, i: Number.isInteger(t.i) ? t.i : null, a: byte(t.a), b: byte(t.b) })),
    ...preset(m),
  })));
}
