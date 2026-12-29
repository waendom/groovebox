// ENVELOPES: how a sound starts, holds and fades, as one line one takes by its corners. Two places on INST: at the foot of
// every page of knobs the main one, nothing but the line (`renderStrip`); the view ENVELOPE (an OPT tap, or the line KNOBS
// PARAMS ENVELOPE) has all of them, larger, with their values below. The line is a plan, not a measured curve: every
// stretch is as long as its value is high, so that each corner can be seen and taken at any setting.
// ui.env.k is the envelope shown in the view, ui.env.col the value under the cursor.
//
//   SYNTH     each ENV module (and what its output drives)
//   SAMPLER   the amp envelope (ATTACK, DECAY, SUSTAIN, RELEASE)
//   FM SYNTH  the amp envelope and the operators' MOD envelope
//   MODELS    the low pass gate: DECAY and COLOR
//   DRUMS     per pad, as on drum machines: AMP (attack, hold, decay), FILTER and PITCH envelope
//   all       the envelopes on the MODS page (AHD, ADSR, DRUM, TRIG), with their destination
import { CW, LH } from '../ui/grid.js';
import { info, hints } from '../ui/panel.js';
import { contourSvg } from '../ui/controls.js';
import { hex, clamp } from '../state/notes.js';
import { VOCAL_MODEL, acousticParams, MODULES, SAMPLER_PARAMS, FM_PARAMS, MACRY_PARAMS, DRUM_PARAMS, isRealDrum, drumParam, drumHas } from '../state/schema.js';
import { slow } from '../state/wander.js';
import { MOD_TYPES, MOD_DEST_NAMES, amtFmt } from '../state/mods.js';
import { portLabel } from './instrument.js';
import { wrap, STEP } from './common.js';

const pick = (defs, keys) => keys.map((k) => defs.find((d) => d.k === k));
const B = (v) => (v ?? 0) / 255;

/* ---------- lines: corners { x, y, k, dotted } from left to right, 0..1 (contourSvg) ---------- */
/** ATTACK up, DECAY down to SUSTAIN, there for as long as the key is held (dotted), RELEASE. keys: the names of the four values. */
function adsr(v, [a, d, s, r]) {
  const x = 0.05 + 0.2 * B(v[a]), y = x + 0.05 + 0.2 * B(v[d]), z = y + 0.2, lv = B(v[s]);
  return [{ x: 0, y: 0 }, { x, y: 1, k: a }, { x: y, y: lv, k: d }, { x: z, y: lv, k: s, dotted: true }, { x: z + 0.05 + 0.25 * B(v[r]), y: 0, k: r }];
}
function ahd(v, [a, h, d]) {
  const x = 0.05 + 0.25 * B(v[a]), y = x + 0.05 + 0.25 * B(v[h]);
  return [{ x: 0, y: 0 }, { x, y: 1, k: a }, { x: y, y: 1, k: h }, { x: y + 0.05 + 0.35 * B(v[d]), y: 0, k: d }];
}
/** From a height down to nothing: how high (k, or null: full), how long. */
const fall = (v, high, long) => [{ x: 0, y: high ? B(v[high]) : 1, k: high ?? undefined }, { x: 0.08 + 0.92 * B(v[long]), y: 0, k: long }];

