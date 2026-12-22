// NOTE (N above P on the map, there while PHRASE's cursor is on a note; SHIFT+UP opens it): one step in
// depth. NOTES: up to eight notes with their own volume and gate, and chords to pick from. CURVES: what a
// knob does over the 16 steps of the phrase, drawn with a finger or point by point. TIMING: a picture of
// where its notes start and end. EDIT and every change play the step as the song does (app.hearStep);
// OPT+arrows change tab and step, SHIFT+arrows leave, as on every map page.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, tabs, putArrows } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { targets, MAX_NOTES, MODES, ringSteps, instOn, ofTrack, scoped } from '../state/steps.js';
import { curveOf, pointAt, setPoint, dropPoint, dropCurve, adopt, moves } from '../state/curves.js';
import { suggestions, voicing, chordOf, chordName } from '../state/chords.js';
import { keyName, SCALES } from '../state/scale.js';
import { FX_DEFS } from '../state/fxdefs.js';
import { sliceCountOf } from '../state/schema.js';
import { limitKey } from '../state/acoustic.js';
import { MOVE, STEP, wrap } from './common.js';
import { instAt } from './tracker.js';

const TABS = ['NOTES', 'CURVES', 'TIMING'];
const NOTE_X = [2, 10, 16];
const PER_ROW = 5; // chords on a line
const CHORD_Y = 15;
const KNOB = 0, GRAPH = 1, SHAPE = 2; // CURVES: the cursor's rows
const GRAPH_Y = 5, GRAPH_H = 7;
const TIME_X = 4, TIME_W = 25, TIME_Y = 8; // TIMING: the timeline's cells, the first note's line
const step1 = (n) => (n & 15).toString(16).toUpperCase();
const gate = (len) => (len ? String(Math.floor(len / 16)) + (len % 16 ? `+${len % 16}/16` : '') : 'AUTO');

function state(app) {
  const { project: p, ui } = app;
  const c = ui.detail ??= { tab: 0, row: 0, col: 0, area: 'list' };
  app.ensurePhrase(ui.phraseId);
  const ph = p.phrases[ui.phraseId], st = ph[ui.phrase.row];
  const id = instAt(app, ph, ui.phrase.row), inst = p.instruments[id];
  const notes = st.n != null && st.n >= 0 ? [st, ...(st.notes ?? [])] : [];
  // drum pads and slices are different sounds, not pitches: no chords there
  const kit = inst?.type === 'kit';
  const rows = c.tab === 2 ? 1 + (kit ? 0 : notes.length) : c.tab ? 3 : Math.min(MAX_NOTES, notes.length + 1);
  const melodic = !!inst && !kit && !sliceCountOf(inst);
  if (c.tab || !melodic) c.area = 'list';
  c.area ??= 'list';
  c.row = clamp(c.row, 0, rows - 1);
  if (c.area === 'list' && (c.tab || !notes[c.row])) c.col = 0;
  if (kit && !c.tab) c.col = Math.min(c.col, 1); // a drum hit has no gate
  // the chord this page wrote keeps its name; other notes are recognised
  const pitches = notes.map((x) => x.n);
  const now = c.chord?.of === pitches.join() ? c.chord : notes.length ? chordOf(pitches) : null;
  const root = now?.root ?? pitches[0] ?? ui.last.note;
  const list = suggestions(root, p.key);
  c.pick = clamp(c.pick ?? 0, 0, list.length - 1);
  return { c, ph, st, id, inst, notes, rows, kit, melodic, now, root, list, ...(c.tab === 1 ? knobChoice(app, c, ph, notes) : {}) };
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
  if (d.gone) return { name: 'GONE', off: 'THIS SOUND HAS NO SUCH KNOB NOW. ERASE IT' };
  if (kind === 'mac') return { name: `TRACK ${ui.track + 1}`, tip: `A MACRO. PAGE K SAYS WHICH KNOBS IT MOVES` };
  if (kind === 'fx') {
    const slot = p.fx[ui.track].slots[i], ab = 'AB'[i];
    return { name: `TRACK ${ui.track + 1}`, tip: `A KNOB OF EFFECT ${ab} ON TRACK ${ui.track + 1}`, off: slot.on ? null : `EFFECT ${ab} IS OFF. SWITCH IT ON ON PAGE E` };
  }
  const name = `${hex(d.inst)} ${p.instruments[d.inst]?.name ?? ''}`;
  return { name, tip: kind === 'pad' ? `A KNOB OF PAD ${Number(i) + 1} OF KIT ${name}` : `A KNOB OF INSTRUMENT ${name}` };
}

