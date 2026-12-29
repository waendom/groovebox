import { acousticKey, acousticValue, motionStep, phraseOfChannel } from '../state/motion.js';
import { dropCurve } from '../state/curves.js';
import { pinLevel } from '../state/levels.js';
import { isRecorded, isVocalPage, voicePresets, singerPresets } from '../state/spoken.js';
import { renderChoir, pageInput } from './vocal-pages.js';
import { castOf } from '../vox/singers.js';
import { defaultSinger, renderSinger, singerInput, singerRows, singerTap } from './singer.js';
import { frontOf, renderFront, frontInput, frontTap, nearest, sayControl } from './front.js';
import { renderEnvelopes, envelopeInput, envelopeRows, renderStrip, stripInput, nextEnvelope } from './envelope.js';
import { ARTICULATORS } from '../audio/pm/articulators.js';
import { auditionKey, rangeLabel, limitKey, pluckedStrings, expressiveReed } from '../state/acoustic.js';
// Instrument views, reached from PHRASE with SELECT+RIGHT (like the M8). The first row is the
// TYPE (synth, drums, sampler), changed with A+LEFT/RIGHT.
//   inst     - type, name, presets, then the synth's modules, the kit's 16 voices or the sampler
//   cables   - synth modulation / patching (SELECT+UP from inst)
//   module   - parameters of one synth module (A on a module, B back)
//   voice    - parameters of one drum voice (A on a voice, B back)
//   presets  - factory and user presets (A on LOAD, B back)
//   samples  - sample library, file import and resampling (A on SAMPLE, B back)
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who, tabs as drawTabs, putArrows } from '../ui/panel.js';
import { paramRows, editParam, PARAM_HINTS } from '../ui/params.js';
import { filterGraph, envGraph, waveGraph, sampleGraph, grainGraph } from '../ui/graphs.js';
import { cutsOf } from '../audio/onsets.js';
import { openSampleEdit } from './smpedit.js';
import { hex, clamp } from '../state/notes.js';
import {
  MODULES, WAVES, FILTER_MODES, ROUTES, DRUM_NAMES, DRUM_PARAMS, drumLayout, drumParam, drumTitle, nextDrum, isRealDrum, SAMPLER_PARAMS, GRAIN_PARAMS, grainParams, grainSize, grainGrab, SLICE_COUNTS, SLICE_FREE, DRUM_SAMPLE, padSemis, portType,
  MACRY_PARAMS, MACRY_ABOUT, FM_PARAMS, VOCAL_MODEL, VOICES, VOWELS, acousticParams, ACOUSTIC_ABOUT, ACOUSTIC_MODELS, FM_ALGOS, FM_WIRING, KIT_FILTER, defaults,
} from '../state/schema.js';
import { encoder } from '../ui/knob.js';
import { drumPicture, grabHandle, pullHandle, idleKnob, viewOf, GRAPH_W, GRAPH_H } from './drumgraph.js';
import {
  SYNTH_PRESETS, SYNTH_SHELVES, ACOUSTIC_SHELVES, KIT_PRESETS, VOICE_PRESETS, SAMPLER_PRESETS, MACRY_PRESETS, FM_PRESETS, VOCAL_PRESETS, ACOUSTIC_PRESETS, GRAIN_PRESETS, acousticDefault, CLASSIC_PRESETS, clone, synthPreset, kitPreset,
  samplerPreset, macryPreset, fmPreset, acousticPreset,
} from '../state/presets.js';
import { toReal, realStart, takeMake, isMachine, cleaned } from '../state/realdrums.js';
import { migrateInst, migratePad, VERSION } from '../state/migrate.js';
import { storage } from '../state/storage.js';
import { macrosOf, macroValue, macroText, macroInfo, macroUsable, setMacro, initMacros } from '../state/macros.js';
import { wrap, STEP } from './common.js';

const TYPE_CLS = { audio: '', mod: 'a', gate: 'r' };
const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.#';
const ROUTE_SHORT = ['FX', 'DR'];
export const TYPES = ['kit', 'synth', 'acoustic', 'singer', 'grain', 'sampler'];
/** SYNTH is one type with three ways to make its sound: a preset brings its own, EMPTY on the list has each of them bare.
 * In the song each keeps its own name (`type`), so old songs are as they were. */
export const ENGINES = { synth: 'MODULAR', fm: 'FM', macry: 'MODELS' };
const ENGINE_ABOUT = { synth: 'MODULES AND CABLES', fm: 'FOUR TONES THAT BEND EACH OTHER', macry: 'EIGHT MODELS, FEW KNOBS' };
/** The types that play a sample: they share a page. */
export const plays = (obj) => obj?.type === 'sampler' || obj?.type === 'grain';
const smpParams = (obj) => (obj.type === 'grain' ? grainParams(obj) : SAMPLER_PARAMS);
export const TYPE_NAMES = { synth: 'SYNTH', kit: 'DRUMS', sampler: 'SAMPLER', macry: 'SYNTH', fm: 'SYNTH', acoustic: 'ACOUSTIC', choir: 'VOCAL', singer: 'SINGER', grain: 'GRAIN' };
// types that are one list of parameters (no modules, pads or sample)
const PARAM_TYPES = { macry: MACRY_PARAMS, fm: FM_PARAMS };
// VOCAL is no type to choose any more (SINGER sings, alone or as a choir). Older songs keep theirs: the choir (type 'choir') and
// the solo voices, which run on the ACOUSTIC engine (type 'acoustic', its model VOCAL)
const typeOf = (obj) => (obj.type === 'acoustic' && obj.p.model === VOCAL_MODEL ? 'choir' : obj.type);
/** Where the instrument stands in TYPES. */
const familyOf = (obj) => { const t = typeOf(obj); return ENGINES[t] ? 'synth' : t === 'choir' ? 'singer' : t; };
export const typeName = (obj) => TYPE_NAMES[typeOf(obj)];
function paramsOf(obj) {
  if (obj.type !== 'acoustic') return PARAM_TYPES[obj.type];
  const defs = acousticParams(obj.p.model);
  if (obj.p.model !== VOCAL_MODEL) return defs;
  const own = defs.filter(d => d.k !== 'model');
  return obj.p.voice >= 2 ? own : own.map(d => d.k === 'voice' ? { ...d, max: 1 } : d);
}
// lines of the lists under TYPE, NAME and PRESET (the page starts at line 2: g.oy = 1)
const VISIBLE = 12;
const SMP_VISIBLE = 9;

export const currentInst = (app) => app.project.instruments[app.ui.instId];
const instIds = (p) => Object.keys(p.instruments).map(Number).filter((x) => x > 0 && x < 256).sort((a, b) => a - b);

export function cycleInst(app, d) {
  const ids = instIds(app.project);
  if (!ids.length) return;
  const i = ids.indexOf(app.ui.instId);
  app.ui.instId = ids[wrap((i < 0 ? 0 : i) + d, ids.length)];
  app.ui.last.inst = app.ui.instId;
  const next = app.project.instruments[app.ui.instId];
  if (isVocalPage(next?.type)) {
    app.focusAcoustic?.(next);
    Object.assign(app.ui.inst, {view:'params', col:0, row:0, tcol:0});
  }
}

/* ---------- the views of an instrument ----------
   The line under PRESET says which part of it is shown: KNOBS (what one turns most: a front for the SYNTHS, six knobs for an ACOUSTIC),
   all its values (PARAMS, a synth's MODULES, a kit's PADS), and its ENVELOPE. Every instrument opens with the first. SINGER has areas
   of its own there (singer.js). The line is the cursor's row 2.5, so the rows below it keep their numbers. */
const VIEW_ROW = 2.5, DEEP = { synth: 'MODULES', kit: 'PADS', choir: 'VOICE' };
const isFront = (obj) => !!ENGINES[obj.type] && !macrosOf(obj); // (a CLASSIC preset has six knobs of its own)
const viewsOf = (obj) => {
  if (obj.type === 'singer') return [];
  const deep = ['params', DEEP[obj.type] ?? 'PARAMS'], env = ['env', 'ENVELOPE'], knobs = ['knobs', 'KNOBS'];
  return isVocalPage(obj.type) ? [deep, knobs, env] : macrosOf(obj) || isFront(obj) ? [knobs, deep, env] : [deep, env];
};
export const viewNow = (app, obj) => { const c = app.ui.inst, all = viewsOf(obj); if (!all.length) return c.area === 4 ? 'env' : 'params'; const v = (c.viewId ?? app.ui.instId) === app.ui.instId ? c.view : null; return all.some(([k]) => k === v) ? v : all[0][0]; };
function setView(app, view) { const c = app.ui.inst; if (c.view !== 'env') c.before = c.view; Object.assign(c, { view, viewId: app.ui.instId, top: 0, col: 0 }); }
/** The envelopes, large, and back to what was there. */
export function toggleEnvelopes(app, obj, on = viewNow(app, obj) !== 'env') {
  const c = app.ui.inst;
  if (obj.type === 'singer') { if (on) { c.beforeArea = c.area ?? 0; Object.assign(c, { area: 4, row: 4, top: 0 }); } else Object.assign(c, { area: c.beforeArea ?? 0, row: 3, top: 0 }); return; }
  setView(app, on ? 'env' : viewsOf(obj).some(([k]) => k === c.before) ? c.before : null); c.row = on ? 3 : VIEW_ROW;
}
function drawViews(app, g, obj) {
  const c = app.ui.inst, now = viewNow(app, obj), on = c.row === VIEW_ROW; let x = 0;
  for (const [k, name] of viewsOf(obj)) { g.put(x, 4, ` ${name} `, k === now ? (on ? 'i c' : 'i') : on ? 'h' : '').zone(x, 4, name.length + 2, 1, name, `data-instview="${k}"`); x += name.length + 3; }
}
const VIEW_ABOUT = { knobs: 'WHAT YOU TURN MOST', params: 'ALL ITS VALUES', env: 'HOW IT STARTS, HOLDS AND FADES' };
/** The key an instrument is heard at with PLAY: where it is at home. */
export function hearKey(obj) {
  if (obj.type === 'acoustic' || obj.type === 'singer' || isVocalPage(obj.type)) return auditionKey(obj);
  if (plays(obj)) return 60;
  const set = obj.macros?.set; return (set && CLASSIC_PRESETS.map((f) => f()).find((x) => x.name === set)?.note) ?? FACTORY[obj.type]?.map((f) => f()).find((x) => x.name === obj.name)?.note ?? 48;
}

/* ---------- type switching keeps what you had, so cycling through types loses nothing ---------- */
const typeCache = new Map(); // instId -> { synth, kit, sampler }
/** A loaded project starts without the previous project's cached types. */
export function clearTypeCache() { typeCache.clear(); }
export function defaultOf(type) {
  if (isVocalPage(type)) {
    const x = voicePresets[0]();
    delete x.label; delete x.note;
    x.name = 'INIT';
    return x;
  }
  if (type === 'macry') return macryPreset('INIT');
  if (type === 'fm') return fmPreset('INIT');
  if (type === 'grain') return GRAIN_PRESETS[0]();
  if (type === 'singer') return defaultSinger();
  if (type === 'acoustic') { const x = acousticPreset('NYLON'); delete x.note; return x; }
  return type === 'kit' ? kitPreset('STUDIO') : type === 'sampler' ? samplerPreset('CHOPS') : synthPreset('INIT');
}
export function setInstType(app, id, type) {
  const p = app.project;
  const old = p.instruments[id];
  const cache = typeCache.get(id) ?? {};
  if (old) { cache[typeOf(old)] = old; if (ENGINES[old.type]) cache.engine = old.type; }
  typeCache.set(id, cache);
  p.instruments[id] = cache[type] ?? migrateInst(defaultOf(type));
  // the table and TABLE TIC belong to the instrument slot: they come along to the new type
  const now = p.instruments[id];
  if (old) { now.tic = old.tic ?? 1; if (old.table) now.table = old.table; else delete now.table; }
  Object.assign(app.ui.inst, { view: null, before: null, col: 0, top: 0, area: 0 }); // each begins with its first view
  if (type === 'acoustic' || type === 'singer' || isVocalPage(type)) app.focusAcoustic?.(now);
  app.engine.instrumentReplaced(id);
  if (plays(p.instruments[id])) app.engine.samples.ensure(p.instruments[id].sample);
}

/* ---------- labels ---------- */
function shortName(m) { return MODULES[m.type].short + ((m.name.match(/\d+/) ?? [''])[0]); }
export function portLabel(inst, ref) {
  if (!ref) return '---';
  const [id, port] = ref.split('.');
  const m = inst.modules.find((x) => x.id === id);
  return m ? `${shortName(m)} ${port}` : '?';
}
function portCls(inst, ref) {
  const [id, port] = ref.split('.');
  const m = inst.modules.find((x) => x.id === id);
  return m ? TYPE_CLS[portType(m.type, port)] : 'd';
}
const ports = (inst, kind) => inst.modules.flatMap((m) => MODULES[m.type][kind].map((x) => `${m.id}.${x}`));

function summary(m) {
  const p = m.p;
  const f = (k) => MODULES[m.type].params.find((x) => x.k === k).fmt(p[k]);
  switch (m.type) {
    case 'note': return `${f('mode')} GL ${f('glide')}`;
    case 'osc': return `${WAVES[p.wave]} ${f('oct')} ${f('fine')}${p.uni ? ` x${[1, 3, 5, 7][p.uni]}` : ''}`;
    case 'noise': return `COLOUR ${f('color')}`;
    case 'mixer': return '3 IN';
    case 'filter': return `${FILTER_MODES[p.mode]} ${f('cutoff')}`;
    case 'amp': return f('level');
    case 'lfo': return `${WAVES[p.wave]} ${MODULES.lfo.params[2].fmtCtx(p.rate, p) ?? f('rate')}`;
    case 'env': return `A${f('a')} R${f('r')}`;
    case 'chorus': return `MIX ${f('mix')}`;
    case 'output': return `${ROUTES[p.route ?? 0]} ${f('vol')}`;
    default: return '';
  }
}

