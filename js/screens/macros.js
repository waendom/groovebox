// MACROS (K, right of INST): four sliders per track, each moves many knobs of the sound and of the track's
// effects at once. macros: the sliders, to play and record. macro (EDIT on one): which knobs it moves and
// how far, from a preset (macropre: classic filter moves by their use) or learnt. LEARN sends you to the sound: what you turn, the slider moves (app.startLearn in main.js; the
// right panel shows it on every page, panel.js). State and rules: js/state/morph.js.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { knobSvg } from '../ui/knob.js';
import { hex, clamp } from '../state/notes.js';
import { FX_DEFS } from '../state/fxdefs.js';
import { MORPHS, morphOf, editMorph, morphable, between } from '../state/morph.js';
import { presetsFor, plan } from '../state/macropresets.js';
import { instOn, ofTrack } from '../state/steps.js';
import { MOVE, STEP, wrap } from './common.js';
import { phraseNow, phraseLine, stepsSvg } from '../ui/where.js';

const pct = (v) => Math.round(v / 2.55) + '%';
const W = 28 * CW;

/** ui.macros: k the macro, row and col the cursor of its setup, top its list's first line. */
function state(app) {
  const { project: p, ui } = app, c = ui.macros ??= { k: 0, row: 0, col: 0, top: 0 };
  const m = morphOf(p, ui.track, c.k), lists = new Map();
  const knobs = (i) => { if (!lists.has(i)) lists.set(i, morphable(p, ui.track, i)); return lists.get(i); };
  const defOf = (t) => knobs(t.i ?? ui.instId).find((d) => d.key === t.key);
  return { c, m, knobs, defOf };
}
/** Hear the sound on its track: a note of the phrase there, else a note of its own. While playing it is heard anyway. */
function hear(app, m) {
  const { project: p, ui, engine, player } = app;
  if (player.playing) return;
  const ph = p.phrases[ui.phraseId], inst = p.instruments[ui.instId];
  if (!inst) return;
  const pad = m.t.find((t) => t.key.startsWith('pad.') && t.i === ui.instId)?.key.split('.')[1];
  const step = ph?.findIndex((st, r) => st.n >= 0 && st.n !== null && instOn(ph, r, null) === ui.instId && (pad === undefined || st.n === 60 + Number(pad))) ?? -1;
  if (step >= 0) app.hearStep({ step, inst: ui.instId });
  else engine.preview(ui.instId, inst.type === 'kit' ? 60 + Number(pad ?? ui.pads?.i ?? 0) : 60);
}
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/** A slider w px wide: end stops, the way so far, the handle. */
function sliderSvg(v, on, active, w = W) {
  const x = Math.round(v / 255 * (w - 8) / 2) * 2, fill = active ? 'px-a' : on ? 'px' : 'px-d';
  return rect('px-d', 0, LH - 8, w, 2) + rect('px-d', 0, LH - 12, 2, 10) + rect('px-d', w - 2, LH - 12, 2, 10)
    + (on ? rect(fill, 0, LH - 10, x, 6) : '') + rect(fill, x, 1, 8, LH - 2);
}
const arrow = (x, y) => rect('px', x, y, 12, 2) + rect('px', x + 8, y - 2, 2, 6);
const at = (x, svg) => `<g transform="translate(${x} 0)">${svg}</g>`;
/** The drag zone of slider k over a block of cells. */
function slider(app, g, k, y, h, focus) {
  const { project: p, ui } = app, m = morphOf(p, ui.track, k), key = `mac.${k}`;
  g.enc(0, y, 28, h, { label: `Macro ${k + 1}`, max: 255, fmt: pct, absolute: true, edge: 0.03, get: () => m.v, focus,
    set: (nv) => { if (nv !== morphOf(p, ui.track, k).v) app.turnMacro(ui.track, k, nv); }, touch: { c: ui.track, key, inst: null } });
  return app.liveKnob?.(ui.track, key) ?? m.v;
}
const value = (d, v) => String(d?.fmt?.(Math.round(v)) ?? hex(Math.round(v))).trim().slice(0, 8);
/** The pads of the kit that the phrase plays; without any the first four. */
function padsHere(app) {
  const { project: p, ui } = app;
  if (p.instruments[ui.instId]?.type !== 'kit') return [];
  const pads = new Set();
  p.phrases[ui.phraseId]?.forEach((st, r, ph) => { if (instOn(ph, r, ui.instId) === ui.instId) for (const x of [st, ...(st.notes ?? [])]) if (x.n >= 60 && x.n < 76) pads.add(x.n - 60); });
  return pads.size ? [...pads].sort((a, b) => a - b) : [0, 1, 2, 3];
}

