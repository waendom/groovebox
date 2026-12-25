// CURVES (U on the map, above NOTE, or above PHRASE while its cursor is on no note; SHIFT+UP opens it): what
// the knobs do over the steps of a phrase (16 at a time), drawn with a finger or point by point. One knob at a time; the
// cursor goes from the knob over the picture and the shape of the points down to RESET. EDIT and every change
// play the step as the song does (app.hearStep). Data and meaning: js/state/curves.js, js/sequencer/locks.js
// (which also takes the clicks out of jumps).
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { targets, MODES, instOn, ofTrack, scoped } from '../state/steps.js';
import { stepName, pageOf } from '../state/phrases.js';
import { curveOf, pointAt, setPoint, dropPoint, dropCurve, adopt, moves } from '../state/curves.js';
import { FX_DEFS, SLOT, OWN } from '../state/fxdefs.js';
import { valueAt } from '../sequencer/locks.js';
import { MOVE, STEP, wrap } from './common.js';
import { instAt } from './tracker.js';

const KNOB = 0, GRAPH = 1, SHAPE = 2, RESET = 3; // the cursor's rows
const GRAPH_Y = 4, GRAPH_H = 7, SHAPE_Y = 12, RESET_Y = 15;
const step1 = (n) => (n & 15).toString(16).toUpperCase();

/** ui.curves: row, col the cursor, knob the one shown, shape that of new points. */
function state(app) {
  const { project: p, ui } = app;
  const c = ui.curves ??= { row: GRAPH, col: 0 };
  app.ensurePhrase(ui.phraseId);
  const ph = p.phrases[ui.phraseId], st = ph[ui.phrase.row];
  const notes = st.n != null && st.n >= 0 ? [st, ...(st.notes ?? [])] : [];
  return { c, ph, ...knobChoice(app, c, ph, notes) };
}

/** Every knob a curve of this phrase can move, in groups: its instruments (a kit: its pads that play), FX A, FX B, macros. */
function curveKnobs(app, ph) {
  const { project: p, ui } = app, used = new Map(), list = [];
  const fallback = instAt(app, ph, ui.phrase.row);
  ph.forEach((st, row) => {
    const i = instOn(ph, row, fallback);
    if (!used.has(i)) used.set(i, new Set());
    for (const x of [st, ...(st.notes ?? [])]) if (x.n >= 60 && x.n < 76) used.get(i).add(x.n - 60);
    for (const x of st.locks ?? []) if (x.key.startsWith('pad.')) used.get(i).add(Number(x.key.split('.')[1]));
  });
  for (const [inst, pads] of used) {
    if (!pads.size) pads.add(ui.pads?.i ?? 0);
    for (const d of targets(p, ui.track, inst, [...pads].sort((a, b) => a - b))) {
      if (!ofTrack(d.key)) list.push({ ...d, inst, id: scoped(d.key, inst), group: `${inst} ${d.group}` });
    }
  }
  for (const d of targets(p, ui.track, null)) list.push({ ...d, inst: null, id: d.key });
  // points whose knob is gone (another effect or sound since): still there to erase
  ph.forEach((st, row) => {
    for (const { key } of st.locks ?? []) {
      const inst = ofTrack(key) ? null : instOn(ph, row, fallback), id = scoped(key, inst);
      if (list.some((d) => d.id === id)) continue;
      const [kind, , type, k] = key.split('.');
      list.push({ key, inst, id, group: 'GONE', gone: true, base: 0, max: 255, mid: 0, label: kind === 'fx' ? `${type} ${FX_DEFS[type]?.ctrl[k]?.label ?? ''}` : key.toUpperCase().replace(/^(PM|PAD\.\d+)\./, '') });
    }
  });
  return list;
}
/** The knob CURVES shows: the one chosen, else one that moves already, else a useful one of the sound (the pad) at the cursor. */
function knobChoice(app, c, ph, notes) {
  const knobs = curveKnobs(app, ph), pid = app.ui.phraseId, inst = instOn(ph, app.ui.phrase.row, instAt(app, ph, app.ui.phrase.row));
  let knob = knobs.find((d) => d.id === c.knob);
  if (!knob) {
    const pad = notes[0] && app.project.instruments[inst]?.type === 'kit' ? `pad.${notes[0].n - 60}.` : '';
    const near = knobs.filter((d) => d.inst === inst && d.key.startsWith(pad)), all = [...near, ...knobs.filter((d) => d.inst === null), ...knobs];
    knob = all.find((d) => moves(app.project, pid, d.key, d.inst)) ?? near.find((d) => /^cutoff$|\.decay$/.test(d.key)) ?? all[0];
    c.knob = knob?.id;
  }
  return { knobs, knob, moving: knobs.filter((d) => moves(app.project, pid, d.key, d.inst)) };
}