/** Does the instrument bring a table along (TABLE left the map on 22.12.2026; songs that use one keep it)? */
export const hasTable = (obj) => !!obj?.table?.rows?.some((r) => r.n || r.v !== null || r.fx.some(Boolean));
/** The top row: the type. */
function typeRow(g, y, obj, active, tcol = 0) {
  g.put(0, y, 'TYPE', active ? 'h b' : 'd');
  if (!obj) { g.put(9, y, '-------', active ? 'i c' : 'd'); return; }
  const onType = active && tcol === 0;
  g.put(9, y, typeName(obj), onType ? 'i c' : 'h');
  if (onType) g.put(9 + typeName(obj).length + 1, y, '◀▶', 'a');
  // an older song's instrument with a table: how fast it runs, EDIT opens it
  if (hasTable(obj)) g.put(20, y, 'TABLE', active && tcol === 1 ? 'h b' : 'd').put(26, y, hex(obj.tic ?? 1), active && tcol === 1 ? 'i c' : 'a').put(28, y, '▸', 'a');
}
function nameRow(g, y, name, cursorChar, active) {
  g.put(0, y, 'NAME', active ? 'h b' : 'd');
  const s = name.padEnd(8).slice(0, 8);
  [...s].forEach((ch, i) => g.put(9 + i, y, ch === ' ' ? '·' : ch, active && i === cursorChar ? 'i c' : ch === ' ' ? 'd' : 'h'));
}
function editName(obj, ui, dir) {
  pinLevel(obj);
  const s = obj.name.padEnd(8).slice(0, 8).split('');
  const i = ui.inst.char;
  const k = CHARS.indexOf(s[i]);
  s[i] = CHARS[wrap((k < 0 ? 0 : k) + ({ left: -1, right: 1, up: 10, down: -10 }[dir]), CHARS.length)];
  obj.name = s.join('').trimEnd() || 'NONAME';
}
function presetRow(g, y, active, col, label = 'PRESET', cables = false) {
  g.put(0, y, label, active ? 'h b' : 'd');
  g.put(9, y, ' LOAD▸', active && col === 0 ? 'i c' : '').put(16, y, ' SAVE ', active && col === 1 ? 'i c' : '');
  if (cables) g.put(22, y, cables, active && col === 2 ? 'i c' : 'a');
}
/** A kit with electric pads can be turned into simulated drums with one press (PRESET row). */
const electricPads = (obj) => (obj?.type === 'kit' ? obj.pads.filter((x) => x.model < DRUM_SAMPLE).length : 0);

/* ---------- preset browser ---------- */
const FACTORY = { synth: SYNTH_PRESETS, kit: KIT_PRESETS, voice: VOICE_PRESETS, sampler: SAMPLER_PRESETS, macry: MACRY_PRESETS, fm: FM_PRESETS, acoustic: ACOUSTIC_PRESETS, singer: singerPresets, grain: GRAIN_PRESETS };
/** The types whose presets stand on shelves by the kind of sound (`shelves`): SYNTH, whichever engine, and ACOUSTIC. */
const shelfCat = (cat) => (ENGINES[cat] ? 'synth' : cat === 'acoustic' ? cat : null);
/** The second tab of a preset list, or null. */
const altTab = (cat) => (cat === 'kit' || cat === 'voice' ? 'electric' : null);
function presetList(cat, tab = null) {
  // drums: the real ones, and on the second tab the drum machines (and what was saved with the old electric models)
  const real = (x) => (cat === 'voice' ? !isMachine(x) : (x.pads ?? []).filter(isMachine).length < 3), drum = cat === 'kit' || cat === 'voice', ours = (x) => !drum || real(x) === (tab !== 'electric');
  // what was kept of the old VOCAL and VOCODER stands with SINGER now; the voices load as what they were
  const solo = (x) => x.type === 'acoustic' && x.p?.model === VOCAL_MODEL, own = (from, ok = () => true) => storage.presets(from).filter((x) => ok(x.data ?? {})).map((x) => ({ ...x, cat: from }));
  const users = cat === 'singer' ? [...own('singer'), ...own('vocoder'), ...own('choir'), ...own('acoustic', solo)] : own(cat, (x) => !solo(x)), kindOf = (x) => (cat === 'singer' && isRecorded(x) ? x.type : undefined);
  return [
    ...(FACTORY[cat] ?? []).filter((f) => !drum || ours(f())).map((f) => { const x = f(); return { src: 'F', name: x.label ?? x.name, note: x.note, group: cat === 'voice' ? drumTitle(x.model) : undefined, make: () => clone(x) }; }),
    ...users.filter((x) => ours(x.data ?? {})).map((x) => ({ src: 'U', name: x.name, cat: x.cat, kind: kindOf(x.data ?? {}), make: () => (cat === 'voice' ? migrateVoice(clone(x.data), x.v) : cat === 'kit' ? migrateKit(clone(x.data), x.v) : migrateInst(clone(x.data))) })),
  ];
}
export function previewInstrument(s) {
  return s.cat === 'acoustic' ? shelves(s.cat)[s.shelf ?? 0]?.[1][s.row]?.make() : null;
}
// (saved drums carry the version since v7; those without one are from before)
function migrateVoice(pad, v = 6) { migratePad(pad); return v < 7 ? cleaned(pad) : pad; }
function migrateKit(inst, v = 6) { migrateInst(inst); if (v < 7) inst.pads.forEach(cleaned); return inst; }
function openPresets(app, cat) {
  const o = currentInst(app), old = cat === 'choir' || (cat === 'acoustic' && o?.p?.model === VOCAL_MODEL); // an old VOCAL finds its like at SINGER
  app.ui.presets = shelfCat(cat) && !old ? { cat: shelfCat(cat), top: 0, ...shelfOf(shelfCat(cat), o), back: app.ui.screen } : { cat: old ? 'singer' : cat, tab: 'own', row: 0, top: 0, back: app.ui.screen };
  app.go('presets');
}
function savePreset(app, cat, obj) {
  const ok = storage.savePreset(cat, { name: obj.name, v: VERSION, data: clone(obj) });
  app.msg(ok ? `SAVED ${obj.name} TO USER PRESETS` : 'SAVING NOT POSSIBLE IN THIS BROWSER');
}

/* ---------- sampler helpers ---------- */
export function sampleLabel(app, id) {
  const e = app.engine.samples.info(id);
  if (!e) return `${id ?? '--'} MISSING`;
  return `${e.id} ${e.name}`;
}
function sampleState(app, id) {
  const lib = app.engine.samples;
  const e = lib.info(id);
  if (!e) return 'MISSING';
  if (e.failed) return 'NOT FOUND';
  if (!e.ch) { lib.ensure(id); return 'LOADING'; }
  return `${lib.seconds(id).toFixed(1)}S`;
}

