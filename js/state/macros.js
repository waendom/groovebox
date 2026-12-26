// KNOBS of the CLASSIC instruments: six per instrument, named for what they do to that instrument (bow
// pressure, palm mute, breath). Each one moves one or more of the instrument's real parameters: FM SYNTH or
// SYNTH parameters, MODS slots, module parameters, cable amounts. The INST page shows them in place of the
// parameter list (A on TYPE, or a tap on KNOBS/PARAMS in the title, switches).
//
// State in the instrument: inst.macros = { set, type, v: [6 knob values], v0: [the values at load], base: { path: value } }.
// Kinds of knob:
//   bi   ± around the preset (centre = as loaded): t = -1..1 moves each target by t x its down or up range
//   uni  0 = as loaded, up to the full move: t = 0..1 x the target's range
//   val  the knob is one parameter, from lo (knob 00) to hi (knob FF), shown in that parameter's unit
//   vib  vibrato depth in cents, over an ADSR slot (to MOD AMT) and the LFO slot (to PITCH) after it
// Moves of bi/uni knobs on one parameter add up. A parameter edited by hand on the parameter list becomes the
// new starting point of the knobs that move it (base = value - what the knobs add), so nothing jumps back.
import { VOCAL_MODEL, acousticParams, SAMPLER_PARAMS, GRAIN_PARAMS, SINGER_PARAMS, FM_PARAMS, MACRY_PARAMS, MODULES } from './schema.js';
import { MOD_TYPES, amtFmt } from './mods.js';
import { units } from './presets.js';

const T = units.time;
const VIB_STEP = 2400 / 127; // the LFO moves the pitch in steps of 19 cents (presets.js vibrato)
const bi = (label, about, targets) => ({ kind: 'bi', label, about, targets });
const uni = (label, about, targets) => ({ kind: 'uni', label, about, targets });
const val = (label, about, path, lo, hi, zero = null) => ({ kind: 'val', label, about, path, lo, hi, zero });
const vib = (label, about, env, lfo, max = 40) => ({ kind: 'vib', label, about, env, lfo, max });