/** Whose knob it is, and why it might do nothing. */
function knobOwner(app, d) {
  const { project: p, ui } = app, [kind, i, type] = d.key.split('.');
  if (d.gone) return { name: 'GONE', off: 'THE SOUND NO LONGER HAS THIS KNOB' };
  if (kind === 'mix') return { name: `TRACK ${ui.track + 1}`, tip: `THE LEVEL OF TRACK ${ui.track + 1} ON THE MIXER` };
  if (kind === 'mac') return { name: `TRACK ${ui.track + 1}`, tip: `A MACRO: PAGE K LISTS ITS KNOBS` };
  if (kind === 'fx') {
    const slot = p.fx[ui.track].slots[i], ab = SLOT[i];
    return { name: `TRACK ${ui.track + 1}`, tip: i < OWN ? `A KNOB OF EFFECT ${ab} ON TRACK ${ui.track + 1}` : `EFFECT ${ab} CAME WITH A MACRO (PAGE K)`, off: slot.on ? null : `EFFECT ${ab} IS OFF. TURN IT ON (PAGE E)` };
  }
  const name = `${hex(d.inst)} ${p.instruments[d.inst]?.name ?? ''}`;
  return { name, tip: kind === 'pad' ? `A KNOB OF PAD ${Number(i) + 1} OF KIT ${name}` : `A KNOB OF INSTRUMENT ${name}` };
}