/* ================= INSTRUMENT ================= */
export const inst = {
  help: {
    about: 'THE SOUND OF THIS TRACK. LOAD A PRESET, OR CHANGE THE TYPE ON THE TOP LINE AND TURN ITS KNOBS.',
    keys: [['PLAY', 'LISTEN, AS LONG AS YOU HOLD IT'], ['A+ARROWS', 'CHANGE A VALUE'], ['KNOBS, PARAMS ...', 'LEFT/RIGHT: OTHER VIEW'], ['OPT', 'ENVELOPE, AND BACK'], ['A+LEFT/RIGHT ON TYPE', 'CHANGE THE TYPE'], ['A ON LOAD/SAVE', 'PRESETS'], ['SHIFT+UP', 'MODS (LFOS, ENVELOPES)'],
      ['A ON SAMPLE', 'SAMPLE LIST, IMPORT'], ['A ON MODULE', 'OPEN ITS KNOBS (SYNTH)'], ['A ON PATCH', 'THE CABLES (SYNTH)'],
      ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT'], ['SHIFT+B / SHIFT+A', 'COPY / PASTE'], ['SHIFT+LEFT', 'PHRASE']],
  },
  helpFor(app) {
    const obj = currentInst(app);
    if (obj?.type === 'kit') return {
      about: 'A DRUM KIT: 16 PADS, EACH A REAL DRUM, A DRUM MACHINE OR A SAMPLE.',
      keys: [['A ON LOAD/SAVE', 'WHOLE KITS'], ['PLAY', 'LISTEN TO THE PAD'], ['A ON PAD', 'OPEN ITS SOUND (PAGE D)'], ['SHIFT+DOWN', 'PLAY THE KIT ON PADS (L)'],
        ['RIGHT ON PAD', 'MODEL, LEVEL, ROUTE, CHOKE'], ['RT', 'FX: TRACK EFFECTS, DR: DRY'], ['CH', 'SAME NUMBER: CUT EACH OTHER'], ['FILTER', 'ONE FILTER FOR THE KIT'],
        ['ENVELOPE, OR OPT', 'HOLD, DRIVE, BEND, WANDER'], ['ACOUST', 'NEW DRUMS FOR OLD PADS'],
        ['A+LEFT/RIGHT ON TYPE', 'CHANGE THE TYPE'], ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT'], ['SHIFT+UP', 'MODS (LFOS, ENVELOPES)'], ['SHIFT+B / SHIFT+A', 'COPY / PASTE']],
    };
    if (obj?.type === 'singer') return {
      about: 'SPEAKS, RAPS OR SINGS A TEXT IN ENGLISH. WRITE THE TEXT, CHOOSE A VOICE AND A MODE (PERF), THEN PLAY OR WRITE NOTES.',
      keys: [['TEXT', 'WHAT IT SAYS. SOUNDS: FIX A WORD'], ['VOICE', 'WHO SINGS, ONE OR A CHOIR'], ['EXPR', 'MOOD, SCOOP, VIBRATO, FALL'], ['PERF', 'SPEAK, RHYTHM OR SING'],
        ['SING', 'A NOTE: THE NEXT SYLLABLE'], ['GLD ON A NOTE', 'HOLDS THE SYLLABLE (MELISMA)'], ['SYL05 / SYL81', 'SYLLABLE 5 / LINE 2'], ['SYL00', 'KEEPS THE SYLLABLE'], ['RHYTHM', 'A NOTE: A LINE IN TIME'],
        ['TWO KEYS HELD', 'SAME SYLLABLE, NEW NOTE'], ['BRH / VIB', 'BREATH / VIBRATO ON A NOTE'], ['SHIFT+UP', 'MODS'], ['A ON LOAD/SAVE', 'PRESETS'], ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT']],
    };
    if (!obj || (obj.type !== 'acoustic' && !isVocalPage(obj.type))) return inst.help;
    let about, keys;
    if (obj.type === 'choir') {
      about = 'A CHOIR SINGS YOUR NOTES. VOICE SETS THE MIX OF WOMEN AND MEN. CHANGE THE VOWEL WHILE A NOTE SOUNDS.';
      keys = [['VOICE', 'FEMALE / MIXED / MALE'], ['VOWELS', 'TAP A E I O U'], ['A+LEFT/RIGHT', 'MIX OR VOWEL'], ['A+B', 'BACK TO THE START VALUE']];
    } else if (expressiveReed(obj.p.model)) {
      about = 'A WIND INSTRUMENT: BREATH DRIVES THE TONE. THE COMMAND BRH IN PHRASE MAKES A HELD NOTE SWELL OR FADE.';
      keys = [['BRH00 / BRHFF', 'NO AIR / FULL PRESSURE'], ['REED', 'HARDNESS OF THE REED'],
        ['AIR', 'BREATH NOISE'], ['GLD18', 'SLIDE INTO THIS NOTE']];
    } else if (pluckedStrings(obj.p.model)) {
      about = obj.p.model === 20 ? 'A SITAR: JAWARI SETS THE BUZZ, STRINGS THE RING OF THE OPEN STRINGS. GLD SLIDES BETWEEN NOTES.' :
        'PLUCKED STRINGS. STRUM A CHORD: CHD50 STR03 ON ONE NOTE IN PHRASE. DMPD0 TWO STEPS LATER STOPS IT.';
      keys = [['STR03 / STR83', 'STRUM DOWN / UP (WITH CHD)'], ['DMP00 / DMPFF', 'LET RING / MUTE'], ['PUP02 / PDN02', 'BEND UP / DOWN 2 SEMITONES'], ['GLD18', 'SLIDE INTO THIS NOTE'],
        ['DEL02', 'START THE CHORD LATER'], ['PIT / FIN', 'SEMITONES / CENTS'], ['VELOCITY', 'HARDER = BRIGHTER']];
    } else {
      about = 'A REAL INSTRUMENT, CALCULATED WHILE YOU PLAY. LOAD A PRESET OR CHOOSE A MODEL. LOUD NOTES SOUND HARDER.';
      keys = [['PLAY IN LOAD', 'LISTEN TO A PRESET'], ['RANGE', 'ONLY REAL NOTES, OR ALL'], ['A+B ON KNOB', 'ERASE ITS CURVE / RESET']];
      if (obj.p.model === VOCAL_MODEL) keys[0] = ['VOICE / CAST', 'TYPE OF VOICE / SINGER'];
      if (obj.p.model === 12) keys[0] = ['THUMB / BOX', 'ATTACK / RESONANCE'];
      if (obj.p.model === 13) keys[0] = ['STRIKE / BLOOM', 'WHERE YOU HIT / SWELL'];
      if (obj.p.model === 15) keys[0] = ['TOUCH / STRIKE', 'HOW HARD / WHERE YOU HIT'];
      if ([3,8,19].includes(obj.p.model)) keys[0] = ['PEDAL DOWN', 'NOTES RING AFTER THE KEY'];
    }
    if (obj.type === 'acoustic') keys.push(['REC + PLAY', 'RECORDS KNOBS YOU TURN'], ['~ / A+B', 'HAS A CURVE / ERASE IT']);
    return { about, keys: [...keys, ['A ON TYPE', 'KNOBS / PARAMETERS'], ['A+LEFT/RIGHT ON TYPE', 'CHANGE TYPE'],
      ['PLAY', 'LISTEN, WHILE YOU HOLD IT'], ['OPT', 'ENVELOPE'], ['SHIFT+UP', 'MODS'], ['A ON TIC', 'INSTRUMENT TABLE'], ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT'],
      ['A ON LOAD/SAVE', 'PRESETS'], ['SHIFT+B / SHIFT+A', 'COPY/PASTE INST']] };
  },
  render(app) {
    const { ui } = app;
    const obj = currentInst(app);
    const c = ui.inst;
    const g = new Grid();
    if (!obj) {
      c.row = 0;
      title(g, 'INST', `${hex(ui.instId)} EMPTY`);
      who(g, app, { inst: false });
      g.oy = 1;
      typeRow(g, 1, null, true);
      g.put(0, 3, 'NO INSTRUMENT HERE YET.', 'd');
      g.put(0, 4, 'DRUMS, SYNTH, ACOUSTIC,', 'd').put(0, 5, 'SINGER, GRAIN, SAMPLER.', 'd');
      rightPanel(g, app, 'inst');
      info(g, app, [['EDIT MAKES A SYNTH, EDIT+←→ OTHER TYPES', 'd']]);
      hints(g, [['A+←→', 'TYPE'], ['A', 'SYNTH'], ['B+←→', 'INST']]);
      return g;
    }
    // the cursor row stays when the instrument changes (phrase cursor, OPT, MODS): keep it inside this one's rows
    c.row = clamp(c.row, 0, rowCount(obj, app) - 1);
    title(g, 'INST', `${hex(ui.instId)} ${obj.name}`);
    who(g, app, { inst: false });
    g.oy = 1;
    const view = viewNow(app, obj), deep = view === 'params';
    if (isVocalPage(obj.type)) c.col = clamp(c.col ?? 0, 0, 1);
    typeRow(g, 1, obj, c.row === 0, clamp(c.tcol ?? 0, 0, hasTable(obj) ? 1 : 0));
    nameRow(g, 2, obj.name, c.char, c.row === 1);
    presetRow(g, 3, c.row === 2, c.col, 'PRESET', obj.type === 'synth' && deep ? ' PATCH▸' : deep && electricPads(obj) ? ' ACOUST' : false);
    if (deep && electricPads(obj)) g.zone(22, 3, 7, 1, 'Electric pads become acoustic drums', 'data-toreal="1"');
    // the notes it really has, right of its name (an old solo voice: who sings, and what)
    const says = obj.type === 'acoustic' && obj.p.model === VOCAL_MODEL ? `${VOICES[obj.p.voice]} ${VOWELS[obj.p.vowel]}` : (obj.type === 'acoustic' && obj.p.model) || isVocalPage(obj.type) ? rangeLabel(obj) : '';
    g.put(29 - says.length, 2, says, 'd');
    drawViews(app, g, obj);
    if (c.row === VIEW_ROW) { info(g, app, [[VIEW_ABOUT[view], 'd']]); hints(g, [['←→', 'VIEW'], ['↓', 'INTO IT'], ['PLAY', 'LISTEN']]); }
    if (view === 'env' && obj.type !== 'singer') { rightPanel(g, app, 'inst'); renderEnvelopes(app, g, obj); if (c.row < 3 && c.row !== VIEW_ROW) headerInfo(app, g, obj); return g; }
    if (view === 'knobs') return renderKnobs(app, g, obj);
    if (isVocalPage(obj.type)) {
      renderChoir(g,app,obj);
      rightPanel(g,app,'inst');
      if(c.row<3)headerInfo(app,g,obj);
      return g;
    }
    if (obj.type === 'singer') { rightPanel(g, app, 'inst'); return renderSinger(app, g, obj, headerInfo, curveOn); }
    if (plays(obj)) return renderSampler(app, g, obj);
    if (paramsOf(obj)) return renderParamInst(app, g, obj, paramsOf(obj));
    const isKit = obj.type === 'kit';
    const items = isKit ? obj.pads : obj.modules;
    // a kit has one more row before its pads: FILTER (cut and resonance over all pads)
    const first = isKit ? 4 : 3, top = isKit ? 7 : 6, VIS = isKit ? VISIBLE - 1 : VISIBLE;
    const sel = c.row - first;
    if (sel >= 0) { if (sel < c.top) c.top = sel; if (sel >= c.top + VIS) c.top = sel - VIS + 1; } else c.top = 0;
    if (isKit) {
      const f = obj.p ?? { cutoff: 255, reso: 0 };
      const on = c.row === 3;
      g.put(0, 5, 'FILTER', on ? 'h b' : 'd');
      KIT_FILTER.forEach((d, k) => g.put(9 + k * 11, 5, `${d.label} ${d.fmt(f[d.k] ?? d.def)}`, on && Math.min(c.col, 1) === k ? 'i c' : (f[d.k] ?? d.def) !== d.def ? 'a' : ''));
      [[3, 'VOICE'], [9, 'MODEL'], [15, 'LEVEL'], [24, 'RT'], [27, 'CH']].forEach(([x, name], i) => g.put(x, 6, name, sel >= 0 && c.col === i ? 'h b' : 'd'));
    } else g.put(3, 5, 'MODULE', 'd').put(12, 5, 'SETTING', 'd');
    for (let i = 0; i < VIS; i++) {
      const idx = c.top + i;
      const y = top + i;
      const it = items[idx];
      if (!it) break;
      const cur = idx === sel;
      if (isKit) {
        const s = (col) => cur && c.col === col;
        g.put(0, y, hex(idx + 1), cur ? 'h b' : 'd').put(3, y, it.name.padEnd(6).slice(0, 6), s(0) ? 'i c' : cur ? 'h' : '');
        g.put(10, y, DRUM_NAMES[it.model], s(1) ? 'i c' : '');
        g.put(16, y, hex(it.p.level), s(2) ? 'i c' : '');
        const on = Math.round((it.p.level / 255) * 4);
        g.put(19, y, '■'.repeat(on), 'a').put(19 + on, y, '·'.repeat(4 - on), 'd');
        g.put(24, y, ROUTE_SHORT[it.route ?? 0], s(3) ? 'i c' : it.route ? 'h' : 'd').put(27, y, it.choke ? String(it.choke) : '-', s(4) ? 'i c' : 'd');
      } else {
        g.put(0, y, hex(idx), cur ? 'h b' : 'd').put(3, y, it.name.padEnd(8), cur ? 'i c' : it.off ? 'd' : 'h');
        g.put(12, y, it.off ? 'BYPASSED' : summary(it).slice(0, 16), it.off ? 'd' : '');
        if (cur) g.put(28, y, '▸', 'a'); // EDIT opens the module
      }
    }
    if (c.top + VIS < items.length) g.put(28, 17, '▼', 'd');
    if (c.top > 0) g.put(28, top, '▲', 'd');
    rightPanel(g, app, 'inst');
    if (c.row < 3) headerInfo(app, g, obj);
    else if (isKit && c.row === 3) {
      info(g, app, [['ONE FILTER FOR THE WHOLE KIT', 'd']]);
      hints(g, [['A+←→', '±1'], ['A+↑↓', '±16'], ['PLAY', 'LISTEN']]);
    } else if (isKit) {
      const pad = obj.pads[sel];
      if (c.col === 3) info(g, app, [['FX: THROUGH THE TRACK EFFECTS. DR: DRY', 'd']]);
      else info(g, app, [[`PAD ${sel + 1} ${pad.name}`, 'h'], [`  ${drumTitle(pad.model)}  NOTE ${['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'][sel % 12]}${4 + Math.floor(sel / 12)}`, 'd']]);
      hints(g, c.col === 0 ? [['A', 'OPEN'], ['PLAY', 'LISTEN'], ['→', 'COLUMNS']] : [['A+←→', 'CHANGE'], ['PLAY', 'LISTEN'], ['←', 'NAME']]);
    } else {
      const m = obj.modules[sel];
      const ins = obj.cables.filter((x) => x && x.to.startsWith(`${m.id}.`)).map((x) => `${x.to.split('.')[1]}←${portLabel(obj, x.from).split(' ')[0]}`);
      info(g, app, [[m.name, 'h'], ['  ' + (ins.join(' ') || 'NO INPUTS').slice(0, 32), ins.length ? '' : 'd']]);
      hints(g, [['A', 'OPEN'], ...(m.type === 'note' || m.type === 'output' ? [] : [['A+B', m.off ? 'ON' : 'BYPASS']]), ['PLAY', 'LISTEN']]);
    }
    return g;
  },
  /** Every electric pad of this kit becomes the simulated drum it stands for; samples stay. */
  acoustic(app) {
    const { ui, project: p, engine } = app, obj = currentInst(app), n = electricPads(obj);
    if (!n) return;
    const pads = obj.pads.map(toReal);
    p.instruments[ui.instId] = { ...obj, pads };
    delete p.instruments[ui.instId].trimDb;
    ui.inst.col = 0;
    engine.instrumentReplaced(ui.instId);
    app.hitPad(ui.instId, 0);
    app.msg(`${n} PADS REPLACED WITH NEW DRUMS`);
  },
  tap(app, k) { singerTap(app, k); },
  /** A finger on a switch, a lamp or the wiring of a front. */
  tapFront(app, at) { const obj = currentInst(app); if (obj && viewNow(app, obj) === 'knobs' && isFront(obj)) frontTap(app, obj, curveOn, at); },
  /** The pad PLAY lets one hear: the one under the cursor. */
  padAt(app) { const c = app.ui.inst, obj = currentInst(app); return viewNow(app, obj) === 'params' && c.row >= 4 ? c.row - 4 : app.ui.pad ?? 0; },
  input(app, ev) {
    const { ui, project: p, engine } = app;
    const c = ui.inst;
    const obj = currentInst(app);
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) { cycleInst(app, ev.dir === 'left' ? -1 : 1); c.row = Math.min(c.row, 2); return true; }
    if (ev.type === 'opt') { ui.instId = clamp(ui.instId + (ev.dir === 'up' ? -16 : 16), 1, 255); c.row = Math.min(c.row, 2); return true; }
    if (!obj) {
      if (ev.type === 'edit' && (ev.dir === 'left' || ev.dir === 'right')) {
        const type = TYPES.at(ev.dir === 'right' ? 0 : -1);
        setInstType(app, ui.instId, type);
        app.msg(`${TYPE_NAMES[type]} CREATED. EDIT+←→ CHANGES THE TYPE`);
        return true;
      }
      if (ev.type === 'a') { setInstType(app, ui.instId, 'synth'); app.msg('SYNTH CREATED. EDIT+←→ CHANGES THE TYPE'); return true; }
      return false;
    }
    if (ev.type === 'instView') { // a finger on the line of views, or on the picture of the envelope
      if (!viewsOf(obj).length) toggleEnvelopes(app, obj, true); else if (viewsOf(obj).some(([k]) => k === ev.what)) { setView(app, ev.what); c.row = VIEW_ROW; } else toggleView(app, obj);
      return true;
    }
    if (ev.type === 'nextEnvelope') { nextEnvelope(app, obj); return true; }
    c.row = clamp(c.row, 0, rowCount(obj, app) - 1);
    // an OPT tap (not part of a combination) opens the envelopes of this instrument
    if (ev.type === 'b') { if (obj.type === 'kit' && c.row >= 4) { ui.pad = c.row - 4; ui.pads.i = ui.pad; } toggleEnvelopes(app, obj); return true; }
    switch (ev.type) {
      case 'selToggle': ui.clipInst = clone(obj); app.msg(`INSTRUMENT ${hex(ui.instId)} COPIED`); return true;
      case 'paste':
        if (!ui.clipInst) { app.msg('NOTHING TO PASTE'); return true; }
        p.instruments[ui.instId] = clone(ui.clipInst);
        engine.instrumentReplaced(ui.instId);
        app.msg('INSTRUMENT PASTED');
        return true;
      default:
    }
    // the line of views stands between PRESET and what it shows
    const view = viewNow(app, obj);
    if (viewsOf(obj).length) {
      const up = ev.type === 'move' && ev.dir === 'up', down = ev.type === 'move' && ev.dir === 'down';
      if ((c.row === 2 && down) || (c.row === 3 && up)) { c.row = VIEW_ROW; return true; }
      if (c.row === VIEW_ROW) {
        if (up || down) c.row = up ? 2 : 3;
        else if ((ev.type === 'move' || ev.type === 'edit') && (ev.dir === 'left' || ev.dir === 'right')) { const l = viewsOf(obj).map(([k]) => k), to = l[clamp(l.indexOf(view) + (ev.dir === 'left' ? -1 : 1), 0, l.length - 1)]; if (to !== view) setView(app, to); }
        return ev.type === 'move' || ev.type === 'edit' || ev.type === 'a' || ev.type === 'del';
      }
      if (view === 'env' && c.row >= 3) {
        if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rowCount(obj, app)); return true; }
        return envelopeInput(app, ev, obj) || silent(app, ev);
      }
    }
    if (c.row === 0) {
      if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { c.row = ev.dir === 'down' ? 1 : rowCount(obj, app) - 1; return true; }
      // TABLE TIC, right of the type: 00 one row per note, 01-FE ticks per row
      const cols = hasTable(obj) ? 1 : 0;
      if (ev.type === 'move') { c.tcol = clamp((c.tcol ?? 0) + (ev.dir === 'right' ? 1 : -1), 0, cols); return true; }
      c.tcol = clamp(c.tcol ?? 0, 0, cols);
      if (c.tcol > 0) {
        if (ev.type === 'edit') { obj.tic = clamp((obj.tic ?? 1) + STEP[ev.dir], 0, 0xfe); return true; }
        if (ev.type === 'del') { obj.tic = 1; return true; }
        if (ev.type === 'a') { app.goView('table'); return true; }
        return ev.type === 'move';
      }
      if (ev.type === 'edit' && (ev.dir === 'left' || ev.dir === 'right')) {
        const type = TYPES[wrap(TYPES.indexOf(familyOf(obj)) + (ev.dir === 'left' ? -1 : 1), TYPES.length)];
        setInstType(app, ui.instId, type === 'synth' ? typeCache.get(ui.instId)?.engine ?? type : type); // what it was before
        c.tcol = 0; ui.msg = null; // (EDIT alone had switched knobs and parameters: that message is over)
        return true;
      }
      if (ev.type === 'a' && viewsOf(obj).some(([k]) => k === 'knobs')) { toggleView(app, obj); return true; }
      return ev.type === 'move' || ev.type === 'edit' || ev.type === 'a';
    }
    if (view === 'knobs') return knobInput(app, ev, obj);
    if (view === 'env') return headInput(app, ev, obj);
    if (isVocalPage(obj.type)) {
      if (c.row < 3) return paramInstInput(app, ev, obj, [null,null]);
      return pageInput(app,ev,obj);
    }
    if (obj.type === 'singer') return c.row < 3 ? headInput(app, ev, obj) : singerInput(app, ev, obj);
    if (plays(obj)) return samplerInput(app, ev, obj);
    if (paramsOf(obj)) return paramInstInput(app, ev, obj, paramsOf(obj));
    const isKit = obj.type === 'kit';
    const count = isKit ? 16 : obj.modules.length;
    const first = isKit ? 4 : 3; // a kit's FILTER row sits before its pads
    const rows = first + count;
    const sel = c.row - first;
    if (isKit && c.row === 3) {
      // FILTER: cut and resonance of the kit's own low pass, over all pads
      const f = (obj.p ??= { cutoff: 255, reso: 0 });
      if (ev.type === 'move' && (ev.dir === 'left' || ev.dir === 'right')) { c.col = ev.dir === 'left' ? 0 : 1; return true; }
      if (ev.type === 'edit') {
        const d = KIT_FILTER[c.col ? 1 : 0];
        f[d.k] = clamp((f[d.k] ?? d.def) + STEP[ev.dir], 0, 255);
        engine.paramChanged(ui.instId);
        return true;
      }
      if (ev.type === 'a' || ev.type === 'aUp') return silent(app, ev);
      if (ev.type === 'del') { const d = KIT_FILTER[c.col ? 1 : 0]; f[d.k] = d.def; engine.paramChanged(ui.instId); return true; }
    }
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rows); return true; }
        if (c.row === 1) c.char = clamp(c.char + (ev.dir === 'left' ? -1 : 1), 0, 7);
        else if (c.row === 2) c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, isKit && !electricPads(obj) ? 1 : 2);
        else if (isKit) c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, 4);
        return true;
      case 'a':
        if (c.row === 2) {
          const cat = isKit ? 'kit' : 'synth';
          if (c.col === 2 && !isKit) { app.goView('cables'); return true; }
          if (c.col === 2) { inst.acoustic(app); return true; }
          if (c.col === 0) openPresets(app, cat); else savePreset(app, cat, obj);
          return true;
        }
        if (c.row >= first && isKit) {
          if (c.col === 0) { ui.pad = sel; ui.voiceKit = ui.instId; app.goView('voice'); }
          return true;
        }
        if (c.row >= 3) { ui.moduleId = obj.modules[sel].id; ui.module.row = 0; app.go('module'); return true; }
        return true;
      case 'edit':
        if (c.row === 1) { editName(obj, ui, ev.dir); return true; }
        if (c.row >= first && isKit) {
          const pad = obj.pads[sel];
          const s = Math.sign(STEP[ev.dir]);
          if (c.col === 1) setPadModel(app, pad, nextDrum(pad.model, s));
          if (c.col === 2) pad.p.level = clamp(pad.p.level + STEP[ev.dir], 0, 255);
          if (c.col === 3) pad.route = (pad.route ?? 0) ? 0 : 1;
          if (c.col === 4) pad.choke = wrap(pad.choke + s, 4);
          if (c.col >= 1 && c.col <= 3) app.hitPad(ui.instId, sel);
        }
        return true;
      case 'aUp': return isKit && c.row >= first && c.col ? silent(app, ev) : false;
      case 'del':
        if (c.row >= 3 && !isKit) {
          const m = obj.modules[sel];
          if (m.type === 'note' || m.type === 'output') return true;
          m.off = !m.off;
          engine.patchChanged(ui.instId);
          app.msg(`${m.name} ${m.off ? 'BYPASSED' : 'ON'}`);
        }
        return true;
      default: return false;
    }
  },
};

