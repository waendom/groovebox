// NOTE (N above P on the map, there while PHRASE's cursor is on a note; SHIFT+UP opens it): one step in
// depth. NOTES: up to eight notes with their own volume and gate, and chords to pick from. LOCKS: knobs
// this step turns. TIMING: a picture of where its notes start and end. EDIT and every change play the step
// as the song does (app.hearStep); OPT+arrows change tab and step, SHIFT+arrows leave, as on every map page.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, putArrows } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { targets, MAX_NOTES, MAX_LOCKS, MODES, ringSteps } from '../state/steps.js';
import { suggestions, voicing, chordOf, chordName } from '../state/chords.js';
import { keyName, SCALES, NOTE_NAMES } from '../state/scale.js';
import { FX_DEFS } from '../state/fxdefs.js';
import { sliceCountOf } from '../state/schema.js';
import { limitKey } from '../state/acoustic.js';
import { Locks } from '../sequencer/locks.js';
import { MOVE, STEP, wrap } from './common.js';
import { instAt } from './tracker.js';

const TABS = ['NOTES', 'LOCKS', 'TIMING'];
const NOTE_X = [2, 10, 16], LOCK_X = [2, 17, 22];
const PER_ROW = 5; // chords on a line
const CHORD_Y = 15, LANE_Y = 14;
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
  const locks = st.locks ?? [];
  const choices = targets(p, ui.track, id, st.n);
  // drum pads and slices are different sounds, not pitches: no chords there
  const kit = inst?.type === 'kit';
  const rows = c.tab === 2 ? 1 + (kit ? 0 : notes.length) : c.tab ? Math.min(MAX_LOCKS, locks.length + 1) : Math.min(MAX_NOTES, notes.length + 1);
  const melodic = !!inst && !kit && !sliceCountOf(inst);
  if (c.tab || !melodic) c.area = 'list';
  c.area ??= 'list';
  c.row = clamp(c.row, 0, rows - 1);
  if (c.area === 'list' && (c.tab === 2 || !(c.tab ? locks : notes)[c.row])) c.col = 0;
  if (kit && !c.tab) c.col = Math.min(c.col, 1); // a drum hit has no gate
  // the chord this page wrote keeps its name; other notes are recognised
  const pitches = notes.map((x) => x.n);
  const now = c.chord?.of === pitches.join() ? c.chord : notes.length ? chordOf(pitches) : null;
  const root = now?.root ?? pitches[0] ?? ui.last.note;
  const list = suggestions(root, p.key);
  c.pick = clamp(c.pick ?? 0, 0, list.length - 1);
  return { c, ph, st, id, inst, notes, locks, choices, rows, kit, melodic, now, root, list };
}

/** What the player makes of a lock over the phrase: per step its value (or null: normal) and slope. */
export function lockLane(ph, key) {
  const run = new Locks(), out = [];
  // twice round: HOLD and SLIDE reach over the loop
  for (let i = 0; i < 32; i++) { run.begin(ph, i % 16, 0); if (i > 15) out.push(run.values?.get(key) ?? null); }
  return out;
}

function laneGraph(ph, def, at) {
  const w = 28 * CW, h = 3 * LH, sw = w / 16, top = 4, foot = h - 8;
  const yOf = (v) => Math.round((foot - (clamp(v, 0, def.max) / def.max) * (foot - top)) / 2) * 2;
  const box = (cls, x, y, bw, bh) => `<rect class="${cls}" x="${x}" y="${y}" width="${bw}" height="${bh}"/>`;
  const base = yOf(def.base);
  let out = '';
  lockLane(ph, def.key).forEach((v, s) => {
    const x = s * sw, own = ph[s].locks?.some((l) => l.key === def.key);
    if (!v) { for (let k = 0; k < 12; k += 4) out += box('px-d', x + k, base, 2, 2); }
    else for (let k = 0; k < 12; k += 2) { const y = yOf(v.value + v.delta * k / 12); out += box(own ? 'px-a' : 'px', x + k, y, 2, Math.max(2, foot - y)); }
    if (s === at) out += box('px-a', x, foot + 4, 12, 2);
  });
  return out;
}

