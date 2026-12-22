// MACROS (K, below TABLE): four sliders per track. Each moves any number of knobs of the sound and of the
// track's effects between two ends, A and B. TAKE A and TAKE B keep the sound as it is: every knob that
// differs then moves, which is a morph from one sound to the other. Knobs can be added one by one too.
// Turned while recording, a slider becomes a curve (CURVES on NOTE). State and rules: js/state/morph.js.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { MORPHS, morphOf, editMorph, morphable, takeSound } from '../state/morph.js';
import { instOn, scoped, ofTrack } from '../state/steps.js';
import { MOVE, STEP, wrap } from './common.js';

const BUTTONS = MORPHS, LIST = MORPHS + 1; // the cursor's rows after the sliders
const SLIDER_Y = 3, SETUP_Y = 12, LIST_Y = 15, SHOWN = 4;
const BUTTON_X = [0, 10, 20], COL_X = [0, 15, 22];
const pct = (v) => Math.round(v / 2.55) + '%';

function state(app) {
  const { project: p, ui } = app;
  const c = ui.macros ??= { k: 0, row: 0, col: 0, top: 0 };
  if (c.row < MORPHS) c.k = c.row;
  const m = morphOf(p, ui.track, c.k);
  c.row = clamp(c.row, 0, LIST + m.t.length - 1);
  // the knobs of the sound this page is about, and of any other a macro holds
  const lists = new Map();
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
const sliderSvg = (v, on, active) => {
  const w = 28 * CW, x = Math.round(v / 255 * (w - 8) / 2) * 2, fill = active ? 'px-a' : on ? 'px' : 'px-d';
  let out = `<rect class="px-d" x="0" y="${LH - 7}" width="${w}" height="2"/>`;
  if (on) out += `<rect class="${fill}" x="0" y="${LH - 9}" width="${x}" height="6"/>`;
  return `${out}<rect class="${fill}" x="${x}" y="1" width="8" height="${LH - 3}"/>`;
};

export const macros = {
  help: {
    about: 'FOUR SLIDERS PER TRACK. EACH MOVES MANY KNOBS, OR MORPHS SOUND A INTO SOUND B.',
    keys: [['UP/DOWN', 'MACRO 1 TO 4'], ['RIGHT / LEFT', 'SET IT UP / BACK'], ['A+ARROWS', 'MOVE THE SLIDER / VALUE'], ['FINGER', 'MOVES A SLIDER'], ['A', 'HEAR IT / PRESS A BUTTON'],
      ['TAKE', 'KEEPS THE SOUND AS IT IS'], ['+ KNOB', 'ADD ONE KNOB, SET A AND B'], ['A+B', 'REMOVE OR CLEAR'],
      ['B+LEFT/RIGHT', 'TRACK'], ['REC, PLAY, MOVE', 'RECORDS A CURVE'], ['SHIFT+UP', 'TABLE']],
  },
  render(app) {
    const { project: p, ui } = app;
    const { c, m, defOf } = state(app);
    const g = new Grid();
    title(g, 'MACROS', `TRACK ${ui.track + 1}`);
    g.put(0, 1, 'SOUND', 'd').put(6, 1, `${hex(ui.instId)} ${p.instruments[ui.instId]?.name ?? 'EMPTY'}`.slice(0, 13)).put(20, 1, '+ FX A, B', 'd');
    for (let k = 0; k < MORPHS; k++) {
      const x = morphOf(p, ui.track, k), y = SLIDER_Y + 2 * k, on = x.t.length > 0, key = `mac.${k}`;
      const v = app.liveKnob?.(ui.track, key) ?? x.v;
      const names = x.t.map((t) => defOf(t)?.label ?? '?');
      let text = on ? names[0] : 'EMPTY';
      for (let i = 1; i < names.length; i++) {
        const next = `${text}, ${names[i]}`, rest = names.length - i - 1;
        if (next.length + (rest ? 4 : 0) > 18) { text += ` +${names.length - i}`; break; }
        text = next;
      }
      g.put(0, y, String(k + 1), c.row === k ? 'i c' : 'a').put(2, y, text.slice(0, 21), on ? 'h' : 'd');
      if (app.knobMoves?.(ui.track, key)) g.put(23, y, '~', 'a');
      const val = pct(v);
      g.put(28 - val.length, y, val, on ? 'h' : 'd');
      g.gfx(0, y + 1, 28, 1, sliderSvg(v, on, c.row === k));
      g.enc(0, y, 28, 2, { label: `Macro ${k + 1}`, max: 255, fmt: pct, absolute: true, edge: 0.03, get: () => x.v, focus: () => { c.row = c.k = k; },
        set: (nv) => { if (nv !== morphOf(p, ui.track, k).v) app.turnMacro(ui.track, k, nv); }, touch: { c: ui.track, key, inst: null } });
    }
    const n = m.t.length;
    g.put(0, SETUP_Y, `MACRO ${c.k + 1}`, 'a').put(8, SETUP_Y, n ? `MOVES ${n} KNOB${n > 1 ? 'S' : ''}` : 'MOVES NOTHING YET', 'd');
    [m.sa ? '■ SOUND A' : '· TAKE A', m.sb ? '■ SOUND B' : '· TAKE B', '+ KNOB'].forEach((label, i) => {
      g.put(BUTTON_X[i], SETUP_Y + 1, label, c.row === BUTTONS && c.col === i ? 'i c' : 'h').zone(BUTTON_X[i], SETUP_Y + 1, 9, 1, label, `data-macro="b${i}"`);
    });
    const at = c.row - LIST;
    c.top = clamp(at < 0 ? 0 : clamp(c.top, at - SHOWN + 1, at), 0, Math.max(0, n - SHOWN));
    if (n) ['KNOB', 'A', 'B'].forEach((label, i) => g.put(COL_X[i], LIST_Y - 1, label, 'd'));
    else ['MORPH: TAKE A, CHANGE THE', 'SOUND ON I OR E, TAKE B. THE', 'SLIDER GOES FROM A TO B.', 'OR ADD SINGLE KNOBS.'].forEach((l, i) => g.put(0, LIST_Y + i, l, 'd'));
    m.t.slice(c.top, c.top + SHOWN).forEach((t, i) => {
      const r = c.top + i, y = LIST_Y + i, d = defOf(t), show = (v) => String(d?.fmt?.(v) ?? hex(v)).trim().slice(0, 6);
      [(d?.label ?? 'NOT HERE').slice(0, 14), show(t.a), show(t.b)].forEach((text, col) => {
        g.put(COL_X[col], y, text, at === r && c.col === col ? 'i c' : col ? 'h' : 'a');
        g.zone(COL_X[col], y, (COL_X[col + 1] ?? 29) - COL_X[col], 1, text, `data-macro="t${r},${col}"`);
      });
    });
    if (c.top > 0) g.put(29, LIST_Y, '▲', 'd');
    if (c.top + SHOWN < n) g.put(29, LIST_Y + SHOWN - 1, '▼', 'd');
    rightPanel(g, app, 'macros');
    const tip = this.tip(app, c, m);
    info(g, app, [[tip.tip.slice(0, 41), 'h']]);
    hints(g, [...tip.keys, ['B+←→', 'TRACK']]);
    return g;
  },
  tip(app, c, m) {
    if (c.row < MORPHS) {
      const curve = app.knobMoves?.(app.ui.track, `mac.${c.k}`);
      return { tip: !m.t.length ? 'EMPTY. → SETS IT UP' : curve ? 'A CURVE MOVES IT HERE. EDIT IT ON N' : 'LEFT IS A, RIGHT IS B. RECORD IT: REC, PLAY',
        keys: [['A+←→', '±1'], ['A+↑↓', '±10'], ['→', 'SET UP'], ['A', 'HEAR'], ['A+B', 'CLEAR']] };
    }
    if (c.row === BUTTONS) {
      return { tip: ['KEEPS THE SOUND AS IT IS NOW FOR THE LEFT', 'KEEPS THE SOUND AS IT IS FOR THE RIGHT', 'ONE KNOB MORE. ITS TWO ENDS ARE SET BELOW'][c.col],
        keys: [['A', ['TAKE', 'TAKE', 'ADD'][c.col]], ...(c.col < 2 && m[c.col ? 'sb' : 'sa'] ? [['A+B', 'FORGET']] : [])] };
    }
    return { tip: ['THE KNOB THIS MACRO MOVES', 'ITS VALUE WITH THE SLIDER LEFT', 'ITS VALUE WITH THE SLIDER RIGHT'][c.col],
      keys: [...(c.col ? [['A+←→', '±1'], ['A+↑↓', '±10']] : [['A+←→', 'KNOB'], ['A+↑↓', 'GROUP']]), ['A+B', 'REMOVE']] };
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const { c, m, knobs } = state(app);
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0], by = STEP[ev.dir] ?? 0, at = c.row - LIST;
    switch (ev.type) {
      // a page of the map: SHIFT + arrows leave it, OPT alone does nothing
      case 'b': return true;
      case 'move':
        // the sliders; → goes into the setup of one, ← or up out of it leads back to its slider
        if (c.row < MORPHS) { if (dc > 0) Object.assign(c, { row: BUTTONS, col: 0 }); else c.row = wrap(c.row + dr, MORPHS); }
        else if (c.row + dr < BUTTONS || (dc < 0 && !c.col)) c.row = c.k;
        else { c.row = c.row + dr >= LIST + m.t.length ? BUTTONS : c.row + dr; c.col = clamp(c.col + dc, 0, 2); }
        return true;
      case 'opt':
        if (dc) {
          app.setTrack(wrap(ui.track + dc, 8));
          const ph = p.phrases[ui.phraseId], id = ph && p.song[ui.song.row]?.[ui.track] != null ? instOn(ph, 0, null) : null;
          if (id !== null) ui.instId = id;
          c.row = Math.min(c.row, BUTTONS);
        }
        return true;
      case 'a':
        if (c.row === BUTTONS) this.button(app, c.col);
        else hear(app, m);
        return true;
      case 'edit':
        if (c.row < MORPHS) { app.turnMacro(ui.track, c.k, m.v + by); hear(app, m); return true; }
        if (at < 0) return true;
        if (c.col) { this.setEnd(app, m.t[at], 'ab'[c.col - 1], by); hear(app, m); return true; }
        this.otherKnob(m, m.t[at], knobs(ui.instId), by, !dc, ui.instId);
        return true;
      case 'del':
        if (c.row < MORPHS) {
          const x = editMorph(p, ui.track, c.k);
          x.t = []; delete x.sa; delete x.sb; x.v = 0;
          app.msg(`MACRO ${c.k + 1} CLEARED. THE SOUND STAYS`);
        } else if (c.row === BUTTONS) { if (c.col < 2) delete editMorph(p, ui.track, c.k)[c.col ? 'sb' : 'sa']; }
        else m.t.splice(at, 1);
        return true;
      default: return false;
    }
  },
  button(app, i) {
    const { project: p, ui } = app, k = ui.macros.k;
    if (i < 2) {
      const n = takeSound(p, ui.track, k, 'ab'[i], ui.instId);
      app.msg(n === null ? `SOUND ${'AB'[i]} TAKEN. CHANGE THE SOUND, TAKE ${'BA'[i]}` : n ? `MACRO ${k + 1} MORPHS ${n} KNOB${n > 1 ? 'S' : ''}` : 'A AND B ARE THE SAME SOUND');
      return;
    }
    const m = editMorph(p, ui.track, k);
    const d = morphable(p, ui.track, ui.instId).find((x) => !m.t.some((t) => t.key === x.key && (ofTrack(x.key) || t.i === ui.instId)));
    if (!d) { app.msg('EVERY KNOB IS IN IT ALREADY'); return; }
    m.t.push(this.fresh(d, m.v, ui.instId));
    Object.assign(ui.macros, { row: LIST + m.t.length - 1, col: 0 });
  },
  /** A knob as it stands now at the slider's end, and all the way at the other. */
  fresh(d, v, inst) {
    const far = d.base > d.max / 2 ? 0 : d.max;
    return { key: d.key, i: ofTrack(d.key) ? null : inst, a: v < 128 ? d.base : far, b: v < 128 ? far : d.base, own: true };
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
  setEnd(app, t, end, by) {
    const { ui, project: p } = app, m = morphOf(p, ui.track, ui.macros.k);
    const max = morphable(p, ui.track, t.i ?? ui.instId).find((d) => d.key === t.key)?.max ?? 255;
    t[end] = clamp(t[end] + by, 0, max);
    const kept = m[`s${end}`];
    if (kept) kept[scoped(t.key, t.i)] = t[end];
    app.turnMacro(ui.track, ui.macros.k, m.v, false);
  },
  /** Touch: 'b0' to 'b2' a button, 't<knob>,<column>' the list. */
  tap(app, id) {
    const { c } = state(app);
    if (id[0] === 'b') { Object.assign(c, { row: BUTTONS, col: Number(id[1]) }); app.snapshot(); this.button(app, c.col); return; }
    const [r, col] = id.slice(1).split(',').map(Number);
    Object.assign(c, { row: LIST + r, col });
  },
};