export const curves = {
  help: {
    about: 'A CURVE MOVES A KNOB WHILE THE PHRASE PLAYS. DRAW IT WITH A FINGER OR SET POINTS WITH THE KEYS.',
    keys: [['FINGER', 'DRAWS THE CURVE'], ['A+UP/DOWN', 'SET OR MOVE THE POINT'], ['A+B', 'ERASE THE POINT'], ['A ON RESET', 'ERASE THE WHOLE CURVE'],
      ['A ON ALL', 'ERASE ALL CURVES HERE'], ['LEFT/RIGHT', 'OTHER STEP'], ['A', 'PLAY THE STEP'], ['B', 'PLAY IT WITHOUT CURVES'], ['PLAY', 'LOOP THE PHRASE'],
      ['ONLY HERE', 'THIS STEP, THEN NORMAL'], ['STAYS', 'UNTIL THE NEXT POINT'], ['GLIDES', 'TO THE NEXT POINT'], ['SHIFT+DOWN', 'BACK TO THE NOTES']],
  },
  /** Opens on the knob shown last; where that one does not move but others do, on one of those. */
  enter(app) {
    app.ui.curves = { ...app.ui.curves, row: GRAPH, col: 0 };
    const { c, knob, moving } = state(app);
    if (moving.length && !moving.includes(knob)) c.knob = moving[0].id;
  },
  /** Does this event change the phrase (undo)? A tap of EDIT only on RESET; elsewhere it plays the step. */
  edits(app, ev) {
    const c = app.ui.curves;
    if (ev.type === 'del') return true;
    if (ev.type === 'edit') return c?.row !== KNOB && c?.row !== RESET; // on top it only looks at another knob
    return ev.type === 'aUp' && !!ev.tap && !!c?.pressed && c.row === RESET;
  },
  /** Play the step (EDIT, EDIT+PLAY); one without a note is heard in the note that rings there. */
  hear(app, opts = {}) {
    const { ui } = app, ph = app.project.phrases[ui.phraseId];
    const n = ph.length;
    let step = ui.phrase.row;
    for (let d = 0; d < n; d++) { const at = (ui.phrase.row - d + n) % n; if ((ph[at].n ?? -1) >= 0) { step = at; break; } }
    app.hearStep?.({ step, inst: instOn(ph, step, instAt(app, ph, step)), ...opts });
  },

  render(app) {
    const { ui } = app, S = state(app), g = new Grid();
    title(g, 'CURVES', `PHRASE ${hex(ui.phraseId)}`);
    who(g, app, { inst: instAt(app, S.ph, ui.phrase.row) });
    const say = renderCurves(app, g, S);
    rightPanel(g, app, 'curves');
    info(g, app, [[say.tip, say.warn ? 'r' : 'h']]);
    hints(g, say.keys);
    return g;
  },

  input(app, ev) {
    const { ui } = app, S = state(app), { c } = S;
    if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return true; }
    const tap = ev.type === 'aUp' && ev.tap && !!c.pressed;
    if (ev.type === 'aUp') c.pressed = false;
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0];
    // OPT alone never leaves a page of the map. Here it plays the step without curves, to compare.
    if (ev.type === 'b') { this.hear(app, { plain: true }); return true; }
    if (ev.type === 'opt') return true;
    if (ev.type === 'move') {
      c.row = wrap(c.row + dr, 4);
      if (dc && c.row === KNOB) this.pick(app, dc > 0 ? 'next' : 'prev');
      else if (dc && c.row === RESET) c.col = dc > 0 ? 1 : 0;
      else if (dc) ui.phrase.row = wrap(ui.phrase.row + dc, S.ph.length);
      return true;
    }
    if (tap && c.row === RESET) { this.reset(app, c.col === 1); return true; }
    const reset = ev.type === 'del';
    if (!tap && !reset && ev.type !== 'edit') return ['aUp', 'erase'].includes(ev.type);
    if (editCurves(app, S, { tap, reset, d: STEP[ev.dir] ?? 0, dc }) !== false) this.hear(app);
    return true;
  },
  /** RESET: this knob, or all knobs that move in the phrase, back to normal: their whole curves go. */
  reset(app, all) {
    const { project: p, ui } = app, { knob, moving } = state(app), list = all ? moving : moving.filter((d) => d === knob);
    Object.assign(ui.curves, { row: RESET, col: all ? 1 : 0 });
    for (const d of list) dropCurve(p, ui.phraseId, d.key, d.inst);
    app.msg(!list.length ? 'THERE IS NO CURVE TO ERASE' : list.length > 1 ? `${list.length} CURVES ERASED` : `CURVE OF ${list[0].label} ERASED`);
    if (list.length) this.hear(app);
  },
  /** A finger on the graph: a point on that step of the page, at v (0 to 1) of the knob's way. */
  draw(app, step, v) {
    const { c, ph, knob } = state(app);
    app.ui.phrase.row = Math.min(ph.length - 1, pageOf(app.ui.phrase.row) + step);
    c.row = GRAPH;
    if (!knob || knob.gone) return;
    adopt(app.project, app.ui.phraseId, knob.key, knob.inst, knob.base);
    putPoint(app, c, ph, knob, Math.round(v * knob.max));
  },
  /** Show another knob that moves here: 'next', 'prev' or its number in the list; without one the next knob. */
  pick(app, which) {
    const { c, knob, knobs, moving } = state(app);
    const list = moving.length && !(moving.length === 1 && moving[0] === knob) ? moving : knobs;
    if (!list.length) return;
    const at = list.indexOf(knob), d = which === 'next' ? 1 : -1;
    c.knob = (moving[which] ?? list[at < 0 ? 0 : wrap(at + d, list.length)]).id;
    c.row = KNOB;
  },
  /** A touch on a shape: the point here gets it, and so do new points. */
  shape(app, i) {
    const S = state(app);
    S.c.row = SHAPE;
    setShape(app, S, MODES[i], false);
    this.hear(app);
  },
};

const SHAPES = ['ONLY HERE', 'STAYS', 'GLIDES'], SHAPE_X = [0, 10, 19], SHAPE_W = [9, 8, 9];
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