/** EDIT changes, PLAY sounds: a tap on EDIT where there is nothing to open says so. */
function silent(app, ev) { if (ev.type === 'aUp' && ev.tap) app.msg('PLAY: LISTEN. HOLD EDIT + ARROWS: CHANGE'); return ev.type === 'a' || ev.type === 'aUp'; }
function rowCount(obj, app) {
  const view = viewNow(app, obj);
  if (view === 'env' && obj.type !== 'singer') return 3 + envelopeRows(app, obj);
  if (view === 'knobs') return 6;
  if (obj.type === 'singer') return singerRows(app, obj);
  if (isVocalPage(obj.type)) return 5;
  if (plays(obj)) return 4 + smpParams(obj).length;
  if (paramsOf(obj)) return 3 + paramsOf(obj).length;
  return obj.type === 'kit' ? 4 + 16 : 3 + obj.modules.length;
}

function headerInfo(app, g, obj) {
  const c = app.ui.inst;
  const cat = typeOf(obj);
  if (c.row === 0 && c.tcol > 0 && hasTable(obj)) {
    const tic = obj.tic ?? 1;
    info(g, app, [['TABLE TIC ', 'd'], [hex(tic), 'h'], [tic === 0 ? ': EACH NOTE PLAYS THE NEXT ROW' : `: A NEW ROW EVERY ${tic}/6 STEP`, 'd']]);
    hints(g, [['A+←→', '±1'], ['A+↑↓', '±16'], ['A', 'TABLE']]);
  } else if (c.row === 0 && macrosOf(obj)) {
    const knobs = viewNow(app, obj) === 'knobs';
    info(g, app, [[`${obj.macros?.set ?? obj.name} `, 'h'], [knobs ? 'EDIT SHOWS ALL PARAMETERS' : 'EDIT SHOWS THE MAIN KNOBS', 'd']]);
    hints(g, [['A+←→', 'TYPE'], ['A', knobs ? 'PARAMS' : 'KNOBS'], ['B+←→', 'INST']]);
  } else if (c.row === 0) {
    info(g, app, [[typeName(obj), 'h'], ['. EDIT+←→ CHANGES THE TYPE', 'd']]);
    hints(g, [['A+←→', 'TYPE'], ['B+←→', 'INST'], ['SHIFT+←', 'PHRASE']]);
  } else if (c.row === 1) {
    info(g, app, [['NAME: EDIT+ARROWS CHANGE A LETTER', 'd']]);
    hints(g, [['A+←→', 'LETTER'], ['B+←→', 'INSTRUMENT']]);
  } else {
    info(g, app, [[[`${TYPE_NAMES[cat === 'choir' ? 'singer' : cat]} PRESETS, FACTORY AND YOURS`, `SAVES "${obj.name}" FOR ALL SONGS`, cat === 'kit' ? 'REPLACES OLD ELECTRONIC PADS WITH DRUMS' : 'THE CABLES BETWEEN THE MODULES'][c.col] ?? '', 'd']]);
    hints(g, [['A', ['OPEN LIST', 'SAVE', cat === 'kit' ? 'DO IT' : 'PATCH'][c.col] ?? ''], ['←→', 'CHOOSE'], ['SHIFT+↑', 'MODS']]);
  }
}

/* ---------- KNOBS of a CLASSIC instrument (macros.js): type, name, preset, then six knobs ----------
   Rows: 0 TYPE, 1 NAME, 2 PRESET, 3 and 4 the two rows of knobs (ui.inst.kcol picks one of three). */
function toggleView(app, obj) {
  const c = app.ui.inst, to = viewNow(app, obj) === 'knobs' ? 'params' : 'knobs', row = Math.min(c.row, 2);
  setView(app, to); c.row = row;
  app.msg(to === 'knobs' ? `${obj.macros?.set ?? obj.name} KNOBS` : `${typeName(obj)} ${DEEP[obj.type] ?? 'PARAMETERS'}`);
}
function knobMotion(app, obj, k) {
  if (obj.type !== 'acoustic') return {};
  const { ui, project } = app;
  const pid = phraseOfChannel(app, ui.track);
  const m = macrosOf(obj)[k], key = curveKey(m.path.slice(2)), old = project.motion?.[pid]?.[acousticKey(ui.instId, obj.p.model, k)];
  const raw = app.liveKnob?.(ui.track, key, ui.instId);
  const value = raw != null ? Math.round((raw - m.lo) * 255 / (m.hi - m.lo)) : app.player?.playing ? acousticValue(old, motionStep(ui.play, ui.track)) : null;
  return { pid, key, lane: !!old || !!app.knobMoves?.(ui.track, key, ui.instId), value };
}
const curveKey = (name) => (['vol', 'pan', 'cutoff', 'reso'].includes(name) ? name : `pm.${name}`);
/** For paramRows: the knobs of this instrument that a curve can move. mod: a synth's module, else null. */
const curveOn = (app, obj, mod = null) => (k) => {
  if (mod && (mod !== obj.modules.find((m) => m.type === mod.type) || !(mod.type === 'output' ? ['vol', 'pan'] : mod.type === 'filter' ? ['cutoff', 'reso'] : []).includes(k))) return null;
  const { track, instId } = app.ui, key = curveKey(k);
  return app.knobMoves?.(track, key, instId) ? { value: app.liveKnob?.(track, key, instId) ?? null } : null;
};
function heardKnob(app, obj, k) {
  const b = knobMotion(app, obj, k).value;
  if (b == null) return obj;
  const m = macrosOf(obj)[k];
  const value = Math.round(m.lo + (m.hi - m.lo) * b / 255);
  return { ...obj, p: { ...obj.p, [m.path.slice(2)]: value } };
}
/** Turn knob k to v and tell the engine what moved. */
function turnKnob(app, obj, k, v) {
  if (obj.type === 'acoustic' && app.onAcousticEdit?.(app.ui.instId, obj.p.model, k, clamp(Math.round(v), 0, 255))) return;
  const ch = setMacro(obj, k, v);
  const id = app.ui.instId, e = app.engine;
  if (ch.params) e.paramChanged(id);
  for (const m of ch.modules) e.paramChanged(id, m);
  if (ch.mods) e.modsChanged(id, false);
  if (ch.cables) e.patchChanged(id);
}
function knobDef(app, obj, k, active, focus) {
  const m = macrosOf(obj)[k];
  return {
    label: m.label, max: 255, active, dim: !macroUsable(obj, k), bipolar: m.kind === 'bi',
    mark: knobMotion(app, obj, k).lane ? '~' : '',
    get: () => macroValue(heardKnob(app, obj, k), k), fmt: () => macroText(heardKnob(app, obj, k), k), set: (v) => turnKnob(app, obj, k, v), focus,
  };
}
/** The values that have a knob on this page: the envelope below it does not show them twice. */
const onKnobs = (obj) => (macrosOf(obj) ?? []).filter((m) => m.path?.startsWith('p.')).map((m) => m.path.slice(2));
function renderKnobs(app, g, obj) {
  const c = app.ui.inst, defs = macrosOf(obj);
  c.row = clamp(c.row, 0, 5);
  rightPanel(g, app, 'inst');
  if (!defs) renderFront(app, g, obj, curveOn);
  else {
    c.kcol = clamp(c.kcol ?? 0, 0, 2);
    defs.forEach((m, k) => {
      const r = 3 + Math.floor(k / 3), col = k % 3;
      encoder(g, col * 9 + col, 5 + Math.floor(k / 3) * 4, 9, knobDef(app, obj, k, c.row === r && c.kcol === col, () => { c.row = r; c.kcol = col; }));
    });
  }
  renderStrip(app, g, obj, onKnobs(obj));
  if (c.row < 3) { if (c.row !== VIEW_ROW) headerInfo(app, g, obj); return g; }
  if (!defs || c.row === 5) return g;
  const k = (c.row - 3) * 3 + c.kcol, m = defs[k], ok = macroUsable(obj, k), v = macroText(heardKnob(app, obj, k), k);
  info(g, app, ok ? sayControl(m.label, v, m.about) : [['ITS MODULATORS WERE CHANGED ON PAGE M', 'r']]);
  hints(g, [['A+←→', 'TURN'], ['A+↑↓', '×16'], knobMotion(app, obj, k).lane ? ['A+B','ERASE ~'] : ['PLAY','LISTEN']]);
  return g;
}
function knobInput(app, ev, obj) {
  const { ui, engine } = app;
  const c = ui.inst;
  c.row = clamp(c.row, 0, 5);
  c.kcol = clamp(c.kcol ?? 0, 0, 2);
  const front = !macrosOf(obj), k = (c.row - 3) * 3 + c.kcol;
  if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) {
    const from = c.row; c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), 6);
    if (front && from >= 3 && from <= 4 && c.row >= 3 && c.row <= 4) { const { rows } = frontOf(app, obj, curveOn), a = rows[from - 3]; c.fcol = nearest(a[Math.min(c.fcol ?? 0, a.length - 1)], rows[c.row - 3]); }
    return true;
  }
  if (c.row === 5) return stripInput(app, ev, obj, onKnobs(obj), () => toggleEnvelopes(app, obj, true)) || silent(app, ev);
  if (front && c.row >= 3) return frontInput(app, ev, obj, curveOn) || silent(app, ev);
  switch (ev.type) {
    case 'move':
      if (c.row === 1) c.char = clamp(c.char + (ev.dir === 'left' ? -1 : 1), 0, 7);
      else if (c.row === 2) c.col = c.col ? 0 : 1;
      else c.kcol = clamp(c.kcol + (ev.dir === 'left' ? -1 : 1), 0, 2);
      return true;
    case 'a':
      if (c.row === 2) { if (c.col === 0) openPresets(app, obj.type); else savePreset(app, obj.type, obj); return true; }
      return true;
    case 'aUp': return c.row >= 3 && silent(app, ev);
    case 'edit':
      if (c.row === 1) { editName(obj, ui, ev.dir); return true; }
      if (c.row >= 3) {
        const step = macrosOf(obj)[k].path === 'p.vowel' ? Math.sign(STEP[ev.dir]) * 64 : STEP[ev.dir];
        turnKnob(app, obj, k, macroValue(heardKnob(app, obj, k), k) + step);
      }
      return true;
    case 'del':
      if (c.row >= 3 && isVocalPage(obj.type)) {
        const m = macrosOf(obj)[k], value = defaultOf(obj.type).p[m.path.slice(2)];
        turnKnob(app,obj,k,Math.round((value-m.lo)*255/(m.hi-m.lo)));
        return true;
      }
      if (c.row >= 3 && obj.type === 'acoustic') {
        const {pid, key, lane} = knobMotion(app, obj, k);
        if (lane) {
          dropCurve(app.project, pid, key, ui.instId);
          app.onAcousticErase?.(ui.instId, obj.p.model, k);
          app.msg('CURVE ERASED IN PHRASE ' + hex(pid));
          return true;
        }
        const m = macrosOf(obj)[k];
        const factory = obj.p.model === VOCAL_MODEL ? VOCAL_PRESETS[obj.p.voice * 5] : acousticDefault(obj.p.model);
        turnKnob(app, obj, k, macroValue(factory(), k));
        app.msg(m.label + ' MODEL DEFAULT');
        return true;
      }
      // back to where the knob stood when the preset was loaded
      if (c.row >= 3 && macroUsable(obj, k)) { turnKnob(app, obj, k, obj.macros.v0[k]); app.msg(`${macrosOf(obj)[k].label} RESET`); }
      return true;
    default: return false;
  }
}
/* ---------- MACRYSYN and FM SYNTH: type, name, preset, then their parameters ---------- */
const PVISIBLE = 12;
function renderParamInst(app, g, obj, defs) {
  const c = app.ui.inst;
  const sel = c.row - 3;
  if (sel >= 0) { if (sel < c.top) c.top = sel; if (sel >= c.top + PVISIBLE) c.top = sel - PVISIBLE + 1; } else c.top = 0;
  paramRows(g, 5, defs.slice(c.top, c.top + PVISIBLE), obj.p, sel - c.top, curveOn(app, obj));
  if (c.top + PVISIBLE < defs.length) g.put(22, 16, '▼', 'd');
  if (c.top > 0) g.put(22, 5, '▲', 'd');
  // FM: which operators modulate which, in one line
  if (obj.type === 'fm' && c.top === 0) {
    const w = FM_WIRING[obj.p.algo];
    g.put(16, 5, (w.mods.map(([m, t]) => `${m}>${t}`).join(' ') || 'NO MODULATION').slice(0, 13), 'd');
  }
  rightPanel(g, app, 'inst');
  if (c.row < 3) headerInfo(app, g, obj);
  else {
    const pd = defs[sel];
    const about = obj.type === 'macry' && pd.k === 'model' ? `BELOW: ${MACRY_ABOUT[obj.p.model].join(', ')}`
      : obj.type === 'macry' && ['harm', 'timbre', 'morph'].includes(pd.k) ? `${pd.label} HERE: ${MACRY_ABOUT[obj.p.model][['harm', 'timbre', 'morph'].indexOf(pd.k)]}`
      : obj.type === 'macry' && pd.k === 'color' ? '0: ONLY VOLUME FADES. HIGHER: DARKER TOO'
        : obj.type === 'fm' && pd.k === 'algo' ? `CARRIERS ${FM_WIRING[obj.p.algo].car.join(' ')}`
          : obj.type === 'acoustic' && pd.k === 'model' ? ACOUSTIC_ABOUT[obj.p.model]
          : obj.type==='acoustic' && obj.p.model===VOCAL_MODEL && ARTICULATORS.some(d=>d[0]===pd.k)
            ? ARTICULATORS.find(d=>d[0]===pd.k)[3]
          : pd.k === 'cast' ? 'THE SINGER. CHANGES WITH THE NEXT NOTE'
          : pd.k === 'vowel' ? 'CAN CHANGE WHILE A NOTE SOUNDS'
          : pd.k === 'voice' ? (obj.p.voice === 4 ? 'MIXED: WOMEN SING AN OCTAVE ABOVE MEN' : 'CHANGES WITH THE NEXT NOTE')
          : pd.k === 'range' ? 'NATURAL: NOTES IT REALLY HAS. FREE: ALL'
          : pd.k === 'pedal' ? 'DOWN: NOTES RING AFTER YOU LET GO'
          : pd.k === 'route' ? 'FX: THROUGH THE TRACK EFFECTS. DR: DRY' : '';
    info(g, app, about ? [[about, 'd']] : [[pd.label, 'd'], [' ', ''], [String(pd.fmt(curveOn(app, obj)(pd.k)?.value ?? obj.p[pd.k])), 'h']]);
    hints(g, [...PARAM_HINTS, ['PLAY', 'LISTEN'], ['B+←→', 'INST']]);
  }
  return g;
}