/** The envelopes of an instrument, each { name, sub, defs, values, line(values), changed(engine), about }. */
export function envelopesOf(app, obj) {
  const id = app.ui.instId, list = [];
  const amp = (values, keys, about) => list.push({
    name: 'AMP ENV', sub: 'VOLUME OF EACH NOTE', defs: pick(obj.type === 'fm' ? FM_PARAMS : SAMPLER_PARAMS, keys), values,
    line: (v) => adsr(v, ['a', 'd', 's', 'r']), changed: (e) => e.paramChanged(id), about,
  });
  if (obj.type === 'synth') {
    obj.modules.filter((m) => m.type === 'env').forEach((m) => {
      const to = obj.cables.filter((x) => x && x.from.startsWith(`${m.id}.`)), outs = to.map((x) => portLabel(obj, x.to));
      const what = to.map((x) => obj.modules.find((y) => x.to.startsWith(`${y.id}.`))?.type), short = what.includes('amp') ? 'AMP' : what.includes('filter') ? 'FILTER' : what.includes('osc') ? 'PITCH' : '';
      list.push({
        name: short ? `${short} ${m.name}` : m.name, sub: outs.length ? `→ ${outs.join(', ')}` : 'NOT CONNECTED', defs: MODULES.env.params, values: m.p,
        line: (v) => adsr(v, ['a', 'd', 's', 'r']), changed: (e) => e.paramChanged(id, m.id), about: 'AN ENVELOPE MODULE OF THIS SYNTH',
      });
    });
  } else if (['sampler', 'grain'].includes(obj.type)) amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
  else if (obj.type === 'fm') {
    amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
    list.push({
      name: 'MOD ENV', sub: 'BRIGHTNESS OF EACH NOTE', defs: pick(FM_PARAMS, ['mdec', 'msus']), values: obj.p,
      line: (v) => { const x = 0.08 + 0.5 * B(v.mdec), y = B(v.msus); return [{ x: 0, y: 1 }, { x, y, k: 'mdec' }, { x: x + 0.3, y, k: 'msus', dotted: true }]; }, changed: (e) => e.paramChanged(id), about: 'STARTS BRIGHT, THEN GETS SOFTER',
    });
  } else if (obj.type === 'macry') {
    list.push({
      name: 'AMP ENV', sub: 'VOLUME AND BRIGHTNESS', defs: pick(MACRY_PARAMS, ['decay', 'color']), values: obj.p,
      line: (v) => (v.decay >= 255 ? [{ x: 0, y: 1 }, { x: 1, y: 1, k: 'decay', dotted: true }] : fall(v, null, 'decay')), changed: (e) => e.paramChanged(id),
      about: 'DECAY FF: AS LONG AS THE NOTE IS HELD',
    });
  } else if ((obj.type === 'acoustic' || obj.type === 'choir') && obj.p.model) {
    const defs = acousticParams(obj.p.model);
    const struck = obj.p.model !== VOCAL_MODEL && defs.some(d => d.k === 'decay');
    const damped = defs.some(d => d.k === 'damp');
    list.push({
      name: 'AMP ENV', sub: struck ? 'HOW LONG IT RINGS' : 'HOW IT BEGINS AND ENDS', values: obj.p,
      defs: pick(defs, [struck ? 'decay' : 'attack', ...(damped ? ['damp'] : [])]),
      line(v) {
        const rings = damped && !(v.pedal && [3, 8, 19].includes(v.model)); // (with the pedal down letting go ends nothing)
        if (struck) return rings ? [{ x: 0, y: 1 }, { x: 0.08 + 0.55 * B(v.decay), y: 0.3, k: 'decay' }, { x: 0.13 + 0.55 * B(v.decay) + 0.3 * B(v.damp), y: 0, k: 'damp' }] : fall(v, null, 'decay');
        const x = 0.05 + 0.3 * B(v.attack);
        return [{ x: 0, y: 0 }, { x, y: 1, k: 'attack' }, { x: x + 0.3, y: 1, dotted: true }, { x: x + 0.35 + 0.3 * B(v.damp), y: 0, k: damped ? 'damp' : undefined }];
      },
      changed: e => e.paramChanged(id), about: struck ? 'THE STRING OR BAR RINGS OUT' : 'THE BREATH OR BOW BEGINS AND ENDS',
    });
  } else if (obj.type === 'kit') {
    // one pad at a time, as on drum machines: amp attack / hold / decay, the filter and the pitch envelope; beside
    // them the settings that have no knob on DRUM SYNTH (ACCENT, PAN, RESO, WAVE)
    const padOf = () => obj.pads[app.ui.pad ?? 0];
    const real = isRealDrum(padOf()?.model), D = (keys) => (real ? keys.map((k) => drumParam(padOf().model, k)) : pick(DRUM_PARAMS, keys));
    if (real) list.push({
      name: 'AMP', sub: 'ATTACK, HOLD, RING, DRIVE', defs: D(['attack', 'hold', 'decay', 'drive', 'accent', 'pan']), pad: true, values: null,
      line: (v) => ahd(v, ['attack', 'hold', 'decay']), about: 'VOLUME OF THE HIT OVER TIME',
    });
    else list.push({
      name: 'AMP', sub: 'ATTACK, HOLD, DECAY', defs: D(['attack', 'hold', 'decay', 'accent', 'pan']), pad: true, values: null,
      line: (v) => ahd(v, ['attack', 'hold', 'decay']), about: 'VOLUME OF THE HIT OVER TIME',
    });
    list.push({
      name: 'FILTER', sub: 'OPENS THE FILTER ON EACH HIT', defs: D(['envmod', 'fdecay', 'cutoff', 'reso']), pad: true, values: null,
      line: (v) => fall(v, 'envmod', 'fdecay'),
      about: 'EACH HIT STARTS BRIGHT, THEN GETS DARKER',
    });
    if (real && drumHas(padOf().model, 'pitch')) list.push({
      name: 'BEND', sub: 'HARD HITS START HIGHER', defs: D(['pitch', 'tune', 'body']), pad: true, values: null,
      line: (v) => [{ x: 0, y: B(v.pitch), k: 'pitch' }, { x: 0.4, y: 0 }],
      about: 'THE HARDER THE HIT, THE MORE PITCH FALLS',
    });
    else if (real && drumHas(padOf().model, 'body')) {
      const d = drumParam(padOf().model, 'body');
      list.push({ name: d.label, sub: d.about, defs: D(['body']), pad: true, values: null, line: (v) => fall(v, null, 'body'), about: `${d.label === 'APART' ? '50%' : '0%'}: LIKE THE REAL DRUM` });
    } else if (!real) list.push({
      name: 'PITCH', sub: 'HOW FAR THE PITCH FALLS', defs: D(['pitch', 'ptime', 'wave']), pad: true, values: null,
      line: (v) => fall(v, 'pitch', 'ptime'),
      about: 'STARTS HIGHER, THEN FALLS TO TUNE',
    });
    // the sound's own life: the line its SPOT (or TONE) takes over the next four bars
    list.push({
      name: 'WANDER', sub: 'EVERY HIT A BIT DIFFERENT', defs: D(['wander']), pad: true, values: null,
      line: (v) => Array.from({ length: 41 }, (_, i) => ({ x: i / 40, y: 0.5 + 0.5 * B(v.wander) ** 1.3 * slow(i * 1.6, 23, 1, obj.pads.indexOf(padOf()), 'spot') })),
      about: 'LOW: LIKE A DRUMMER. HIGH: CHANGES A LOT',
    });
    for (const e of list) { Object.defineProperty(e, 'values', { get: () => padOf().p }); }
  }
  (obj.mods ?? []).forEach((m, i) => {
    if (!['ahd', 'adsr', 'drum', 'trig'].includes(m?.type)) return;
    const def = MOD_TYPES[m.type], p = m.p;
    const line = m.type === 'adsr' ? (v) => adsr(v, ['a', 'd', 's', 'r'])
      : m.type === 'drum' ? (v) => { const x = 0.1 + 0.35 * B(v.body); return [{ x: 0, y: 1 }, { x: 0.04, y: B(v.peak), k: 'peak' }, { x, y: B(v.peak), k: 'body' }, { x: x + 0.05 + 0.45 * B(v.d), y: 0, k: 'd' }]; }
      : (v) => ahd(v, ['a', 'h', 'd']);
    list.push({
      name: `MOD ${i + 1} ${def.name}`, sub: `→ ${MOD_DEST_NAMES[m.dest]} ${m.amt === 128 ? '(0%)' : ''}`.trim(), defs: def.params, values: p, line,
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
const valueOf = ({ d, box }) => box[d.k] ?? d.def, textOf = (q) => String((q.d.fmtCtx && q.d.fmtCtx(valueOf(q), q.box)) || q.d.fmt(valueOf(q)));
const encOf = (app, e, q, focus) => ({ label: q.d.label, max: q.d.max, get: () => valueOf(q), fmt: q.d.fmt, set: (n) => setControl(app, e, q, n), focus });
const say = (app, g, q) => { info(g, app, [[q.d.label, 'd'], [` ${textOf(q)}`, 'h']]); hints(g, [['A+←→', '±1'], ['A+↑↓', '±16'], ['PLAY', 'LISTEN']]); };
const turn = (app, e, q, ev) => { if (ev.type === 'edit') setControl(app, e, q, valueOf(q) + stepOf(q.d, ev.dir)); else if (ev.type === 'del') setControl(app, e, q, q.d.def); else return false; return true; };
/** The line over the page's width, h lines high. Each corner is taken by the finger that comes down nearest to it. at: the value under the cursor. */
function contour(app, g, e, own, y, h, at, focus) {
  const pts = e.line(e.values), hold = pts.filter((p) => p.k), edge = (i) => (i < 0 ? 0 : i >= hold.length - 1 ? 29 : ((hold[i].x + hold[i + 1].x) / 2) * 29);
  g.gfx(0, y, 29, h, contourSvg(pts, 29 * CW, h * LH, at));
  hold.forEach((p, i) => { const k = own.findIndex((q) => q.d.k === p.k); if (k >= 0) g.enc(edge(i - 1), y, Math.max(0.5, edge(i) - edge(i - 1)), h, encOf(app, e, own[k], () => focus(k))); });
}

/* ---------- at the foot of a page of knobs: the main envelope, one row for the cursor (ui.inst.row 5) ---------- */
const main = (app, obj) => { const { c, list } = here(app, obj), e = list.find((x) => x.name.startsWith('AMP')) ?? list[0] ?? null, keys = e?.line(e.values).filter((p) => p.k).map((p) => p.k) ?? []; return { c, e, own: e ? keys.map((k) => ({ d: e.defs.find((d) => d.k === k), box: e.values })) : [] }; };
export function renderStrip(app, g, obj) {
  const { c, e, own } = main(app, obj), i = app.ui.inst, on = i.row === 5;
  if (!e) { g.put(0, 17, 'NO ENVELOPE', on ? 'h' : 'd'); if (on) { info(g, app, [['AHD OR ADSR ON PAGE M', 'd']]); hints(g, [['PLAY', 'LISTEN']]); } return; }
  const at = on ? own[Math.min(c.col, own.length - 1)] : null;
  contour(app, g, e, own, 15.4, 2.6, at?.d.k, (k) => { i.row = 5; c.col = k; });
  if (at) say(app, g, at);
}
export function stripInput(app, ev, obj) {
  const { c, e, own } = main(app, obj); if (!e) return ev.type !== 'move';
  const at = Math.min(c.col, own.length - 1);
  if (ev.type === 'move' && (ev.dir === 'left' || ev.dir === 'right')) { c.col = clamp(at + (ev.dir === 'left' ? -1 : 1), 0, own.length - 1); return true; }
  return turn(app, e, own[at], ev);
}

/* ---------- the view ENVELOPE: which one, whose pad, the line, its values; the cursor's rows begin at base (3; 4 on SINGER) ---------- */
/** What the cursor stops at, from top to bottom: 'name' if there are several, 'pad', then the values, up to four in a row. */
function planOf(app, obj) {
  const { c, list, e } = here(app, obj); if (!e) return { c, list, e, rows: [], own: [], per: 1 };
  const own = controlsOf(e), per = own.length > 4 ? 3 : own.length, rows = [...(list.length > 1 ? ['name'] : []), ...(e.pad ? ['pad'] : [])];
  for (let i = 0; i < own.length; i += per) rows.push(i);
  return { c, list, e, own, per, rows };
}
export const envelopeRows = (app, obj) => Math.max(1, planOf(app, obj).rows.length);
const place = (x, row) => row + Math.min(x.c.col % x.per, x.own.length - 1 - row); // the value in this row under the cursor
export function renderEnvelopes(app, g, obj, { base = 3 } = {}) {
  const { ui } = app, x = planOf(app, obj), { c, list, e, own, per, rows } = x, i = ui.inst.row - base, row = rows[i];
  if (!e) {
    g.put(0, 6, 'NO ENVELOPE HERE YET.', 'h').put(0, 8, obj.type === 'synth' ? 'ADD AN ENV MODULE, OR AHD' : 'ADD AHD OR ADSR ON PAGE M.', 'd'); if (obj.type === 'synth') g.put(0, 9, 'OR ADSR ON PAGE M.', 'd');
    if (i >= 0) hints(g, [['PLAY', 'LISTEN']]); return;
  }
  const name = row === 'name', many = list.length > 1, at = typeof row === 'number' ? place(x, row) : -1, wide = Math.floor(29 / per);
  g.put(many ? 2 : 0, 6, e.name, name ? 'i c' : 'h');
  if (many) g.put(0, 6, '◂', name ? 'a' : 'd').put(3 + e.name.length, 6, '▸', name ? 'a' : 'd').zone(0, 6, 18, 1, 'Next envelope', 'data-envnext="1"');
  if (e.pad) { const pad = obj.pads[ui.pad ?? 0]; g.put(0, 7, `PAD ${hex((ui.pad ?? 0) + 1)} ${pad.name}`, row === 'pad' ? 'i c' : 'd'); }
  const foot = 18 - 2 * Math.ceil(own.length / per), focus = (k) => { c.col = k % per; ui.inst.row = base + rows.indexOf(k - (k % per)); };
  contour(app, g, e, own, 8.5, foot - 9.2, own[at]?.d.k, focus);
  own.forEach((q, k) => {
    const px = (k % per) * wide, y = foot + 2 * Math.floor(k / per), on = k === at, mid = (t, dy, cls) => g.put(px + Math.max(0, Math.floor((wide - t.length) / 2)), y + dy, t, cls);
    mid(fits(q.d.label, wide - 1), 0, on ? 'i c' : ''); mid(textOf(q).slice(0, wide - 1), 1, on ? 'h' : 'd'); g.enc(px, y, wide, 2, encOf(app, e, q, () => focus(k)));
  });
  if (i < 0) return;
  if (at >= 0) say(app, g, own[at]);
  else { info(g, app, [[name ? (obj.type === 'synth' || e.more ? e.sub : e.about) : e.about, 'd']]); hints(g, [['←→', name ? 'ENVELOPE' : 'PAD'], ['↓', 'ITS VALUES'], ['PLAY', 'LISTEN']]); }
}
export function envelopeInput(app, ev, obj, base = 3) {
  const { ui } = app, x = planOf(app, obj), { c, e, own, per, rows } = x, row = rows[ui.inst.row - base]; if (!e) return ev.type !== 'move';
  const side = (ev.type === 'move' || ev.type === 'edit') && (ev.dir === 'left' || ev.dir === 'right'), by = ev.dir === 'left' || ev.dir === 'down' ? -1 : 1;
  if (row === 'name') { if (side || ev.type === 'edit') { other(app, obj, by); return true; } return false; }
  if (row === 'pad') { if (side || ev.type === 'edit') { ui.pad = wrap((ui.pad ?? 0) + by, 16); ui.pads.i = ui.pad; return true; } return false; }
  if (row === undefined) return false;
  const at = place(x, row);
  if (ev.type === 'move' && side) { c.col = clamp(at + by, row, Math.min(own.length, row + per) - 1) % per; return true; }
  return turn(app, e, own[at], ev);
}
/** A finger on the name of the envelope: the next one. */
export function nextEnvelope(app, obj) { other(app, obj, 1); app.dirty?.(); }
