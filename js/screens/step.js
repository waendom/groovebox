// NOTE (N above P on the map, there while PHRASE's cursor is on a note; SHIFT+UP opens it): one step in
// depth. NOTES: up to eight notes with their own volume and gate, and chords to pick from. LOCKS: knobs
// this step turns. TIMING: when it plays. Every tab says what it acts on, every field what EDIT does there.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, putArrows } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { targets, MAX_NOTES, MAX_LOCKS, SPEEDS, RATES, MODES, strength, tighten } from '../state/steps.js';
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
// TIMING: the fields with their lines; each group says what it acts on
const FIELDS = [['OFFSET', 5], ['LENGTH', 9], ['SPEED', 11], ['QUANTIZE', 14], ['TIGHTEN', 17]];
const gate = (len) => (len ? String(Math.floor(len / 16)) + (len % 16 ? `+${len % 16}/16` : '') : 'AUTO');

function state(app) {
  const { project: p, ui } = app;
  const c = ui.detail ??= { tab: 0, row: 0, col: 0, area: 'list' };
  app.ensurePhrase(ui.phraseId);
  const ph = p.phrases[ui.phraseId], st = ph[ui.phrase.row], tr = p.tracks[ui.track];
  const id = instAt(app, ph, ui.phrase.row), inst = p.instruments[id];
  const notes = st.n != null && st.n >= 0 ? [st, ...(st.notes ?? [])] : [];
  const locks = st.locks ?? [];
  const choices = targets(p, ui.track, id, st.n);
  const rows = c.tab === 2 ? FIELDS.length : c.tab ? Math.min(MAX_LOCKS, locks.length + 1) : Math.min(MAX_NOTES, notes.length + 1);
  // drum pads and slices are different sounds, not pitches: no chords there
  const kit = inst?.type === 'kit';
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
  return { c, ph, st, tr, id, inst, notes, locks, choices, rows, kit, melodic, now, root, list };
}

/** How long an AUTO note of this step rings, in steps: until the next note or OFF, at most one round. */
function ringSteps(ph, row, len) {
  for (let d = 1; d < len; d++) if (ph[(row + d) % len].n !== null) return d;
  return len;
}

/** What the player makes of a lock over the phrase: per step its value (or null: normal) and slope. */
export function lockLane(ph, len, key) {
  const run = new Locks(), out = [];
  // twice round: HOLD and SLIDE reach over the loop
  for (let i = 0; i < 2 * len; i++) { run.begin(ph, i % len, len, 0); if (i >= len) out.push(run.values?.get(key) ?? null); }
  return out;
}

