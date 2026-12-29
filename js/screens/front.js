// The FRONT of a SYNTH: what one turns most, laid out like the instrument its sound comes from. INST opens with it, as an
// ACOUSTIC opens with its knobs; everything else is one view further (MODULES, PARAMS).
//   MODULAR   an analog synth: waves on slide switches, then the filter; which knobs there are depends on the modules
//   FM        a strip per operator (ratio on a knob, level on a fader), the wiring beside them
//   MODELS    a module with lamps for its models and three big knobs
// Below each stands the envelope with its faders (envelope.js, `strip`). Rows of the page: 3 and 4 the controls, 5 the envelope;
// ui.inst.fcol is the place in a row.
import { info, hints } from '../ui/panel.js';
import { knobSvg, encoder } from '../ui/knob.js';
import { faderSvg, waveIcon, slideSvg, lampSvg, wiringSvg, CAP } from '../ui/controls.js';
import { CW, LH } from '../ui/grid.js';
import { clamp } from '../state/notes.js';
import { MODULES, FM_PARAMS, FM_WIRING, FM_ALGOS, MACRY_PARAMS, MACRY_MODELS, MACRY_ABOUT, WAVES } from '../state/schema.js';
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
  const wave = (m, label) => on(m, 'wave', label, 'THE SOUND BEFORE THE FILTER', { kind: 'slide', icons: 'wave' });
  const second = [
    on(f, 'cutoff', 'CUTOFF', 'FROM DARK TO BRIGHT'), on(f, 'reso', 'RESO', 'WHISTLES AT THE CUTOFF'),
    bends && cable(app, obj, bends, { label: 'ENV', about: 'THE ENVELOPE OPENS THE FILTER' }),
    on(lfo, 'depth', 'LFO', 'THE SLOW WAVE SWINGS THE SOUND'), on(lfo, 'rate', 'LFO HZ', 'HOW FAST IT SWINGS'), on(f, 'drive', 'DRIVE', 'DISTORTS THE FILTER'),
    on(chor, 'mix', 'CHORUS', 'WIDER, LIKE SEVERAL PLAYERS'), on(note, 'glide', 'GLIDE', 'SLIDES FROM NOTE TO NOTE'), on(out, 'vol', 'VOLUME', 'HOW LOUD'), on(out, 'pan', 'PAN', 'LEFT OR RIGHT'),
  ].filter(Boolean);
  const first = [
    wave(o1, o2 ? 'WAVE 1' : 'WAVE'), wave(o2, 'WAVE 2'), o1?.p.uni > 0 && on(o1, 'spread', 'SPREAD', 'HOW FAR ITS VOICES ARE APART'), on(o2, 'fine', 'DETUNE', 'OSC 2 OFF PITCH: FAT, BEATING'),
    !o2 && on(o1, 'uni', 'UNISON', 'HOW MANY VOICES AT ONCE', { kind: 'slide' }), !o2 && on(o1, 'oct', 'OCTAVE', 'OCTAVES UP OR DOWN'), on(o2, 'level', 'OSC 2', 'LOUDNESS OF OSCILLATOR 2'), on(noise, 'level', 'NOISE', 'HISS IN THE SOUND'),
  ].filter(Boolean);
  // four in a row; what is missing in the first is filled from the rest of the second
  const b = second.slice(0, 4), rest = second.slice(4), a = [...first, ...rest].slice(0, 4), place = (l, y) => l.map((x, i) => ({ ...x, x: i * 7, y, w: 7 }));
  return { rows: [place(a, 5), place(b, 9)] };
}

function fm(app, obj, curveOn) {
  const p = (k, more) => over(app, obj, curveOn, k, more), wiring = FM_WIRING[obj.p.algo], ops = [1, 2, 3, 4], heard = (o) => wiring.car.includes(o), bent = (o) => wiring.mods.filter(([m]) => m === o).map(([, t]) => t).join(', ');
  return {
    rows: [
      [p('algo', { kind: 'wiring', label: 'ALGO', x: 0, y: 5, w: 8, about: wiring.car.length === 4 ? 'ALL FOUR ARE HEARD' : `HEARD: ${wiring.car.join(', ')}. THE REST BENDS` }),
        ...ops.map((o) => p(`r${o}`, { kind: 'ratio', label: `RATIO ${o}`, x: 9 + (o - 1) * 5, y: 5, w: 5, about: 'ITS PITCH. WHOLE: PURE' }))],
      [p('fb', { label: 'FEEDBACK', x: 0, y: 9, w: 9, about: '4 BENDS ITSELF: PURE TO HARSH' }),
        ...ops.map((o) => p(`l${o}`, { kind: 'fader', label: `LEVEL ${o}`, x: 9 + (o - 1) * 5, y: 8, w: 5, h: 4, foot: String(o), strong: heard(o), about: heard(o) ? 'HOW LOUD IT IS' : bent(o) ? `HOW FAR IT BENDS ${bent(o)}` : 'NOT WIRED HERE' }))],
    ],
  };
}

