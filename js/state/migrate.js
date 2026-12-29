import { phonesFrom } from '../vox/phones.js';
import { sanitizeStep } from './steps.js';
import { sanitizeMorphs } from './morph.js';
import { sanitizePreset, trimEffects } from './macropresets.js';
import { pinLevel } from './levels.js';
import {fromVocoder, restoreVocalPage} from './spoken.js';
import { ARTICULATORS } from '../audio/pm/articulators.js';
import { defaultTuring, sanitizeMachines, bindMachines } from './turing.js';
import { sanitizeBand } from './band.js';
// Bring stored data up to date. v3: per-track effect slots replace the two global buses,
// drum pads and synth outputs route to FX or DRY, recording settings, samplers.
import { sanitizeGroups } from './groups.js';
import { fitTracks } from './tracks.js';
import { sanitizeFrozen } from './freeze.js';
import { defaultFx, defaultSlots, FX_DEFS, fxSlot, CHANNELS, OWN, SLOT } from './fxdefs.js';
import { DRUM_PARAMS, DRUM_MODELS, MACRY_PARAMS, GRAIN_PARAMS, SINGER_PARAMS, TEXT_MAX, FM_PARAMS, ACOUSTIC_PARAMS, ACOUSTIC_MODELS, defaults } from './schema.js';
import { defaultMods, modSlot } from './mods.js';
import { cleaned } from './realdrums.js';
import { checkMacros } from './macros.js';
import { LEGACY } from '../sequencer/commands.js';
import { defaultGrooves, GROOVES, TICK_MAX } from './groove.js';
import { PAGE, MAX_STEPS, emptyStep } from './phrases.js';

// v7: the simulated drums' kicks and toms were measured again. v6: three-letter commands (F becomes CUT ...), instrument tables (TABLE TIC), no more step ticks
export const VERSION = 7;

/** One FX column entry of a phrase or table, brought to the three-letter codes. */
export function migrateFx(f) {
  if (!f || typeof f.c !== 'string') return null;
  if (f.c.length === 1) { const c = LEGACY[f.c]; return c ? { c, a: f.a } : null; }
  return f;
}
/** An instrument's table: 16 rows of transpose, volume and three commands. */
export const emptyTableRow = () => ({ n: 0, v: null, fx: [null, null, null] });
export function migrateTable(tb) {
  if (!tb || !Array.isArray(tb.rows)) return null;
  tb.rows = Array.from({ length: 16 }, (_, i) => {
    const r = tb.rows[i];
    if (!r) return emptyTableRow();
    return { n: Number.isInteger(r.n) ? r.n & 255 : 0, v: Number.isInteger(r.v) ? r.v : null, fx: [0, 1, 2].map((k) => migrateFx(r.fx?.[k])) };
  });
  return tb;
}

export function migrateInst(inst) {
  if (!inst) return inst;
  pinLevel(inst);
  if (!Array.isArray(inst.mods) || inst.mods.length !== 4) inst.mods = defaultMods();
  // TABLE TIC: 00 = one table row per note, 01-FE = ticks per row (6 ticks = 1 step); every type has a table
  if (!Number.isInteger(inst.tic) || inst.tic < 0 || inst.tic > 254) inst.tic = 1;
  inst.table = migrateTable(inst.table);
  if (!inst.table) delete inst.table;
  inst.mods = inst.mods.map((m) => (m && m.p ? { ...modSlot(m.type, m.dest, m.amt), ...m, p: { ...modSlot().p, ...m.p } } : modSlot()));
  if (inst.type === 'kit') { for (const pad of inst.pads ?? []) migratePad(pad); inst.p = { cutoff: 255, reso: 0, ...(inst.p ?? {}) }; }
  if (inst.type === 'macry') inst.p = { ...defaults(MACRY_PARAMS), ...(inst.p ?? {}) };
  if (inst.type === 'grain') {
    inst.p = { ...defaults(GRAIN_PARAMS), ...(inst.p ?? {}) };
    for (const d of GRAIN_PARAMS) if (!Number.isInteger(inst.p[d.k]) || inst.p[d.k] < 0 || inst.p[d.k] > d.max) inst.p[d.k] = d.def;
    if (typeof inst.sample !== 'string') inst.sample = 'F04';
  }
  if (inst.type === 'vocoder') fromVocoder(inst);
  if (inst.type === 'singer') {
    inst.p = { ...defaults(SINGER_PARAMS), ...(inst.p ?? {}) };
    for (const d of SINGER_PARAMS) if (!Number.isInteger(inst.p[d.k]) || inst.p[d.k] < 0 || inst.p[d.k] > d.max) inst.p[d.k] = d.def;
    inst.text = typeof inst.text === 'string' && inst.text.trim() ? inst.text.slice(0, TEXT_MAX) : 'I feel alive.';
  }
  if (inst.type === 'fm') inst.p = { ...defaults(FM_PARAMS), ...(inst.p ?? {}) };
  restoreVocalPage(inst);
  if (inst.type === 'acoustic' || inst.type === 'choir') {
    inst.p = { ...defaults(ACOUSTIC_PARAMS), ...(inst.p ?? {}) };
    if (![0,1,2,3,4,5].includes(inst.p.cast)) inst.p.cast = 0;
    for (const key of ['voice', 'vowel']) {
      const n = inst.p[key];
      if (!Number.isInteger(n) || n < 0 || n > 4) inst.p[key] = 0;
    }
    for (const [key,,def] of ARTICULATORS) {
      const n = inst.p[key];
      inst.p[key] = Number.isFinite(n) ? Math.min(255,Math.max(0,Math.round(n))) : def;
    }
    inst.p.range = inst.p.range === 1 ? 1 : 0;
    inst.p.pedal = inst.p.pedal === 1 ? 1 : 0;
    if (!Number.isInteger(inst.p.model) || inst.p.model < 0 || inst.p.model >= ACOUSTIC_MODELS.length) inst.p.model = 0;
  }
  checkMacros(inst); // KNOBS of a CLASSIC instrument (macros.js)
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
  return Array.isArray(fx) && fx.length >= 9 && fx.every((ch) => ch?.slots?.length >= OWN && ch.slots.length <= SLOT.length && ch.slots.every((s) => FX_DEFS[s?.type]));
}

