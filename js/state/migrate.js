import { defaultTuring } from './turing.js';
// Bring stored data up to date. v3: per-track effect slots replace the two global buses,
// drum pads and synth outputs route to FX or DRY, recording settings, samplers.
import { defaultFx, defaultSlots, FX_DEFS, fxSlot, CHANNELS } from './fxdefs.js';
import { DRUM_PARAMS, DRUM_MODELS, MACRY_PARAMS, FM_PARAMS, defaults } from './schema.js';
import { defaultMods, modSlot } from './mods.js';

export const VERSION = 5;

export function migrateInst(inst) {
  if (!inst) return inst;
  if (!Array.isArray(inst.mods) || inst.mods.length !== 4) inst.mods = defaultMods();
  inst.mods = inst.mods.map((m) => (m && m.p ? { ...modSlot(m.type, m.dest, m.amt), ...m, p: { ...modSlot().p, ...m.p } } : modSlot()));
  if (inst.type === 'kit') { for (const pad of inst.pads ?? []) migratePad(pad); inst.p = { cutoff: 255, reso: 0, ...(inst.p ?? {}) }; }
  if (inst.type === 'macry') inst.p = { ...defaults(MACRY_PARAMS), ...(inst.p ?? {}) };
  if (inst.type === 'fm') inst.p = { ...defaults(FM_PARAMS), ...(inst.p ?? {}) };
  if (inst.type === 'synth') {
    for (const m of inst.modules ?? []) {
      if (m.type === 'output' && 'bus' in m.p) { m.p.route = 0; delete m.p.bus; }
      if (m.type === 'output') m.p.route ??= 0;
    }
  }
  return inst;
}

/** Drum voices: route instead of bus; v4 adds wave, the resonant filter and accent. */
export function migratePad(pad) {
  if ('bus' in pad) { pad.route = 0; delete pad.bus; }
  pad.route ??= 0;
  pad.choke ??= 0;
  const d = defaults(DRUM_PARAMS);
  const model = DRUM_MODELS[pad.model];
  d.wave = ['SNARE', 'PERC'].includes(model) ? 1 : 0;
  pad.p = { ...d, ...pad.p };
  return pad;
}

function validFx(fx) {
  return Array.isArray(fx) && fx.length >= 9 && fx.every((ch) => ch?.slots?.length === 2 && ch.slots.every((s) => FX_DEFS[s.type]));
}

export function migrateProject(p) {
  if (!p) return p;
  if (!validFx(p.fx)) p.fx = defaultFx();
  while (p.fx.length < CHANNELS) p.fx.push({ slots: defaultSlots(p.fx.length) });
  for (const ch of p.fx) for (const s of ch.slots) if (!s.params) Object.assign(s, fxSlot(s.type, s.on));
  delete p.bus;
  for (const t of p.tracks ?? []) if (t.swing === undefined) t.swing = null; // own swing (MIXER SW), null = project SWING
  for (const inst of Object.values(p.instruments ?? {})) migrateInst(inst);
  p.rec = { click: 1, countIn: 1, quant: 0, motion: 1, launch: 0, ...(p.rec ?? {}) };
  p.key = { root: 0, scale: 0, ...(p.key ?? {}) };
  if (!Number.isInteger(p.seed)) p.seed = 1;
  p.turing = Array.from({ length: 8 }, (_, i) => ({ ...defaultTuring(i), ...(p.turing?.[i] ?? {}) }));
  // RANGE counts notes now (from 2); older songs had octaves
  for (const tm of p.turing) { if (tm.notes === undefined) tm.notes = tm.range ? Math.min(24, tm.range * 7) : 8; delete tm.range; delete tm.inst; if (tm.recv === undefined) tm.recv = null; }
  // the big knob (v4) from the older RANDOM + LOOP pair, whenever they disagree
  for (const tm of p.turing) if (tm.knob === undefined || tm.rnd !== 100 - Math.abs(tm.knob) || (tm.knob < 0) !== !!tm.dbl) tm.knob = tm.dbl ? -(100 - tm.rnd) : 100 - tm.rnd;
  p.input ??= { monitor: 1 };
  p.motion ??= {};
  p.v = VERSION;
  return p;
}