function models(app, obj, curveOn) {
  const p = (k, more) => over(app, obj, curveOn, k, more), say = MACRY_ABOUT[obj.p.model];
  return {
    rows: [
      [p('model', { kind: 'lamps', label: 'MODEL', x: 0, y: 5, w: 29, about: 'GIVES THE KNOBS NEW JOBS' })],
      ['harm', 'timbre', 'morph'].map((k, i) => p(k, { kind: 'big', x: i * 10, y: 7, w: 9, about: `HERE: ${say[i]}` })),
    ],
  };
}

/** The controls of a SYNTH as they stand on its front: { rows: [[control, ...], [control, ...]] }. */
export const frontOf = (app, obj, curveOn) => (obj.type === 'fm' ? fm : obj.type === 'macry' ? models : modular)(app, obj, curveOn);

/** The line that says what a control does: its name, its value, and as much of the words as there is room for: whole sentences, or up to a comma. */
export function sayControl(label, value, about) {
  const room = 41 - label.length - value.length, parts = about.split(/(?<=[.:,]) /);
  while (parts.length > 1 && parts.join(' ').length > room) parts.pop();
  let text = parts.join(' '); if (text !== about) text = text.replace(/[:,]$/, '');
  while (text.length > room) text = text.slice(0, text.lastIndexOf(' ')); // (tests/front.py: this must not happen)
  return [[label, 'd'], [` ${value} `, 'h'], [text, 'd']];
}
const LAMPS = [['VA', 0], ['FOLD', 5], ['FM', 12], ['FORMANT', 17], ['HARMON', 0], ['CHORD', 8], ['SWARM', 15], ['NOISE', 22]]; // name and place, four to a line
function draw(g, c, on, focus) {
  const enc = { label: c.label, max: c.max, get: c.raw, fmt: c.fmt, set: c.set, focus }, v = c.get();
  if (c.kind === 'knob') { encoder(g, c.x, c.y, c.w, { ...enc, get: c.get, active: on, mark: c.mark, bipolar: c.bipolar }); return; }
  const mid = (text, y, cls, w = c.w) => g.put(c.x + Math.floor((w - [...text].length) / 2), y, text, cls);
  if (c.mark) g.put(c.x + c.w - 1, c.y, c.mark, 'a');
  if (c.kind === 'big') {
    g.gfx(c.x + 1.5, c.y, 6, 3, `<g transform="scale(1.5)">${knobSvg(v / c.max, { active: on, bipolar: c.bipolar })}</g>`);
    mid(c.label, c.y + 3, on ? 'i c' : ''); mid(c.fmt(v), c.y + 4, on ? 'h' : 'd'); g.enc(c.x, c.y, c.w, 5, enc);
  } else if (c.kind === 'ratio') {
    g.gfx(c.x + 0.5, c.y, 4, 2, knobSvg(v / c.max, { active: on })); mid(c.fmt(v).slice(1), c.y + 2, on ? 'i c' : 'd'); g.enc(c.x, c.y, c.w, 3, enc);
  } else if (c.kind === 'fader') {
    g.gfx(c.x, c.y, c.w, c.h, faderSvg(v / c.max, { w: c.w * CW, h: c.h * LH, active: on, bipolar: c.bipolar })); mid(` ${c.foot} `, c.y + c.h, on ? 'i c' : c.strong ? 'i' : 'd');
    g.enc(c.x, c.y, c.w, c.h + 1, { ...enc, travel: (c.h * LH - CAP) / ((c.h + 1) * LH) });
  } else if (c.kind === 'slide') {
    const n = c.max + 1, w = c.w, pitch = (w * CW) / n;
    if (c.icons) g.gfx(c.x, c.y, w, 1, WAVES.map((_, i) => waveIcon(i, pitch * (i + 0.5) - 5, 4, i === v ? 'px' : 'px-d')).join(''));
    else c.names.forEach((name, i) => g.put(c.x + Math.floor((pitch * (i + 0.5)) / CW), c.y, name, i === v ? 'h' : 'd'));
    g.gfx(c.x, c.y + 1, w, 1, slideSvg(v, n, w * CW, on)); mid(c.label, c.y + 2, on ? 'i c' : '', w); mid(c.names[v], c.y + 3, on ? 'h' : 'd', w);
    for (let i = 0; i < n; i++) g.zone(c.x + (i * w) / n, c.y, w / n, 4, `${c.label} ${c.names[i]}`, `data-front="${c.id}:${i}"`);
  } else if (c.kind === 'wiring') {
    g.gfx(c.x, c.y, 8, 4, wiringSvg(FM_WIRING[v], 8 * CW, 4 * LH)); if (on) g.gfx(c.x, c.y, 8, 4, `<path class="px" d="M0 0h10v2h-8v8h-2z M54 0h10v10h-2v-8h-8z M0 58h2v8h8v2h-10z M62 58h2v10h-10v-2h8z"/>`);
    g.zone(c.x, c.y, 8, 4, `Wiring ${FM_ALGOS[v]}, next`, `data-front="${c.id}:next"`);
  } else if (c.kind === 'lamps') {
    MACRY_MODELS.forEach((_, i) => {
      const [name, x] = LAMPS[i], y = c.y + (i >> 2); g.gfx(x, y, 1, 1, lampSvg(i === v)); g.put(x + 1, y, name, i === v ? (on ? 'i c' : 'h') : 'd').zone(x, y, name.length + 1, 1, `Model ${MACRY_MODELS[i]}`, `data-front="${c.id}:${i}"`);
    });
  }
}