export const step = {
  help: {
    about: 'ONE STEP IN DEPTH. NOTES: WHAT IT PLAYS. CURVES: HOW KNOBS MOVE. TIMING: WHEN IT PLAYS.',
    keys: [['A', 'HEAR THE STEP / ADD AT +'], ['A+ARROWS', 'CHANGE THE VALUE'], ['B+LEFT/RIGHT', 'NOTES, CURVES, TIMING'], ['SHIFT+DOWN', 'BACK TO THE PHRASE'],
      ['B+UP/DOWN', 'STEP BEFORE / NEXT STEP'], ['A+B', 'REMOVE OR RESET'], ['PLAY', 'LOOP THE PHRASE'], ['B', 'CURVES: HEAR IT WITHOUT'], ['FINGER ON CURVE', 'DRAWS IT'],
      ['CHORDS', 'WRITES REAL NOTES'], ['CHD IN FX', 'BUILT WHILE PLAYING'],
      ['GATE', 'STEPS + SIXTEENTHS'], ['AUTO', 'UNTIL NEXT NOTE OR OFF'],
      ['ONLY HERE', 'THIS STEP, THEN NORMAL'], ['STAYS', 'UNTIL THE NEXT POINT'], ['GLIDES', 'TO THE NEXT POINT']],
  },
  enter(app) { app.ui.detail = { tab: 0, row: 0, col: 0, area: 'list' }; },
  /** Does this event change the step (undo)? A tap of EDIT only at + and on a chord; elsewhere it plays the step. */
  edits(app, ev) {
    if (ev.type === 'del') return true;
    if (ev.type === 'edit') return app.ui.detail?.tab !== 1 || app.ui.detail.row !== KNOB; // there it only looks at another knob
    if (ev.type !== 'aUp' || !ev.tap || !app.ui.detail?.pressed) return false;
    const { c, notes } = state(app);
    return c.area === 'chords' || (c.area === 'list' && !c.tab && !notes[c.row]);
  },
  /** Play the step (EDIT, EDIT+PLAY, a tap on HEAR); TIMING adds a click on the grid. On CURVES a step without a note is heard in the note that rings there. */
  hear(app, opts = {}) {
    const { ui } = app, ph = app.project.phrases[ui.phraseId];
    let step = ui.phrase.row;
    if (ui.detail?.tab === 1) for (let d = 0; d < 16; d++) if ((ph[(ui.phrase.row - d) & 15].n ?? -1) >= 0) { step = (ui.phrase.row - d) & 15; break; }
    app.hearStep?.({ click: ui.detail?.tab === 2, step, inst: instOn(ph, step, instAt(app, ph, step)), ...opts });
  },

  render(app) {
    const { ui } = app;
    const S = state(app), { c } = S;
    const g = new Grid();
    title(g, 'NOTE', `STEP ${step1(ui.phrase.row)} OF PHRASE ${hex(ui.phraseId)}`);
    g.put(0, 1, app.player.playing ? '▶' : '▸', 'a').put(1, 1, app.player.playing ? ' CHANGES SOUND IN THE LOOP' : ' EDIT: HEAR IT  PLAY: LOOP', 'd').zone(0, 1, 27, 1, 'Hear this step', 'data-step-hear="1"');
    tabs(g, 2, TABS.map((name, i) => [[0, 7, 15][i], name, `data-step-tab="${i}"`]), c.tab);
    putArrows(g, 23, 2, 'OPT+←→', 'a');
    const say = [renderNotes, renderCurves, renderTiming][c.tab](app, g, S);
    rightPanel(g, app, 'step');
    info(g, app, [[say.tip, say.warn ? 'r' : 'h']]);
    hints(g, [...say.keys, ['SHIFT+↓', 'PHRASE'], ['B+↑↓', 'STEP'], ['B+←→', 'TAB']]);
    return g;
  },

  input(app, ev) {
    const { ui } = app;
    const S = state(app), { c, rows, melodic, list } = S;
    if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return true; }
    const tap = ev.type === 'aUp' && ev.tap && !!c.pressed;
    if (ev.type === 'aUp') c.pressed = false;
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0];
    // OPT alone never leaves a page of the map. On CURVES it plays the step without them, to compare.
    if (ev.type === 'b') { if (c.tab === 1) this.hear(app, { plain: true }); return true; }
    if (ev.type === 'opt') {
      if (dc) this.tab(app, wrap(c.tab + dc, 3));
      if (dr) ui.phrase.row = wrap(ui.phrase.row + dr, 16);
      return true;
    }
    if (ev.type === 'move' && c.tab === 1) {
      c.row = wrap(c.row + dr, 3);
      if (dc && c.row === KNOB) this.pick(app, dc > 0 ? 'next' : 'prev');
      else if (dc) ui.phrase.row = wrap(ui.phrase.row + dc, 16);
      return true;
    }
    if (ev.type === 'move') {
      const last = Math.ceil(list.length / PER_ROW) - 1;
      if (c.area === 'chords') {
        const r = Math.floor(c.pick / PER_ROW) + dr;
        if (dc) c.pick = clamp(c.pick + dc, 0, list.length - 1);
        else if (r < 0) c.area = 'key';
        else if (r > last) Object.assign(c, { area: 'list', row: 0, col: 0 });
        else c.pick = Math.min(list.length - 1, r * PER_ROW + c.pick % PER_ROW);
      } else if (c.area === 'key') {
        if (dr > 0) Object.assign(c, { area: 'chords', pick: c.pick % PER_ROW });
        if (dr < 0) Object.assign(c, { area: 'list', row: rows - 1, col: 0 });
      } else if (!c.tab && melodic && c.row + dr >= rows) c.area = 'key';
      else if (!c.tab && melodic && c.row + dr < 0) Object.assign(c, { area: 'chords', pick: last * PER_ROW });
      else { c.row = wrap(c.row + dr, rows); c.col = clamp(c.col + dc, 0, 2); }
      return true;
    }
    const act = { tap, reset: ev.type === 'del', d: STEP[ev.dir] ?? 0, dr, dc };
    if (!tap && !act.reset && ev.type !== 'edit') return ['aUp', 'erase'].includes(ev.type);
    if (c.area !== 'key') {
      if ([editNotes, editCurves, editTiming][c.tab](app, S, act) !== false) this.hear(app);
    } else if (!tap) editKey(app, act);
    return true;
  },
  tab(app, i) { Object.assign(app.ui.detail, { tab: i, row: i === 1 ? GRAPH : 0, col: 0, area: 'list' }); },
  /** CURVES, a finger on the graph: a point on that step, at v (0 to 1) of the knob's way. */
  draw(app, row, v) {
    const { c, ph, knob } = state(app);
    app.ui.phrase.row = row;
    c.row = GRAPH;
    if (!knob || knob.gone) return;
    adopt(app.project, app.ui.phraseId, knob.key, knob.inst, knob.base);
    putPoint(app, c, ph, knob, Math.round(v * knob.max));
  },
  /** CURVES: show another knob that moves here: 'next', 'prev' or its number in the list; without one the next knob. */
  pick(app, which) {
    const { c, knob, knobs, moving } = state(app);
    const list = moving.length && !(moving.length === 1 && moving[0] === knob) ? moving : knobs;
    if (!list.length) return;
    const at = list.indexOf(knob), d = which === 'next' ? 1 : -1;
    c.knob = (moving[which] ?? list[at < 0 ? 0 : wrap(at + d, list.length)]).id;
    c.row = KNOB;
  },
  /** CURVES, a touch on a shape: the point here gets it, and so do new points. */
  shape(app, i) {
    const S = state(app);
    S.c.row = SHAPE;
    setShape(app, S, MODES[i], false);
    this.hear(app);
  },
  /** A touch on a chord: use it at once (main.js). */
  tapChord(app, i) {
    const { c } = state(app);
    Object.assign(c, { area: 'chords', pick: i });
    editNotes(app, state(app), { tap: true, d: 0, dr: 0, dc: 0 });
    this.hear(app);
  },
};

