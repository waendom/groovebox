// Optional extensions. Old rows with no 'len' still use the mono tracker gate.
// len is in sixteenths of a step; micro is in 96ths of a step.
import { clamp, NOTE_MIN, NOTE_MAX } from './notes.js';
import { DRUM_PARAMS, conv, drumHas, drumParam, drumLayout, isRealDrum, grainParams, GRAIN_KNOBS, SINGER_PARAMS, SINGER_KNOBS } from './schema.js';
import { FX_DEFS, SLOT, OWN, chOf } from './fxdefs.js';
import { macrosOf } from './macros.js';

/** The knobs a curve can move on a pad of this model; a simulated drum's eight first. */
const knobsOfPad = (model) => {
  const keys = DRUM_PARAMS.map((x) => x.k).filter((k) => k !== 'make' && drumHas(model, k)), first = isRealDrum(model) ? drumLayout(model).flat().filter((k) => k !== 'make') : []; // (another drum is not a movement of this one)
  return [...first, ...keys.filter((k) => !first.includes(k))].map((k) => drumParam(model, k));
};
export const MODES = ['LOCK', 'HOLD', 'SLIDE'];
export const MAX_NOTES = 8, MAX_LOCKS = 16; // MAX_LOCKS: knobs with a point on one step
export const strength = rec => rec.strength ?? (rec.quant ? 0 : 100);
/** How long an AUTO note of this step rings, in steps: until the next note or OFF, at most once round. */
export function ringSteps(ph, row) {
  const n = ph.length;
  for (let d = 1; d < n; d++) if (ph[(row + d) % n].n !== null) return d;
  return n;
}
export const tighten = (ticks, amount) => Math.round(ticks * (100 - amount) / 100) || 0;

/**
 * Write a played note into a step. chord: it joins the note that is there (same instrument, played at
 * the same moment); the same key again only takes its new velocity. Otherwise the note replaces what the
 * step held, its chord and gate too. len: its gate, null for AUTO (drums: one-shots).
 * Returns the note's own { n, v, len } (the step itself for its first note), or null when it is full.
 */
export function writeNote(st, { n, i, v, micro = 0, len = 16 }, chord = false) {
  if (chord && st.i === i && st.n != null && st.n >= 0) {
    const same = [st, ...(st.notes ?? [])].find(x => x.n === n);
    if (same) { same.v = v; return same; }
    if ((st.notes?.length ?? 0) >= MAX_NOTES - 1) return null;
    const x = { n, v, len: len ?? 16 };
    (st.notes ??= []).push(x);
    return x;
  }
  delete st.notes;
  delete st.len; delete st.rep; delete st.up;
  Object.assign(st, { n, i, v, micro });
  if (len != null) st.len = len;
  return st;
}

/**
 * What a point does inside its step, as JAM HISTORY takes it over from the hand: sub = [tick, value, tick, value ...], ticks of
 * 1/96 step after the step's beginning, rising. The knob goes in straight lines from the point's value over these; a
 * point set by hand has none.
 */
export const MAX_INSIDE = 16;
function inside(sub) {
  if (!Array.isArray(sub)) return {};
  const out = [];
  for (let i = 0; i + 1 < sub.length && out.length < 2 * MAX_INSIDE; i += 2) {
    const t = sub[i] | 0;
    if (t >= 1 && t <= 95 && t > (out.at(-2) ?? 0)) out.push(t, clamp(sub[i + 1] | 0, 0, 255));
  }
  return out.length ? { sub: out } : {};
}

/** rep (drums): a hit that is struck 2 to 4 times inside its step (a burst), up: getting louder instead of softer. */
function repeats(x) {
  const n = x.rep | 0;
  if (n >= 2 && n <= 4) { x.rep = n; if (x.up) x.up = 1; else delete x.up; } else { delete x.rep; delete x.up; }
  return x;
}
export function sanitizeStep(st) {
  if (st.micro != null) st.micro = clamp(st.micro | 0, -48, 48);
  if (st.len != null) st.len = clamp(st.len | 0, 1, 1024);
  repeats(st);
  if (st.notes !== undefined) {
    st.notes = (Array.isArray(st.notes) ? st.notes : []).slice(0, MAX_NOTES - 1)
      .filter(x => Number.isInteger(x?.n) && x.n >= NOTE_MIN && x.n <= NOTE_MAX)
      .map(x => repeats({ n: x.n, v: clamp((x.v ?? 127) | 0, 0, 127), len: clamp((x.len ?? 16) | 0, 1, 1024), ...(x.rep ? { rep: x.rep, up: x.up } : {}) }));
    if (!st.notes.length || st.n == null || st.n < 0) delete st.notes;
  }
  if (st.locks !== undefined) {
    const seen = new Set();
    // a pad's knob names its pad since a held one belongs to that pad alone (before: the step's own pad)
    const pad = clamp((st.n ?? 60) - 60, 0, 15);
    for (const x of Array.isArray(st.locks) ? st.locks : []) {
      if (typeof x?.key === 'string') x.key = x.key.replace(/^pad\.([a-z]+)$/i, (_, k) => 'pad.' + pad + '.' + k);
    }
    st.locks = (Array.isArray(st.locks) ? st.locks : []).slice(0, MAX_LOCKS)
      .filter(x => typeof x?.key === 'string' && /^[a-zA-Z0-9.]{1,48}$/.test(x.key)
        && MODES.includes(x.mode) && !seen.has(x.key) && seen.add(x.key))
      .map(x => ({ key: x.key, mode: x.mode, value: clamp(x.value | 0, 0, 255), ...inside(x.sub) }));
    if (!st.locks.length) delete st.locks;
  }
}