export function renderFront(app, g, obj, curveOn) {
  const c = app.ui.inst, { rows } = frontOf(app, obj, curveOn);
  rows.forEach((row, r) => row.forEach((x, k) => draw(g, x, c.row === 3 + r && Math.min(c.fcol ?? 0, row.length - 1) === k, () => { c.row = 3 + r; c.fcol = k; })));
  if (c.row !== 3 && c.row !== 4) return;
  const x = rows[c.row - 3][Math.min(c.fcol ?? 0, rows[c.row - 3].length - 1)], v = x.fmt(x.get());
  info(g, app, sayControl(x.label, v, x.about));
  hints(g, x.names || x.kind === 'wiring' || x.kind === 'lamps' ? [['A+←→', 'CHOOSE'], ['PLAY', 'LISTEN'], ['B+←→', 'INST']] : [['A+←→', 'TURN'], ['A+↑↓', '×16'], ['PLAY', 'LISTEN']]);
}

const chosen = (x) => !!x.names || x.kind === 'lamps' || x.kind === 'wiring';
/** Keys on the two rows of controls; false: not for them. */
export function frontInput(app, ev, obj, curveOn) {
  const c = app.ui.inst, { rows } = frontOf(app, obj, curveOn), row = rows[c.row - 3], k = Math.min(c.fcol ?? 0, row.length - 1), x = row[k];
  switch (ev.type) {
    case 'move': {
      if (ev.dir === 'left' || ev.dir === 'right') { c.fcol = clamp(k + (ev.dir === 'left' ? -1 : 1), 0, row.length - 1); return true; }
      return false;
    }
    case 'edit': x.set(chosen(x) ? wrap(x.raw() + Math.sign(STEP[ev.dir]) * (ev.dir === 'up' || ev.dir === 'down' ? -1 : 1), x.max + 1) : x.raw() + (x.max < 32 ? Math.sign(STEP[ev.dir]) : STEP[ev.dir])); return true;
    case 'del': x.set(x.def); app.msg(`${x.label} BACK TO ${x.fmt(x.def)}`); return true;
    default: return false;
  }
}
/** The cursor's place when it comes from the row above or below: the control that stands nearest. */
export function nearest(from, to) { const at = from.x + from.w / 2; let best = 0; to.forEach((x, i) => { if (Math.abs(x.x + x.w / 2 - at) < Math.abs(to[best].x + to[best].w / 2 - at)) best = i; }); return best; }
/** A finger on a place of a switch, a lamp or the wiring. */
export function frontTap(app, obj, curveOn, at) {
  const i = at.lastIndexOf(':'), id = at.slice(0, i), to = at.slice(i + 1), { rows } = frontOf(app, obj, curveOn), c = app.ui.inst;
  rows.forEach((row, r) => row.forEach((x, k) => { if (x.id !== id) return; Object.assign(c, { row: 3 + r, fcol: k }); app.snapshot({ type: 'edit' }); x.set(to === 'next' ? wrap(x.raw() + 1, x.max + 1) : +to); }));
}