/** The three rows every instrument begins with (TYPE has its own part above): letters of the name, LOAD and SAVE. */
function headInput(app, ev, obj) {
  const c = app.ui.inst;
  if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rowCount(obj, app)); return true; }
  return paramInstInput(app, ev, obj, [null, null]);
}
function paramInstInput(app, ev, obj, defs) {
  const { ui, engine } = app;
  const c = ui.inst;
  const rows = 3 + defs.length;
  switch (ev.type) {
    case 'move':
      if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rows); return true; }
      if (c.row === 1) c.char = clamp(c.char + (ev.dir === 'left' ? -1 : 1), 0, 7);
      else if (c.row === 2) c.col = c.col ? 0 : 1;
      return true;
    case 'a':
      if (c.row === 2) { if (c.col === 0) openPresets(app, obj.type); else savePreset(app, obj.type, obj); return true; }
      return true;
    case 'aUp': return c.row >= 3 && silent(app, ev);
    case 'edit': {
      if (c.row === 1) { editName(obj, ui, ev.dir); return true; }
      if (c.row < 3) return true;
      const pd = defs[c.row - 3];
      if (!editParam(pd, obj.p, ev.dir)) return true;
      if (obj.type === 'acoustic' && ['model', 'voice', 'tune', 'range'].includes(pd.k)) {
        if (pd.k === 'model') {
          c.top = 0;
          // (the solo voices have their place at the type VOCAL)
          if (obj.p.model === VOCAL_MODEL) obj.p.model += ['left', 'down'].includes(ev.dir) ? -1 : 1;
          obj.p.model = Math.max(1, obj.p.model);
        }
        app.focusAcoustic?.(obj);
      }
      if (pd.k === 'route') engine.patchChanged(ui.instId); else engine.paramChanged(ui.instId);
      return true;
    }
    default: return false;
  }
}

/* ---------- sampler part of the instrument view ---------- */
function renderSampler(app, g, obj) {
  const c = app.ui.inst;
  const lib = app.engine.samples;
  const grain = obj.type === 'grain', ear = grain && obj.p.src, all = smpParams(obj);
  const e = lib.info(obj.sample);
  // SAMPLE row: the sample (column 0) and ●REC (column 1), which records the microphone into a new sample
  const recCol = c.row === 3 && c.col === 1, rec = app.ui.micRec;
  g.put(0, 5, ear ? 'HEARS' : 'SAMPLE', c.row === 3 ? 'h b' : 'd').put(9, 5, (ear ? `T${obj.p.src} ${app.project.tracks[obj.p.src - 1]?.name ?? '--'}` : sampleLabel(app, obj.sample)).slice(0, 13), c.row === 3 && !recCol ? 'i c' : 'h');
  if (!ear) g.put(23, 5, rec ? '■STOP' : '●REC', recCol ? 'i c' : rec ? 'r' : 'a').zone(22, 5, 7, 1, rec ? 'Stop recording' : 'Record the microphone', 'data-micrec="1"');
  const slices = SLICE_COUNTS[obj.p.slice];
  if (rec) {
    // recording: time and a level bar instead of the waveform
    const lv = rec.level(), n = Math.round(Math.min(1, lv) * 28);
    g.put(0, 6, `● REC ${rec.seconds().toFixed(1)}S OF ${rec.max}S`, 'r');
    g.put(0, 7, '■'.repeat(n), lv > 0.89 ? 'r' : 'a').put(n, 7, '·'.repeat(28 - n), 'd');
    g.put(0, 8, 'EDIT ON ■STOP ENDS IT', 'd');
  } else if (grain) g.gfx(0, 6, 28, 3, grainGraph(ear ? null : e?.peaks, obj.p, { size: grainSize(obj.p.size) / 1000, long: ear ? grainGrab(obj.p.grab) : lib.seconds(obj.sample) ?? 2 }, 28 * 8, 3 * 17));
  else if (e?.peaks) g.gfx(0, 6, 28, 3, sampleGraph(e.peaks, obj.p, slices, 28 * 8, 3 * 17, obj.p.slice === SLICE_FREE ? cutsOf(obj, lib) : null));
  else g.put(0, 7, e?.failed ? 'SAMPLE NOT FOUND HERE' : '· · ·', 'd');
  const sel = c.row - 4;
  if (sel >= 0) { if (sel < c.top) c.top = sel; if (sel >= c.top + SMP_VISIBLE) c.top = sel - SMP_VISIBLE + 1; } else c.top = 0;
  const defs = all.slice(c.top, c.top + SMP_VISIBLE);
  paramRows(g, 9, defs, obj.p, sel - c.top, curveOn(app, obj));
  if (c.top + SMP_VISIBLE < all.length) g.put(28, 17, '▼', 'd');
  if (c.top > 0) g.put(28, 9, '▲', 'd');
  rightPanel(g, app, 'inst');
  if (c.row < 3) headerInfo(app, g, obj);
  else if (c.row === 3 && recCol) {
    info(g, app, [['RECORDS THE MICROPHONE, UP TO 30 S', 'd']]);
    hints(g, [['A', rec ? 'STOP' : 'RECORD'], ['←', 'SAMPLE']]);
  } else if (c.row === 3 && ear) {
    info(g, app, [['GRAINS OF WHAT THAT TRACK JUST PLAYED', 'd']]);
    hints(g, [['A+←→', 'TRACK'], ['B+←→', 'INST']]);
  } else if (c.row === 3) {
    info(g, app, [[`${sampleState(app, obj.sample)}. `, 'h'], ['EDIT OPENS THE LIST', 'd']]);
    hints(g, [['A', 'SAMPLES'], ['→', '●REC'], ['B+←→', 'INST']]);
  } else {
    const pd = all[sel];
    if (grain) info(g, app, [[GRAIN_ABOUT[pd.k]?.[pd.k === 'freeze' || pd.k === 'pos' ? (ear ? 1 : 0) : 0] ?? pd.label, 'd'], [' ', ''], [String(pd.fmt(obj.p[pd.k])), 'h']]);
    else {
    const extra = pd.k === 'slice' ? (obj.p.slice === SLICE_FREE ? '  EDIT OPENS THE SLICES' : slices ? `  SLICES FROM C-4 UP` : '  PLAYED ACROSS THE KEYS') : pd.k === 'route' ? '  FX: TRACK EFFECTS. DR: DRY' : '';
    info(g, app, [[pd.label, 'd'], [' ', ''], [String(pd.fmt(obj.p[pd.k])), 'h'], [extra, 'd']]);
    }
    hints(g, [...PARAM_HINTS, ['B+←→', 'INST'], ['PLAY', 'LISTEN']]);
  }
  return g;
}

/** What each knob of GRAIN does (POSITION, FREEZE: second text when it hears a track). */
const GRAIN_ABOUT = {
  src: ['A SAMPLE, OR WHAT A TRACK PLAYS:'], pos: ['WHERE IN THE SAMPLE', 'WHERE IN WHAT THE TRACK JUST PLAYED'], size: ['LENGTH OF EACH GRAIN'], dens: ['GRAINS PER SECOND'],
  spray: ['SCATTERS GRAINS AROUND THE POSITION'], jitter: ['DETUNES EACH GRAIN A LITTLE'], spread: ['STEREO WIDTH'], speed: ['HOW FAST IT MOVES ON. 100%: AS RECORDED'],
  freeze: ['STAYS AT THIS POINT:', 'HOLDS THIS MOMENT:'], rev: ['HOW MANY GRAINS PLAY BACKWARDS'], grab: ['HOW MUCH OF THE TRACK IT REMEMBERS'],
  tune: ['PITCH'], a: ['FADE-IN TIME'], d: ['TIME TO FALL TO SUSTAIN'], s: ['LEVEL WHILE THE NOTE IS HELD'], r: ['FADE-OUT TIME'], route: ['THROUGH THE TRACK EFFECTS, OR DRY:'],
};
function samplerInput(app, ev, obj) {
  const { ui, engine } = app;
  const c = ui.inst;
  const defs = smpParams(obj), rows = 4 + defs.length, ear = obj.type === 'grain' && obj.p.src;
  switch (ev.type) {
    case 'move':
      if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rows); return true; }
      if (c.row === 1) c.char = clamp(c.char + (ev.dir === 'left' ? -1 : 1), 0, 7);
      else if (c.row === 2 || (c.row === 3 && !ear)) c.col = c.col ? 0 : 1;
      return true;
    case 'a':
      if (c.row === 2) { if (c.col === 0) openPresets(app, obj.type); else savePreset(app, obj.type, obj); return true; }
      if (c.row === 3 && ear) return true;
      if (c.row === 3 && c.col === 1) { app.toggleMicRec(); return true; }
      if (c.row === 3) { openSamples(app); return true; }
      if (c.row >= 4 && defs[c.row - 4].k === 'slice' && obj.p.slice === SLICE_FREE) { cutsOf(obj, engine.samples); app.goView('cuts'); return true; }
      return true;
    case 'aUp': return (c.row >= 4 || (c.row === 3 && ear)) && silent(app, ev);
    case 'edit': {
      if (c.row === 1) { editName(obj, ui, ev.dir); return true; }
      if (c.row === 3 && ear) { obj.p.src = clamp(obj.p.src + (ev.dir === 'left' || ev.dir === 'down' ? -1 : 1), 1, app.project.tracks.length); engine.paramChanged(ui.instId); return true; }
      if (c.row === 3) { if (c.col !== 1) cycleSample(app, obj, ev.dir === 'left' || ev.dir === 'down' ? -1 : 1); return true; }
      if (c.row < 4) return true;
      const pd = defs[c.row - 4];
      if (!editParam(pd, obj.p, ev.dir)) return true;
      if (pd.k === 'src' && obj.p.src > app.project.tracks.length) obj.p.src = ev.dir === 'left' || ev.dir === 'down' ? app.project.tracks.length : 0;
      if (pd.k === 'src') { c.row = 4 + smpParams(obj).findIndex((d) => d.k === 'src'); engine.patchChanged(ui.instId); return true; }
      if (pd.k === 'slice' && obj.p.slice === SLICE_FREE) cutsOf(obj, engine.samples); // find the hits now
      if (pd.k === 'route') engine.patchChanged(ui.instId); else engine.paramChanged(ui.instId);
      return true;
    }
    default: return false;
  }
}

function cycleSample(app, obj, d) {
  const list = app.engine.samples.list();
  const i = list.findIndex((x) => x.id === obj.sample);
  obj.sample = list[wrap((i < 0 ? 0 : i) + d, list.length)].id;
  app.engine.samples.ensure(obj.sample);
}