/** The curve as bars, 14 px a step: accent where a point stands, plain where its value still counts, dots for the knob's own value. */
function curveGraph(lane, d, own, at, playing) {
  const h = GRAPH_H * LH, sw = 28 * CW / 16, top = 4, foot = h - 8;
  const yOf = (v) => Math.round((foot - clamp(v / d.max, 0, 1) * (foot - top)) / 2) * 2;
  const base = yOf(d.base), zero = d.mid ? yOf(d.mid) : foot;
  let out = '';
  for (let s = 0; s < 16; s += 4) out += rect('px-d', s * sw, foot + 2, 2, 4);
  lane.forEach((q, s) => {
    const x = s * sw;
    if (s === at) out += rect('px-a', x, foot + 4, 12, 4);
    else if (s === playing) out += rect('px', x, foot + 4, 12, 4);
    if (!own(s)) return;
    if (!q) { for (let k = 0; k < 12; k += 4) out += rect('px-d', x + k, base, 2, 2); return; }
    for (let k = 0; k < 12; k += 2) {
      const y = yOf(valueAt(q, k / 14));
      // a value on the zero line still shows as a thin bar
      out += rect(q.own ? 'px-a' : 'px', x + k, Math.min(y, zero), 2, Math.max(2, Math.abs(zero - y)));
    }
  });
  return out;
}
/** A shape as a small picture: normal, the point (dark), and what follows. */
function shapePic(i, on) {
  const bars = [[3, 3, 13, 3, 3, 3, 3], [3, 3, 13, 13, 13, 13, 13], [3, 3, 5, 7, 9, 11, 13]][i];
  return bars.map((h, k) => rect(k === 2 || (i === 2 && k === 6) ? (on ? 'px-a' : 'px') : 'px-d', k * 8, 16 - h, 6, h)).join('');
}