function laneGraph(ph, len, def, at) {
  const w = 28 * CW, h = 3 * LH, sw = w / 16, top = 4, foot = h - 8;
  const yOf = (v) => Math.round((foot - (clamp(v, 0, def.max) / def.max) * (foot - top)) / 2) * 2;
  const box = (cls, x, y, bw, bh) => `<rect class="${cls}" x="${x}" y="${y}" width="${bw}" height="${bh}"/>`;
  const base = yOf(def.base);
  let out = '';
  lockLane(ph, len, def.key).forEach((v, s) => {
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
    keys: [['B+LEFT/RIGHT', 'NOTES, LOCKS, TIMING'], ['A+ARROWS', 'CHANGE THE VALUE'], ['A', 'ADD AT + / USE A CHORD'], ['A+B', 'REMOVE OR RESET'],
      ['B+UP/DOWN', 'STEP BEFORE / NEXT STEP'], ['B, SHIFT+DOWN', 'BACK TO THE PHRASE'],
      ['CHORDS', 'WRITES REAL NOTES'], ['CHD IN FX', 'BUILT WHILE PLAYING'],
      ['GATE', 'STEPS + SIXTEENTHS'], ['AUTO', 'UNTIL NEXT NOTE OR OFF'],
      ['LOCK', 'THIS STEP ONLY'], ['HOLD', 'STAYS UNTIL CHANGED'], ['SLIDE', 'GLIDES TO THE NEXT LOCK'],
      ['LENGTH, SPEED', 'THE WHOLE TRACK'], ['QUANTIZE', 'THE WHOLE SONG']],
  },
  enter(app) { app.ui.detail = { tab: 0, row: 0, col: 0, area: 'list' }; },
  /** Does this event change the step (undo)? Only an EDIT pressed on this page counts as a tap. */
  edits(app, ev) { return ev.type === 'edit' || ev.type === 'del' || (ev.type === 'aUp' && ev.tap && !!app.ui.detail?.pressed); },

  render(app) {
    const { ui } = app;
    const S = state(app), { c } = S;
    const g = new Grid();
    title(g, 'NOTE', `STEP ${ui.phrase.row.toString(16).toUpperCase()} OF PHRASE ${hex(ui.phraseId)}`);
    TABS.forEach((name, i) => {
      g.put(7 * i, 2, name, i === c.tab ? 'i' : 'd');
      g.zone(7 * i, 2, 7, 1, name, `data-step-tab="${i}"`);
    });
    putArrows(g, 23, 2, 'OPT+←→', 'd');
    const say = [renderNotes, renderLocks, renderTiming][c.tab](app, g, S);
    rightPanel(g, app, 'step');
    info(g, app, [[say.tip, say.warn ? 'r' : 'h']]);
    hints(g, [...say.keys, ['B', 'BACK'], ['B+↑↓', 'STEP'], ['B+←→', 'TAB']]);
    return g;
  },

  input(app, ev) {
    const { ui } = app;
    const S = state(app), { c, rows, melodic, list } = S;
    if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return true; }
    const tap = ev.type === 'aUp' && ev.tap && !!c.pressed;
    if (ev.type === 'aUp') c.pressed = false;
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0];
    if (ev.type === 'b') { app.go('phrase'); return true; }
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
    [editNotes, editLocks, editTiming][c.tab](app, S, act);
    return true;
  },
  /** A touch on a chord: use it at once (main.js). */
  tapChord(app, i) {
    const { c } = state(app);
    Object.assign(c, { area: 'chords', pick: i });
    editNotes(app, state(app), { tap: true, d: 0, dr: 0, dc: 0 });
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

function editNotes(app, S, { tap, reset, d, dr, dc }) {
  const { project: p, ui } = app;
  const { c, ph, st, tr, id, inst, notes, now, root, list } = S;
  const inRange = (n) => limitKey(inst, clamp(n, NOTE_MIN, NOTE_MAX));
  // a second note needs gates: as long as the AUTO note rang
  const setGate = () => { if (st.len == null) { st.len = 16 * ringSteps(ph, ui.phrase.row, tr.length ?? 16); c.auto = st; } };
  const single = () => { delete st.notes; if (c.auto === st) { delete st.len; c.auto = null; } };
  const hear = (pitches) => {
    if (app.player.playing) return;
    pitches.forEach((n, i) => app.engine.preview(id, n, 0.9 / Math.sqrt(pitches.length), undefined, i));
  };
  if (c.area === 'key') {
    if (tap) return;
    if (reset) p.key = { root: 0, scale: 0 };
    else if (dc) p.key.root = wrap(p.key.root + dc, 12);
    else p.key.scale = wrap(p.key.scale - dr, SCALES.length);
    return;
  }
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
    hear(pitches);
    return;
  }
  const x = notes[c.row];
  let heard = null;
  if (!x) {
    if (!tap || notes.length >= MAX_NOTES) return;
    if (!notes.length) Object.assign(st, { n: heard = inRange(ui.last.note), v: ui.last.vol, i: st.i ?? id });
    else {
      setGate();
      (st.notes ??= []).push({ n: heard = inRange(notes.at(-1).n + (notes.length % 2 ? 4 : 3)), v: st.v ?? 127, len: st.len });
    }
  } else if (reset) {
    if (c.col === 2) { if (x === st) delete st.len; else x.len = 16; }
    else if (c.col === 1) x.v = 127;
    else if (c.row) st.notes.splice(c.row - 1, 1);
    else if (st.notes?.length) Object.assign(st, st.notes.shift());
    else { st.n = st.v = null; delete st.len; }
    if (!st.notes?.length) { if (notes.length > 1) single(); else delete st.notes; }
  } else if (!tap) {
    if (c.col === 0) x.n = heard = inRange(x.n + (dc || -dr * 12));
    if (c.col === 1) x.v = clamp((x.v ?? 127) + d, 0, 127);
    if (c.col === 2) { x.len = clamp((x.len ?? 16) + d, 1, 1024); if (x === st) c.auto = null; }
  }
  if (heard !== null) hear([heard]);
}

