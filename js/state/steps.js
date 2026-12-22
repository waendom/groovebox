// Optional extensions. Old rows with no 'len' still use the mono tracker gate.
// len is in sixteenths of a step; micro is in 96ths of a step.
import { clamp, NOTE_MIN, NOTE_MAX } from './notes.js';
import { DRUM_PARAMS, conv } from './schema.js';
import { FX_DEFS } from './fxdefs.js';
import { macrosOf } from './macros.js';

export const MODES = ['LOCK', 'HOLD', 'SLIDE'];
export const MAX_NOTES = 8, MAX_LOCKS = 8;
export const strength = rec => rec.strength ?? (rec.quant ? 0 : 100);
/** How long an AUTO note of this step rings, in steps: until the next note or OFF, at most once round. */
export function ringSteps(ph, row) {
  for (let d = 1; d < 16; d++) if (ph[(row + d) % 16].n !== null) return d;
  return 16;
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
  delete st.len;
  Object.assign(st, { n, i, v, micro });
  if (len != null) st.len = len;
  return st;
}

export function sanitizeStep(st) {
  if (st.micro != null) st.micro = clamp(st.micro | 0, -48, 48);
  if (st.len != null) st.len = clamp(st.len | 0, 1, 1024);
  if (st.notes !== undefined) {
    st.notes = (Array.isArray(st.notes) ? st.notes : []).slice(0, MAX_NOTES - 1)
      .filter(x => Number.isInteger(x?.n) && x.n >= NOTE_MIN && x.n <= NOTE_MAX)
      .map(x => ({ n: x.n, v: clamp((x.v ?? 127) | 0, 0, 127), len: clamp((x.len ?? 16) | 0, 1, 1024) }));
    if (!st.notes.length || st.n == null || st.n < 0) delete st.notes;
  }
  if (st.locks !== undefined) {
    const seen = new Set();
    st.locks = (Array.isArray(st.locks) ? st.locks : []).slice(0, MAX_LOCKS)
      .filter(x => typeof x?.key === 'string' && /^[a-zA-Z0-9.]{1,48}$/.test(x.key)
        && MODES.includes(x.mode) && !seen.has(x.key) && seen.add(x.key))
      .map(x => ({ key: x.key, mode: x.mode, value: clamp(x.value | 0, 0, 255) }));
    if (!st.locks.length) delete st.locks;
  }
}

// Only controls that can be changed without rebuilding the patch. Each
// target also supplies the unmodified value to restore after a one-shot lock.
export function targets(p, tr, id, note) {
  const list = [];
  // fmt: the value as you read it on the sound's own page
  const add = (key, label, base, max = 255, fmt = null) => list.push({ key, label, base: base ?? 0, max, fmt });
  const inst = p.instruments[id], b = inst?.p ?? {};
  if (inst?.type === 'kit') {
    const pad = inst.pads[clamp((note ?? 60) - 60, 0, 15)];
    if (pad) for (const d of DRUM_PARAMS) add('pad.' + d.k, 'PAD ' + d.label, pad.p[d.k] ?? d.def, d.max, d.fmt);
  } else if (inst) {
    const out = inst.modules?.find(m => m.type === 'output')?.p ?? b;
    const filter = inst.modules?.find(m => m.type === 'filter')?.p ?? b;
    add('vol', 'LEVEL', out.vol ?? 255, 255, conv.db);
    add('pan', 'PAN', out.pan ?? 128, 255, b => b === 128 ? 'MIDDLE' : (b < 128 ? 'L' : 'R') + Math.round(Math.abs(b - 128) / 1.28));
    add('pitch', 'TUNE', 24, 48);
    if ((inst.type !== 'synth' || filter.cutoff != null) &&
        !(['sampler','vocoder'].includes(inst.type) && !b.fmode)) {
      add('cutoff', 'CUTOFF', filter.cutoff ?? 255, 255, b => { const f = conv.cutoff(b); return f < 1000 ? Math.round(f) + 'HZ' : (f / 1000).toFixed(1) + 'K'; });
      add('reso', 'RESO', filter.reso, 255, b => Math.round(b / 2.55) + '%');
    }
    if (inst.type === 'acoustic' || inst.type === 'choir') {
      for (const m of macrosOf(inst) ?? []) {
        const name = m.path?.slice(2);
        if (!name || ['vol','cutoff','pan','reso'].includes(name) || b[name] == null) continue;
        add('pm.' + name, m.label ?? name.toUpperCase(), b[name], m.hi);
      }
    }
  }
  p.fx?.[tr]?.slots?.forEach((slot, i) => {
    FX_DEFS[slot.type]?.ctrl.forEach((d, k) => {
      add('fx.' + i + '.' + slot.type + '.' + k, 'FX ' + 'AB'[i] + ' ' + d.label,
        slot.params[slot.type]?.[k] ?? d.def, d.max, d.fmt);
    });
  });
  return list;
}