/* ================= SAMPLES (sub-view of a sampler) ================= */
const RESAMPLE_BARS = [1, 2, 4, 8];
/** What SAMPLES can record; a group only while the track is in one. */
const sources = (app) => ['MASTER', 'TRACK', 'INPUT', ...(app.project.tracks[app.ui.track].group === undefined ? [] : ['GROUP'])];
const HEAD = 3; // rows before the list: import, from, length
function openSamples(app) {
  const obj = currentInst(app);
  const list = app.engine.samples.list();
  const i = list.findIndex((x) => x.id === obj?.sample);
  const prev = app.ui.samples ?? {};
  app.ui.samples = { row: i < 0 ? HEAD : i + HEAD, top: 0, bars: prev.bars ?? 1, src: prev.src ?? 0 };
  app.go('samples');
}
export const sourceLabel = (app, src) => (src === 1 ? `TRACK ${app.ui.track + 1} + FX` : src === 2 ? 'INPUT + FX' : src === 3 ? `GROUP ${'ABCD'[app.project.tracks[app.ui.track].group] ?? ''} + FX` : 'MASTER');
export const samples = {
  help: {
    about: 'CHOOSE A SAMPLE: FACTORY (F) OR YOURS (U). THE TOP LINES IMPORT A FILE OR RECORD YOUR SONG.',
    keys: [['A', 'USE THIS SAMPLE'], ['PLAY', 'LISTEN'], ['A ON IMPORT', 'LOAD AN AUDIO FILE'], ['A+RIGHT', 'TRIM, FADE, REVERSE'], ['A+←→ ON FROM', 'WHAT TO RECORD'], ['A ON LENGTH', 'START RECORDING'],
      ['RIGHT ON IMPORT', 'MAKE SPEECH FROM TEXT'], ['PIANO KEY', 'LISTEN AT THAT NOTE'], ['A+B', 'DELETE (ONLY YOUR OWN)'], ['B', 'BACK']],
  },
  render(app) {
    const s = app.ui.samples;
    s.src = Math.min(s.src ?? 0, sources(app).length - 1);
    const lib = app.engine.samples;
    const list = lib.list();
    const total = HEAD + list.length;
    s.row = clamp(s.row, 0, total - 1);
    const g = new Grid();
    title(g, 'INST/SAMPLES');
    who(g, app, { inst: app.ui.instId });
    g.oy = 1;
    g.put(0, 1, ' IMPORT FILE... ', s.row === 0 && !s.speech ? 'i c' : 'h');
    g.put(17, 1, ' SPEECH... ', s.row === 0 && s.speech ? 'i c' : 'h');
    g.zone(17, 1, 11, 1, 'Synthesize English speech', 'data-speech="1"');
    g.zone(0, 1, 16, 1, 'Import an audio file', 'data-import="1"');
    const busy = app.ui.resampling;
    g.put(0, 2, 'FROM', s.row === 1 ? 'h b' : 'd').put(7, 2, ` ${sourceLabel(app, s.src)} `, s.row === 1 ? 'i c' : 'h');
    g.put(0, 3, 'LENGTH', s.row === 2 ? 'h b' : 'd').put(7, 3, busy ? ' RECORDING... ' : ` ${RESAMPLE_BARS[s.bars]} BAR${RESAMPLE_BARS[s.bars] > 1 ? 'S' : ''} `, busy ? 'i r' : s.row === 2 ? 'i c' : 'h');
    if (!busy) g.put(17, 3, 'EDIT: REC', s.row === 2 ? 'a' : 'd');
    const li = s.row - HEAD;
    if (li >= 0) { if (li < s.top) s.top = li; if (li >= s.top + 12) s.top = li - 11; }
    const cur = currentInst(app);
    list.slice(s.top, s.top + 12).forEach((e, i) => {
      const r = s.top + i;
      const y = 5 + i;
      const sel = r === li;
      g.put(0, y, e.src, e.src === 'U' ? 'a' : 'd').put(2, y, e.id, 'd').put(6, y, e.name.padEnd(12).slice(0, 12), sel ? 'i c' : 'h');
      const st = e.ch ? `${(e.ch[0].length / e.sr).toFixed(1)}S` : '';
      g.put(28 - st.length, y, st, 'd');
      if (cur?.sample === e.id) g.put(19, y, '◀', 'a');
    });
    rightPanel(g, app, 'samples');
    if (s.row === 0) info(g, app, [[s.speech ? 'TYPE AN ENGLISH TEXT, GET A SAMPLE OF IT' : 'AN AUDIO FILE, UP TO 30 S. →: SPEECH', 'd']]);
    else if (s.row === 1) info(g, app, [[['RECORDS THE WHOLE MIX', 'RECORDS THIS TRACK WITH ITS EFFECTS', 'RECORDS THE MICROPHONE OR LINE IN', 'RECORDS THE GROUP OF THIS TRACK'][s.src], 'd']]);
    else if (s.row === 2) info(g, app, [['EDIT RECORDS FROM THE NEXT BAR ON', 'd']]);
    else { const e = list[li]; info(g, app, [[`${e.id} ${e.name}`, 'h'], [e.src === 'F' ? '  FACTORY SAMPLE' : '  YOURS', 'd']]); }
    hints(g, s.row === 1 ? [['A+←→', 'SOURCE']] : s.row === 2 ? [['A', 'RECORD'], ['A+←→', 'BARS']]
      : s.row ? [['A', 'USE'], ['A+→', 'EDIT'], ['A+B', 'DEL']] : [['←→', 'SOURCE'], ['A', s.speech ? 'SPEECH' : 'IMPORT']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const s = ui.samples;
    const lib = engine.samples;
    const list = lib.list();
    const total = HEAD + list.length;
    const e = list[s.row - HEAD];
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') s.row = wrap(s.row + (ev.dir === 'up' ? -1 : 1), total);
        else if (s.row === 0) s.speech = ev.dir === 'right';
        return true;
      case 'opt': if (ev.dir === 'up' || ev.dir === 'down') s.row = clamp(s.row + (ev.dir === 'up' ? -12 : 12), 0, total - 1); return true;
      case 'edit':
        // EDIT+RIGHT on a sample: the sample editor (start, end, fades, normalize, reverse)
        if (e && ev.dir === 'right') { engine.stopAudition(); openSampleEdit(app, e.id); return true; }
        if (s.row === 1 && (ev.dir === 'left' || ev.dir === 'right')) s.src = wrap(s.src + (ev.dir === 'left' ? -1 : 1), sources(app).length);
        if (s.row === 2 && (ev.dir === 'left' || ev.dir === 'right')) s.bars = clamp(s.bars + (ev.dir === 'left' ? -1 : 1), 0, RESAMPLE_BARS.length - 1);
        return true;
      case 'play': case 'preview':
        if (e) { engine.auditionSample(e.id); return true; }
        return false;
      case 'pianoNote':
        if (e) { engine.auditionSample(e.id, ev.note); return true; }
        return false;
      case 'a':
        if (s.row === 0) { if (s.speech) app.requestSpeech(); else app.requestImport(); return true; }
        if (e) useSample(app, e.id);
        return true;
      case 'aUp':
        // starts on release, so A+LEFT/RIGHT can set the length first
        if (ev.tap && s.row === 2) { app.resample(RESAMPLE_BARS[s.bars], ['master', ui.track, 'input', `g${app.project.tracks[ui.track].group}`][s.src]); return true; }
        return false;
      case 'del':
        if (e?.src === 'U') { lib.remove(e.id).then(() => app.dirty()); app.msg(`DELETED ${e.id} ${e.name}`); }
        else app.msg('FACTORY SAMPLES CANNOT BE DELETED');
        return true;
      case 'b': engine.stopAudition(); app.go('inst'); return true;
      default: return false;
    }
  },
};
export function useSample(app, id) {
  const obj = currentInst(app);
  if (!plays(obj)) { app.msg('THE INSTRUMENT IS NOT A SAMPLER'); return; }
  obj.sample = id;
  if (obj.type === 'grain') { obj.p.src = 0; app.engine.patchChanged(app.ui.instId); }
  app.engine.samples.ensure(id);
  app.engine.stopAudition();
  app.msg(`SAMPLER USES ${sampleLabel(app, id)}`);
  app.go('inst');
}

/* ================= CABLES (modulation view) ================= */
export const cables = {
  help: {
    about: 'THE CABLES OF THIS SYNTH. EACH LINE CONNECTS AN OUTPUT TO AN INPUT, WITH AN AMOUNT.',
    keys: [['A', 'ADD A CABLE (EMPTY LINE)'], ['A+ARROWS', 'SOURCE / TARGET / AMOUNT'], ['A+B', 'REMOVE THE CABLE'],
      ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT'], ['B', 'BACK TO INSTRUMENT']],
  },
  render(app) {
    const obj = currentInst(app);
    const g = new Grid();
    if (!obj || obj.type !== 'synth') {
      title(g, 'INST/CABLES');
      who(g, app, { inst: app.ui.instId });
      g.put(0, 2, 'ONLY SYNTHS HAVE CABLES.', 'd');
      rightPanel(g, app, 'cables');
      hints(g, []);
      return g;
    }
    const c = app.ui.cables;
    while (obj.cables.length < 32) obj.cables.push(null);
    if (c.row < c.top) c.top = c.row;
    if (c.row > c.top + 15) c.top = c.row - 15;
    title(g, 'INST/CABLES', `${obj.cables.filter(Boolean).length}/32`);
    who(g, app, { inst: app.ui.instId });
    // what the colours of the cables say
    g.put(19, 0, 'AU').put(22, 0, 'MOD', 'a').put(26, 0, 'GT', 'r');
    [[3, 'FROM'], [14, 'TO'], [25, 'AMT']].forEach(([x, name], i) => g.put(x, 2, name, c.col === i ? 'h b' : 'd'));
    for (let i = 0; i < 16; i++) {
      const r = c.top + i;
      const y = 3 + i;
      const cb = obj.cables[r];
      g.put(0, y, hex(r), 'd');
      if (!cb) { g.put(3, y, '---', r === c.row ? 'i c' : 'd'); continue; }
      const cls = portCls(obj, cb.from);
      const s = (col) => r === c.row && c.col === col;
      g.put(3, y, portLabel(obj, cb.from), s(0) ? 'i c' : cls).put(13, y, '→', 'd').put(14, y, portLabel(obj, cb.to), s(1) ? 'i c' : cls);
      g.put(25, y, cb.to.endsWith('.GATE') ? 'ON' : hex(cb.amt), s(2) ? 'i c' : '');
    }
    rightPanel(g, app, 'cables');
    const cb = obj.cables[c.row];
    info(g, app, cb ? [[`${portLabel(obj, cb.from)} → ${portLabel(obj, cb.to)}`, 'h'], [cb.to.endsWith('.GATE') ? '' : `  ${Math.round((cb.amt / 127) * 100)}%`, '']]
      : [['EMPTY. EDIT ADDS A CABLE', 'd']]);
    hints(g, c.col === 2 ? [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'REMOVE']] : [['A+←→', c.col ? 'TARGET' : 'SOURCE'], ['A+B', 'REMOVE']]);
    return g;
  },
  input(app, ev) {
    const obj = currentInst(app);
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) { cycleInst(app, ev.dir === 'left' ? -1 : 1); return true; }
    if (!obj || obj.type !== 'synth') return false;
    const c = app.ui.cables;
    const cb = obj.cables[c.row];
    const changed = () => { app.engine.patchChanged(app.ui.instId); return true; };
    switch (ev.type) {
      case 'b': app.go('inst'); return true;
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), 32);
        else c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, 2);
        return true;
      case 'a':
        if (!cb) { obj.cables[c.row] = app.ui.last.cable ? { ...app.ui.last.cable } : { from: obj.modules[0].id + '.PITCH', to: ports(obj, 'ins')[0], amt: 0x40 }; return changed(); }
        app.ui.last.cable = { ...cb };
        return true;
      case 'del': if (cb) { app.ui.last.cable = { ...cb }; obj.cables[c.row] = null; return changed(); } return true;
      case 'edit':
        if (!cb) return true;
        if (c.col === 2) cb.amt = clamp(cb.amt + STEP[ev.dir], 0, 0x7f);
        else {
          const list = ports(obj, c.col === 0 ? 'outs' : 'ins');
          const key = c.col === 0 ? 'from' : 'to';
          cb[key] = list[wrap(list.indexOf(cb[key]) + (ev.dir === 'right' || ev.dir === 'up' ? 1 : -1), list.length)];
        }
        app.ui.last.cable = { ...cb };
        return changed();
      default: return false;
    }
  },
};

/* ================= MODULE (sub-view) ================= */
export const module = {
  help: {
    about: 'ALL KNOBS OF ONE MODULE. BELOW THEM THE CABLES THAT LEAD TO IT.',
    keys: [['A+LEFT/RIGHT', 'CHANGE'], ['A+UP/DOWN', 'IN BIG STEPS'],
      ['B+LEFT/RIGHT', 'PREV/NEXT MODULE'], ['PLAY', 'LISTEN'], ['B', 'BACK TO INSTRUMENT']],
  },
  render(app) {
    const obj = currentInst(app);
    if (!obj || obj.type !== 'synth') { app.ui.screen = 'inst'; return inst.render(app); }
    let idx = obj.modules.findIndex((m) => m.id === app.ui.moduleId);
    if (idx < 0) { idx = 0; app.ui.moduleId = obj.modules[0].id; }
    const m = obj.modules[idx];
    const def = MODULES[m.type];
    const c = app.ui.module;
    c.row = clamp(c.row, 0, def.params.length - 1);
    const g = new Grid();
    title(g, `INST/${m.name}`, `${hex(idx)}/${hex(obj.modules.length - 1)}${m.off ? ' OFF' : ''}`);
    who(g, app, { inst: app.ui.instId });
    let y0 = 3;
    const W = 28 * 8, H = 6 * 17, TOP = 2 + 4 / 17; // a little air under line 1
    if (m.type === 'filter') {
      const now = curveOn(app, obj, m);
      g.gfx(0, TOP, 28, 6, filterGraph(m.p.mode, now('cutoff')?.value ?? m.p.cutoff, now('reso')?.value ?? m.p.reso, W, H));
      g.put(0, 8, '20', 'd').put(6, 8, '100', 'd').put(15, 8, '1K', 'd').put(25, 8, '10K', 'd');
      y0 = 9;
    } else if (m.type === 'env') { g.gfx(0, TOP, 28, 6, envGraph(m.p, W, H)); y0 = 9; }
    else if (m.type === 'osc' || m.type === 'lfo') { g.gfx(0, TOP, 28, 6, waveGraph(m.p.wave, W, H)); y0 = 9; }
    paramRows(g, y0, def.params, m.p, c.row, curveOn(app, obj, m));
    const links = [
      ...obj.cables.filter((x) => x && x.to.startsWith(`${m.id}.`)).map((x) => [x.to.split('.')[1], '←', portLabel(obj, x.from)]),
      ...obj.cables.filter((x) => x && x.from.startsWith(`${m.id}.`)).map((x) => [x.from.split('.')[1], '→', portLabel(obj, x.to)]),
    ];
    const start = y0 + def.params.length + 1;
    links.slice(0, Math.max(0, 19 - start)).forEach(([port, arrow, txt], i) => g.put(0, start + i, port.slice(0, 5), 'd').put(6, start + i, arrow, 'a').put(8, start + i, txt));
    rightPanel(g, app, 'module');
    const pd = def.params[c.row];
    const value = curveOn(app, obj, m)(pd.k)?.value ?? m.p[pd.k];
    const shown = (pd.fmtCtx && pd.fmtCtx(value, m.p)) || pd.fmt(value);
    info(g, app, [[pd.label, 'd'], [' ', ''], [String(shown), 'h'],
      m.type === 'filter' && pd.k === 'cutoff' ? ['  THE COMMAND CUT SETS IT TOO', 'd'] : m.type === 'output' && pd.k === 'route' ? ['  FX: TRACK EFFECTS. DRY: WITHOUT', 'd'] : ['', '']]);
    hints(g, [...PARAM_HINTS, ['PLAY', 'LISTEN']]);
    return g;
  },
  input(app, ev) {
    const obj = currentInst(app);
    if (!obj || obj.type !== 'synth') return false;
    const idx = obj.modules.findIndex((m) => m.id === app.ui.moduleId);
    const m = obj.modules[idx];
    const def = MODULES[m.type];
    const c = app.ui.module;
    if (ev.type === 'b') { app.go('inst'); return true; }
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), def.params.length); return true; }
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) { app.ui.moduleId = obj.modules[wrap(idx + (ev.dir === 'left' ? -1 : 1), obj.modules.length)].id; c.row = 0; return true; }
    if (ev.type === 'edit') {
      const pd = def.params[c.row];
      if (!editParam(pd, m.p, ev.dir)) return true;
      const structural = (m.type === 'filter' && pd.k === 'mode') || (m.type === 'output' && pd.k === 'route') || (m.type === 'osc' && pd.k === 'uni');
      if (structural) app.engine.patchChanged(app.ui.instId); else app.engine.paramChanged(app.ui.instId, m.id);
      return true;
    }
    return false;
  },
};