export function migrateProject(p) {
  if (!p) return p;
  if (!validFx(p.fx)) p.fx = defaultFx();
  while (p.fx.length < CHANNELS) p.fx.push({ slots: defaultSlots(p.fx.length) });
  sanitizeGroups(p);
  if (p.tracks && p.song) fitTracks(p);
  for (const ch of p.fx) for (const s of ch.slots) if (!s.params) Object.assign(s, fxSlot(s.type, s.on));
  delete p.bus;
  for (const t of p.tracks ?? []) if (t.swing === undefined) t.swing = null; // own swing (MIXER SW), null = project SWING
  for (const t of p.tracks ?? []) if (!Number.isInteger(t.groove)) t.groove = 0; // GROOVE page: 0 = straight
  for (const inst of Object.values(p.instruments ?? {})) migrateInst(inst);
  // v7: kicks and toms were measured again on the evening of 23.12.2026; pads of the simulated drums from before follow
  if (p.v === 6) for (const inst of Object.values(p.instruments ?? {})) if (inst?.type === 'kit') inst.pads.forEach(cleaned);
  p.rec = { click: 1, countIn: 1, quant: 0, motion: 1, launch: 0, ...(p.rec ?? {}) };
  p.key = { root: 0, scale: 0, ...(p.key ?? {}) };
  if (p.rec.strength != null) p.rec.strength = Math.min(100, Math.max(0, p.rec.strength | 0));
  // length and speed per track were there for a day (22.12.2026); a phrase has its own length since 24.12.2026 (phrases.js)
  for (const track of p.tracks ?? []) { delete track.length; delete track.speed; }
  if (!Number.isInteger(p.seed)) p.seed = 1;
  // the song's own pronunciations (SINGER, page SOUNDS): word → sounds; only there once somebody corrected one
  if (p.say !== undefined) { p.say = Object.fromEntries(Object.entries(p.say ?? {}).filter(([w, x]) => /[a-z]/.test(w) && typeof x === 'string' && phonesFrom(x))); if (!Object.keys(p.say).length) delete p.say; }
  p.turing = Array.from({ length: p.tracks?.length ?? 8 }, (_, i) => ({ ...defaultTuring(i), ...(p.turing?.[i] ?? {}) }));
  // RANGE counts notes now (from 2); older songs had octaves
  for (const tm of p.turing) { if (tm.notes === undefined) tm.notes = tm.range ? Math.min(24, tm.range * 7) : 8; delete tm.range; delete tm.inst; if (tm.recv === undefined) tm.recv = null; }
  // the big knob (v4) from the older RANDOM + LOOP pair, whenever they disagree
  for (const tm of p.turing) if (tm.knob === undefined || tm.rnd !== 100 - Math.abs(tm.knob) || (tm.knob < 0) !== !!tm.dbl) tm.knob = tm.dbl ? -(100 - tm.rnd) : 100 - tm.rnd;
  // a machine belongs to an instrument since 23.12.2026; what is not beyond doubt stays with its track
  bindMachines(p);
  sanitizeMachines(p);
  p.input ??= { monitor: 1 };
  p.motion ??= {};
  // commands: one-letter codes of older songs become three-letter ones; step ticks (the old TABLE) go
  for (const ph of Object.values(p.phrases ?? {})) if (Array.isArray(ph)) {
    if (ph.length > MAX_STEPS) ph.length = MAX_STEPS;
    while (!ph.length) for (let i = 0; i < PAGE; i++) ph.push(emptyStep());
  }
  for (const ph of Object.values(p.phrases ?? {})) for (const st of ph ?? []) {
    if (!st) continue;
    if (Array.isArray(st.fx)) st.fx = [0, 1, 2].map((k) => migrateFx(st.fx[k]));
    sanitizeStep(st);
    delete st.tk;
  }
  sanitizeMorphs(p, sanitizePreset);
  for (let t = 0; t < (p.tracks?.length ?? 8); t++) trimEffects(p, t); // C and D: only for macros that use them
  // grooves (GROOVE page) last: a project gets its fields in the same order however often it is migrated
  if (!Array.isArray(p.grooves) || p.grooves.length !== GROOVES) p.grooves = defaultGrooves();
  p.grooves = p.grooves.map((x, i) => (i === 0 || !Array.isArray(x?.t) || !x.t.length ? { t: i === 0 ? [6, 6] : [6, 6] } : { t: x.t.slice(0, 16).map((v) => Math.max(1, Math.min(TICK_MAX, v | 0))) }));
  sanitizeBand(p);
  if (p.tracks) sanitizeFrozen(p);
  delete p.skin; // the display belongs to the device now (main.js)
  p.v = VERSION;
  return p;
}