/* ---------- NOTES ---------- */
function renderNotes(app, g, S) {
  const { project: p } = app;
  const { c, st, id, inst, notes, rows, kit, melodic, now, root, list } = S;
  const here = c.area === 'list';
  g.put(0, 3, `INSTRUMENT ${hex(id)} ${inst?.name ?? 'EMPTY'}`.slice(0, 29), 'd');
  ['PITCH', 'VOL', kit ? 'PAD' : 'GATE'].forEach((label, i) => g.put(NOTE_X[i], 4, label, here && c.col === i && notes[c.row] ? 'h b' : 'd'));
  for (let r = 0; r < rows; r++) {
    const y = 5 + r, x = notes[r];
    g.put(0, y, String(r + 1), here && c.row === r ? 'h b' : 'd');
    const vals = x ? [noteName(x.n), hex(x.v ?? 127), kit ? (inst.pads[x.n - 60]?.name ?? '-').slice(0, 12) : gate(x.len)] : ['+ ADD NOTE'];
    vals.forEach((text, i) => {
      const on = here && c.row === r && c.col === i;
      g.put(NOTE_X[i], y, text, on ? 'i c' : kit && i === 2 ? 'd' : i ? 'h' : 'a');
      if (!(kit && i === 2)) g.zone(NOTE_X[i] - 1, y, !x ? 16 : (NOTE_X[i + 1] ?? 29) - NOTE_X[i], 1, text, `data-step-cell="${r},${i}"`);
    });
  }
  if (melodic) {
    // the chords on this step's root; with a song key the fitting ones first, in the accent colour
    g.put(0, CHORD_Y - 1, 'CHORDS', c.area === 'chords' ? 'h b' : '').put(8, CHORD_Y - 1, 'KEY', c.area === 'key' ? 'h b' : 'd').put(12, CHORD_Y - 1, keyName(p.key), c.area === 'key' ? 'i c' : 'h');
    g.zone(8, CHORD_Y - 1, 21, 1, 'Song key', 'data-step-key="1"');
    list.forEach(({ name, fits }, i) => {
      const x = 1 + 6 * (i % PER_ROW), y = CHORD_Y + Math.floor(i / PER_ROW);
      if (now?.name === name) g.put(x - 1, y, '▸', 'a');
      g.put(x, y, name, c.area === 'chords' && c.pick === i ? 'i c' : fits === null ? '' : fits ? 'a' : 'd');
      g.zone(x - 1, y, 6, 1, `Chord ${name}`, `data-step-chord="${i}"`);
    });
  }
  if (c.area === 'key') {
    return { tip: p.key?.scale ? 'KEY OF THE SONG. FITTING CHORDS COME FIRST' : 'NO KEY YET. PICK A SCALE FOR SUGGESTIONS', keys: [['A+←→', 'ROOT'], ['A+↑↓', 'SCALE']] };
  }
  if (c.area === 'chords') {
    const { name, fits } = list[c.pick], inv = now?.name === name ? now.inv : 0;
    const spelled = voicing(name, root, inv).map(noteName).join(' ');
    return { tip: `${chordName({ name, root, inv }) || 'ONE NOTE'}: ${spelled}${fits === false && name !== 'ONE' ? ' NOT IN KEY' : ''}`,
      keys: [['A', now?.name === name ? 'HEAR' : 'USE'], ['A+←→', 'INVERT'], ['A+↑↓', 'OCTAVE']] };
  }
  const x = notes[c.row];
  if (!x) return { tip: 'EDIT ADDS A NOTE THAT PLAYS WITH THE STEP', keys: [['A', 'ADD NOTE']] };
  if (c.col === 1) return { tip: `VOLUME OF THIS NOTE ONLY: ${Math.round((x.v ?? 127) / 127 * 100)}%`, keys: [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'FULL']] };
  if (c.col === 2) {
    return { tip: x.len ? `RINGS ${gate(x.len)} STEP${x.len === 16 ? '' : 'S'}, THEN LETS GO` : 'AUTO: RINGS UNTIL THE NEXT NOTE OR OFF', keys: [['A+←→', '1/16'], ['A+↑↓', '1 STEP'], ['A+B', x === st ? 'AUTO' : 'RESET']] };
  }
  const chd = st.fx.some((f) => f?.c === 'CHD');
  return { tip: chd ? 'CHD IN FX ADDS ITS OWN NOTES TO THESE' : notes.length > 1 && now ? `THE STEP PLAYS ${chordName(now)}` : notes.length > 1 ? `THE STEP PLAYS ${notes.length} NOTES` : kit ? 'ONE PAD. + ADDS MORE HITS' : 'ONE NOTE. PICK A CHORD BELOW OR ADD NOTES',
    keys: [['A+←→', kit ? 'PAD' : 'SEMI'], ['A+↑↓', kit ? '±12' : 'OCT'], ['A+B', 'DEL']] };
}