export const macros = {
  help: {
    about: 'ONE SLIDER THAT MOVES SEVERAL KNOBS TOGETHER, FOR A BREAKDOWN OR A BUILD-UP WITH ONE FINGER.',
    keys: [['UP/DOWN', 'MACRO 1 TO 4'], ['A+ARROWS / FINGER', 'MOVE THE SLIDER'], ['A', 'CHOOSE ITS KNOBS'], ['REC, PLAY, MOVE', 'RECORD THE MOVE (CURVE)'],
      ['A+B', 'CLEAR'], ['BAR ON TOP', 'STEP NOW, PHRASE ▸ NEXT ONE'], ['B+LEFT/RIGHT', 'TRACK'], ['SHIFT+LEFT', 'INSTRUMENT']],
  },
  render(app) {
    const { project: p, ui } = app;
    const { c, m, defOf } = state(app);
    const g = new Grid();
    title(g, 'MACROS');
    who(g, app, { inst: ui.instId });
    const now = phraseNow(app);
    phraseLine(g, now);
    g.gfx(0, 2, 28, 1, stepsSvg(now, 224));
    for (let k = 0; k < MORPHS; k++) {
      const x = morphOf(p, ui.track, k), y = 3 + 3 * k, on = x.t.length > 0, cur = c.k === k;
      const v = slider(app, g, k, y + 1, 2, () => { c.k = k; });
      const names = x.t.map((t) => defOf(t)?.label ?? '?');
      let text = x.n ?? (on ? names[0] : 'EMPTY');
      for (let i = 1; i < names.length && !x.n; i++) {
        const next = `${text}, ${names[i]}`, rest = names.length - i - 1;
        if (next.length + (rest ? 4 : 0) > 18) { text += ` +${names.length - i}`; break; }
        text = next;
      }
      g.put(0, y, String(k + 1), cur ? 'i c' : 'h').put(2, y, text.slice(0, 19), cur && on ? 'h b' : on ? 'h' : 'd');
      g.put(2 + Math.min(19, text.length), y, '▸', 'a').zone(0, y, 23, 1, `Set up macro ${k + 1}`, `data-macro="o${k}"`);
      if (app.knobMoves?.(ui.track, `mac.${k}`)) g.put(23, y, '~', 'a');
      if (on) g.put(28 - pct(v).length, y, pct(v), cur ? 'h b' : 'h');
      g.gfx(0, y + 1, 28, 1, sliderSvg(v, on, on && cur));
    }
    if (m.t.length) {
      // what the chosen slider does, live: its knobs and where they stand
      const v = app.liveKnob?.(ui.track, `mac.${c.k}`) ?? m.v, more = m.t.length > 4;
      m.t.slice(0, more ? 3 : 4).forEach((t, i) => { const d = defOf(t); g.put(2, 15 + i, (d?.label ?? '?').slice(0, 14), 'd').put(18, 15 + i, value(d, between(t, v)), 'h'); });
      if (more) g.put(2, 18, `+ ${m.t.length - 3} MORE`, 'd');
    } else {
      // empty: what a macro is, as a picture
      g.gfx(1, 16, 27, 2, at(0, sliderSvg(170, true, true, 64)) + arrow(76, 16)
        + at(98, knobSvg(0.8)) + at(140, knobSvg(0.25)) + at(182, knobSvg(0.6)));
    }
    rightPanel(g, app, 'macros');
    const curve = app.knobMoves?.(ui.track, `mac.${c.k}`);
    info(g, app, [[!m.t.length ? 'EMPTY. EDIT CHOOSES A PRESET OR KNOBS' : curve ? 'A CURVE MOVES IT. CHANGE IT ON PAGE U' : 'EDIT+ARROWS MOVE IT. REC + PLAY RECORDS', 'h']]);
    hints(g, [...(m.t.length ? [['A+←→', 'SLIDE']] : []), ['A', m.t.length ? 'ITS KNOBS' : 'SET UP'], ['B+←→', 'TRACK'], ...(m.t.length ? [['A+B', 'CLEAR']] : [])]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app, { c, m } = state(app);
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0];
    switch (ev.type) {
      // a page of the map: SHIFT + arrows leave it, OPT alone does nothing
      case 'b': return true;
      case 'move': c.k = wrap(c.k + dr, MORPHS); return true;
      case 'a': this.open(app, c.k); return true;
      case 'edit': app.turnMacro(ui.track, c.k, m.v + STEP[ev.dir]); hear(app, m); return true;
      case 'opt':
        if (dc) {
          app.nextTrack(dc);
          const ph = p.phrases[ui.phraseId], id = ph && p.song[ui.song.row]?.[ui.track] != null ? instOn(ph, 0, null) : null;
          if (id !== null) ui.instId = id;
        }
        return true;
      case 'del': if (m.t.length || m.n) { app.clearMacro(c.k); app.msg(`MACRO ${c.k + 1} CLEARED. THE SOUND IS AS BEFORE`); } return true;
      default: return false;
    }
  },
  open(app, k) { state(app); Object.assign(app.ui.macros, { k, row: morphOf(app.project, app.ui.track, k).t.length ? SLIDE : PRESET, col: 0, top: 0 }); app.go('macro'); },
  /** Touch: 'o<k>' opens macro k. */
  tap(app, id) { this.open(app, Number(id[1])); },
};

