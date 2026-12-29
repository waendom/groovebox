// ENVELOPES: how a sound starts, holds and fades, drawn as a curve, its values on faders below. Two places on INST:
// the view ENVELOPE (an OPT tap, or the line KNOBS PARAMS ENVELOPE), which has the whole page, and the strip at the
// foot of every page of knobs. ui.env.k is the envelope shown in both, ui.env.col the fader under the cursor.
//
//   SYNTH     each ENV module (and what its output drives)
//   SAMPLER   the amp envelope (ATTACK, DECAY, SUSTAIN, RELEASE)
//   FM SYNTH  the amp envelope and the operators' MOD envelope
//   MODELS    the low pass gate: DECAY and COLOR
//   DRUMS     per pad, as on drum machines: AMP (attack, hold, decay), FILTER and PITCH envelope
//   all       the envelopes on the MODS page (AHD, ADSR, DRUM, TRIG), with their destination
import { CW, LH } from '../ui/grid.js';
import { info, hints } from '../ui/panel.js';
import { faderSvg, CAP } from '../ui/controls.js';
import { paramRows } from '../ui/params.js';
import { levelGraph } from '../ui/graphs.js';
import { hex, clamp } from '../state/notes.js';
import { VOCAL_MODEL, acousticParams, conv, MODULES, SAMPLER_PARAMS, FM_PARAMS, MACRY_PARAMS, DRUM_PARAMS, isRealDrum, drumParam, drumHas } from '../state/schema.js';
import { ringOf } from '../audio/drumview.js';
import { slow } from '../state/wander.js';
import { MOD_TYPES, MOD_DEST_NAMES, amtFmt } from '../state/mods.js';
import { portLabel } from './instrument.js';
import { wrap, STEP } from './common.js';

const pick = (defs, keys) => keys.map((k) => defs.find((d) => d.k === k));
const T = (b) => conv.time(b); // ms
const fmtMs = (v) => (v < 1000 ? `${Math.round(v)}MS` : `${(v / 1000).toFixed(2)}S`);

/* ---------- shapes: { total ms, level(ms) 0..1, release: ms where the key is let go (or null) } ---------- */
function adsr(a, d, s, r) {
  const hold = Math.max(a + d, 300) * 0.6, off = a + d + hold;
  return {
    total: off + r * 1.2, release: off,
    level: (ms) => (ms < a ? ms / a : ms < a + d ? s + (1 - s) * Math.exp((-3 * (ms - a)) / d) : ms < off ? s + (1 - s) * Math.exp(-3) : (s + (1 - s) * Math.exp(-3)) * Math.exp((-3 * (ms - off)) / r)),
  };
}
function ahd(a, h, d, curve = 4.5) {
  return { total: (a + h + d) * 1.15 + 1, release: null, level: (ms) => (ms < a ? ms / a : ms < a + h ? 1 : Math.exp((-curve * (ms - a - h)) / d)) };
}