/** The song's key (the same as PROJECT > KEY): it only sorts the chords here. */
function editKey(app, { reset, dr, dc }) {
  const { key } = app.project;
  if (reset) Object.assign(key, { root: 0, scale: 0 });
  else if (dc) key.root = wrap(key.root + dc, 12);
  else key.scale = wrap(key.scale - dr, SCALES.length);
}

function editNotes(app, S, { tap, reset, d, dr, dc }) {
  const { ui } = app;
  const { c, ph, st, id, inst, notes, now, root, list } = S;
  const inRange = (n) => limitKey(inst, clamp(n, NOTE_MIN, NOTE_MAX));
  // a second note needs gates: as long as the AUTO note rang
  const setGate = () => { if (st.len == null) { st.len = 16 * ringSteps(ph, ui.phrase.row); c.auto = st; } };
  const single = () => { delete st.notes; if (c.auto === st) { delete st.len; c.auto = null; } };
  if (c.area === 'chords') {
    const name = reset ? 'ONE' : list[c.pick].name, same = now?.name === name;
    const base = clamp(root - dr * 12, NOTE_MIN, NOTE_MAX);
    const inv = same ? wrap(now.inv + dc, voicing(name, 0).length) : 0;
    const pitches = voicing(name, base, inv).filter((n) => inRange(n) === n);
    if (!pitches.length) { app.msg('OUT OF RANGE'); return; }
    if (!notes.length) Object.assign(st, { v: ui.last.vol, i: st.i ?? id });
    st.n = pitches[0];
    if (pitches.length === 1) single();
    else {
      setGate();
      st.notes = pitches.slice(1).map((n, k) => ({ n, v: notes[k + 1]?.v ?? st.v ?? 127, len: notes[k + 1]?.len ?? st.len }));
    }
    c.chord = { name, root: base, inv, of: pitches.join() };
    return;
  }
  const x = notes[c.row];
  if (!x) {
    if (!tap || notes.length >= MAX_NOTES) return;
    if (!notes.length) Object.assign(st, { n: inRange(ui.last.note), v: ui.last.vol, i: st.i ?? id });
    else {
      setGate();
      (st.notes ??= []).push({ n: inRange(notes.at(-1).n + (notes.length % 2 ? 4 : 3)), v: st.v ?? 127, len: st.len });
    }
  } else if (reset) {
    if (c.col === 2) { if (x === st) delete st.len; else x.len = 16; }
    else if (c.col === 1) x.v = 127;
    else if (c.row) st.notes.splice(c.row - 1, 1);
    else if (st.notes?.length) Object.assign(st, st.notes.shift());
    else { st.n = st.v = null; delete st.len; }
    if (!st.notes?.length) { if (notes.length > 1) single(); else delete st.notes; }
  } else if (!tap) {
    if (c.col === 0) x.n = inRange(x.n + (dc || -dr * 12));
    if (c.col === 1) x.v = clamp((x.v ?? 127) + d, 0, 127);
    if (c.col === 2) { x.len = clamp((x.len ?? 16 * ringSteps(ph, ui.phrase.row)) + d, 1, 1024); if (x === st) c.auto = null; }
  }
}