/* ---------- one macro: its knobs ---------- */
const SLIDE = 0, PRESET = 1, LEARN = 2, LIST = 3; // the cursor's rows; after the knobs comes + ADD KNOB
const LIST_Y = 10, SHOWN = 7, COL_X = [2, 15, 22];

export const macro = {
  help: {
    about: 'THE KNOBS THIS SLIDER MOVES, EACH WITH ITS VALUE AT 0% AND AT 100%.',
    keys: [['A ON PRESET', 'READY-MADE MACROS'], ['A+←→ ON PRESET', 'NEXT PRESET'], ['A ON LEARN', 'THEN TURN KNOBS OF A SOUND'], ['BACK TO K', 'ADDS THE KNOBS YOU TURNED'], ['A ON + ADD KNOB', 'CHOOSE ONE FROM A LIST'],
      ['A+ARROWS', 'CHANGE'], ['A+B', 'REMOVE THE KNOB'], ['B', 'BACK']],
  },
  render(app) {
    const { ui } = app;
    const { c, m, defOf } = state(app), n = m.t.length, g = new Grid();
    c.row = clamp(c.row, 0, LIST + n);
    title(g, `MACROS/MACRO ${c.k + 1}`);
    who(g, app, { inst: ui.instId });
    const v = slider(app, g, c.k, 2, 3, () => { c.row = SLIDE; });
    g.put(0, 3, '0%', v < 128 ? 'h b' : 'd').put(24, 3, '100%', v > 127 ? 'h b' : 'd').put(14 - Math.ceil(pct(v).length / 2), 3, pct(v), c.row === SLIDE ? 'i c' : 'h');
    g.gfx(0, 4, 28, 1, sliderSvg(v, n > 0, n > 0 && c.row === SLIDE));
    g.put(0, 6, 'PRESET▸', c.row === PRESET ? 'i c' : 'a').put(9, 6, m.n ?? 'CLASSIC MOVES', m.n ? 'h b' : 'd').zone(0, 6, 29, 1, 'Presets', 'data-macro="preset"');
    g.put(0, 7, 'LEARN▸', c.row === LEARN ? 'i c' : 'a').put(9, 7, 'KNOBS YOU TURN', 'd').zone(0, 7, 29, 1, 'Learn', 'data-macro="learn"');
    const i0 = c.row - LIST;
    c.top = clamp(i0 < 0 ? 0 : clamp(c.top, i0 - SHOWN + 1, i0), 0, Math.max(0, n + 1 - SHOWN));
    ['KNOB', 'AT 0%', 'AT 100%'].forEach((t, i) => g.put(COL_X[i], LIST_Y - 1, t, i0 >= 0 && i0 < n && c.col === i ? 'h b' : 'd'));
    for (let i = 0; i < SHOWN && c.top + i <= n; i++) {
      const r = c.top + i, y = LIST_Y + i, t = m.t[r], d = t && defOf(t);
      if (!t) { g.put(COL_X[0], y, '+ ADD KNOB', i0 === r ? 'i c' : 'a').zone(COL_X[0], y, 14, 1, 'Add a knob', 'data-macro="add"'); break; }
      const label = d?.label ?? 'NOT HERE';
      [(label.length > 12 ? label.replace(/^FX /, '') : label).slice(0, 12), value(d, t.a).slice(0, 6), value(d, t.b).slice(0, 6)].forEach((text, col) => {
        g.put(COL_X[col], y, text, i0 === r && c.col === col ? 'i c' : 'h');
        g.zone(COL_X[col] - 1, y, (COL_X[col + 1] ?? 29) - COL_X[col], 1, text, `data-macro="t${r},${col}"`);
      });
    }
    if (c.top > 0) g.put(0, LIST_Y, '▲', 'd');
    if (c.top + SHOWN <= n) g.put(0, LIST_Y + SHOWN - 1, '▼', 'd');
    if (!n) {
      // LEARN in three pictures
      g.gfx(0, 14, 28, 2, `<circle class="px-a" cx="24" cy="17" r="8"/>` + arrow(56, 16) + at(76, knobSvg(0.2)) + at(112, knobSvg(0.8, { active: true })) + arrow(148, 16)
        + `<g transform="translate(168 8)">${sliderSvg(150, true, true, 52)}</g>`);
      [[0, 'LEARN'], [9, 'TURN KNOBS'], [22, 'SLIDE']].forEach(([x, t]) => g.put(x, 16, t, 'd'));
    }
    rightPanel(g, app, 'macro');
    const add = i0 === n;
    info(g, app, [[c.row === SLIDE ? (n ? '0% IS YOUR SOUND, 100% THE FULL EFFECT' : 'NO KNOBS YET. CHOOSE A PRESET OR LEARN')
      : c.row === PRESET ? (m.n ? presetsFor(app.project.instruments[ui.instId]).find((x) => x.name === m.n)?.use ?? '' : 'READY-MADE MACROS: BREAKDOWN, BUILD UP ...')
        : c.row === LEARN ? 'TURN KNOBS OF THE SOUND, THEN RETURN TO K'
        : add ? 'ADDS ONE KNOB FROM A LIST' : ['A KNOB THIS SLIDER MOVES', 'ITS VALUE WITH THE SLIDER AT 0%', 'ITS VALUE WITH THE SLIDER AT 100%'][c.col], 'h']]);
    hints(g, c.row === SLIDE ? [['A+←→', 'SLIDE'], ['A', 'HEAR'], ['↓', 'KNOBS']] : c.row === PRESET ? [['A', 'LIST'], ['A+←→', 'NEXT']] : c.row === LEARN ? [['A', 'GO']]
      : add ? [['A', 'ADD']] : [...(c.col ? [['A+←→', '±1'], ['A+↑↓', '±10']] : [['A+←→', 'KNOB'], ['A+↑↓', 'GROUP']]), ['A+B', 'REMOVE']]);
    return g;
  },
  input(app, ev) {
    const { ui } = app, { c, m, knobs } = state(app), n = m.t.length;
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0], by = STEP[ev.dir] ?? 0, i = c.row - LIST;
    switch (ev.type) {
      case 'b': app.go('macros'); return true;
      case 'move':
        c.row = wrap(c.row + dr, LIST + n + 1);
        c.col = clamp(c.col + dc, 0, c.row >= LIST && c.row < LIST + n ? 2 : 0);
        return true;
      // PRESET opens its list when EDIT is let go: with an arrow in between it takes the next one
      case 'a': if (c.row === PRESET) { c.pressed = true; return true; } this.press(app, c.row === LEARN ? 'learn' : i === n ? 'add' : 'hear'); return true;
      case 'aUp': { const tap = c.pressed && ev.tap; c.pressed = false; if (tap && c.row === PRESET) this.press(app, 'preset'); return true; }
      case 'edit':
        if (c.row === SLIDE) app.turnMacro(ui.track, c.k, m.v + by);
        else if (c.row === PRESET) {
          const list = presetsFor(app.project.instruments[ui.instId]), at = list.findIndex((x) => x.name === m.n);
          this.load(app, list[at < 0 ? (by > 0 ? 0 : list.length - 1) : wrap(at + Math.sign(by), list.length)]);
          return true;
        }
        else if (i < 0 || i >= n) return true;
        else if (c.col) this.setEnd(app, m, m.t[i], 'ab'[c.col - 1], by);
        else { this.otherKnob(m, m.t[i], knobs(ui.instId), by, !dc, ui.instId); return true; }
        hear(app, m);
        return true;
      case 'del': if (i >= 0 && i < n) { m.t.splice(i, 1); app.trimEffects(); } if (i < 0 || !m.t.length) app.clearMacro(c.k); return true;
      default: return false;
    }
  },
  press(app, what) {
    const { project: p, ui } = app, { c, m, knobs } = state(app);
    if (what === 'learn') { app.startLearn(c.k); return; }
    if (what === 'preset') { ui.macros.p = Math.max(0, presetsFor(p.instruments[ui.instId]).findIndex((x) => x.name === m.n)); app.go('macropre'); return; }
    if (what === 'add') {
      const d = knobs(ui.instId).find((x) => !m.t.some((t) => t.key === x.key && (ofTrack(x.key) || t.i === ui.instId)));
      if (!d) { app.msg('ALL KNOBS ARE ALREADY IN THIS MACRO'); return; }
      const x = editMorph(p, ui.track, c.k);
      x.t.push(this.fresh(d, x.v, ui.instId));
      Object.assign(c, { row: LIST + x.t.length - 1, col: 0 });
    }
    if (what === 'hear') hear(app, m);
  },
  /** Preset x into the open macro. */
  load(app, x) {
    const missing = app.loadMacroPreset(app.ui.macros.k, x, padsHere(app));
    const none = !morphOf(app.project, app.ui.track, app.ui.macros.k).t.length;
    app.msg(none ? 'NO FREE EFFECT SLOT. CLEAR ANOTHER MACRO' : missing ? 'C AND D ARE IN USE: PART OF IT IS MISSING' : `${x.name}. NOW MOVE THE SLIDER`);
  },
  /** A knob as it stands now at the slider's end, and all the way at the other. */
  fresh(d, v, inst) {
    const far = d.base > d.max / 2 ? 0 : d.max;
    return { key: d.key, i: ofTrack(d.key) ? null : inst, a: v < 128 ? d.base : far, b: v < 128 ? far : d.base };
  },
  otherKnob(m, t, list, by, group, inst) {
    const free = list.filter((d) => d.key === t.key || !m.t.some((x) => x.key === d.key && (ofTrack(d.key) || x.i === inst)));
    const at = free.findIndex((d) => d.key === t.key);
    let to = wrap(at + Math.sign(by), free.length);
    if (group) {
      const groups = [...new Set(free.map((d) => d.group))];
      to = free.findIndex((d) => d.group === groups[wrap(groups.indexOf(free[at]?.group) - Math.sign(by), groups.length)]);
    }
    if (free[to]) Object.assign(t, this.fresh(free[to], m.v, inst));
  },
  /** One end of a knob; at the slider's place now it is heard at once. */
  setEnd(app, m, t, end, by) {
    const { ui, project: p } = app;
    const max = morphable(p, ui.track, t.i ?? ui.instId).find((d) => d.key === t.key)?.max ?? 255;
    t[end] = clamp(t[end] + by, 0, max);
    app.turnMacro(ui.track, ui.macros.k, m.v, false);
  },
  /** Touch: 'preset', 'learn', 'add' or 't<knob>,<column>' in the list. */
  tap(app, id) {
    const { c, m } = state(app);
    if (id[0] === 't') { const [r, col] = id.slice(1).split(',').map(Number); Object.assign(c, { row: LIST + r, col }); return; }
    Object.assign(c, id === 'add' ? { row: LIST + m.t.length, col: 0 } : { row: id === 'preset' ? PRESET : LEARN, col: 0 });
    app.snapshot();
    this.press(app, id);
  },
};