/** The knob's owner, and why it might do nothing. */
function lockOwner(app, key, id, inst, n) {
  const [kind, i, type] = key.split('.');
  if (kind !== 'fx') return { name: kind === 'pad' ? `PAD ${clamp((n ?? 60) - 59, 1, 16)} OF ${hex(id)} ${inst?.name ?? ''}` : `INSTRUMENT ${hex(id)} ${inst?.name ?? ''}` };
  const slot = app.project.fx[app.ui.track].slots[i], ab = 'AB'[i];
  return { name: `EFFECT ${ab} ON TRACK ${app.ui.track + 1}`, off: slot.type !== type ? `EFFECT ${ab} WAS CHANGED: PICK A NEW KNOB` : slot.on ? null : `EFFECT ${ab} IS OFF. SWITCH IT ON ON PAGE E` };
}

export const step = {
  help: {
    about: 'ONE STEP IN DEPTH. NOTES: WHAT IT PLAYS. LOCKS: KNOBS IT TURNS. TIMING: WHEN IT PLAYS.',
    keys: [['A', 'HEAR THE STEP / ADD AT +'], ['A+ARROWS', 'CHANGE THE VALUE'], ['B+LEFT/RIGHT', 'NOTES, LOCKS, TIMING'], ['SHIFT+DOWN', 'BACK TO THE PHRASE'],
      ['B+UP/DOWN', 'STEP BEFORE / NEXT STEP'], ['A+B', 'REMOVE OR RESET'], ['PLAY', 'LOOP THE PHRASE'], ['B', 'LOCKS: HEAR IT WITHOUT'],
      ['CHORDS', 'WRITES REAL NOTES'], ['CHD IN FX', 'BUILT WHILE PLAYING'],
      ['GATE', 'STEPS + SIXTEENTHS'], ['AUTO', 'UNTIL NEXT NOTE OR OFF'],
      ['LOCK', 'THIS STEP ONLY'], ['HOLD', 'STAYS UNTIL CHANGED'], ['SLIDE', 'GLIDES TO THE NEXT LOCK']],
  },
  enter(app) { app.ui.detail = { tab: 0, row: 0, col: 0, area: 'list' }; },
  /** Does this event change the step (undo)? A tap of EDIT only at + and on a chord; elsewhere it plays the step. */
  edits(app, ev) {
    if (ev.type === 'edit' || ev.type === 'del') return true;
    if (ev.type !== 'aUp' || !ev.tap || !app.ui.detail?.pressed) return false;
    const { c, notes, locks } = state(app);
    return c.area === 'chords' || (c.area === 'list' && c.tab < 2 && !(c.tab ? locks : notes)[c.row]);
  },
  /** Play the step (EDIT, EDIT+PLAY, a tap on HEAR); TIMING adds a click on the grid. */
  hear(app, opts = {}) { app.hearStep?.({ click: app.ui.detail?.tab === 2, ...opts }); },

  render(app) {
    const { ui } = app;
    const S = state(app), { c } = S;
    const g = new Grid();
    title(g, 'NOTE', `STEP ${step1(ui.phrase.row)} OF PHRASE ${hex(ui.phraseId)}`);
    g.put(0, 1, app.player.playing ? '▶' : '▸', 'a').put(1, 1, app.player.playing ? ' CHANGES SOUND IN THE LOOP' : ' EDIT: HEAR IT  PLAY: LOOP', 'd').zone(0, 1, 27, 1, 'Hear this step', 'data-step-hear="1"');
    TABS.forEach((name, i) => {
      g.put(7 * i, 2, name, i === c.tab ? 'i' : 'd');
      g.zone(7 * i, 2, 7, 1, name, `data-step-tab="${i}"`);
    });
    putArrows(g, 23, 2, 'OPT+←→', 'd');
    const say = [renderNotes, renderLocks, renderTiming][c.tab](app, g, S);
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
    // OPT alone never leaves a page of the map. On LOCKS it plays the step without them, to compare.
    if (ev.type === 'b') { if (c.tab === 1 && S.locks.length) this.hear(app, { plain: true }); return true; }
    if (ev.type === 'opt') {
      if (dc) Object.assign(c, { tab: wrap(c.tab + dc, 3), row: 0, col: 0, area: 'list' });
      if (dr) ui.phrase.row = wrap(ui.phrase.row + dr, 16);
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
      [editNotes, editLocks, editTiming][c.tab](app, S, act);
      this.hear(app);
    } else if (!tap) editKey(app, act);
    return true;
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
  ['PITCH', 'VOL', kit ? 'PAD' : 'GATE'].forEach((label, i) => g.put(NOTE_X[i], 4, label, 'd'));
  for (let r = 0; r < rows; r++) {
    const y = 5 + r, x = notes[r];
    g.put(0, y, String(r + 1), 'd');
    const vals = x ? [noteName(x.n), hex(x.v ?? 127), kit ? (inst.pads[x.n - 60]?.name ?? '-').slice(0, 12) : gate(x.len)] : ['+ ADD NOTE'];
    vals.forEach((text, i) => {
      const on = here && c.row === r && c.col === i;
      g.put(NOTE_X[i], y, text, on ? 'i c' : kit && i === 2 ? 'd' : i ? 'h' : 'a');
      if (!(kit && i === 2)) g.zone(NOTE_X[i] - 1, y, !x ? 16 : (NOTE_X[i + 1] ?? 29) - NOTE_X[i], 1, text, `data-step-cell="${r},${i}"`);
    });
  }
  if (melodic) {
    // the chords on this step's root; with a song key the fitting ones first, in the accent colour
    g.put(0, CHORD_Y - 1, 'CHORDS', 'd').put(8, CHORD_Y - 1, 'KEY', 'd').put(12, CHORD_Y - 1, keyName(p.key), c.area === 'key' ? 'i c' : 'h');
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

/* ---------- LOCKS ---------- */
function renderLocks(app, g, S) {
  const { ui } = app;
  const { c, ph, st, id, inst, locks, choices, rows } = S;
  g.put(0, 3, 'KNOBS TURNED BY THIS STEP', 'd');
  if (locks.length) ['KNOB', 'VAL', 'MODE'].forEach((label, i) => g.put(LOCK_X[i], 4, label, 'd'));
  for (let r = 0; r < rows; r++) {
    const y = 5 + r, x = locks[r], def = x && choices.find((q) => q.key === x.key);
    g.put(0, y, String(r + 1), 'd');
    const vals = x ? [(def?.label ?? 'NOT HERE').slice(0, 14), x.key === 'pitch' ? String(x.value - 24) : hex(x.value), x.mode] : ['+ ADD LOCK'];
    vals.forEach((text, i) => {
      g.put(LOCK_X[i], y, text, c.row === r && c.col === i ? 'i c' : i ? 'h' : 'a');
      g.zone(LOCK_X[i] - 1, y, !x ? 16 : (LOCK_X[i + 1] ?? 29) - LOCK_X[i], 1, text, `data-step-cell="${r},${i}"`);
    });
  }
  const x = locks[c.row], def = x && choices.find((q) => q.key === x.key);
  if (!locks.length) {
    // nothing locked yet: what this page is for
    ['A LOCK SETS ONE KNOB OF THE', 'INSTRUMENT OR OF THE TRACK\'S', 'EFFECTS WHEN THIS STEP PLAYS.'].forEach((l, i) => g.put(0, 8 + i, l));
    [['LOCK', 'THIS STEP ONLY'], ['HOLD', 'STAYS UNTIL CHANGED'], ['SLIDE', 'GLIDES TO THE NEXT LOCK']].forEach(([k, l], i) => g.put(0, 12 + i, k, 'a').put(6, 12 + i, l, 'd'));
    g.put(0, 16, 'YOUR SOUND STAYS UNCHANGED.', 'd');
    return { tip: 'EXAMPLE: OPEN THE CUTOFF ON ONE NOTE', keys: [['A', 'ADD LOCK']] };
  }
  if (!x) return { tip: 'EDIT LOCKS ONE MORE KNOB ON THIS STEP', keys: [['A', 'ADD LOCK']] };
  const owner = lockOwner(app, x.key, id, inst, st.n);
  if (def) {
    g.put(0, LANE_Y, `${def.label} IN PHRASE ${hex(ui.phraseId)}`.slice(0, 29), 'd');
    g.gfx(0, LANE_Y + 1, 28, 3, laneGraph(ph, def, ui.phrase.row));
  }
  const show = (v) => def?.fmt?.(v) ?? (x.key === 'pitch' ? String(v - 24) : hex(v));
  const later = ph.some((s, i) => i !== ui.phrase.row && s.locks?.some((l) => l.key === x.key));
  const tips = [`TURNS A KNOB OF ${owner.name}`.slice(0, 41),
    !def ? '' : x.value === def.base ? 'SAME AS NORMAL. TURN IT TO HEAR A CHANGE' : `NORMALLY ${show(def.base)}, ON THIS STEP ${show(x.value)}`,
    { LOCK: 'THIS STEP ONLY, THEN BACK TO NORMAL', HOLD: 'STAYS UNTIL ANOTHER LOCK, OR STOP', SLIDE: later ? 'GLIDES TO THE NEXT LOCK OF THIS KNOB' : 'LOCK IT ON A LATER STEP TOO, TO GLIDE' }[x.mode]];
  const warn = !def ? 'THIS KNOB IS NOT ON THIS SOUND. PICK ONE' : owner.off;
  return { tip: warn ?? tips[c.col], warn: !!warn,
    keys: [[['A+←→', 'KNOB'], ['A+↑↓', 'INST, FX A, FX B']], [['A+←→', '±1'], ['A+↑↓', '±10']], [['A+←→', 'LOCK, HOLD, SLIDE']]][c.col].concat([['B', 'WITHOUT LOCKS'], ['A+B', 'DEL']]) };
}

function editLocks(app, S, { tap, reset, d, dc }) {
  const { c, st, locks, choices } = S;
  const x = locks[c.row];
  const free = choices.filter((def) => !locks.some((y) => x !== y && def.key === y.key));
  if (!x) {
    if (!tap || !free.length || locks.length >= MAX_LOCKS) return;
    (st.locks ??= []).push({ key: free[0].key, value: free[0].base, mode: 'LOCK' });
  } else if (reset) {
    locks.splice(c.row, 1);
    if (!locks.length) delete st.locks;
  } else if (!tap && free.length) {
    const i = free.findIndex((def) => def.key === x.key);
    if (c.col === 0) {
      // up and down go to the first knob of the next group: instrument, effect A, effect B
      const group = (def) => (def.key.startsWith('fx.') ? def.key.slice(0, 4) : 'inst');
      let to = wrap(i + Math.sign(d), free.length);
      if (!dc && i >= 0) {
        const groups = [...new Set(free.map(group))];
        const want = groups[wrap(groups.indexOf(group(free[i])) - Math.sign(d), groups.length)];
        to = free.findIndex((def) => group(def) === want);
      }
      Object.assign(x, { key: free[to].key, value: free[to].base });
    }
    if (c.col === 1 && i >= 0) x.value = clamp(x.value + d, 0, free[i].max);
    if (c.col === 2) x.mode = MODES[wrap(MODES.indexOf(x.mode) + Math.sign(d), MODES.length)];
  }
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
  g.put(0, 5, 'START').put(6, 5, start, c.row === 0 ? 'i c' : 'h').zone(0, 5, 29, 1, 'Start', 'data-step-cell="0,0"');
  const T = timeline(S, row, c.row);
  T.marks.forEach(([x, t], k) => { if (x < TIME_W) g.put(TIME_X + x, TIME_Y - 1, t, k ? 'd' : 'a'); });
  g.gfx(TIME_X, TIME_Y, TIME_W, T.lines, T.svg);
  notes.forEach((x, i) => {
    g.put(0, TIME_Y + i, noteName(x.n), c.row === i + 1 ? 'i c' : 'h');
    if (!kit) g.zone(0, TIME_Y + i, 29, 1, `Length of ${noteName(x.n)}`, `data-step-cell="${i + 1},0"`);
  });
  if (!notes.length) g.put(0, TIME_Y + 2, 'NO NOTE HERE, ONLY LOCKS MOVE', 'd');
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