/* ---------- CURVES ---------- */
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
      const y = yOf(q.value + q.delta * k / 14);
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
  if (!d) return { tip: 'NO SOUND ON THIS TRACK YET. CHOOSE ONE ON I', keys: [] };
  const row = ui.phrase.row, pid = ui.phraseId, at = step1(row), show = (v) => String(d.fmt?.(Math.round(v)) ?? hex(Math.round(v))).trim();
  const lane = curveOf(p, pid, d.key, d.inst), here = lane[row], point = pointAt(ph, row, d.key, d.inst), who = knobOwner(app, d);
  const own = (s) => d.inst === null || instOn(ph, s, d.inst) === d.inst;
  g.put(0, 3, d.label, c.row === KNOB ? 'i c' : 'h b');
  g.put(d.label.length + 1, 3, `OF ${who.name}`.slice(0, 28 - d.label.length), 'd').zone(0, 3, 29, 1, 'Next knob', 'data-curve-pick="next"');
  g.put(0, 4, `STEP ${at}`, 'd').put(7, 4, here ? show(here.value) : '-', here ? 'a' : 'd');
  // (the patterns of SLICER are wide: there the value alone)
  const used = 8 + (here ? show(here.value).length : 1), normal = `${used + 7 + show(d.base).length > 28 ? '' : 'NORMAL '}${show(d.base)}`;
  g.put(28 - normal.length, 4, normal, 'd');
  const ev = ui.play, playing = player.playing && ev?.phrases?.[ui.track] === pid ? ev.steps?.[ui.track] ?? ev.step : -1;
  g.gfx(0, GRAPH_Y, 28, GRAPH_H, curveGraph(lane, d, own, row, playing));
  g.zone(0, GRAPH_Y, 28, GRAPH_H + 1, 'Draw the curve', `data-curve="${GRAPH_H / (GRAPH_H + 1)}"`);
  for (let s = 0; s < 16; s += 4) g.put(s * 1.75, GRAPH_Y + GRAPH_H, step1(s), 'd');
  g.put(Math.round(row * 1.75), GRAPH_Y + GRAPH_H, at, c.row === GRAPH ? 'i c' : 'a');
  const old = !point && here?.own; // a value recorded before there were points
  const mode = MODES.indexOf(point?.mode ?? (old ? 'HOLD' : c.shape ?? 'LOCK'));
  SHAPES.forEach((name, i) => {
    g.gfx(SHAPE_X[i] + (i ? 0.5 : 1), 14, 7, 1, shapePic(i, i === mode));
    g.put(SHAPE_X[i], 15, name, i !== mode ? 'd' : c.row === SHAPE ? 'i c' : point || old ? 'h b' : 'h');
    g.zone(SHAPE_X[i], 14, SHAPE_W[i] + 1, 2, name, `data-curve-shape="${i}"`);
  });
  if (moving.length) {
    g.put(0, 16, 'MOVING IN THIS PHRASE', 'd');
    // up to four; with more the last place counts the rest and goes on to them
    const some = moving.length > 4 ? moving.slice(0, 3) : moving;
    some.forEach((m, i) => g.put(14 * (i % 2), 17 + (i >> 1), m.label.slice(0, 13), m === d ? 'a' : 'h').zone(14 * (i % 2), 17 + (i >> 1), 14, 1, m.label, `data-curve-pick="${i}"`));
    if (moving.length > 4) g.put(14, 18, `+ ${moving.length - 3} MORE`, 'd').zone(14, 18, 14, 1, 'Next knob that moves', 'data-curve-pick="next"');
  } else ['DRAW HERE WITH A FINGER, OR', 'REC + PLAY AND TURN A KNOB'].forEach((l, i) => g.put(0, 17 + i, l, 'd'));

  if (who.off) return { tip: who.off, warn: true, keys: d.gone ? [['A+B', 'ERASE'], ['A+←→', 'KNOB']] : [['A+←→', c.row === KNOB ? 'KNOB' : '±1']] };
  if (c.row === KNOB) {
    return { tip: who.tip.slice(0, 41), keys: [['A+←→', 'KNOB'], ['A+↑↓', 'GROUP'], ...(moving.length > 1 ? [['←→', 'MOVING']] : []), ...(moving.includes(d) ? [['A+B', 'ERASE CURVE']] : [])] };
  }
  if (!own(row)) return { tip: `STEP ${at} PLAYS ANOTHER INSTRUMENT`, keys: [['←→', 'STEP'], ['↑', 'KNOB']] };
  // a pad's knob only counts when that pad is hit
  const pad = d.key.startsWith('pad.') ? Number(d.key.split('.')[1]) : null, name = pad === null ? '' : p.instruments[d.inst].pads[pad].name;
  const hit = pad === null || [ph[row], ...(ph[row].notes ?? [])].some((x) => x.n === 60 + pad);
  let next = null;
  for (let k = 1; k < 16 && next === null; k++) if (pointAt(ph, (row + k) % 16, d.key, d.inst)) next = step1(row + k);
  const about = [
    !hit && point ? `NO ${name} ON STEP ${at}. USE STAYS OR ITS STEP` : 'ON THIS STEP, THEN NORMAL AGAIN',
    pad === null ? 'STAYS THERE UNTIL THE NEXT POINT' : `EVERY ${name} FROM HERE TO THE NEXT POINT`,
    next === null ? 'SET A SECOND POINT TO GLIDE TO' : pad === null ? `GLIDES TO THE POINT ON STEP ${next}` : `EVERY ${name} A BIT NEARER TO STEP ${next}`,
  ][mode].slice(0, 41);
  if (c.row === SHAPE) return { tip: about, keys: [['A+←→', point ? 'SHAPE' : 'SHAPE OF NEW POINTS'], ...(moving.includes(d) ? [['A+↑↓', 'ALL POINTS']] : []), ['←→', 'STEP']] };
  return { tip: point || old ? about : here ? 'MOVED BY A POINT BEFORE THIS STEP' : `STEP ${at} IS NORMAL. EDIT+↑↓ MOVES IT`,
    keys: [['A+↑↓', 'MOVE'], ['A+←→', '±1'], ...(point || old ? [['A+B', 'ERASE']] : []), ['B', 'WITHOUT']] };
}

