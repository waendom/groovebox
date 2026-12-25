import { auditionKey } from '../state/acoustic.js';
// ENVELOPES: every envelope of the instrument on one page, drawn as a curve, with its values
// below to edit. Opened from INST with an OPT tap (or the ENV zone at the top right); OPT goes back.
//
//   SYNTH     each ENV module (and what its output drives)
//   SAMPLER   the amp envelope (ATTACK, DECAY, SUSTAIN, RELEASE)
//   FM SYNTH  the amp envelope and the operators' MOD envelope
//   MACRYSYN  the low pass gate's DECAY
//   DRUMS     per pad, as on drum machines: AMP (attack, hold, decay), FILTER and PITCH envelope
//   all       the envelopes on the MODS page (AHD, ADSR, DRUM, TRIG), with their destination
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { paramRows, editParam } from '../ui/params.js';
import { levelGraph } from '../ui/graphs.js';
import { hex, clamp } from '../state/notes.js';
import { VOCAL_MODEL, acousticParams, conv, MODULES, SAMPLER_PARAMS, FM_PARAMS, MACRY_PARAMS, DRUM_PARAMS, isRealDrum, drumParam, drumHas } from '../state/schema.js';
import { ringOf } from '../audio/drumview.js';
import { slow } from '../state/wander.js';
import { MOD_TYPES, MOD_DEST_NAMES } from '../state/mods.js';
import { currentInst, portLabel, typeName } from './instrument.js';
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
      const outs = obj.cables.filter((x) => x && x.from.startsWith(`${m.id}.`)).map((x) => portLabel(obj, x.to));
      list.push({
        name: m.name, sub: outs.length ? `→ ${outs.join(', ')}` : 'NOT CONNECTED', defs: MODULES.env.params, values: m.p,
        shape: (v) => adsr(T(v.a), T(v.d), v.s / 255, T(v.r)), changed: (e) => e.paramChanged(id, m.id), about: 'AN ENVELOPE MODULE OF THIS SYNTH',
      });
    });
  } else if (['sampler', 'vocoder', 'grain'].includes(obj.type)) amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
  else if (obj.type === 'fm') {
    amp(obj.p, ['a', 'd', 's', 'r'], 'FADES EACH NOTE IN AND OUT');
    list.push({
      name: 'MOD ENV', sub: 'BRIGHTNESS OF EACH NOTE', defs: pick(FM_PARAMS, ['mdec', 'msus']), values: obj.p,
      shape: (v) => adsr(0.5, T(v.mdec) * 2, v.msus / 255, T(obj.p.r)), changed: (e) => e.paramChanged(id), about: 'STARTS BRIGHT, THEN GETS SOFTER',
    });
  } else if (obj.type === 'macry') {
    list.push({
      name: 'LPG DECAY', sub: 'VOLUME AND BRIGHTNESS', defs: pick(MACRY_PARAMS, ['decay']), values: obj.p,
      shape: (v) => (v.decay >= 255 ? { total: 1000, release: null, level: () => 1 } : ahd(1, 0, T(v.decay) * 2, 3)), changed: (e) => e.paramChanged(id),
      about: 'FF: SOUNDS AS LONG AS THE NOTE IS HELD',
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
    });
  });
  return list;
}