/* ---------- LOCKS ---------- */
function renderLocks(app, g, S) {
  const { ui } = app;
  const { c, ph, st, tr, id, inst, locks, choices, rows } = S;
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
    const len = tr.length ?? 16;
    g.put(0, LANE_Y, `${def.label} IN PHRASE ${hex(ui.phraseId)}`.slice(0, 29), 'd');
    g.gfx(0, LANE_Y + 1, 28, 3, laneGraph(ph, len, def, ui.phrase.row));
  }
  const show = (v) => def?.fmt?.(v) ?? (x.key === 'pitch' ? String(v - 24) : hex(v));
  const later = ph.some((s, i) => i !== ui.phrase.row && i < (tr.length ?? 16) && s.locks?.some((l) => l.key === x.key));
  const tips = [`TURNS A KNOB OF ${owner.name}`.slice(0, 41),
    !def ? '' : x.value === def.base ? 'SAME AS NORMAL. TURN IT TO HEAR A CHANGE' : `NORMALLY ${show(def.base)}, ON THIS STEP ${show(x.value)}`,
    { LOCK: 'THIS STEP ONLY, THEN BACK TO NORMAL', HOLD: 'STAYS UNTIL ANOTHER LOCK, OR STOP', SLIDE: later ? 'GLIDES TO THE NEXT LOCK OF THIS KNOB' : 'LOCK IT ON A LATER STEP TOO, TO GLIDE' }[x.mode]];
  const warn = !def ? 'THIS KNOB IS NOT ON THIS SOUND. PICK ONE' : owner.off;
  return { tip: warn ?? tips[c.col], warn: !!warn,
    keys: [[['A+←→', 'KNOB'], ['A+↑↓', 'INST, FX A, FX B']], [['A+←→', '±1'], ['A+↑↓', '±10']], [['A+←→', 'LOCK, HOLD, SLIDE']]][c.col].concat([['A+B', 'DEL']]) };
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
function renderTiming(app, g, S) {
  const { project: p, ui } = app;
  const { c, ph, st, tr } = S;
  const m = st.micro ?? 0, len = tr.length ?? 16, speed = tr.speed ?? 1, q = strength(p.rec);
  const off = ph.filter((s) => s.micro).length;
  const rate = RATES[SPEEDS.indexOf(speed)] ?? '1';
  [['THIS STEP', 4], [`TRACK ${ui.track + 1}, IN EVERY PHRASE`, 8], ['RECORDING, WHOLE SONG', 13], [`ALL OF PHRASE ${hex(ui.phraseId)}`, 16]].forEach(([t, y]) => g.put(0, y, t, 'd'));
  const values = [m ? `${m > 0 ? '+' : ''}${m}  ${m > 0 ? 'LATE' : 'EARLY'}` : '0  ON THE GRID', `${len} STEPS`, `${rate}X`, `${q}%`, 'PRESS EDIT'];
  FIELDS.forEach(([name, y], i) => {
    g.put(1, y, name).put(11, y, values[i], i === c.row ? 'i c' : 'h');
    g.zone(0, y, 29, 1, name, `data-step-cell="${i},0"`);
  });
  // where the note stands between the step before and the next one, and the steps that play
  const at = 8 + Math.round(m / 6);
  g.put(1, 6, 'EARLY', 'd').put(7, 6, '·'.repeat(17), 'd').put(15, 6, '│', 'd').put(7 + at, 6, '■', 'a').put(25, 6, 'LATE', 'd');
  for (let s = 0; s < 16; s++) g.put(11 + s, 10, s < len ? '■' : '·', s === ui.phrase.row && s < len ? 'a' : s < len ? '' : 'd');
  const msec = Math.round(Math.abs(m) / 96 * 60000 / p.bpm / 4 / speed);
  const tips = [
    m ? `PLAYS ${msec} MS ${m > 0 ? 'LATER' : 'EARLIER'} THAN THE GRID` : 'MOVES ONLY THIS STEP, UP TO HALF A STEP',
    len === 16 ? 'FEWER STEPS: THE TRACK LOOPS ON ITS OWN' : `STARTS OVER AFTER ${len}, DRIFTS AGAINST 16`,
    speed === 1 ? 'AS FAST AS THE SONG' : speed > 1 ? `${speed} STEPS IN THE TIME OF ONE` : `ONE STEP LASTS ${1 / speed}. ONLY ${16 * speed} PLAY PER BAR`,
    q === 100 ? 'NOTES YOU RECORD LAND ON THE GRID' : q ? `RECORDED NOTES MOVE ${q}% TO THE GRID` : 'NOTES YOU RECORD STAY AS PLAYED',
    !off ? 'EVERY NOTE IS ON THE GRID ALREADY' : q ? `MOVES ${off} NOTE${off > 1 ? 'S' : ''} ${q}% TO THE GRID` : 'SET QUANTIZE ABOVE 0% FIRST'];
  const keys = [[['A+←→', '±1'], ['A+↑↓', '±16'], ['A+B', 'GRID']], [['A+←→', '±1'], ['A+B', '16']], [['A+←→', 'SLOWER, FASTER'], ['A+B', '1X']],
    [['A+←→', '±1%'], ['A+↑↓', '±10%'], ['A+B', '100%']], [['A', 'TIGHTEN NOW']]];
  return { tip: tips[c.row], keys: keys[c.row] };
}

function editTiming(app, S, { tap, reset, d, dr, dc }) {
  const { project: p } = app;
  const { c, ph, st, tr } = S;
  if (c.row === 4 && tap) {
    for (const row of ph) if (row.micro) row.micro = tighten(row.micro, strength(p.rec));
    app.msg('PHRASE TIMING TIGHTENED');
  }
  if (tap) return;
  if (c.row === 0) st.micro = reset ? 0 : clamp((st.micro ?? 0) + d, -48, 48);
  if (c.row === 1) tr.length = reset ? 16 : clamp((tr.length ?? 16) + d, 1, 16);
  if (c.row === 2) tr.speed = reset ? 1 : SPEEDS[clamp(SPEEDS.indexOf(tr.speed ?? 1) + Math.sign(d), 0, SPEEDS.length - 1)];
  if (c.row === 3) p.rec.strength = reset ? 100 : clamp(strength(p.rec) + (dc || -dr * 10), 0, 100);
}