/** The envelopes of an instrument, each { name, sub, defs, values, shape(), changed(engine), about }. */
export function envelopesOf(app, obj) {
  const id = app.ui.instId, list = [];
  const amp = (values, keys, about) => list.push({
    name: 'AMP ENV', sub: 'VOLUME OF EACH NOTE', defs: pick(obj.type === 'fm' ? FM_PARAMS : SAMPLER_PARAMS, keys), values,
    shape: (v) => adsr(T(v.a), T(v.d), v.s / 255, T(v.r)), changed: (e) => e.paramChanged(id), about,
  });
  if (obj.type === 'synth') {
    obj.modules.filter((m) => m.type === 'env').forEach((m) => {
      const to = obj.cables.filter((x) => x && x.from.startsWith(`${m.id}.`)), outs = to.map((x) => portLabel(obj, x.to));
      const what = to.map((x) => obj.modules.find((y) => x.to.startsWith(`${y.id}.`))?.type), short = what.includes('amp') ? 'AMP' : what.includes('filter') ? 'FILTER' : what.includes('osc') ? 'PITCH' : '';
      list.push({
        name: short ? `${short} ${m.name}` : m.name, sub: outs.length ? `→ ${outs.join(', ')}` : 'NOT CONNECTED', defs: MODULES.env.params, values: m.p,
        shape: (v) => adsr(T(v.a), T(v.d), v.s / 255, T(v.r)), changed: (e) => e.paramChanged(id, m.id), about: 'AN ENVELOPE MODULE OF THIS SYNTH',
      });
    });
  } else if (['sampler', 'grain'].includes(obj.type)) amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
  else if (obj.type === 'fm') {
    amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
    list.push({
      name: 'MOD ENV', sub: 'BRIGHTNESS OF EACH NOTE', defs: pick(FM_PARAMS, ['mdec', 'msus']), values: obj.p,
      shape: (v) => adsr(0.5, T(v.mdec) * 2, v.msus / 255, T(obj.p.r)), changed: (e) => e.paramChanged(id), about: 'STARTS BRIGHT, THEN GETS SOFTER',
    });
  } else if (obj.type === 'macry') {
    list.push({
      name: 'AMP ENV', sub: 'VOLUME AND BRIGHTNESS', defs: pick(MACRY_PARAMS, ['decay', 'color']), values: obj.p,
      shape: (v) => (v.decay >= 255 ? { total: 1000, release: null, level: () => 1 } : ahd(1, 0, T(v.decay) * 2, 3)), changed: (e) => e.paramChanged(id),
      about: 'DECAY FF: AS LONG AS THE NOTE IS HELD',
    });
  } else if ((obj.type === 'acoustic' || obj.type === 'choir') && obj.p.model) {
    const defs = acousticParams(obj.p.model);
    const struck = obj.p.model !== VOCAL_MODEL && defs.some(d => d.k === 'decay');
    const damped = defs.some(d => d.k === 'damp');
    list.push({
      name: struck ? 'RING' : 'EXCITATION', sub: 'APPROXIMATE LEVEL', values: obj.p,
      defs: pick(defs, [struck ? 'decay' : 'attack', ...(damped ? ['damp'] : [])]),
      shape(v) {
        const d = 50 * 160 ** (v.decay / 255), a = 5 * 80 ** (v.attack / 255), r = 20 * 100 ** (v.damp / 255);
        const off = struck ? Math.min(350, d / 3) : Math.max(400, a * 4);
        const held = ms => struck ? Math.exp(-6.9 * ms / d) : 1 - Math.exp(-ms / a);
        if (!damped || (v.pedal && [3,8,19].includes(v.model))) return {total: d, release: null, level: held};
        return {total: off + r, release: off, level: ms => ms < off ? held(ms) : held(off) * Math.exp(-6.9 * (ms - off) / r)};
      },
      changed: e => e.paramChanged(id), about: 'ROUGH PICTURE: IT VARIES WITH THE NOTE',
    });
  } else if (obj.type === 'kit') {
    // one pad at a time, as on drum machines: amp attack / hold / decay, the filter and the pitch envelope; beside
    // them the settings that have no knob on DRUM SYNTH (ACCENT, PAN, RESO, WAVE)
    const padOf = () => obj.pads[app.ui.pad ?? 0];
    const real = isRealDrum(padOf()?.model), D = (keys) => (real ? keys.map((k) => drumParam(padOf().model, k)) : pick(DRUM_PARAMS, keys));
    if (real) list.push({
      name: 'AMP', sub: 'ATTACK, HOLD, RING, DRIVE', defs: D(['attack', 'hold', 'decay', 'drive', 'accent', 'pan']), pad: true, values: null,
      shape: (v) => ahd(v.attack ? T(v.attack) : 1, v.hold ? T(v.hold) : 0, ringOf(padOf().model, v) * 1000, 6.9), about: 'VOLUME OF THE HIT OVER TIME',
    });
    else list.push({
      name: 'AMP', sub: 'ATTACK, HOLD, DECAY', defs: D(['attack', 'hold', 'decay', 'accent', 'pan']), pad: true, values: null,
      shape: (v) => ahd(v.attack ? T(v.attack) : 1, v.hold ? T(v.hold) : 0, conv.drumDecay(v.decay), 9.2), about: 'VOLUME OF THE HIT OVER TIME',
    });
    list.push({
      name: 'FILTER', sub: 'OPENS THE FILTER ON EACH HIT', defs: D(['envmod', 'fdecay', 'cutoff', 'reso']), pad: true, values: null,
      shape: (v) => { const d = conv.drumDecay(v.fdecay ?? 110), m = (v.envmod ?? 0) / 255; return { total: d * 1.6 + 10, release: null, level: (ms) => (m ? m * Math.exp((-3 * ms) / d) : 0) }; },
      about: 'EACH HIT STARTS BRIGHT, THEN GETS DARKER',
    });
    if (real && drumHas(padOf().model, 'pitch')) list.push({
      name: 'BEND', sub: 'HARD HITS START HIGHER', defs: D(['pitch', 'tune', 'body']), pad: true, values: null,
      shape: (v) => { const d = ringOf(padOf().model, v) * 500; return { total: d, release: null, level: (ms) => (v.pitch / 255) ** 2 * Math.exp((-6 * ms) / d) }; },
      about: 'THE HARDER THE HIT, THE MORE PITCH FALLS',
    });
    else if (real && drumHas(padOf().model, 'body')) {
      const d = drumParam(padOf().model, 'body');
      list.push({ name: d.label, sub: d.about, defs: D(['body']), pad: true, values: null, shape: (v) => { const t = ringOf(padOf().model, v) * 1000; return { total: t, release: null, level: (ms) => Math.exp((-6.9 * ms) / t) * (1 - 0.35 * (v.body / 255) * (0.5 + 0.5 * Math.sin(ms / t * 60))) }; }, about: `${d.label === 'APART' ? '50%' : '0%'}: LIKE THE REAL DRUM` });
    } else if (!real) list.push({
      name: 'PITCH', sub: 'HOW FAR THE PITCH FALLS', defs: D(['pitch', 'ptime', 'wave']), pad: true, values: null,
      shape: (v) => { const pt = 1 + v.ptime * 0.8, s = v.pitch / 255; return { total: Math.max(50, pt * 1.5), release: null, level: (ms) => (ms < pt ? s * (1 - ms / pt) : 0) }; },
      about: 'STARTS HIGHER, THEN FALLS TO TUNE',
    });
    // the sound's own life: the line its SPOT (or TONE) takes over the next four bars
    list.push({
      name: 'WANDER', sub: 'EVERY HIT A BIT DIFFERENT', defs: D(['wander']), pad: true, values: null,
      shape: (v) => { const a = (v.wander ?? 0) / 255; return { total: 8000, release: null, level: (ms) => 0.5 + 0.5 * a ** 1.3 * slow(ms / 125, 23, 1, obj.pads.indexOf(padOf()), 'spot') }; },
      about: 'LOW: LIKE A DRUMMER. HIGH: CHANGES A LOT',
    });
    for (const e of list) { Object.defineProperty(e, 'values', { get: () => padOf().p }); }
  }
  (obj.mods ?? []).forEach((m, i) => {
    if (!['ahd', 'adsr', 'drum', 'trig'].includes(m?.type)) return;
    const def = MOD_TYPES[m.type], p = m.p;
    const shape = m.type === 'adsr' ? (v) => adsr(T(v.a), T(v.d), v.s / 255, T(v.r ?? 140))
      : m.type === 'drum' ? (v) => { const body = T(v.body), d = T(v.d), pk = v.peak / 255; return { total: (4 + body + d) * 1.2, release: null, level: (ms) => (ms < 4 ? 1 : ms < 4 + body ? pk : pk * Math.exp((-4 * (ms - 4 - body)) / d)) }; }
      : (v) => ahd(T(v.a), T(v.h), T(v.d), 4);
    list.push({
      name: `MOD ${i + 1} ${def.name}`, sub: `→ ${MOD_DEST_NAMES[m.dest]} ${m.amt === 128 ? '(0%)' : ''}`.trim(), defs: def.params, values: p, shape,
      changed: (e) => e.modsChanged(id, false), about: 'FROM THE MODS PAGE',
      // how far it reaches belongs to it: at 0 % it does nothing yet
      more: { k: 'amt', label: 'AMOUNT', max: 255, def: 128, fmt: amtFmt, box: m },
    });
  });
  return list;
}