/** The knobs of each CLASSIC preset, by its name. Targets: [path, down, up] for bi, [path, move] for uni. */
export const MACRO_SETS = {
  VIOLIN: [
    bi('PRESSURE', 'MORE BOW ON THE STRING: MORE EDGE AND GRIT.', [['p.fb', -60, 45], ['p.l2', -35, 55]]),
    val('BOW SPD', 'HOW FAST THE NOTE SPEAKS. A FAST BOW STARTS AT ONCE.', 'p.a', T(250), T(15)),
    vib('VIBRATO', 'VIBRATO DEPTH IN CENTS.', 0, 1),
    val('VIB DLY', 'HOW LONG THE NOTE STAYS STILL BEFORE THE VIBRATO.', 'mods.0.p.d', T(1), T(1500)),
    bi('BOW POS', 'NEAR THE BRIDGE (GLASSY) OR OVER THE FINGERBOARD (SOFT).', [['p.cutoff', -45, 35], ['p.l3', -25, 55]]),
    val('LEGATO', 'NOTES GLIDE INTO EACH OTHER.', 'p.glide', 0, 50, 'OFF'),
  ],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hex = (n) => n.toString(16).toUpperCase().padStart(2, '0');

/** Where a path points in the instrument: the object, the key, its definition (max, fmt) and a short name. */
function ref(inst, path) {
  const [head, ...rest] = path.split('.');
  if (head === 'p') {
    const defs = inst.type === 'vocoder' ? SAMPLER_PARAMS : (inst.type === 'acoustic' || inst.type === 'choir') ? acousticParams(inst.p.model) : inst.type === 'fm' ? FM_PARAMS : inst.type === 'grain' ? GRAIN_PARAMS : inst.type === 'singer' ? SINGER_PARAMS : inst.type === 'macry' ? MACRY_PARAMS : null;
    const def = inst.type === 'choir' && rest[0] === 'balance'
      ? { label: 'VOICE', max: 255, fmt: v => v === 128 ? 'MIXED' : v === 0 ? 'FEMALE' : v === 255 ? 'MALE' : Math.round(v * 100 / 255) + '% M' }
      : defs?.find((d) => d.k === rest[0]);
    return def && inst.p ? { obj: inst.p, key: rest[0], def, name: def.label } : null;
  }
  if (head === 'mods') {
    const i = +rest[0], slot = inst.mods?.[i];
    if (!slot) return null;
    if (rest[1] === 'amt') return { obj: slot, key: 'amt', def: { max: 255, fmt: amtFmt }, name: `MODS ${i + 1} AMT` };
    const def = MOD_TYPES[slot.type]?.params.find((d) => d.k === rest[2]);
    return def ? { obj: slot.p, key: rest[2], def, name: `MODS ${i + 1} ${def.label}` } : null;
  }
  if (head === 'mod') {
    const m = inst.modules?.find((x) => x.id === rest[0]);
    const def = m && MODULES[m.type]?.params.find((d) => d.k === rest[1]);
    return def ? { obj: m.p, key: rest[1], def, name: `${m.name} ${def.label}`, modId: m.id } : null;
  }
  if (head === 'cable') {
    const [from, to] = rest.join('.').split('>');
    const c = inst.cables?.find((x) => x && x.from === from && x.to === to);
    return c ? { obj: c, key: 'amt', def: { max: 255, fmt: hex }, name: 'CABLE' } : null;
  }
  return null;
}
const put = (r, v) => { r.obj[r.key] = clamp(Math.round(v), 0, r.def.max ?? 255); };
const get = (r) => r.obj[r.key] ?? r.def.def ?? 0;

// ACOUSTIC knobs address the same bytes as PARAMS. No macro state in saved songs.
const quickPanels = new Map();
function acousticPanel(model) {
  if (quickPanels.has(model)) return quickPanels.get(model);
  const defs = acousticParams(model);
  const keys = model === VOCAL_MODEL ? ['vowel','pressure','direct','lips','position','air']
    : model === 5 || model === 9 ? ['hard','position','pressure','body','attack','air']
    : model === 8 ? ['hard','decay','damp','body','pressure','attack']
    : defs.filter(d => d.max === 255 && !['reso','glide','pan'].includes(d.k)).slice(0, 6).map(d => d.k);
  const tips = {
    hard: 'SOFT TO HARD ATTACK', position: 'WHERE IT IS PLAYED',
    pressure: model === 8 ? 'DEPTH OF THE TREMOLO' : 'HOW HARD IT IS PLAYED',
    body: 'RESONANCE AND COLOUR', damp: 'HOW LONG A RELEASED NOTE RINGS',
    attack: model === 8 ? 'SPEED OF THE MOTOR' : 'HOW THE NOTE SWELLS IN',
    air: model === 5 || model === 9 ? 'PITCH MOVEMENT ON LONG NOTES' : 'BREATH NOISE',
    decay: 'HOW LONG A HELD NOTE RINGS', cutoff: 'LOWER: DARKER', vol: 'VOLUME',
  };
  if ([17,18,21].includes(model)) tips.position = 'SHAPE OF THE MOUTH';
  if (model === 20) Object.assign(tips, {pressure:'BRIDGE BUZZ', body:'RING OF THE OPEN STRINGS'});
  if (model === VOCAL_MODEL) Object.assign(tips, {
    vowel: 'LONG GERMAN A E I O U', pressure: 'SOFT TO LOUD SINGING',
    direct: 'MAX: THE RECORDED VOICE AS IT IS', lips: 'WIDE TO ROUND LIPS',
    air: 'VIBRATO ON HELD NOTES', position: 'AIR IN THE VOICE',
  });
  const panel = keys.map(key => {
    const d = defs.find(d => d.k === key);
    return val(d.label.replace('PLUCK POS', 'PLUCK AT'), tips[key], 'p.' + key, 0, d.max);
  });
  quickPanels.set(model, panel);
  return panel;
}
const vocalPanels = {
  choir: [
    val('VOICE','FEMALE / MIXED / MALE','p.balance',0,255),
    val('VOWEL','A E I O U','p.vowel',0,4),
    val('VIBRATO','PITCH MOVEMENT','p.air',0,255),
    val('EXPR','HOW MUCH A LINE RISES AND FALLS','p.expression',0,255),
    val('VOLUME','VOLUME','p.vol',0,255),
    val('PAN','STEREO POSITION','p.pan',0,255),
  ],
  vocoder: [
    val('TUNE','PITCH AND READING SPEED','p.tune',0,48),
    val('CUTOFF','LOWER: DARKER','p.cutoff',0,255),
    val('RESO','FILTER RESONANCE','p.reso',0,255),
    val('DRIVE','SATURATION','p.drive',0,255),
    val('VOLUME','VOLUME','p.vol',0,255),
    val('PAN','STEREO POSITION','p.pan',0,255),
  ],
};
export const macrosOf = (inst) => vocalPanels[inst?.type] ?? (inst?.type === 'acoustic' && inst.p?.model ? acousticPanel(inst.p.model)
  : (inst?.macros && inst.macros.type === inst.type ? MACRO_SETS[inst.macros.set] ?? null : null));

/** What the bi/uni knobs add to one parameter at knob values v. */
function offsetOf(defs, v, path) {
  let sum = 0;
  defs.forEach((m, i) => {
    if (m.kind !== 'bi' && m.kind !== 'uni') return;
    for (const t of m.targets) {
      if (t[0] !== path) continue;
      if (m.kind === 'uni') sum += (v[i] / 255) * t[1];
      else { const x = clamp((v[i] - 128) / 127, -1, 1); sum += x < 0 ? -x * t[1] : x * t[2]; }
    }
  });
  return sum;
}

function vibrato(inst, m) {
  const env = inst.mods?.[m.env], lfo = inst.mods?.[m.lfo];
  if (env?.type !== 'adsr' || lfo?.type !== 'lfo') return null;
  return { env, lfo, cents: Math.max(0, lfo.amt - 128) * VIB_STEP * (1 - env.p.s / 255) };
}

/** May this knob be turned? (a vibrato knob needs its two MODS slots as the preset made them) */
export function macroUsable(inst, i) {
  const m = macrosOf(inst)?.[i];
  if (!m) return false;
  if (m.kind === 'vib') return !!vibrato(inst, m);
  if (m.kind === 'val') return !!ref(inst, m.path);
  return m.targets.some((t) => ref(inst, t[0]));
}

/** The knob's position, 0..255: bi and uni keep it; val and vib read it from the parameters. */
export function macroValue(inst, i) {
  const m = macrosOf(inst)?.[i];
  if (!m) return 0;
  if (m.kind === 'val') {
    const r = ref(inst, m.path);
    return r ? clamp(Math.round(((get(r) - m.lo) / (m.hi - m.lo)) * 255), 0, 255) : 0;
  }
  if (m.kind === 'vib') { const x = vibrato(inst, m); return x ? clamp(Math.round((x.cents / m.max) * 255), 0, 255) : 0; }
  return inst.macros.v[i] ?? (m.kind === 'bi' ? 128 : 0);
}

/** The knob's value as shown under it. */
export function macroText(inst, i) {
  const m = macrosOf(inst)?.[i];
  if (!m || !macroUsable(inst, i)) return '---';
  const v = macroValue(inst, i);
  if (m.kind === 'bi') { const n = Math.round(clamp((v - 128) / 127, -1, 1) * 100); return n ? `${n > 0 ? '+' : '-'}${Math.abs(n)}` : '±0'; }
  if (m.kind === 'uni') return `${Math.round((v / 255) * 100)}%`;
  if (m.kind === 'vib') return `${Math.round(vibrato(inst, m).cents)} CT`;
  const r = ref(inst, m.path);
  return m.zero && get(r) === m.lo ? m.zero : String(r.def.fmt(get(r)));
}

/** The parameters this knob moves, with their values (from>to where a bi/uni knob moved them). */
export function macroInfo(inst, i) {
  const m = macrosOf(inst)?.[i];
  if (!m) return '';
  if (m.kind === 'val') { const r = ref(inst, m.path); return r ? `${r.name} ${r.def.fmt(get(r))}` : ''; }
  if (m.kind === 'vib') {
    const x = vibrato(inst, m);
    return x ? `MODS ${m.lfo + 1} AMT ${amtFmt(x.lfo.amt)}  MODS ${m.env + 1} SUS ${hex(x.env.p.s)}` : 'MODS CHANGED: NO VIBRATO SLOTS';
  }
  return m.targets.map(([path]) => {
    const r = ref(inst, path);
    if (!r) return '';
    const from = inst.macros.base[path], now = get(r);
    return from !== undefined && from !== now ? `${r.name} ${hex(from)}>${hex(now)}` : `${r.name} ${hex(now)}`;
  }).filter(Boolean).join('  ');
}

/**
 * Turn knob i to v (0..255). Returns what changed, for the engine: { params, mods, modules: [ids], cables }.
 */
export function setMacro(inst, i, v) {
  const defs = macrosOf(inst), m = defs?.[i];
  const out = { params: false, mods: false, modules: [], cables: false };
  if (!m || !macroUsable(inst, i)) return out;
  const st = inst.macros;
  v = clamp(Math.round(v), 0, 255);
  const mark = (path, r) => {
    if (path.startsWith('p.')) out.params = true;
    else if (path.startsWith('mods.')) out.mods = true;
    else if (path.startsWith('mod.')) out.modules.push(r.modId);
    else out.cables = true;
  };
  // val and vib knobs back where they were loaded: the loaded values exactly (256 knob steps would round them)
  const back = !!st && inst.type !== 'acoustic' && v === st.v0[i] ? ownPaths(m).every((path) => st.base[path] !== undefined) : false;
  if (m.kind === 'val') {
    const r = ref(inst, m.path);
    put(r, back ? st.base[m.path] : m.lo + ((m.hi - m.lo) * v) / 255);
    mark(m.path, r);
  } else if (m.kind === 'vib') {
    const { env, lfo } = vibrato(inst, m);
    const cents = (v / 255) * m.max;
    if (back) { lfo.amt = st.base[`mods.${m.lfo}.amt`]; env.p.s = st.base[`mods.${m.env}.p.s`]; }
    else if (cents < 0.5) lfo.amt = 128;
    else {
      const steps = Math.max(1, Math.ceil(cents / VIB_STEP));
      lfo.amt = clamp(128 + steps, 0, 255);
      env.p.s = clamp(Math.round(255 * (1 - cents / (steps * VIB_STEP))), 0, 255);
    }
    out.mods = true;
  } else {
    for (const [path] of m.targets) {
      const r = ref(inst, path);
      if (!r) continue;
      // edited by hand since the knobs last set it: that value is the new starting point
      const was = offsetOf(defs, st.v, path);
      const expect = clamp(Math.round((st.base[path] ?? get(r)) + was), 0, r.def.max ?? 255);
      if (st.base[path] === undefined || get(r) !== expect) st.base[path] = get(r) - was;
    }
    st.v[i] = v;
    for (const [path] of m.targets) {
      const r = ref(inst, path);
      if (!r) continue;
      put(r, st.base[path] + offsetOf(defs, st.v, path));
      mark(path, r);
    }
  }
  return out;
}

/** The parameters a val or vib knob sets by itself (their loaded values are kept in base). */
const ownPaths = (m) => (m.kind === 'val' ? [m.path] : m.kind === 'vib' ? [`mods.${m.lfo}.amt`, `mods.${m.env}.p.s`] : []);

/** A CLASSIC preset was loaded: give the instrument its knobs (none if this preset has no set). */
export function initMacros(inst, name) {
  const defs = MACRO_SETS[name];
  if (!defs) { delete inst.macros; return; }
  const base = {};
  for (const m of defs) {
    const paths = m.kind === 'bi' || m.kind === 'uni' ? m.targets.map((t) => t[0]) : ownPaths(m);
    for (const path of paths) { const r = ref(inst, path); if (r) base[path] = get(r); }
  }
  inst.macros = { set: name, type: inst.type, v: defs.map((m) => (m.kind === 'bi' ? 128 : 0)), base };
  inst.macros.v = defs.map((m, i) => macroValue(inst, i));
  inst.macros.v0 = [...inst.macros.v];
}

/** Loading a song: knobs of an unknown set, or with broken values, are dropped (the sound stays as it is). */
export function checkMacros(inst) {
  const st = inst?.macros;
  if (!st) return;
  const defs = MACRO_SETS[st.set];
  const ok = (a) => Array.isArray(a) && defs && a.length === defs.length && a.every((x) => Number.isInteger(x) && x >= 0 && x <= 255);
  if (!defs || typeof st.type !== 'string' || !ok(st.v) || !ok(st.v0) || !st.base || typeof st.base !== 'object'
    || Object.values(st.base).some((x) => typeof x !== 'number' || !Number.isFinite(x))) delete inst.macros;
}
