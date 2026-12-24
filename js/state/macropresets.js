// Ready-made macros (PRESET on MACROS/MACRO n): classic filter moves, named for what they are for in a song.
// At 0% the sound is as it was, at 100% the move is complete. A move uses the sound's own filter where it has
// one. The effects it needs are the macros' own: slots C and D of the track, which exist only while a macro
// uses them. The player's effects A and B are never touched. Macros share an effect of the same type; with C
// and D taken by others a move comes without that part (plan().missing).
import { FX_DEFS, fxSlot, slotValues, OWN, SLOT, chOf } from './fxdefs.js';
import { editMorph, morphOf, morphable } from './morph.js';
import { ofTrack } from './steps.js';

const MACRO_SLOTS = [...SLOT].map((_, i) => i).slice(OWN);
const clamp = (v, max = 255) => Math.min(max, Math.max(0, Math.round(v)));
// parts: close [cutoff at 100%, resonance added] low pass; open: the filter opens; bass [cutoff, resonance]
// high pass; fx [type, controls: a number stays, a pair goes from 0% to 100%]; level x; decay x (drum pads)
export const MACRO_PRESETS = [
  { name: 'LOW PASS', does: 'CLOSES THE FILTER', use: 'THE CLASSIC SWEEP, IN AND OUT', parts: [['close', 60, 60]] },
  { name: 'BREAKDOWN', does: 'DARKER, WITH ECHO', use: 'TAKES ENERGY OUT. ON THE DROP BACK TO 0%', parts: [['close', 80, 10], ['fx', 'syncdelay', [4, [90, 130], [0, 95]]], ['level', 0.85]] },
  { name: 'BUILD UP', does: 'LOWS OUT, TENSION', use: 'TENSION BEFORE A DROP. ON THE DROP TO 0%', parts: [['bass', 128, 70], ['fx', 'reverb', [150, 190, [0, 110]]]] },
  { name: 'BASS KILL', does: 'CUTS THE LOWS', use: 'MAKES ROOM FOR ANOTHER BASS, LIKE A DJ', parts: [['fx', 'isolator', [[200, 0], 200, 200]]] },
  { name: 'ACID', does: 'OPENS AND BITES', use: 'FOR BASS LINES AND LEADS', parts: [['open', 75, 60], ['fx', 'saturator', [110, 220, [0, 140]]], ['level', 0.7]] },
  { name: 'UNDERWATER', does: 'MUFFLED, FAR AWAY', use: 'INTRO, OR A QUIET PART', parts: [['close', 92, 0], ['fx', 'reverb', [190, 130, [0, 120]]]] },
  { name: 'RADIO', does: 'THIN AS A PHONE', use: 'INTRO, THEN THE FULL SOUND AT 0%', parts: [['fx', 'isolator', [[200, 20], 200, [200, 60]]], ['fx', 'saturator', [110, 190, [0, 140]]]] },
  { name: 'DUB ECHO', does: 'ECHO TAKES OVER', use: 'ON THE LAST NOTE OF A PART', parts: [['close', 125, 0], ['fx', 'tapeecho', [165, [70, 130], [0, 125]]], ['level', 0.65]] },
  { name: 'WASH OUT', does: 'DROWNS IN REVERB', use: 'END OF A PART OR OF THE SONG', parts: [['bass', 120, 20], ['fx', 'reverb', [235, 170, [0, 215]]], ['level', 0.8]] },
  { name: 'LO-FI', does: 'GRAINY AND DULL', use: 'AN OLD SAMPLER, FOR DRUMS AND KEYS', parts: [['close', 175, 0], ['fx', 'crusher', [105, 110, [0, 215]]]] },
  { name: 'FADE OUT', does: 'DARKER, QUIETER', use: 'LEAVES THE MIX WITHOUT A HARD CUT', parts: [['close', 95, 10], ['level', 0.3]] },
  { name: 'TIGHT', does: 'SHORT, DRY HITS', use: 'DRUMS STEP BACK FOR A VOICE OR A SOLO', kit: true, parts: [['decay', 0.35]] },
];
/** The presets for this sound (TIGHT is for drum kits). */
export const presetsFor = (inst) => MACRO_PRESETS.filter((x) => !x.kit || inst?.type === 'kit');

/**
 * What preset x makes of macro k: { t: its knobs, slots: [{ s, type, values }] effects to put into C and D,
 * missing: parts that found no room there }. Changes nothing. pads: the pads of a kit that play here.
 */