/** What the faders of an envelope move: its values, and for one from MODS how far it reaches. */
const controlsOf = (e) => [...e.defs, ...(e.more ? [e.more] : [])].map((d) => ({ d, box: d.box ?? e.values }));
const setControl = (app, e, { d, box }, v) => { v = clamp(Math.round(v), 0, d.max); if (v === (box[d.k] ?? d.def)) return; box[d.k] = v; if (d.box) app.engine.modsChanged(app.ui.instId, false); else e.changed?.(app.engine); };
const stepOf = (d, dir) => (d.enumLabels || d.max < 16 ? Math.sign(STEP[dir]) : STEP[dir]);
/** The envelopes of the instrument on INST, and which is shown. */
function here(app, obj) {
  const { ui } = app, c = (ui.env ??= { k: 0, col: 0 });
  if (c.inst !== ui.instId || c.type !== obj.type) Object.assign(c, { inst: ui.instId, type: obj.type, k: 0, col: 0 }); // another instrument: its first envelope
  const list = envelopesOf(app, obj); c.k = clamp(c.k, 0, Math.max(0, list.length - 1)); c.col ??= 0;
  return { c, list, e: list[c.k] ?? null };
}
const other = (app, obj, d) => { const { c, list } = here(app, obj); if (list.length) { c.k = wrap(c.k + d, list.length); } };
const SHORT = { SUSTAIN: 'SUST', RELEASE: 'REL', AMOUNT: 'AMT', DAMPING: 'DAMP' }, fits = (label, n) => (label.length <= n ? label : SHORT[label] ?? label.slice(0, n));
/** Faders side by side from x on: what they move is under them. */
function faders(app, g, e, list, { x, y, w, h, on, focus, short }) {
  list.forEach((q, i) => {
    const { d, box } = q, v = box[d.k] ?? d.def, active = on === i, name = short && w < 6 ? d.label[0] : fits(d.label, w - 1), at = x + i * w;
    g.gfx(at, y, w, h, faderSvg(v / d.max, { w: w * CW, h: h * LH, active, bipolar: d.k === 'amt' }));
    g.put(at + Math.floor((w - name.length) / 2), y + h, name, active ? 'i c' : short ? 'h' : '');
    if (!short) { const val = String((d.fmtCtx && d.fmtCtx(v, box)) || d.fmt(v)).slice(0, w - 1); g.put(at + Math.floor((w - val.length) / 2), y + h + 1, val, active ? 'h' : 'd'); }
    const rows = h + (short ? 1 : 2);
    g.enc(at, y, w, rows, { label: d.label, max: d.max, get: () => box[d.k] ?? d.def, fmt: d.fmt, set: (n) => setControl(app, e, q, n), focus: () => focus(i), travel: (h * LH - CAP) / (rows * LH) });
  });
}
const sayFader = (app, g, { d, box }) => { const v = box[d.k] ?? d.def; info(g, app, [[d.label, 'd'], [` ${(d.fmtCtx && d.fmtCtx(v, box)) || d.fmt(v)}`, 'h']]); hints(g, [['A+↑↓', '±16'], ['A+←→', '±1'], ['PLAY', 'LISTEN']]); };

