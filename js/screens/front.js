// The FRONT of a SYNTH: the six things one turns most, in the same places as the six knobs of an ACOUSTIC. INST opens with
// it; everything else is one view further (MODULES, PARAMS).
//   MODULAR   its wave and what makes it wide, below them the filter; which knobs there are depends on the modules
//   FM        how it is wired, the ratio, FEEDBACK; below them how bright it starts and how it gets softer
//   MODELS    the model, below it the three knobs that mean something else in each
// A control with `pic` chooses between a few things and shows a picture instead of a knob. The envelope stands below
// (envelope.js, `renderStrip`). Rows of the page: 3 and 4 the controls (ui.inst.kcol: which of three), 5 the envelope.
import { info, hints } from '../ui/panel.js';
import { encoder } from '../ui/knob.js';
import { waveSvg, lampsSvg, wiringSvg } from '../ui/controls.js';
import { CW, LH } from '../ui/grid.js';
import { clamp } from '../state/notes.js';
import { MODULES, FM_PARAMS, FM_WIRING, FM_ALGOS, MACRY_PARAMS, MACRY_ABOUT } from '../state/schema.js';
import { wrap, STEP } from './common.js';

const HELD = { fm: FM_PARAMS, macry: MACRY_PARAMS };
/** One control over a value of the instrument (obj.p) or of a module (m.p). more: x, y, w, kind, label, about. */
function over(app, obj, curveOn, k, more, m = null) {
  const d = (m ? MODULES[m.type].params : HELD[obj.type]).find((x) => x.k === k), box = m ? m.p : obj.p, id = app.ui.instId, live = curveOn(app, obj, m)(k);
  const rebuilt = k === 'route' || k === 'mode' || k === 'uni';
  return {
    id: (m ? m.id + '.' : '') + k, kind: 'knob', label: d.label, max: d.max ?? 255, def: d.def, names: d.enumLabels ?? null, mark: live ? '~' : '', bipolar: d.def === 128 || ['semi', 'fine', 'oct', 'tune'].includes(k),
    raw: () => box[k] ?? d.def, get: () => live?.value ?? box[k] ?? d.def, fmt: (v) => String((d.fmtCtx && d.fmtCtx(v, box)) || d.fmt(v)),
    set: (v) => { v = clamp(Math.round(v), 0, d.max ?? 255); if (v === box[k]) return; box[k] = v; if (rebuilt) app.engine.patchChanged(id); else app.engine.paramChanged(id, m?.id); }, ...more,
  };
}
/** How strongly one module moves another: the amount of the cable between them. */
function cable(app, obj, c, more) {
  return { id: `${c.from}>${c.to}`, kind: 'knob', max: 127, def: 64, raw: () => c.amt, get: () => c.amt, fmt: (v) => `${Math.round((v / 127) * 100)}%`, set: (v) => { v = clamp(Math.round(v), 0, 127); if (v === c.amt) return; c.amt = v; app.engine.patchChanged(app.ui.instId); }, ...more };
}