/* ================= DRUM SYNTH (below PADS, or A on a voice of a kit) ================= */
// One drum voice on knobs, laid out like a bass-line synth's panel: oscillator, then the
// resonant filter with env mod, decay and accent, then amp and noise.
let lastAudition = 0;
/** The kit DRUM SYNTH shows: the same one as PADS, the drum kit last highlighted by the cursor. */
export function voiceKitId(app) {
  const p = app.project;
  if (p.instruments[app.ui.instId]?.type === 'kit') return app.ui.instId;
  if (p.instruments[app.ui.voiceKit]?.type === 'kit') return app.ui.voiceKit;
  const any = Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit');
  return any === undefined ? null : Number(any);
}
function audition(app, kitId) {
  if (performance.now() - lastAudition < 140) return;
  lastAudition = performance.now();
  app.hitPad(kitId, app.ui.pad);
}
const padMemory = new WeakMap();
const ELECTRIC_START = { tune: 84, decay: 140, tone: 180, noise: 90 };
/**
 * A pad's model. SAMPLE (SP-404 style: one sample per pad) takes a sample of the library the first
 * time (the sampler's, else the first one) and TUNE to 0 semitones.
 */
export function setPadModel(app, pad, model) {
  const was = pad.model;
  if (model === was) return;
  pad.model = model;
  // a simulated drum has its own numbers: it starts as a typical one of its kind, and coming back finds what was there
  if (isRealDrum(model) || isRealDrum(was)) {
    if (!padMemory.has(pad)) padMemory.set(pad, new Map());
    const mem = padMemory.get(pad), fam = (m) => (isRealDrum(m) ? m : m === DRUM_SAMPLE ? 's' : 'e'); // electric models share theirs, as ever
    mem.set(fam(was), { ...pad.p });
    const { level, pan } = pad.p, next = mem.get(fam(model)) ?? (isRealDrum(model) ? { ...realStart(model), pan } : { ...defaults(DRUM_PARAMS), ...ELECTRIC_START, level: isRealDrum(was) ? 200 : level, pan });
    pad.p = { ...next };
  }
  if (model !== DRUM_SAMPLE || was === DRUM_SAMPLE) return;
  pad.p.tune = 128;
  pad.p.decay = 255; // the whole sample
  if (!pad.sample) {
    const smp = Object.values(app.project.instruments).find((i) => plays(i))?.sample;
    setPadSample(app, pad, smp ?? app.engine.samples.list()[0]?.id ?? null);
  }
}

/** The sample of a SAMPLE pad; its name becomes the pad's name. */
export function setPadSample(app, pad, id) {
  if (!id) return;
  pad.sample = id;
  app.engine.samples.ensure(id);
  const e = app.engine.samples.info(id);
  if (e) pad.name = e.name.slice(0, 8);
}

function drumEncoder(app, kitId, pad, key, active, focus) {
  const pd = drumParam(pad.model, key);
  // SAMPLE pads: TUNE in semitones, DECAY at the top plays the sample whole
  const smp = pad.model === DRUM_SAMPLE;
  const fmt = smp && key === 'tune' ? (v) => `${padSemis(v) > 0 ? '+' : ''}${padSemis(v)}ST` : smp && key === 'decay' ? (v) => (v >= 250 ? 'WHOLE' : pd.fmt(v)) : pd.fmt;
  const curve = `pad.${app.ui.pad}.${key}`;
  return {
    mark: app.knobMoves?.(app.ui.track, curve, kitId) ? '~' : '',
    label: pd.label, max: pd.max, fmt, active, bipolar: smp && key === 'tune', wide: key === 'make',
    get: () => app.liveKnob?.(app.ui.track, curve, kitId) ?? pad.p[key],
    // (another drum comes with its own pitch and ring; how far they were turned stays)
    set: (v) => { const nv = clamp(Math.round(v), 0, pd.max); if (nv === (pad.p[key] ?? 0)) return; if (key === 'make') Object.assign(pad.p, takeMake(pad, nv)); else pad.p[key] = nv; audition(app, kitId); },
    focus,
  };
}
// the cells of its first line (columns of the cursor): pad, name (a SAMPLE pad: its sample), model, FX or DRY, presets
const PAD_CELLS = [
  { id: 'pad', x: 0, text: (pad, ui) => hex(ui.pad + 1) },
  { id: 'name', x: 3, text: (pad) => pad.name.padEnd(6).slice(0, 6) },
  { id: 'model', x: 10, text: (pad) => DRUM_NAMES[pad.model].padEnd(5) },
  { id: 'route', x: 16, text: (pad) => ROUTE_SHORT[pad.route ?? 0] },
  { id: 'load', x: 19, text: () => 'LOAD▸' },
  { id: 'save', x: 25, text: () => 'SAVE' },
];
// what each knob does, for the info line (P.TIME and RESO are only pulled in the picture)
const DRUM_ABOUT = { tune: 'PITCH', pitch: 'STARTS THIS MUCH HIGHER, THEN FALLS', ptime: 'HOW FAST THE PITCH FALLS', cutoff: 'LOWER: DARKER', reso: 'EMPHASIZES THE CUTOFF',
  decay: 'HOW LONG IT RINGS', drive: 'DISTORTION', level: 'HOW LOUD', noise: 'HOW MUCH NOISE', tone: 'NOISE: DARK TO BRIGHT' };
const GRAPH_Y = 3, KNOBS_Y = 11; // DRUM SYNTH: the picture, the line below it, two rows of knobs down to line 18
const knobAt = (c, pad) => (c.row ? drumLayout(pad.model)[c.row - 1][Math.min(c.col, 3)] : 'decay');
/** The picture of the pad for the knob under the cursor (drumgraph.js). */
function drumPic(app, kitId) {
  const { ui, project: p, engine } = app, kit = p.instruments[kitId], pad = kit.pads[ui.pad];
  const v = Object.fromEntries(DRUM_PARAMS.map((d) => [d.k, app.liveKnob?.(ui.track, `pad.${ui.pad}.${d.k}`, kitId) ?? pad.p[d.k] ?? d.def]));
  // (while a curve moves a knob the picture goes along, a few times a second)
  return drumPicture({ engine, pad: { ...pad, p: { ...pad.p, ...v } }, gap: app.player?.playing ? 150 : 0, kit, k: knobAt(ui.voice, pad), v, keep: (ui.voice.keep ??= {}), done: () => app.dirty() });
}
export const voice = {
  help: {
    about: 'THE SOUND OF ONE PAD. THE PICTURE SHOWS WHAT THE KNOB UNDER THE CURSOR CHANGES.',
    keys: [['ARROWS', 'CHOOSE A KNOB'], ['A+LEFT/RIGHT', 'TURN (FINE)'], ['A+UP/DOWN', 'TURN (COARSE)'], ['DRAG SQUARES', 'TURN IT IN THE PICTURE'], ['TAP PICTURE', 'PLAY THE PAD'], ['DRAG KNOB', 'TURN WITH A FINGER'],
      ['B+LEFT/RIGHT', 'PREV/NEXT PAD'], ['A ON LOAD', 'READY-MADE DRUMS'], ['HOLD, PAN ...', 'ENVELOPE ON PAGE I'], ['SHIFT+UP', 'LIVE PADS']],
  },
  /** A simulated drum has knobs that want a word: which drum it is, and what hits it where. */
  helpFor(app) {
    const pad = app.project.instruments[voiceKitId(app)]?.pads[app.ui.pad], { about, keys } = voice.help;
    if (!isRealDrum(pad?.model)) return voice.help;
    const own = drumParam(pad.model, 'noise'), spot = drumParam(pad.model, 'spot');
    return { about, keys: [...keys.slice(0, 4), ['DRUM', 'WHICH DRUM'], [spot.label, spot.about], ['HARD', drumParam(pad.model, 'tone').about], [own.label, own.about],
      [own.label === 'WIRES' ? 'HARD 50 WIRES 60' : ['OPEN', 'HANDS'].includes(own.label) ? 'HARD 50%' : `HARD, ${own.label} 50%`, 'LIKE THE REAL DRUM'], ['ROOM', 'HOW MUCH ROOM YOU HEAR'], ...keys.slice(4, 8), ['HOLD, BEND ...', 'ENVELOPE ON PAGE I'], keys[9]] };
  },
  enter(app, from) {
    if (from === 'pads' || from !== 'inst') { app.ui.voiceKit = voiceKitId(app); if (from === 'pads') app.ui.pad = app.ui.pads.i; }
  },
  render(app) {
    const { ui, project: p } = app;
    const kitId = voiceKitId(app);
    const kit = p.instruments[kitId];
    const g = new Grid();
    if (!kit) { title(g, 'DRUM SYNTH'); g.put(0, 2, 'NO DRUM KIT IN THIS PROJECT.', 'd'); rightPanel(g, app, 'voice'); return g; }
    ui.voiceKit = kitId;
    const pad = kit.pads[ui.pad];
    const c = ui.voice;
    const LAYOUT = drumLayout(pad.model);
    c.row = clamp(c.row, 0, LAYOUT.length);
    title(g, 'DRUM SYNTH');
    who(g, app, { inst: kitId });
    // one line: the pad, its model and way out, its presets; then the picture and two rows of knobs
    PAD_CELLS.forEach(({ id, x, text }, k) => {
      const on = c.row === 0 && c.col === k;
      g.put(x, 2, text(pad, ui), on ? 'i c' : id === 'route' && !pad.route ? 'd' : id === 'load' || id === 'save' ? 'a' : 'h');
    });
    const pic = drumPic(app, kitId);
    g.gfx(0, GRAPH_Y, GRAPH_W, GRAPH_H, pic.svg, 'clip').zone(0, GRAPH_Y, GRAPH_W, GRAPH_H, 'Picture of the sound: drag a square', 'data-drumgraph="1"');
    pic.axis.forEach(([x, text, cls]) => g.put(x, GRAPH_Y + GRAPH_H, text, cls));
    g.zone(0, 2, 9, 1, 'Next pad', 'data-voice="pad"').zone(PAD_CELLS[4].x, 2, 5, 1, 'Load a drum sound', 'data-voice="load"');
    LAYOUT.forEach((row, r) => row.forEach((key, k) => {
      const def = drumEncoder(app, kitId, pad, key, c.row === r + 1 && c.col === k, () => { c.row = r + 1; c.col = k; });
      encoder(g, k * 7, KNOBS_Y + r * 4, 7, { ...def, dim: !!idleKnob(pad, key) });
    }));
    rightPanel(g, app, 'voice');
    if (c.row === 0) {
      info(g, app, c.col === 1 && pad.model === DRUM_SAMPLE ? [[`SAMPLE ${sampleLabel(app, pad.sample)}`.slice(0, 30), 'h'], [' EDIT+←→: NEXT', 'd']]
        : [[[`PAD ${ui.pad + 1} OF 16`, pad.name, isRealDrum(pad.model) ? 'WHICH DRUM. EDIT+←→ CHANGES IT' : 'WHICH MODEL. EDIT+←→ CHANGES IT', 'FX: THROUGH THE TRACK EFFECTS. DRY: NOT', 'READY-MADE DRUMS FOR THIS PAD', `SAVES "${pad.name}" FOR ALL KITS`][c.col], 'd']]);
    } else {
      // the knob at the cursor, or the one a finger pulls right now
      const key = c.keep?.held && c.keep.k ? c.keep.k : knobAt(c, pad), idle = idleKnob(pad, key);
      const pd = drumParam(pad.model, key), def = drumEncoder(app, kitId, pad, key, true);
      const about = (`  ${idle ?? pd.about ?? DRUM_ABOUT[key]}`).slice(0, 43 - pd.label.length - 1 - String(def.fmt(def.get())).length);
      info(g, app, [[`${pd.label} `, ''], [String(def.fmt(def.get())), 'h'], [about, idle ? 'a' : 'd']]);
    }
    hints(g, c.row === 0 ? [c.col > 3 ? ['A', c.col === 4 ? 'OPEN LIST' : 'SAVE'] : ['A+←→', 'CHANGE'], ['B+←→', 'PAD'], ['SHIFT+↑', 'PADS']] : [['A+←→', 'TURN'], ['A+↑↓', knobAt(c, pad) === 'make' ? 'x5' : 'x16'], ['B+←→', 'PAD'], ['PLAY', 'LISTEN']]);
    return g;
  },
  /** A finger on the picture at (x, y), 0 to 1: the square it takes (null: there is none). */
  grab(app, x, y) {
    const kitId = voiceKitId(app), c = app.ui.voice;
    const pad = app.project.instruments[kitId]?.pads[app.ui.pad];
    if (!pad) return null;
    if (!c.row) Object.assign(c, { row: 1, col: drumLayout(pad.model)[0].indexOf('decay') }); // on the top line the picture is DECAY's
    const got = grabHandle(drumPic(app, kitId), x, y);
    if (got) Object.assign(c.keep, { held: true, k: null });
    return got;
  },
  /**
   * The finger went on to (x, y): the knobs of that square follow. The cursor goes along to the one it moves more,
   * but only among the knobs of this picture: it stays the same as long as the finger is down.
   */
  pull(app, got, x, y) {
    const { ui, project: p } = app, kitId = voiceKitId(app), pad = p.instruments[kitId].pads[ui.pad], c = ui.voice;
    const sum = got.sum ??= {};
    for (const [k, byte] of pullHandle(got, clamp(x, 0, 1), clamp(y, 0, 1), pad.p)) {
      sum[k] = (sum[k] ?? 0) + Math.abs(byte - pad.p[k]);
      drumEncoder(app, kitId, pad, k, true).set(byte);
    }
    const [k, moved] = Object.entries(sum).sort((a, b) => b[1] - a[1])[0] ?? [];
    if (!moved) return true;
    c.keep.k = k;
    const LAYOUT = drumLayout(pad.model), r = viewOf(k, pad.model) === viewOf(knobAt(c, pad), pad.model) ? LAYOUT.findIndex((row) => row.includes(k)) : -1;
    if (r >= 0) Object.assign(c, { row: r + 1, col: LAYOUT[r].indexOf(k) });
    return true;
  },
  input(app, ev) {
    const { ui, project: p } = app;
    const kitId = voiceKitId(app);
    const kit = p.instruments[kitId];
    if (!kit) return false;
    const pad = kit.pads[ui.pad];
    const c = ui.voice;
    const cols = c.row === 0 ? PAD_CELLS.length : 4;
    switch (ev.type) {
      // a page of the map: SHIFT + arrows leave it, OPT alone does nothing
      case 'b': return true;
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), 3); c.col = Math.min(c.col, 3); }
        else c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, cols - 1);
        return true;
      case 'opt': if (ev.dir === 'left' || ev.dir === 'right') { ui.pad = wrap(ui.pad + (ev.dir === 'left' ? -1 : 1), 16); ui.pads.i = ui.pad; } return true;
      case 'a':
        if (c.row === 0 && c.col > 3) { if (c.col === 4) openPresets(app, 'voice'); else savePreset(app, 'voice', pad); return true; }
        return true;
      case 'aUp': return !(c.row === 0 && c.col > 3) && silent(app, ev);
      case 'edit': {
        const s = Math.sign(STEP[ev.dir]);
        if (c.row === 0) {
          if (c.col === 0) { ui.pad = wrap(ui.pad + (ev.dir === 'up' || ev.dir === 'down' ? s * 4 : s), 16); ui.pads.i = ui.pad; }
          if (c.col === 1 && pad.model === DRUM_SAMPLE) {
            // the pad's sample: the next or previous one of the library
            const list = app.engine.samples.list();
            const i = list.findIndex((x) => x.id === pad.sample);
            setPadSample(app, pad, list[wrap((i < 0 ? 0 : i) + s, list.length)]?.id);
          }
          if (c.col === 2) setPadModel(app, pad, nextDrum(pad.model, s));
          if (c.col === 3) pad.route = pad.route ? 0 : 1;
          if (c.col < 4) audition(app, kitId);
          return true;
        }
        {
          const key = drumLayout(pad.model)[c.row - 1][c.col];
          const def = drumEncoder(app, kitId, pad, key, true);
          def.set(def.get() + (def.max < 16 ? s : key === 'make' ? Math.sign(STEP[ev.dir]) * (Math.abs(STEP[ev.dir]) > 1 ? 5 : 1) : STEP[ev.dir]));
        }
        return true;
      }
      default: return false;
    }
  },
};