/* ---------- the strip at the foot of a page of knobs: lines 13 to 17, one row for the cursor (ui.inst.row 5) ---------- */
/** taken: the values that have a knob on this page already; they get no fader of their own. */
const inStrip = (e, taken) => controlsOf(e).filter(({ d, box }) => !(box === e.values && taken.includes(d.k))).slice(0, 5);
export function renderStrip(app, g, obj, taken = []) {
  const { c, list, e } = here(app, obj), i = app.ui.inst, mine = i.row === 5;
  g.gfx(0, 12, 29, 1, '<rect class="px-e" x="0" y="15" width="232" height="1"/>');
  if (!e) { g.put(0, 14, 'NO ENVELOPE. PAGE M HAS SOME', 'd'); if (mine) { info(g, app, [['AHD OR ADSR ON PAGE M', 'd']]); hints(g, [['PLAY', 'LISTEN']]); } return; }
  const own = inStrip(e, taken), n = own.length, w = n > 2 ? 3 : 6, x = n ? n * w + 1 : 0, wide = 29 - x, at = Math.min(c.col, n), sh = e.shape(e.values);
  faders(app, g, e, own, { x: 0, y: 13, w, h: 4, on: mine ? at : -1, short: true, focus: (k) => { i.row = 5; c.col = k; } });
  const sel = mine && at === n, name = e.name.slice(0, wide - 4);
  g.put(x, 13, '◂', sel ? 'a' : 'd').put(x + 2, 13, name, sel ? 'i c' : 'h').put(x + 3 + name.length, 13, '▸', sel ? 'a' : 'd').zone(x, 13, wide, 1, 'Next envelope', 'data-envnext="1"');
  g.gfx(x, 14, wide, 3, levelGraph(sh.level, sh.total, wide * CW, 3 * LH, { mark: sh.release })).zone(x, 14, wide, 4, 'Envelope, large', 'data-instview="env"');
  const tot = fmtMs(sh.total); g.put(x, 17, '0', 'd').put(29 - tot.length, 17, tot, 'd');
  if (!mine) return;
  if (sel) { info(g, app, [[e.sub, 'd']]); hints(g, [['A+←→', 'OTHER'], ['A', 'LARGE'], ['PLAY', 'LISTEN']]); } else sayFader(app, g, own[at]);
}
/** Keys on the strip; open: shows the view ENVELOPE. */
export function stripInput(app, ev, obj, taken, open) {
  const { c, e } = here(app, obj); if (!e) return ev.type !== 'move';
  const own = inStrip(e, taken), n = own.length, at = Math.min(c.col, n);
  switch (ev.type) {
    case 'move': if (ev.dir === 'left' || ev.dir === 'right') { c.col = clamp(at + (ev.dir === 'left' ? -1 : 1), 0, n); return true; } return false;
    case 'edit': if (at === n) other(app, obj, Math.sign(STEP[ev.dir])); else { const { d, box } = own[at]; setControl(app, e, own[at], (box[d.k] ?? d.def) + stepOf(d, ev.dir)); } return true;
    case 'aUp': if (ev.tap && at === n) open(); return true;
    case 'del': if (at < n) setControl(app, e, own[at], own[at].d.def); return true;
    default: return false;
  }
}