export const env = {
  help: {
    about: 'HOW THIS SOUND STARTS, HOLDS AND FADES, SHOWN AS A CURVE. A DRUM KIT HAS CURVES FOR EVERY PAD.',
    keys: [['A+ARROWS', 'CHANGE A VALUE'], ['LEFT/RIGHT ON TOP', 'OTHER ENVELOPE'], ['LEFT/RIGHT ON PAD', 'OTHER PAD'], ['A', 'PLAY A NOTE'], ['OPT', 'BACK TO INST']],
  },
  render(app) {
    const { ui } = app;
    const obj = currentInst(app);
    const g = new Grid();
    const c = (ui.env ??= { k: 0, row: 0 });
    if (!obj) { ui.screen = 'inst'; return g; }
    if (c.inst !== ui.instId) Object.assign(c, { inst: ui.instId, k: 0, row: 0 }); // another instrument: start at its first envelope
    const list = envelopesOf(app, obj);
    title(g, 'INST/ENVELOPES', typeName(obj));
    who(g, app, { inst: ui.instId });
    g.oy = 1;
    if (!list.length) {
      g.put(0, 2, 'NO ENVELOPE HERE YET.', 'h');
      if (obj.type === 'synth') g.put(0, 4, 'ADD AN ENV MODULE ON PAGE I,', 'd').put(0, 5, 'OR AHD OR ADSR ON PAGE M.', 'd');
      else g.put(0, 4, 'ADD AHD OR ADSR ON PAGE M.', 'd');
      rightPanel(g, app, 'env');
      hints(g, []);
      return g;
    }
    c.k = clamp(c.k, 0, list.length - 1);
    const e = list[c.k], v = e.values;
    const first = e.pad ? 2 : 1;
    c.row = clamp(c.row, 0, first + e.defs.length - 1);
    g.put(0, 1, '◂', c.row === 0 ? 'a' : 'd').put(2, 1, e.name, c.row === 0 ? 'i c' : 'h').put(3 + e.name.length, 1, '▸', c.row === 0 ? 'a' : 'd');
    g.put(23, 1, `${c.k + 1}/${list.length}`, 'd');
    g.zone(0, 1, 22, 1, 'Next envelope', 'data-envnext="1"');
    g.put(0, 2, e.sub.slice(0, 28), 'd');
    const sh = e.shape(v);
    g.gfx(0, 3, 28, 6, levelGraph(sh.level, sh.total, 28 * 8, 6 * 17, { mark: sh.release }));
    const tot = fmtMs(sh.total);
    g.put(0, 9, '0', 'd').put(28 - tot.length, 9, tot, 'd');
    // where the key is let go (dotted line): its label left of the line, if it fits
    if (sh.release !== null) { const x = Math.round((sh.release / sh.total) * 28) - 6; if (x >= 2 && x + 6 < 28 - tot.length) g.put(x, 9, 'KEY UP', 'a'); }
    let y = 11;
    if (e.pad) {
      const pad = obj.pads[ui.pad ?? 0];
      g.put(0, y, 'PAD', c.row === 1 ? 'h b' : 'd').put(9, y, `${hex((ui.pad ?? 0) + 1)} ${pad.name}`, c.row === 1 ? 'i c' : 'h');
      y++;
    }
    paramRows(g, y, e.defs, v, c.row - first);
    rightPanel(g, app, 'env');
    info(g, app, [[e.about, 'd']]);
    hints(g, c.row === 0 ? [['←→', 'ENVELOPE'], ['A', 'PLAY']] : e.pad && c.row === 1 ? [['←→', 'PAD'], ['A', 'PLAY']] : [['A+ARROWS', 'CHANGE'], ['A', 'PLAY']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const obj = currentInst(app);
    const c = (ui.env ??= { k: 0, row: 0 });
    if (ev.type === 'b') { app.go('inst'); return true; }
    if (!obj) return false;
    const list = envelopesOf(app, obj);
    if (!list.length) return false;
    const e = list[clamp(c.k, 0, list.length - 1)];
    const first = e.pad ? 2 : 1, rows = first + e.defs.length;
    const play = () => { if (obj.type === 'kit') app.hitPad(ui.instId, ui.pad ?? 0); else engine.preview(ui.instId, auditionKey(obj)); };
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rows); return true; }
        if (c.row === 0) { c.k = wrap(c.k + (ev.dir === 'left' ? -1 : 1), list.length); c.row = 0; return true; }
        if (e.pad && c.row === 1) { ui.pad = wrap((ui.pad ?? 0) + (ev.dir === 'left' ? -1 : 1), 16); ui.pads.i = ui.pad; return true; }
        return true;
      case 'a': play(); return true;
      case 'edit': {
        if (c.row === 0) { c.k = wrap(c.k + Math.sign(STEP[ev.dir]), list.length); return true; }
        if (e.pad && c.row === 1) { ui.pad = wrap((ui.pad ?? 0) + Math.sign(STEP[ev.dir]), 16); ui.pads.i = ui.pad; return true; }
        const d = e.defs[c.row - first];
        if (editParam(d, e.values, ev.dir)) e.changed?.(engine);
        return true;
      }
      case 'del': {
        if (c.row < first) return true;
        const d = e.defs[c.row - first];
        e.values[d.k] = d.def;
        e.changed?.(engine);
        return true;
      }
      default: return false;
    }
  },
};