function renderCurves(app, g, S) {
  const { project: p, ui, player } = app;
  const { c, ph, knob: d, knobs, moving } = S;
  if (!d) return { tip: 'NO INSTRUMENT ON THIS TRACK YET', keys: [] };
  const row = ui.phrase.row, pid = ui.phraseId, at = stepName(ph, row), top = pageOf(row), show = (v) => String(d.fmt?.(Math.round(v)) ?? hex(Math.round(v))).trim();
  const lane = curveOf(p, pid, d.key, d.inst), here = lane[row], point = pointAt(ph, row, d.key, d.inst), owner = knobOwner(app, d);
  const own = (s) => d.inst === null || instOn(ph, s, d.inst) === d.inst;
  // the knob (whose it is only where line 1 does not say it), then its value on this step and without a curve
  const other = d.inst !== null && d.inst !== instAt(app, ph, row) ? `OF ${owner.name}` : '';
  g.put(0, 2, d.label, c.row === KNOB ? 'i c' : 'h b').put(d.label.length + 1, 2, '◂▸', c.row === KNOB ? 'a' : 'd');
  g.put(d.label.length + 4, 2, other.slice(0, 25 - d.label.length), 'd').zone(0, 2, 29, 1, 'Next knob', 'data-curve-pick="next"');
  g.put(0, 3, `STEP ${at}`, 'd').put(6 + at.length, 3, here ? show(here.value) : '-', here ? 'a' : 'd');
  // (the patterns of SLICER are wide: there the value alone)
  const used = 7 + at.length + (here ? show(here.value).length : 1), normal = `${used + 7 + show(d.base).length > 28 ? '' : 'NORMAL '}${show(d.base)}`;
  g.put(28 - normal.length, 3, normal, 'd');
  const ev = ui.play, playing = player.playing && ev?.phrases?.[ui.track] === pid ? ev.steps?.[ui.track] ?? ev.step : -1;
  g.gfx(0, GRAPH_Y, 28, GRAPH_H, curveGraph(lane.slice(top, top + 16), d, (s) => own(top + s), row - top, playing - top));
  g.zone(0, GRAPH_Y, 28, GRAPH_H + 1, 'Draw the curve', `data-curve="${GRAPH_H / (GRAPH_H + 1)}"`);
  for (let s = 0; s < 16; s += 4) if (top + s < ph.length) g.put(s * 1.75, GRAPH_Y + GRAPH_H, step1(s), 'd');
  g.put(Math.round((row - top) * 1.75), GRAPH_Y + GRAPH_H, step1(row), c.row === GRAPH ? 'i c' : 'a');
  const old = !point && here?.own; // a value recorded before there were points
  const mode = MODES.indexOf(point?.mode ?? (old ? 'HOLD' : c.shape ?? 'LOCK'));
  SHAPES.forEach((name, i) => {
    g.gfx(SHAPE_X[i] + (i ? 0.5 : 1), SHAPE_Y, 7, 1, shapePic(i, i === mode));
    g.put(SHAPE_X[i], SHAPE_Y + 1, name, i !== mode ? 'd' : c.row === SHAPE ? 'i c' : point || old ? 'h b' : 'h');
    g.zone(SHAPE_X[i], SHAPE_Y, SHAPE_W[i] + 1, 2, name, `data-curve-shape="${i}"`);
  });
  // RESET: the input of this knob, or of all that move here, back to nothing
  g.put(0, RESET_Y, 'RESET', c.row === RESET ? 'h b' : 'd');
  [[6, ' THIS KNOB ', moving.includes(d)], [18, ` ALL (${moving.length}) `, moving.length > 0]].forEach(([x, text, on], i) => g
    .put(x, RESET_Y, text, c.row === RESET && c.col === i ? 'i c' : on ? 'a' : 'd').zone(x, RESET_Y, text.length, 1, `Reset ${i ? 'all knobs' : 'this knob'}`, `data-curve-reset="${i}"`));
  if (moving.length) {
    g.put(0, 16, 'CURVES IN THIS PHRASE', 'd');
    // up to four; with more the last place counts the rest and goes on to them
    const some = moving.length > 4 ? moving.slice(0, 3) : moving;
    some.forEach((m, i) => g.put(14 * (i % 2), 17 + (i >> 1), m.label.slice(0, 13), m === d ? 'a' : 'h').zone(14 * (i % 2), 17 + (i >> 1), 14, 1, m.label, `data-curve-pick="${i}"`));
    if (moving.length > 4) g.put(14, 18, `+ ${moving.length - 3} MORE`, 'd').zone(14, 18, 14, 1, 'Next knob that moves', 'data-curve-pick="next"');
  } else ['DRAW HERE WITH A FINGER, OR', 'REC + PLAY AND TURN A KNOB'].forEach((l, i) => g.put(0, 17 + i, l, 'd'));

  if (c.row === RESET) return { tip: c.col ? 'ERASES ALL CURVES OF THIS PHRASE' : `ERASES THE CURVE OF ${d.label}`, keys: [['A', 'RESET'], ['←→', 'THIS, ALL']] };
  if (owner.off) return { tip: owner.off, warn: true, keys: d.gone ? [['A+B', 'ERASE'], ['A+←→', 'KNOB']] : [['A+←→', c.row === KNOB ? 'KNOB' : '±1']] };
  if (c.row === KNOB) {
    return { tip: owner.tip.slice(0, 41), keys: [['A+←→', 'KNOB'], ['A+↑↓', 'GROUP'], ...(moving.length > 1 ? [['←→', 'MOVING']] : []), ...(moving.includes(d) ? [['A+B', 'RESET']] : [])] };
  }
  if (!own(row)) return { tip: `STEP ${at} PLAYS ANOTHER INSTRUMENT`, keys: [['←→', 'STEP'], ['↑', 'KNOB']] };
  // a pad's knob only counts when that pad is hit
  const pad = d.key.startsWith('pad.') ? Number(d.key.split('.')[1]) : null, name = pad === null ? '' : p.instruments[d.inst].pads[pad].name;
  const hit = pad === null || [ph[row], ...(ph[row].notes ?? [])].some((x) => x.n === 60 + pad);
  let next = null;
  for (let k = 1; k < ph.length && next === null; k++) if (pointAt(ph, (row + k) % ph.length, d.key, d.inst)) next = stepName(ph, (row + k) % ph.length);
  const about = [
    !hit && point ? `NO ${name} ON STEP ${at}. TRY STAYS` : 'ONLY THIS STEP, THEN BACK TO NORMAL',
    pad === null ? 'KEEPS THIS VALUE UNTIL THE NEXT POINT' : `EVERY ${name} FROM HERE TO THE NEXT POINT`,
    next === null ? 'NEEDS A SECOND POINT TO GLIDE TO' : pad === null ? `MOVES EVENLY TO THE POINT ON STEP ${next}` : `EACH ${name} GETS CLOSER TO STEP ${next}`,
  ][mode].slice(0, 41);
  if (c.row === SHAPE) return { tip: about, keys: [['A+←→', point ? 'SHAPE' : 'SHAPE OF NEW POINTS'], ...(moving.includes(d) ? [['A+↑↓', 'ALL POINTS']] : []), ['←→', 'STEP']] };
  return { tip: point || old ? about : here ? 'STILL MOVED BY AN EARLIER POINT' : `NO POINT ON STEP ${at}. EDIT+↑↓ SETS ONE`,
    keys: [['A+↑↓', 'MOVE'], ['A+←→', '±1'], ...(point || old ? [['A+B', 'ERASE']] : []), ['B', 'WITHOUT']] };
}