export function plan(p, tr, k, inst, x, pads = []) {
  const m = morphOf(p, tr, k), knobs = morphable(p, tr, inst), t = [], slots = [];
  let missing = 0;
  // where a knob stands at 0%, whatever the slider of this macro does now
  const base = (key) => m.t.find((q) => q.key === key && (ofTrack(key) || q.i === inst))?.a ?? knobs.find((d) => d.key === key)?.base;
  const move = (key, b) => { const a = base(key), max = knobs.find((d) => d.key === key)?.max ?? 255; if (a != null && clamp(b(a), max) !== a) t.push({ key, i: ofTrack(key) ? null : inst, a, b: clamp(b(a), max) }); };
  const others = p.morphs?.[tr]?.flatMap((q, i) => (i === k ? [] : q.t.map((y) => y.key))) ?? [];
  const taken = MACRO_SLOTS.filter((s) => others.some((key) => key.startsWith(`fx.${s}.`)));
  const free = MACRO_SLOTS.filter((s) => !taken.includes(s));
  const effect = (type, want) => {
    // one that another macro brought: its settings stay, this one adds what it moves
    let s = taken.find((q) => { const slot = p.fx[chOf(tr)].slots[q]; return slot?.type === type && (type !== 'multifilter' || slotValues(slot)[0] === want[0]); });
    if (s === undefined) {
      s = free.shift();
      if (s === undefined) { missing++; return; }
      slots.push({ s, type, values: want.map((w) => (Array.isArray(w) ? w[0] : w)) });
    }
    want.forEach((w, c) => { if (Array.isArray(w)) t.push({ key: `fx.${s}.${type}.${c}`, i: null, a: w[0], b: w[1] }); });
  };
  const filter = base('cutoff') !== undefined;
  for (const [part, a, b] of x.parts) {
    if (part === 'close') {
      if (filter) { move('cutoff', (v) => Math.max(20, Math.min(a, v - 50))); if (b) move('reso', (v) => Math.max(v, Math.min(170, v + b))); }
      else effect('multifilter', [0, [255, Math.max(a, 72)], b ? [0, b >> 2] : 0]);
    } else if (part === 'open') {
      if (filter) { move('cutoff', (v) => (v > 180 ? 165 : Math.max(v + a, 170))); move('reso', (v) => Math.max(v, Math.min(170, v + b))); }
      else effect('multifilter', [0, [255, 165], [0, b]]);
    } else if (part === 'bass') effect('multifilter', [2, [0, a], [0, b]]);
    else if (part === 'fx') effect(a, b);
    else if (part === 'level') {
      if (base('vol') !== undefined) move('vol', (v) => v * a);
      else for (const n of pads) move(`pad.${n}.level`, (v) => v * a);
    } else if (part === 'decay') for (const n of pads) move(`pad.${n}.decay`, (v) => v * a);
  }
  return { t, slots, missing };
}

/** Take away the effects in C and D that no macro of the track moves any more. set(s): the slot changed. */
export function trimEffects(p, tr, set = () => {}) {
  const slots = p.fx[chOf(tr)].slots, keys = p.morphs?.[tr]?.flatMap((m) => m.t.map((t) => t.key)) ?? [];
  for (const s of MACRO_SLOTS) if (slots[s]?.on && !keys.some((key) => key.startsWith(`fx.${s}.`))) { slots[s].on = false; set(s); }
  while (slots.length > OWN && !slots.at(-1).on) { slots.pop(); set(slots.length); }
}
/** Empty a macro; the effects its preset had brought go again. */
export function clearMacro(p, tr, k, set = () => {}) {
  const m = editMorph(p, tr, k);
  // for a few hours of 22.12.2026 presets put their effects into A and B
  for (const { s, type, was, old } of m.s ?? []) {
    const slot = p.fx[chOf(tr)].slots[s];
    if (slot.type !== type) continue; // another effect was chosen there since
    if (old) slot.params[type] = [...old]; else delete slot.params[type];
    Object.assign(slot, { type: was, on: false });
    slotValues(slot);
    set(s);
  }
  Object.assign(m, { v: 0, t: [] });
  delete m.n; delete m.s;
  trimEffects(p, tr, set);
}

/** Put preset x into macro k (cleared before, its slider at 0%). Returns the plan. */
export function loadPreset(p, tr, k, inst, x, pads, set = () => {}) {
  const got = plan(p, tr, k, inst, x, pads), m = editMorph(p, tr, k), slots = p.fx[chOf(tr)].slots;
  for (const { s, type, values } of got.slots) {
    while (slots.length <= s) slots.push(fxSlot(type));
    slots[s] = fxSlot(type, true, values);
    set(s);
  }
  m.t = got.t;
  if (m.t.length) m.n = x.name;
  return got;
}
/** A macro's preset name and effect slots as read from a saved song. */
export function sanitizePreset(m) {
  const out = {}, bytes = (v) => Array.isArray(v) && v.length === 3 && v.every((q) => Number.isInteger(q) && q >= 0 && q < 256);
  if (typeof m?.n === 'string' && /^[A-Z0-9 -]{1,12}$/.test(m.n)) out.n = m.n;
  const s = (Array.isArray(m?.s) ? m.s : []).slice(0, 2).filter((q) => (q?.s === 0 || q?.s === 1) && FX_DEFS[q.type] && FX_DEFS[q.was])
    .map((q) => ({ s: q.s, type: q.type, was: q.was, ...(bytes(q.old) ? { old: [...q.old] } : {}) }));
  if (s.length) out.s = s;
  return out;
}