function modular(app, obj, curveOn) {
  const all = (t) => obj.modules.filter((m) => m.type === t && !m.off), [o1, o2] = all('osc'), [f] = all('filter'), [lfo] = all('lfo'), [noise] = all('noise'), [note] = obj.modules.filter((m) => m.type === 'note'), [chor] = all('chorus'), [out] = obj.modules.filter((m) => m.type === 'output');
  const on = (m, k, label, about, more = {}) => m && over(app, obj, curveOn, k, { label, about, ...more }, m);
  const bends = f && obj.cables.find((c) => c && c.to === `${f.id}.CUT` && obj.modules.find((m) => `${m.id}.OUT` === c.from)?.type === 'env');
  const wave = on(o1, 'wave', o2 ? 'WAVE 1' : 'WAVE', 'THE SOUND BEFORE THE FILTER', { pic: waveSvg });
  const wide = [o1?.p.uni > 0 && on(o1, 'spread', 'SPREAD', 'HOW FAR ITS VOICES ARE APART'), on(o2, 'fine', 'DETUNE', 'OSC 2 OFF PITCH: FAT, BEATING')], swing = on(lfo, 'depth', 'LFO', 'THE SLOW WAVE SWINGS THE SOUND');
  const tone = [on(f, 'cutoff', 'CUTOFF', 'FROM DARK TO BRIGHT'), on(f, 'reso', 'RESO', 'WHISTLES AT THE CUTOFF'), bends && cable(app, obj, bends, { label: 'ENV', about: 'THE ENVELOPE OPENS THE FILTER' })].filter(Boolean);
  // what fills the places a sound leaves free, the most useful first
  const more = [swing, ...wide, on(o2, 'level', 'OSC 2', 'LOUDNESS OF OSCILLATOR 2'), on(f, 'drive', 'DRIVE', 'DISTORTS THE FILTER'), on(noise, 'level', 'NOISE', 'HISS IN THE SOUND'), on(chor, 'mix', 'CHORUS', 'WIDER, LIKE SEVERAL PLAYERS'), on(o1, 'oct', 'OCTAVE', 'OCTAVES UP OR DOWN'), on(o1, 'semi', 'SEMI', 'SEMITONES UP OR DOWN'),
    on(note, 'glide', 'GLIDE', 'SLIDES FROM NOTE TO NOTE'), on(out, 'vol', 'VOLUME', 'HOW LOUD'), on(out, 'pan', 'PAN', 'LEFT OR RIGHT')].filter(Boolean);
  const first = [wave, wide.find(Boolean)].filter(Boolean), rest = more.filter((x) => !first.some((y) => y.id === x.id));
  while (first.length < 3 && rest.length) first.push(rest.shift());
  while (tone.length < 3 && rest.length) tone.push(rest.shift());
  return [...first, ...tone];
}

const scaled = new WeakMap(); // BRIGHT: the levels its last turn started from, so that down to 0 and up again is as before
function fm(app, obj, curveOn) {
  const p = (k, more) => over(app, obj, curveOn, k, more), q = obj.p, { mods, car } = FM_WIRING[q.algo], id = app.ui.instId;
  // the tones that shape the sound without being its ground: what bends others, or in ORGAN the upper three
  const up = mods.length ? [1, 2, 3, 4].filter((o) => !car.includes(o)) : [2, 3, 4], main = up.reduce((a, b) => (q[`l${b}`] > q[`l${a}`] ? b : a)), top = () => Math.max(...up.map((o) => q[`l${o}`]));
  const bright = {
    id: 'bright', kind: 'knob', label: 'BRIGHT', about: mods.length ? 'HOW FAR THE TONES BEND' : 'LOUDNESS OF THE UPPER TONES', max: 255, def: 120, raw: top, get: top, fmt: (v) => `${Math.round((v / 255) * 100)}%`,
    set: (v) => {
      v = clamp(Math.round(v), 0, 255); let b = scaled.get(q); if (!b || up.some((o) => q[`l${o}`] !== b.now[o]) || b.up !== up.join()) b = { up: up.join(), top: top(), from: Object.fromEntries(up.map((o) => [o, q[`l${o}`]])) };
      b.now = {}; for (const o of up) q[`l${o}`] = b.now[o] = b.top ? Math.round((b.from[o] / b.top) * v) : o === main ? v : 0; scaled.set(q, b); app.engine.paramChanged(id);
    },
  };
  return [
    p('algo', { pic: (i, w, h) => wiringSvg(FM_WIRING[i], w, h), about: 'WHICH TONE BENDS WHICH' }), p(`r${main}`, { label: 'RATIO', about: `PITCH OF TONE ${main}. WHOLE: PURE` }), p('fb', { about: '4 BENDS ITSELF: PURE TO HARSH' }),
    bright, ...(mods.length ? [p('mdec', { about: 'HOW FAST IT GETS SOFTER' }), p('msus', { about: 'HOW BRIGHT IT STAYS' })] : [p('cutoff', { about: 'FROM DARK TO BRIGHT' }), p('reso', { about: 'WHISTLES AT THE CUTOFF' })]),
  ];
}