/** The instrument in effect at a step: its own, else the last one above it, round the loop. */
export function instOn(ph, row, fallback = null) {
  const n = ph?.length ?? 0;
  for (let d = 0; d < n; d++) { const i = ph[(row - d + n) % n]?.i; if (i != null) return i; }
  return fallback;
}
// A point on a step belongs to the instrument in effect there (a pad's knob to that pad as well), so a
// held CUTOFF of the bass never reaches the stab on the same track. Effects and macros belong to the track.
export const ofTrack = (key) => key.startsWith('fx.') || key.startsWith('mac.') || key.startsWith('mix.');
export const scoped = (key, inst) => (ofTrack(key) ? key : inst + ':' + key);

const pct = (b) => Math.round(b / 2.55) + '%';
const freq = (b) => { const f = conv.cutoff(b); return f < 1000 ? Math.round(f) + 'HZ' : (f / 1000).toFixed(1) + 'K'; };
const side = (b) => (b === 128 ? 'MIDDLE' : (b < 128 ? 'L' : 'R') + Math.round(Math.abs(b - 128) / 1.28));

/**
 * The knobs a curve or a macro can move: only what changes without rebuilding the sound. id: instrument or
 * null (the track's effects and macros alone); pads: on a drum kit, the pads wanted. Each: { key, label,
 * group, base (the value without a curve), max, fmt (as on the sound's own page), mid (bars start there) }.
 */
export function targets(p, tr, id, pads = []) {
  const list = [];
  let group = 'INST';
  const add = (key, label, base, max = 255, fmt = null, mid = 0) => list.push({ key, label, group, base: base ?? mid, max, fmt, mid });
  const inst = p.instruments[id], b = inst?.p ?? {};
  if (inst?.type === 'kit') {
    for (const n of pads) {
      const pad = inst.pads[n];
      if (!pad) continue;
      group = 'PAD ' + (n + 1);
      for (const d of knobsOfPad(pad.model)) add('pad.' + n + '.' + d.k, pad.name + ' ' + d.label, pad.p[d.k] ?? d.def, d.max, d.fmt, d.k === 'pan' ? 128 : 0);
    }
  } else if (inst) {
    const out = inst.modules?.find(m => m.type === 'output')?.p ?? b;
    const filter = inst.modules?.find(m => m.type === 'filter')?.p ?? b;
    add('vol', 'LEVEL', out.vol ?? 255, 255, conv.db);
    add('pan', 'PAN', out.pan, 255, side, 128);
    add('pitch', 'TUNE', 24, 48, v => (v > 24 ? '+' : '') + (v - 24), 24);
    if ((inst.type !== 'synth' || filter.cutoff != null) &&
        !(['sampler','vocoder'].includes(inst.type) && !b.fmode)) {
      add('cutoff', 'CUTOFF', filter.cutoff ?? 255, 255, freq);
      add('reso', 'RESO', filter.reso, 255, pct);
      // MACRYSYN closes its low pass with COLOR: only a curve can bend these two, there is no knob to set
      if (filter.cutoff == null) list.slice(-2).forEach((d) => { d.bend = true; });
    }
    // GRAIN: its own knobs, under the names its processor has
    if (inst.type === 'grain') for (const d of grainParams(inst)) if (GRAIN_KNOBS.includes(d.k) && d.k !== 'freeze') add('pm.' + d.k, d.label, b[d.k] ?? d.def, 255, d.fmt);
    if (inst.type === 'singer') for (const d of SINGER_PARAMS) if (SINGER_KNOBS.includes(d.k)) add('pm.' + d.k, d.label, b[d.k] ?? d.def, 255, d.fmt, d.def === 128 ? 128 : 0);
    if (inst.type === 'acoustic' || inst.type === 'choir') {
      for (const m of macrosOf(inst) ?? []) {
        const name = m.path?.slice(2);
        if (!name || ['vol','cutoff','pan','reso'].includes(name) || b[name] == null) continue;
        add('pm.' + name, m.label ?? name.toUpperCase(), b[name], m.hi, m.hi === 255 ? pct : null);
      }
    }
  }
  p.fx?.[chOf(tr)]?.slots?.forEach((slot, i) => {
    if (i >= OWN && !slot.on) return; // C is a gap while only D is in use
    group = 'FX ' + SLOT[i];
    FX_DEFS[slot.type]?.ctrl.forEach((d, k) => {
      add('fx.' + i + '.' + slot.type + '.' + k, 'FX ' + SLOT[i] + ' ' + d.label, slot.params[slot.type]?.[k] ?? d.def, d.max, d.fmt);
    });
  });
  group = 'MIXER';
  if (p.tracks?.[tr]) add('mix.vol', 'TRACK LEVEL', p.tracks[tr].vol, 255, conv.db);
  group = 'MACRO';
  p.morphs?.[tr]?.forEach((m, k) => { if (m?.t.length) add('mac.' + k, m.n ?? 'MACRO ' + (k + 1), m.v, 255, pct); });
  return list;
}