/* ================= PRESETS (sub-view) ================= */
/* SYNTH and ACOUSTIC: what kind of sound on the left, the presets of that kind on the right; beside them the engine that makes them, or
 * which instrument it is when the name does not say so. */
function shelves(cat) {
  if (cat === 'acoustic') {
    const list = presetList(cat).map((x) => ({ ...x, kind: cat })), rows = (names) => names.flatMap((n) => list.filter((x) => x.src === 'F' && x.name === n));
    return [...ACOUSTIC_SHELVES.map(([name, names]) => [name, rows(names)]), ['YOURS', list.filter((x) => x.src === 'U')]];
  }
  const item = (kind) => (f) => { const x = f(); return { src: 'F', name: x.name, kind, note: x.note, classic: !!x.group, make: () => clone(x) }; };
  const all = [...Object.keys(ENGINES).flatMap((cat) => FACTORY[cat].map(item(cat))), ...CLASSIC_PRESETS.map((f) => item(f().type)(f))];
  const yours = Object.keys(ENGINES).flatMap((cat) => storage.presets(cat).map((x) => ({ src: 'U', name: x.name, kind: cat, make: () => migrateInst(clone(x.data)) })));
  return [...SYNTH_SHELVES.map(([name, names]) => [name, names.flatMap((n) => all.filter((x) => x.name === n))]), ['YOURS', yours]];
}
/** Where the list opens: on the preset this instrument has. One without (INIT) begins at the first, SUPERSAW; an ACOUSTIC of another name at its instrument. */
function shelfOf(cat, obj) {
  const list = shelves(cat), find = (ok) => { for (const [k, [name, rows]] of list.entries()) { const row = name === 'EMPTY' ? -1 : rows.findIndex(ok); if (row >= 0) return { shelf: k, row, side: 1 }; } return null; };
  return find((x) => x.name === obj?.name && x.kind === obj?.type) ?? (cat === 'acoustic' ? find((x) => x.make().p.model === obj?.p?.model) : null) ?? { shelf: 0, row: 0, side: 1 };
}
/** What stands beside a preset. */
const beside = (x) => { if (x.kind !== 'acoustic') return ENGINES[x.kind]; const m = ACOUSTIC_MODELS[x.make().p?.model] ?? ''; return m === x.name || m.length + x.name.length > 16 ? '' : m; };
function renderShelves(app, s) {
  const g = new Grid(), list = shelves(s.cat); s.shelf = clamp(s.shelf ?? 0, 0, list.length - 1);
  const rows = list[s.shelf][1]; s.row = clamp(s.row, 0, Math.max(0, rows.length - 1)); if (!rows.length) s.side = 0;
  s.top = clamp(s.top ?? 0, Math.max(0, s.row - 15), s.row);
  title(g, 'INST/PRESETS', TYPE_NAMES[s.cat]); who(g, app, { inst: app.ui.instId });
  g.put(0, 2, 'SOUND', s.side ? 'd' : 'h b').put(12, 2, 'PRESET', s.side ? 'h b' : 'd');
  list.forEach(([name, x], i) => { g.put(0, 3 + i, name, i === s.shelf ? (s.side ? 'i' : 'i c') : 'h').zone(0, 3 + i, 10, 1, name, `data-ptab="k${i}"`); if (x.length) g.put(9 - String(x.length).length + 1, 3 + i, String(x.length), 'd'); });
  g.gfx(10, 2, 1, 17, '<rect class="px-e" x="6" y="2" width="2" height="282"/>');
  rows.slice(s.top, s.top + 16).forEach((x, i) => { const r = s.top + i, e = beside(x); g.put(12, 3 + i, x.name, r === s.row && s.side ? 'i c' : 'h').put(29 - e.length, 3 + i, e, 'd').zone(11, 3 + i, 18, 1, x.name, `data-ptab="r${r}"`); });
  if (!rows.length) g.put(12, 3, 'NONE YET. SAVE', 'd').put(12, 4, 'ON PAGE I MAKES', 'd').put(12, 5, 'ONE OF YOURS.', 'd');
  if (s.top + 16 < rows.length) g.put(28, 18, '▼', 'd');
  rightPanel(g, app, 'presets');
  const it = s.side ? rows[s.row] : null;
  if (it && s.cat === 'acoustic') info(g, app, [['KEYS ' + rangeLabel(it.make()), 'h'], ['   PLAY LISTENS, EDIT LOADS', 'd']]);
  else if (it && list[s.shelf][0] === 'EMPTY') info(g, app, [['BARE: ', 'd'], [ENGINE_ABOUT[it.kind], 'h']]);
  else info(g, app, [[it ? 'PLAY LISTENS, EDIT LOADS' : list[s.shelf][0] === 'EMPTY' ? 'BARE SOUNDS TO BUILD YOUR OWN FROM' : 'WHAT KIND OF SOUND', 'd']]);
  if (s.side && rows[s.row]?.src === 'U') hints(g, [['PLAY', 'LISTEN'], ['A', 'LOAD'], ['A+B', 'DEL USER']]);
  else hints(g, s.side ? [['PLAY', 'LISTEN'], ['A', 'LOAD'], ['←', 'SOUND']] : [['↑↓', 'SOUND'], ['→', 'ITS PRESETS']]);
  return g;
}
/** Keys that only move about on the shelves; true = done here. */
function shelfMove(s, ev) {
  const list = shelves(s.cat), pick = (k) => Object.assign(s, { shelf: wrap(k, list.length), row: 0, top: 0 }), rows = list[s.shelf][1];
  if (ev.type === 'tapTab') { const n = +ev.tab.slice(1); if (ev.tab[0] === 'k') { pick(n); s.side = 0; } else Object.assign(s, { row: n, side: 1 }); return true; }
  if (ev.type === 'move' && (ev.dir === 'left' || ev.dir === 'right')) { s.side = ev.dir === 'right' && rows.length ? 1 : 0; return true; }
  if (!s.side) {
    if (ev.type === 'move') { pick(s.shelf + (ev.dir === 'up' ? -1 : 1)); return true; }
    if (ev.type === 'a') { s.side = rows.length ? 1 : 0; return true; }
    if (ev.type === 'opt' || ev.type === 'del') return true;
  }
  return false;
}
export const presets = {
  help: {
    about: 'FACTORY SOUNDS (F) AND YOUR OWN (U). LISTEN FIRST, THEN LOAD. ←→ SHOWS MORE KINDS.',
    keys: [['PLAY', 'LISTEN'], ['A', 'LOAD IT'], ['LEFT/RIGHT', 'OTHER KIND OF SOUND'],  ['PIANO KEY', 'LISTEN AT THAT NOTE'], ['A+B', 'DELETE (ONLY YOUR OWN)'], ['B', 'BACK']],
  },
  render(app) {
    const s = app.ui.presets;
    if (shelfCat(s.cat)) return renderShelves(app, s);
    const alt = altTab(s.cat);
    const list = presetList(s.cat, s.tab);
    s.row = clamp(s.row, 0, list.length - 1);
    if (s.row < s.top) s.top = s.row;
    if (s.row > s.top + 15) s.top = s.row - 15;
    const g = new Grid();
    title(g, `${s.back === 'voice' ? 'DRUM SYNTH' : 'INST'}/PRESETS`, { kit: 'DRUM KIT', voice: `PAD ${hex(app.ui.pad + 1)}`, sampler: 'SAMPLER', singer: 'SINGER' }[s.cat]);
    who(g, app, { inst: s.cat === 'voice' ? voiceKitId(app) : app.ui.instId });
    if (alt) {
      const selected = s.tab === alt;
      const own = alt === 'electric' ? 'ACOUSTIC' : TYPE_NAMES[s.cat], other = alt === 'electric' ? 'MACHINES' : alt.toUpperCase();
      drawTabs(g, 2, [[0, own, 'data-ptab="own"'], [own.length + 2, other, `data-ptab="${alt}"`]], selected ? 1 : 0);
      putArrows(g, own.length + other.length + 4, 2, '←→', 'a');
    }
    list.slice(s.top, s.top + 16).forEach((x, i) => {
      const r = s.top + i;
      g.put(0, 3 + i, x.src, x.src === 'U' ? 'a' : 'd').put(2, 3 + i, x.name.slice(0, 24), r === s.row ? 'i c' : 'h');
      if (s.cat === 'voice' && x.src === 'F' && (i === 0 || list[r - 1].group !== x.group)) g.put(15, 3 + i, x.group, 'a'); // what they are, at the first of each kind
    });
    if (!list.some((x) => x.src === 'U') && list.length < 16) g.put(0, 3 + list.length, 'NO PRESETS OF YOUR OWN YET', 'd');
    rightPanel(g, app, 'presets');
    const it = list[s.row];
    if (s.cat === 'singer') info(g, app, [[castOf(it.make().p?.voice) ? 'FOUR AT ONCE. THEY SING CHORDS TOO' : it.kind ? 'A RECORDED VOICE FROM BEFORE. VOWELS' : 'PLAY LISTENS, EDIT LOADS', 'd']]);
    else info(g, app, [[`${list.length} PRESETS. `, 'd'], ['PLAY LISTENS, EDIT LOADS', '']]);
    hints(g, [['PLAY', 'LISTEN'], ['A', 'LOAD'], ...(alt ? [['←→', 'CATEGORY']] : []), ['A+B', 'DEL USER']]);
    return g;
  },
  input(app, ev) {
    const { ui, project: p, engine } = app;
    const s = ui.presets;
    if (ev.type === 'b') { app.go(s.back ?? 'inst'); return true; }
    if (shelfCat(s.cat) && shelfMove(s, ev)) return true;
    const list = shelfCat(s.cat) ? shelves(s.cat)[s.shelf][1] : presetList(s.cat, s.tab);
    const it = list[s.row], classic = !!it?.classic;
    if (!it) return true;
    const kind = it.kind ?? s.cat; // a preset of SYNTH plays and loads as its own engine
    const alt = altTab(s.cat);
    const tab = (t) => { if (!alt || (s.tab ?? 'own') === t) return; s.tab = t; s.row = 0; s.top = 0; };
    switch (ev.type) {
      case 'tapTab': tab(ev.tab); return true;
      case 'move':
        if (ev.dir === 'left' || ev.dir === 'right') { tab(s.tab === alt ? 'own' : alt); return true; }
        s.row = wrap(s.row + (ev.dir === 'up' ? -1 : 1), list.length); return true;
      case 'opt': if (ev.dir === 'up' || ev.dir === 'down') s.row = clamp(s.row + (ev.dir === 'up' ? -16 : 16), 0, list.length - 1); return true;
      case 'play': case 'preview': {
        const x = it.make();
        engine.audition(x, kind, kind === 'acoustic' || kind === 'singer' || isVocalPage(kind) ? auditionKey(x) : it.note ?? undefined, app.playHeld?.());
        return true;
      }
      case 'pianoNote': {
        const x = it.make();
        if (limitKey(x, ev.note) !== ev.note) { app.msg('KEYS ' + rangeLabel(x)); return true; }
        if (s.cat === 'voice' || s.cat === 'kit') engine.audition(x, s.cat);
        else engine.audition(x, kind, ev.note);
        return true;
      }
      case 'a':
        if (s.cat === 'voice') {
          const kitId = voiceKitId(app);
          const v = migratePad(it.make());
          p.instruments[kitId].pads[ui.pad] = { name: v.name.slice(0, 6), model: v.model, route: v.route ?? 0, choke: v.choke ?? 0, p: v.p };
          app.hitPad(kitId, ui.pad);
        } else {
          p.instruments[ui.instId] = classic || kind === 'acoustic' || kind === 'singer' || isVocalPage(kind) ? migrateInst(it.make()) : pinLevel(it.make());
          for (const k of ['label', 'tag', 'group', 'note']) delete p.instruments[ui.instId][k];
          Object.assign(ui.inst, { view: null, before: null, top: 0 }); // it opens with its first view: the knobs, where it has some
          if (kind === 'acoustic' || kind === 'singer' || isVocalPage(kind)) app.focusAcoustic?.(p.instruments[ui.instId]);
          if (kind !== s.cat && s.cat === 'singer') Object.assign(ui.inst, { view: kind === 'acoustic' ? null : 'params', row: 3, col: 0, kcol: 0 }); // (a recorded voice opens where it is shaped)
          if (classic) { initMacros(p.instruments[ui.instId], it.name); }
          engine.instrumentReplaced(ui.instId);
          if (s.cat === 'sampler' || s.cat === 'grain') engine.samples.ensure(p.instruments[ui.instId].sample);
          if (kind === 'singer') Object.assign(ui.inst, { area: 0, row: 3, top: 0, col: 0 });
          if (isVocalPage(kind) || kind === 'singer' || kind === 'synth' || kind === 'macry' || kind === 'fm' || kind === 'acoustic') engine.preview(ui.instId, auditionKey(p.instruments[ui.instId], it.note ?? 45));
        }
        app.msg(`LOADED ${it.name}`);
        app.go(s.back ?? 'inst');
        return true;
      case 'del':
        if (it?.src === 'U') { storage.deletePreset(it.cat ?? kind, it.name); app.msg(`DELETED ${it.name}`); }
        else app.msg('FACTORY PRESETS CANNOT BE DELETED');
        return true;
      case 'b': app.go(s.back ?? 'inst'); return true;
      default: return false;
    }
  },
};