function models(app, obj, curveOn) {
  const p = (k, about, more) => over(app, obj, curveOn, k, { about, ...more }), say = MACRY_ABOUT[obj.p.model];
  return [p('model', 'GIVES THE KNOBS NEW JOBS', { pic: lampsSvg }), p('color', 'IT ALSO FADES DARKER'), p('degrade', 'LO-FI'), ...['harm', 'timbre', 'morph'].map((k, i) => p(k, `HERE: ${say[i]}`))];
}

/** The six controls of a SYNTH as they stand on its front, three to a row. */
export const frontOf = (app, obj, curveOn) => (obj.type === 'fm' ? fm : obj.type === 'macry' ? models : modular)(app, obj, curveOn);

/** The line that says what a control does: its name, its value, and as much of the words as there is room for: whole sentences, or up to a comma. */
export function sayControl(label, value, about) {
  const room = 41 - label.length - value.length, parts = about.split(/(?<=[.:,]) /);
  while (parts.length > 1 && parts.join(' ').length > room) parts.pop();
  let text = parts.join(' '); if (text !== about) text = text.replace(/[:,]$/, '');
  while (text.length > room) text = text.slice(0, text.lastIndexOf(' ')); // (tests/front.py: this must not happen)
  return [[label, 'd'], [` ${value} `, 'h'], [text, 'd']];
}
/** Where the six controls of a page of knobs stand. */
export const PLACE = (k) => [(k % 3) * 10, 6 + Math.floor(k / 3) * 5, 9];
const under = (app, list) => list[Math.min((app.ui.inst.row - 3) * 3 + (app.ui.inst.kcol ?? 0), list.length - 1)];

export function renderFront(app, g, obj, curveOn) {
  const c = app.ui.inst, list = frontOf(app, obj, curveOn), at = c.row === 3 || c.row === 4 ? under(app, list) : null;
  list.forEach((x, k) => {
    const [px, py, w] = PLACE(k), on = x === at, focus = () => { c.row = 3 + Math.floor(k / 3); c.kcol = k % 3; };
    if (!x.pic) { encoder(g, px, py, w, { ...x, active: on, focus }); return; }
    const mid = (text, y, cls) => g.put(px + Math.floor((w - [...text].length) / 2), y, text, cls), v = x.get();
    g.gfx(px, py, w, 2, x.pic(v, w * CW, 2 * LH)).zone(px, py, w, 4, `${x.label} ${x.fmt(v)}, next`, `data-front="${x.id}"`);
    mid(x.label, py + 2, on ? 'i c' : ''); mid(x.fmt(v), py + 3, on ? 'h' : 'd');
  });
  if (!at) return;
  info(g, app, sayControl(at.label, at.fmt(at.get()), at.about));
  hints(g, chosen(at) ? [['A+←→', 'CHOOSE'], ['PLAY', 'LISTEN'], ['B+←→', 'INST']] : [['A+←→', 'TURN'], ['A+↑↓', '×16'], ['PLAY', 'LISTEN']]);
}

const chosen = (x) => !!x.names;
/** EDIT and DEL on the two rows of controls; false: not for them. */
export function frontInput(app, ev, obj, curveOn) {
  const x = under(app, frontOf(app, obj, curveOn));
  if (ev.type === 'edit') { const by = Math.sign(STEP[ev.dir]); x.set(chosen(x) ? wrap(x.raw() + by * (ev.dir === 'up' || ev.dir === 'down' ? -1 : 1), x.max + 1) : x.raw() + (x.max < 32 ? by : STEP[ev.dir])); return true; }
  if (ev.type === 'del') { x.set(x.def); app.msg(`${x.label} BACK TO ${x.fmt(x.def)}`); return true; }
  return false;
}
/** A finger on a control that chooses: the next one. */
export function frontTap(app, obj, curveOn, id) {
  const list = frontOf(app, obj, curveOn), k = list.findIndex((x) => x.id === id); if (k < 0) return;
  Object.assign(app.ui.inst, { row: 3 + Math.floor(k / 3), kcol: k % 3 }); app.snapshot({ type: 'edit' }); list[k].set(wrap(list[k].raw() + 1, list[k].max + 1));
}