function putPoint(app, c, ph, d, value) {
  const { ui } = app, row = ui.phrase.row;
  const had = pointAt(ph, row, d.key, d.inst);
  if (setPoint(ph, row, d.key, d.inst, clamp(value, 0, d.max), had ? null : c.shape ?? 'LOCK')) return true;
  app.msg(d.inst !== null && instOn(ph, row, d.inst) !== d.inst ? `STEP ${step1(row)} PLAYS ANOTHER INSTRUMENT` : 'THIS STEP HOLDS 16 POINTS. ERASE ONE');
  return false;
}
/** The shape of the point here, or of all points of the knob; new points get it as well. */
function setShape(app, { c, ph, knob: d }, mode, all) {
  c.shape = mode;
  if (!d || d.gone) return;
  if (moves(app.project, app.ui.phraseId, d.key, d.inst)) adopt(app.project, app.ui.phraseId, d.key, d.inst, d.base);
  for (let row = 0; row < 16; row++) {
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
    if (reset) { app.msg(dropCurve(p, pid, d.key, d.inst) ? `${d.label} IS NORMAL AGAIN` : 'NO CURVE TO ERASE'); return undefined; }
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

/* ---------- TIMING ---------- */
/**
 * The timeline as pixels, 8 x 17 a cell. On a note: this step up to the end of the longest note, the steps
 * always on whole cells (3 cells for one of 8, two of 16 ...). On START: close up, half a step before the
 * grid to one and a half after it, so a few milliseconds show.
 */
function timeline(S, row, sel) {
  const { ph, st, notes, kit } = S;
  const w = TIME_W * CW, close = sel === 0;
  const ends = notes.map((x) => (kit ? 0.25 : x.len ? x.len / 16 : ringSteps(ph, row)));
  const span = close ? 1.5 : [2, 4, 8, 16, 32, 64].find((n) => n >= Math.max(1, ...ends)) ?? 64;
  const unit = close ? 12 * CW : 24 * CW / span, lead = close ? 7 * CW : CW, every = Math.max(1, span / 8);
  const xOf = (steps) => clamp(Math.round((lead + steps * unit) / 2) * 2, 0, w);
  const box = (cls, x, y, bw, bh) => `<rect class="${cls}" x="${x}" y="${y}" width="${Math.max(2, bw)}" height="${bh}"/>`;
  const h = Math.max(1, notes.length) * LH, from = (st.micro ?? 0) / 96;
  let out = '';
  // the grid: this step's line in full, the others dotted
  for (let k = 0; k <= span; k += every) for (let y = 0; y < h; y += k ? 6 : 2) out += box(k ? 'px-d' : 'px', xOf(k), y, 2, k ? 2 : 2);
  notes.forEach((x, i) => {
    const y = i * LH + 4, cls = close || sel === i + 1 ? 'px-a' : 'px', x0 = xOf(from);
    if (x.len || kit) out += box(cls, x0, y, xOf(from + ends[i]) - x0, 10);
    else { // AUTO: open at the end, up to the next note
      out += box(cls, x0, y, 4, 10);
      for (const dy of [0, 8]) out += box(cls, x0, y + dy, xOf(ends[i]) - x0, 2);
    }
  });
  const marks = [];
  for (let k = 0; k <= span; k += every) marks.push([xOf(k) / CW, step1(row + k)]);
  return { svg: out, marks, lines: Math.max(1, notes.length) };
}

function renderTiming(app, g, S) {
  const { project: p, ui } = app;
  const { c, ph, st, notes, rows, kit } = S;
  const m = st.micro ?? 0, ms = Math.round(Math.abs(m) / 96 * 60000 / p.bpm / 4), row = ui.phrase.row;
  g.put(0, 3, 'WHERE ITS NOTES START AND END', 'd');
  const start = !m ? 'ON THE GRID' : `${ms} MS ${m > 0 ? 'LATE' : 'EARLY'}`;
  g.put(0, 5, 'START', c.row === 0 ? 'h b' : '').put(6, 5, start, c.row === 0 ? 'i c' : 'h').zone(0, 5, 29, 1, 'Start', 'data-step-cell="0,0"');
  const T = timeline(S, row, c.row);
  T.marks.forEach(([x, t], k) => { if (x < TIME_W) g.put(TIME_X + x, TIME_Y - 1, t, k ? 'd' : 'a'); });
  g.gfx(TIME_X, TIME_Y, TIME_W, T.lines, T.svg);
  notes.forEach((x, i) => {
    g.put(0, TIME_Y + i, noteName(x.n), c.row === i + 1 ? 'i c' : 'h');
    if (!kit) g.zone(0, TIME_Y + i, 29, 1, `Length of ${noteName(x.n)}`, `data-step-cell="${i + 1},0"`);
  });
  if (!notes.length) g.put(0, TIME_Y + 2, 'NO NOTE ON THIS STEP', 'd');
  if (c.row === 0) {
    return { tip: m ? `STEP ${step1(row)} PLAYS ${ms} MS ${m > 0 ? 'AFTER' : 'BEFORE'} THE CLICK` : 'PLAY THE WHOLE STEP A LITTLE EARLY OR LATE',
      keys: [['A+←→', 'EARLIER, LATER'], ['A+B', 'ON THE GRID']] };
  }
  const x = notes[c.row - 1], name = noteName(x.n);
  return { tip: x.len ? `${name} ENDS AFTER ${gate(x.len)} STEP${x.len === 16 ? '' : 'S'}` : `${name} RINGS TO THE NEXT NOTE (STEP ${step1(row + ringSteps(ph, row))})`,
    keys: [['A+←→', 'SHORTER, LONGER'], ['A+↑↓', '1 STEP'], ['A+B', x === st ? 'AUTO' : 'RESET']] };
}

function editTiming(app, S, { tap, reset, d, dc, dr }) {
  const { c, ph, st, notes } = S;
  if (tap) return;
  if (c.row === 0) { st.micro = reset ? 0 : clamp((st.micro ?? 0) + (dc || -dr * 12), -48, 48); return; }
  const x = notes[c.row - 1];
  if (reset) { if (x === st) delete st.len; else x.len = 16; return; }
  // from AUTO on: as long as it rang
  x.len = clamp((x.len ?? 16 * ringSteps(ph, app.ui.phrase.row)) + d, 1, 1024);
  if (x === st) c.auto = null;
}