function putPoint(app, c, ph, d, value) {
  const { ui } = app, row = ui.phrase.row;
  const had = pointAt(ph, row, d.key, d.inst);
  if (setPoint(ph, row, d.key, d.inst, clamp(value, 0, d.max), had ? null : c.shape ?? 'LOCK')) return true;
  app.msg(d.inst !== null && instOn(ph, row, d.inst) !== d.inst ? `STEP ${stepName(ph, row)} PLAYS ANOTHER INSTRUMENT` : '16 CURVES PER STEP ARE THE MAXIMUM');
  return false;
}
/** The shape of the point here, or of all points of the knob; new points get it as well. */
function setShape(app, { c, ph, knob: d }, mode, all) {
  c.shape = mode;
  if (!d || d.gone) return;
  if (moves(app.project, app.ui.phraseId, d.key, d.inst)) adopt(app.project, app.ui.phraseId, d.key, d.inst, d.base);
  for (let row = 0; row < ph.length; row++) {
    const x = all || row === app.ui.phrase.row ? pointAt(ph, row, d.key, d.inst) : null;
    if (x) x.mode = mode;
  }
}

/** Returns false when there is nothing new to hear. */
function editCurves(app, S, { tap, reset, d: by, dc }) {
  const { project: p, ui } = app;
  const { c, ph, knob: d, knobs } = S, pid = ui.phraseId;
  if (!d || tap) return undefined;
  if (c.row === KNOB) {
    if (reset) { app.msg(dropCurve(p, pid, d.key, d.inst) ? `CURVE OF ${d.label} ERASED` : 'NO CURVE TO ERASE'); return undefined; }
    let to = wrap(knobs.indexOf(d) + Math.sign(by), knobs.length);
    if (!dc) { // up and down: the first knob of the next group
      const groups = [...new Set(knobs.map((k) => k.group))];
      to = knobs.findIndex((k) => k.group === groups[wrap(groups.indexOf(d.group) - Math.sign(by), groups.length)]);
    }
    c.knob = knobs[to].id;
    return false;
  }
  if (c.row === SHAPE && !reset) {
    setShape(app, S, MODES[wrap(MODES.indexOf(pointAt(ph, ui.phrase.row, d.key, d.inst)?.mode ?? c.shape ?? 'LOCK') + Math.sign(by), 3)], !dc);
    return undefined;
  }
  if (d.gone && !reset) return false;
  const here = curveOf(p, pid, d.key, d.inst)[ui.phrase.row];
  adopt(p, pid, d.key, d.inst, d.base);
  if (reset) return dropPoint(ph, ui.phrase.row, d.key, d.inst) ? undefined : false;
  return putPoint(app, c, ph, d, Math.round(here?.value ?? d.base) + (d.max < 64 && !dc ? Math.sign(by) * Math.max(1, Math.round(d.max / 8)) : by)) ? undefined : false;
}