/* ---------- the presets of a macro ---------- */
export const macropre = {
  help: {
    about: 'READY-MADE MACROS. THE LINE AT THE BOTTOM SAYS WHAT EACH ONE IS GOOD FOR.',
    keys: [['A', 'USE IT'], ['PLAY', 'LOOP THE PHRASE'], ['EFFECTS', 'ADDED AS C AND D (PAGE E)'], ['B', 'BACK']],
  },
  render(app) {
    const { project: p, ui } = app, { c, m, defOf } = state(app), g = new Grid();
    const list = presetsFor(p.instruments[ui.instId]);
    c.p = clamp(c.p ?? 0, 0, list.length - 1);
    title(g, `MACRO ${c.k + 1}/PRESETS`);
    who(g, app, { inst: ui.instId });
    list.forEach((x, i) => {
      g.put(0, 2 + i, m.n === x.name ? '▸' : ' ', 'a').put(1, 2 + i, x.name, i === c.p ? 'i c' : 'h').put(12, 2 + i, x.does, i === c.p ? 'h' : 'd');
      g.zone(0, 2 + i, 29, 1, x.name, `data-macro="p${i}"`);
    });
    // what the chosen one moves, on this sound
    const got = plan(p, ui.track, c.k, ui.instId, list[c.p], padsHere(app)), more = got.t.length > 4;
    got.t.slice(0, more ? 3 : 4).forEach((t, i) => {
      const [kind, s, type, k] = t.key.split('.'), d = kind === 'fx' ? FX_DEFS[type].ctrl[k] : defOf(t);
      const long = `${FX_DEFS[type]?.name.split(' ').at(-1)} ${d?.label}`, label = kind === 'fx' ? (long.length > 13 ? d.label : long) : (d?.label ?? '').slice(0, 13);
      g.put(1, 15 + i, label, 'd').put(15, 15 + i, value(d, t.a).slice(0, 6), 'h').put(21, 15 + i, '▸', 'a').put(23, 15 + i, value(d, t.b).slice(0, 6), 'h');
    });
    if (more) g.put(1, 18, `+ ${got.t.length - 3} MORE`, 'd');
    rightPanel(g, app, 'macropre');
    info(g, app, [[!got.t.length ? 'NO FREE EFFECT SLOT. CLEAR ANOTHER MACRO' : got.missing ? 'C AND D ARE IN USE: PART OF IT IS MISSING' : list[c.p].use, got.missing ? 'r' : 'h']]);
    hints(g, [['A', 'USE IT'], ['↑↓', 'CHOOSE'], ['PLAY', 'LOOP']]);
    return g;
  },
  input(app, ev) {
    const { c } = state(app), list = presetsFor(app.project.instruments[app.ui.instId]);
    if (ev.type === 'b') { app.go('macro'); return true; }
    if ((ev.type === 'move' || ev.type === 'edit') && MOVE[ev.dir][0]) { c.p = wrap(c.p + MOVE[ev.dir][0], list.length); return true; }
    if (ev.type !== 'a') return ev.type === 'move' || ev.type === 'edit';
    macro.load(app, list[c.p]);
    Object.assign(c, { row: SLIDE, col: 0 });
    app.go('macro');
    return true;
  },
  /** Touch: a preset is chosen, a second time taken. */
  tap(app, id) {
    const { c } = state(app), i = Number(id.slice(1));
    if (c.p === i) { app.snapshot(); this.input(app, { type: 'a' }); } else c.p = i;
  },
};