/* ---------- the view ENVELOPE: lines 5 to 17; the cursor's rows are 3 (4 on SINGER: base; which one), then the faders, or a pad and its list ---------- */
const listed = (e) => !!e.pad || controlsOf(e).length > 5;
export const envelopeRows = (app, obj) => { const { e } = here(app, obj); return !e ? 1 : listed(e) ? (e.pad ? 2 : 1) + controlsOf(e).length : 2; };
export function renderEnvelopes(app, g, obj, { y = 5, base = 3 } = {}) {
  const { ui } = app, { c, list, e } = here(app, obj), row = ui.inst.row - base;
  if (!e) {
    g.put(0, y + 1, 'NO ENVELOPE HERE YET.', 'h').put(0, y + 3, obj.type === 'synth' ? 'ADD AN ENV MODULE, OR AHD' : 'ADD AHD OR ADSR ON PAGE M.', 'd'); if (obj.type === 'synth') g.put(0, y + 4, 'OR ADSR ON PAGE M.', 'd');
    if (row >= 0) hints(g, [['PLAY', 'LISTEN']]); return;
  }
  const v = e.values, sh = e.shape(v), tot = fmtMs(sh.total), own = controlsOf(e);
  g.put(0, y, '◂', row === 0 ? 'a' : 'd').put(2, y, e.name, row === 0 ? 'i c' : 'h').put(3 + e.name.length, y, '▸', row === 0 ? 'a' : 'd').put(26, y, `${c.k + 1}/${list.length}`, 'd').zone(0, y, 25, 1, 'Next envelope', 'data-envnext="1"');
  let top = y + 1;
  if (e.pad) { const pad = obj.pads[ui.pad ?? 0]; g.put(0, top, 'PAD', row === 1 ? 'h b' : 'd').put(9, top, `${hex((ui.pad ?? 0) + 1)} ${pad.name}`, row === 1 ? 'i c' : 'h'); } else g.put(0, top, e.sub.slice(0, 29), 'd');
  g.gfx(0, top + 1, 29, 4, levelGraph(sh.level, sh.total, 29 * CW, 4 * LH, { mark: sh.release }));
  const axis = top + 5; g.put(0, axis, '0', 'd').put(29 - tot.length, axis, tot, 'd');
  // where the key is let go (dotted line): its label left of the line, if it fits
  if (sh.release !== null) { const x = Math.round((sh.release / sh.total) * 29) - 6; if (x >= 2 && x + 6 < 29 - tot.length) g.put(x, axis, 'KEY UP', 'a'); }
  const first = e.pad ? 2 : 1;
  if (listed(e)) paramRows(g, axis + 1, e.defs, v, row - first);
  else faders(app, g, e, own, { x: 0, y: axis + 1, w: Math.floor(29 / own.length), h: 17 - axis - 2, on: row === 1 ? Math.min(c.col, own.length - 1) : -1, focus: (k) => { ui.inst.row = base + 1; c.col = k; } });
  if (row < 0) return;
  if (row === 0) { info(g, app, [[e.about, 'd']]); hints(g, [['←→', 'ENVELOPE'], ['↓', 'ITS VALUES'], ['PLAY', 'LISTEN']]); } else if (row < first) { info(g, app, [[e.about, 'd']]); hints(g, [['←→', 'PAD'], ['PLAY', 'LISTEN']]); } else sayFader(app, g, own[listed(e) ? row - first : Math.min(c.col, own.length - 1)]);
}
export function envelopeInput(app, ev, obj, base = 3) {
  const { ui } = app, { c, e } = here(app, obj), row = ui.inst.row - base; if (!e) return ev.type !== 'move';
  const own = controlsOf(e), first = e.pad ? 2 : 1, side = (ev.type === 'move' || ev.type === 'edit') && (ev.dir === 'left' || ev.dir === 'right'), by = ev.dir === 'left' || ev.dir === 'down' ? -1 : 1;
  if (row === 0) { if (side || ev.type === 'edit') { other(app, obj, by); return true; } return false; }
  if (e.pad && row === 1) { if (side || ev.type === 'edit') { ui.pad = wrap((ui.pad ?? 0) + by, 16); ui.pads.i = ui.pad; return true; } return false; }
  const at = listed(e) ? row - first : Math.min(c.col, own.length - 1), q = own[at]; if (!q) return false;
  if (ev.type === 'move' && side) { if (!listed(e)) c.col = clamp(at + by, 0, own.length - 1); return true; }
  if (ev.type === 'edit') { setControl(app, e, q, (q.box[q.d.k] ?? q.d.def) + stepOf(q.d, ev.dir)); return true; }
  if (ev.type === 'del') { setControl(app, e, q, q.d.def); return true; }
  return false;
}
/** A finger on the name of the envelope: the next one. */
export function nextEnvelope(app, obj) { other(app, obj, 1); app.dirty?.(); }
