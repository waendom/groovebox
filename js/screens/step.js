// NOTE (N above P on the map, there while PHRASE's cursor is on a note; SHIFT+UP opens it): one step in depth,
// on one page. On top its notes, up to eight, each with volume and length, and when the step starts (START:
// early or late). In the middle the same as a picture among the other notes of the phrase; the cursor there
// walks from step to step. Below the chords to pick from. EDIT and every change play the step as the song does
// (app.hearStep). The knobs' movements have their own page above this one: CURVES (curves.js).
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX, NOTE_OFF } from '../state/notes.js';
import { MAX_NOTES, ringSteps, instOn } from '../state/steps.js';
import { stepName, pageOf } from '../state/phrases.js';
import { suggestions, voicing, chordOf, chordName } from '../state/chords.js';
import { keyName, SCALES } from '../state/scale.js';
import { sliceCountOf } from '../state/schema.js';
import { limitKey } from '../state/acoustic.js';
import { MOVE, STEP, wrap } from './common.js';
import { instAt } from './tracker.js';

const LIST_Y = 3, SHOWN = 5, COL_X = [2, 8, 12, 21]; // the notes: first line, lines shown, columns PITCH VOL LENGTH START
const ROLL_X = 4, ROLL_Y = 9, SW = 12;               // the picture: 16 steps of 12 px (1.5 cells) from column 4
const CHORD_Y = 15, PER_ROW = 5;                     // chords: first line, how many on one
const step1 = (n) => (n & 15).toString(16).toUpperCase();
const gate = (len) => String(Math.floor(len / 16)) + (len % 16 ? `+${len % 16}/16` : '');

/** ui.detail: area (list, roll, key, chords), row and col in the list, top its first line, pick the chord. */
function state(app) {
  const { project: p, ui } = app;
  const c = ui.detail ??= { area: 'list', row: 0, col: 0, top: 0 };
  app.ensurePhrase(ui.phraseId);
  const ph = p.phrases[ui.phraseId], st = ph[ui.phrase.row];
  const id = instAt(app, ph, ui.phrase.row), inst = p.instruments[id];
  const notes = st.n != null && st.n >= 0 ? [st, ...(st.notes ?? [])] : [];
  // drum pads and slices are different sounds, not pitches: no chords there
  const kit = inst?.type === 'kit', melodic = !!inst && !kit && !sliceCountOf(inst);
  const rows = Math.min(MAX_NOTES, notes.length + 1);
  if (!melodic && (c.area === 'key' || c.area === 'chords')) c.area = 'roll';
  c.area ??= 'list';
  c.row = clamp(c.row, 0, rows - 1);
  if (!notes[c.row]) c.col = 0;
  else if (c.col === 3 && c.row) c.col = 2;         // START belongs to the step: only on its first line
  c.top = clamp(c.top ?? 0, Math.max(0, c.row - SHOWN + 1), Math.min(c.row, Math.max(0, rows - SHOWN)));
  // the chord this page wrote keeps its name; other notes are recognised
  const pitches = notes.map((x) => x.n);
  const now = c.chord?.of === pitches.join() ? c.chord : notes.length ? chordOf(pitches) : null;
  const root = now?.root ?? pitches[0] ?? ui.last.note;
  const list = suggestions(root, p.key);
  c.pick = clamp(c.pick ?? 0, 0, list.length - 1);
  return { c, ph, st, id, inst, notes, rows, kit, melodic, now, root, list };
}
const late = (app, st) => Math.round(Math.abs(st.micro ?? 0) / 96 * 60000 / app.project.bpm / 4);

export const step = {
  help: {
    about: 'ONE STEP IN DEPTH: ITS NOTES, WHEN THEY START, HOW LONG THEY RING, AND CHORDS TO PICK.',
    keys: [['A', 'HEAR THE STEP / ADD AT +'], ['A+ARROWS', 'CHANGE THE VALUE'], ['DOWN, LEFT/RIGHT', 'PICTURE: OTHER STEP'], ['SHIFT+UP', 'CURVES: KNOBS THAT MOVE'],
      ['SHIFT+DOWN', 'BACK TO THE PHRASE'], ['A+B', 'REMOVE OR RESET'], ['PLAY', 'LOOP THE PHRASE'],
      ['LENGTH', 'STEPS + SIXTEENTHS'], ['BURST (DRUMS)', 'A ROLL INSIDE THE STEP'], ['AUTO', 'UNTIL NEXT NOTE OR OFF'], ['START', 'EARLY (-) OR LATE (+)'],
      ['CHORDS', 'WRITES REAL NOTES'], ['CHD IN FX', 'BUILT WHILE PLAYING']],
  },
  enter(app) { app.ui.detail = { area: 'list', row: 0, col: 0, top: 0 }; },
  /** Does this event change the step (undo)? A tap of EDIT only at + and on a chord; elsewhere it plays the step. */
  edits(app, ev) {
    const area = app.ui.detail?.area;
    if (ev.type === 'del' || ev.type === 'edit') return area !== 'roll';
    if (ev.type !== 'aUp' || !ev.tap || !app.ui.detail?.pressed) return false;
    const { c, notes } = state(app);
    return c.area === 'chords' || (c.area === 'list' && !notes[c.row]);
  },
  /** Play the step (EDIT, EDIT+PLAY, a tap on HEAR); on START with a click on the grid, to hear the distance. */
  hear(app, opts = {}) {
    const { ui } = app, ph = app.project.phrases[ui.phraseId], step = ui.phrase.row, c = ui.detail;
    app.hearStep?.({ click: c?.area === 'list' && c.col === 3, step, inst: instOn(ph, step, instAt(app, ph, step)), ...opts });
  },

  render(app) {
    const { project: p, ui, player } = app, S = state(app), { c, ph, st, id, notes, rows, kit, melodic, now, list } = S, g = new Grid();
    title(g, 'NOTE', `STEP ${stepName(ph, ui.phrase.row)}`);
    who(g, app, { inst: id });
    // the notes
    const here = c.area === 'list';
    [kit ? 'PAD' : 'PITCH', 'VOL', kit ? 'BURST' : 'LENGTH', 'START'].forEach((label, i) => { g.put(COL_X[i], 2, label, here && c.col === i && notes[c.row] ? 'h b' : 'd'); });
    for (let r = c.top; r < Math.min(rows, c.top + SHOWN); r++) {
      const y = LIST_Y + r - c.top, x = notes[r];
      g.put(0, y, x ? String(r + 1) : '+', here && c.row === r ? 'h b' : x ? 'd' : 'a');
      const m = st.micro ?? 0;
      const vals = x ? [kit ? (S.inst.pads[x.n - 60]?.name ?? '-').slice(0, 5) : noteName(x.n), hex(x.v ?? 127), kit ? burstName(x) : x.len ? gate(x.len) : `AUTO (${ringSteps(ph, ui.phrase.row)})`,
        r ? '' : m ? `${m < 0 ? '-' : '+'}${late(app, st)} MS` : 'ON GRID'] : ['ADD NOTE'];
      vals.forEach((text, i) => {
        if (!text) return;
        g.put(COL_X[i], y, text, here && c.row === r && c.col === i ? 'i c' : i ? 'h' : 'a');
        g.zone(COL_X[i] - 1, y, !x ? 16 : (COL_X[i + 1] ?? 30) - COL_X[i], 1, text, `data-step-cell="${r},${i}"`);
      });
    }
    if (c.top) g.put(28, LIST_Y, '▲', 'd');
    if (c.top + SHOWN < rows) g.put(28, LIST_Y + SHOWN - 1, '▼', 'd');
    // the picture: these notes among all of the phrase
    const lines = melodic ? 4 : 8, on = c.area === 'roll', ev = ui.play;
    const playing = player.playing && ev?.phrases?.[ui.track] === ui.phraseId ? ev.steps?.[ui.track] ?? ev.step : -1;
    const roll = rollOf(S, ui.phrase.row, lines, playing);
    g.put(0, 8, `IN PHRASE ${hex(ui.phraseId)}`, 'd').put(23, 8, player.playing ? '' : '▸ HEAR', 'a').zone(22, 8, 7, 1, 'Hear this step', 'data-step-hear="1"');
    roll.names.forEach(([y, name, own]) => g.put(0, ROLL_Y + y, name, own ? 'a' : 'd'));
    g.gfx(ROLL_X, ROLL_Y, 24, lines, roll.svg).zone(ROLL_X, ROLL_Y, 24, lines + 1, 'Choose a step', 'data-step-roll="1"');
    const ruler = ROLL_Y + lines;
    for (let s = 0; s < 16; s += 4) if (pageOf(ui.phrase.row) + s < ph.length) g.put(ROLL_X + s * 1.5, ruler, step1(s), 'd');
    g.put(ROLL_X + Math.floor((ui.phrase.row & 15) * 1.5), ruler, step1(ui.phrase.row), on ? 'i c' : 'a');
    // the chords on this step's root; with a song key the fitting ones first, in the accent colour
    if (melodic) {
      g.put(0, CHORD_Y - 1, 'CHORDS', c.area === 'chords' ? 'h b' : 'd').put(8, CHORD_Y - 1, 'KEY', c.area === 'key' ? 'h b' : 'd').put(12, CHORD_Y - 1, keyName(p.key), c.area === 'key' ? 'i c' : 'h');
      g.zone(8, CHORD_Y - 1, 21, 1, 'Song key', 'data-step-key="1"');
      list.forEach(({ name, fits }, i) => {
        const x = 1 + 6 * (i % PER_ROW), y = CHORD_Y + Math.floor(i / PER_ROW);
        if (now?.name === name) g.put(x - 1, y, '▸', 'a');
        g.put(x, y, name, c.area === 'chords' && c.pick === i ? 'i c' : fits === null ? '' : fits ? 'a' : 'd');
        g.zone(x - 1, y, 6, 1, `Chord ${name}`, `data-step-chord="${i}"`);
      });
    }
    rightPanel(g, app, 'step');
    const say = about(app, S);
    info(g, app, [[say.tip, 'h']]);
    hints(g, [...say.keys, ['SHIFT+↑', 'CURVES'], ['SHIFT+↓', 'PHRASE']]);
    return g;
  },

  input(app, ev) {
    const { ui } = app, S = state(app), { c, rows, melodic, list } = S;
    if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return true; }
    const tap = ev.type === 'aUp' && ev.tap && !!c.pressed;
    if (ev.type === 'aUp') c.pressed = false;
    const [dr, dc] = MOVE[ev.dir] ?? [0, 0];
    // OPT does nothing here: a page of the map is left with SHIFT + arrows
    if (ev.type === 'b' || ev.type === 'opt') return true;
    if (ev.type === 'move') {
      const last = Math.ceil(list.length / PER_ROW) - 1;
      if (c.area === 'list') {
        const r = c.row + dr;
        if (r >= rows) c.area = 'roll';
        else if (r < 0) Object.assign(c, melodic ? { area: 'chords', pick: Math.min(list.length - 1, last * PER_ROW) } : { area: 'roll' });
        else { c.row = r; c.col = clamp(c.col + dc, 0, 3); }
      } else if (c.area === 'roll') {
        if (dc) ui.phrase.row = wrap(ui.phrase.row + dc, S.ph.length);
        if (dr < 0) Object.assign(c, { area: 'list', row: rows - 1, col: 0 });
        if (dr > 0) Object.assign(c, melodic ? { area: 'key' } : { area: 'list', row: 0, col: 0 });
      } else if (c.area === 'key') {
        if (dr > 0) Object.assign(c, { area: 'chords', pick: c.pick % PER_ROW });
        if (dr < 0) c.area = 'roll';
      } else {
        const r = Math.floor(c.pick / PER_ROW) + dr;
        if (dc) c.pick = clamp(c.pick + dc, 0, list.length - 1);
        else if (r < 0) c.area = 'key';
        else if (r > last) Object.assign(c, { area: 'list', row: 0, col: 0 });
        else c.pick = Math.min(list.length - 1, r * PER_ROW + c.pick % PER_ROW);
      }
      return true;
    }
    const act = { tap, reset: ev.type === 'del', d: STEP[ev.dir] ?? 0, dr, dc };
    if (!tap && !act.reset && ev.type !== 'edit') return ['aUp', 'erase'].includes(ev.type);
    if (c.area === 'key') { if (!tap) editKey(app, act); return true; }
    if (c.area !== 'roll') editNotes(app, S, act);
    else if (dc) ui.phrase.row = wrap(ui.phrase.row + dc, S.ph.length);
    this.hear(app);
    return true;
  },
  /** A touch on a chord: use it at once (main.js). */
  tapChord(app, i) {
    const { c } = state(app);
    Object.assign(c, { area: 'chords', pick: i });
    editNotes(app, state(app), { tap: true, d: 0, dr: 0, dc: 0 });
    this.hear(app);
  },
  /** A touch on the picture: x from 0 to 1 over the page's 16 steps. */
  tapRoll(app, x) {
    const { c, ph } = state(app);
    c.area = 'roll';
    app.ui.phrase.row = Math.min(ph.length - 1, pageOf(app.ui.phrase.row) + clamp(Math.floor(x * 16), 0, 15));
    this.hear(app);
  },
};

/** A burst in the list: 3x▼ gets softer, 3x▲ louder. */
const burstName = (x) => (x.rep ? `${x.rep}x${x.up ? '▲' : '▼'}` : '1x');
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/**
 * The notes of the phrase as bars, 12 px a step: where each starts (START moves it off the line) and how long
 * it rings; high notes above. This step's notes in the accent colour. Drums and slices: a line for each sound,
 * those that play first, the ones around this step's when there are more than fit. names: [line, text, of this step].
 */
function rollOf(S, step, lines, playing) {
  const { inst, kit, melodic } = S, h = lines * LH, all = [], names = [], top = pageOf(step), row = step - top;
  // (of a long phrase the page with this step; what rings on into it from the page before is there too)
  const { ph } = S, end = ph.length - top;
  ph.forEach((st, at) => {
    const s = at - top;
    if (st.n == null || st.n < 0 || s >= 16) return;
    for (const x of [st, ...(st.notes ?? [])]) all.push({ n: x.n, s, from: s + (st.micro ?? 0) / 96, long: kit ? 0.5 : x.len ? x.len / 16 : ringSteps(ph, at) });
  });
  for (let i = all.length - 1; i >= 0; i--) if (all[i].s < 0 && all[i].from + all[i].long <= 0) all.splice(i, 1);
  let out = rect('px-d', row * SW, 0, 2, h) + rect('px-d', (row + 1) * SW, 0, 2, h);
  for (let s = 0; s <= Math.min(16, end); s++) if (s !== row && s !== row + 1) for (let y = 0; y < h; y += s % 4 ? 12 : 4) out += rect('px-e', s * SW, y, 2, 2);
  let yOf;
  if (melodic) {
    const hi = Math.max(...all.map((x) => x.n)), lo = Math.min(...all.map((x) => x.n)), span = Math.max(7, hi - lo);
    yOf = (n) => 2 + Math.round(((hi + lo + span) / 2 - n) / span * (h - 12) / 2) * 2;
    if (all.length) {
      const line = (n) => clamp(Math.floor((yOf(n) + 3) / LH), 0, lines - 1);
      names.push([line(hi), noteName(hi), all.some((x) => x.s === row && x.n === hi)]);
      if (line(lo) !== line(hi)) names.push([line(lo), noteName(lo), all.some((x) => x.s === row && x.n === lo)]);
    }
  } else {
    // what plays here, filled up with further pads or slices to one sound a line
    const played = new Set(all.map((x) => x.n)), count = kit ? 16 : sliceCountOf(inst);
    for (let k = 0; k < count && played.size < lines; k++) played.add(60 + k);
    const sounds = [...played].sort((a, b) => a - b), mine = sounds.indexOf(ph[step].n);
    const from = clamp((mine < 0 ? 0 : mine) - (lines >> 1), 0, Math.max(0, sounds.length - lines)), shown = sounds.slice(from, from + lines);
    shown.forEach((n, i) => names.push([i, (kit ? inst.pads[n - 60]?.name ?? '-' : String(n - 59).padStart(2, '0')).slice(0, 3), all.some((x) => x.s === row && x.n === n)]));
    yOf = (n) => (shown.includes(n) ? shown.indexOf(n) * LH + 6 : null);
  }
  for (const x of all) {
    const y = yOf(x.n), x0 = clamp(Math.round(x.from * SW / 2) * 2, 0, 16 * SW - 2);
    if (y !== null) out += rect(x.s === row ? 'px-a' : 'px', x0, y, Math.max(4, Math.min(16 * SW, Math.round((x.from + x.long) * SW / 2) * 2) - x0 - 2), 6);
  }
  if (playing >= top && playing < top + 16) out += rect('px', (playing - top) * SW, h - 2, SW, 2);
  return { svg: out, names };
}

/** The line that says what the field under the cursor is, and what EDIT does with it. */
function about(app, { c, ph, st, notes, kit, now, root, list }) {
  const { project: p, ui } = app;
  if (c.area === 'roll') return { tip: notes.length ? `STEP ${stepName(ph, ui.phrase.row)}: ${notes.length === 1 ? 'ONE NOTE' : `${notes.length} NOTES`}. ←→ GOES TO OTHERS` : `NO NOTE ON STEP ${stepName(ph, ui.phrase.row)}`, keys: [['←→', 'STEP'], ['A', 'HEAR']] };
  if (c.area === 'key') return { tip: p.key?.scale ? 'KEY OF THE SONG. FITTING CHORDS COME FIRST' : 'NO KEY YET. PICK A SCALE FOR SUGGESTIONS', keys: [['A+←→', 'ROOT'], ['A+↑↓', 'SCALE']] };
  if (c.area === 'chords') {
    const { name, fits } = list[c.pick], inv = now?.name === name ? now.inv : 0;
    const spelled = voicing(name, root, inv).map(noteName).join(' ');
    return { tip: `${chordName({ name, root, inv }) || 'ONE NOTE'}: ${spelled}${fits === false && name !== 'ONE' ? ' NOT IN KEY' : ''}`,
      keys: [['A', now?.name === name ? 'HEAR' : 'USE'], ['A+←→', 'INVERT'], ['A+↑↓', 'OCTAVE']] };
  }
  const x = notes[c.row], n = ringSteps(ph, ui.phrase.row);
  if (!x) return { tip: 'EDIT ADDS A NOTE THAT PLAYS WITH THE STEP', keys: [['A', 'ADD NOTE']] };
  if (c.col === 1) return { tip: `VOLUME OF THIS NOTE ONLY: ${Math.round((x.v ?? 127) / 127 * 100)}%`, keys: [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'FULL']] };
  if (c.col === 2 && kit) return { tip: x.rep ? `HIT ${x.rep} TIMES IN THIS STEP, GETTING ${x.up ? 'LOUDER' : 'SOFTER'}` : 'ONE HIT. A BURST ROLLS INSIDE THE STEP', keys: [['A+←→', 'HITS'], ['A+↑↓', 'SOFTER, LOUDER'], ['A+B', 'ONE']] };
  if (c.col === 2) {
    return { tip: x.len ? `RINGS ${gate(x.len)} STEP${x.len === 16 ? '' : 'S'}, THEN LETS GO` : `AUTO: RINGS ${n} STEP${n === 1 ? '' : 'S'}, ${n < ph.length ? `UP TO STEP ${stepName(ph, (ui.phrase.row + n) % ph.length)}` : 'ONCE ROUND'}`,
      keys: [['A+←→', '1/16'], ['A+↑↓', '1 STEP'], ['A+B', x === st ? 'AUTO' : 'RESET']] };
  }
  if (c.col === 3) return { tip: st.micro ? `THE STEP PLAYS ${late(app, st)} MS ${st.micro > 0 ? 'AFTER' : 'BEFORE'} THE CLICK` : 'THE STEP PLAYS RIGHT ON THE CLICK', keys: [['A+←→', 'EARLY, LATE'], ['A+B', 'ON GRID']] };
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
    if (c.col === 3) st.micro = 0;
    else if (c.col === 2 && S.kit) { delete x.rep; delete x.up; }
    else if (c.col === 2) { if (x === st) delete st.len; else x.len = 16; }
    else if (c.col === 1) x.v = 127;
    else if (c.row) st.notes.splice(c.row - 1, 1);
    else if (st.notes?.length) { delete st.rep; delete st.up; Object.assign(st, st.notes.shift()); }
    else { st.n = st.v = null; delete st.len; delete st.rep; delete st.up; }
    if (!st.notes?.length) { if (notes.length > 1) single(); else delete st.notes; }
  } else if (!tap) {
    if (c.col === 0) x.n = inRange(x.n + (dc || -dr * 12));
    if (c.col === 1) x.v = clamp((x.v ?? 127) + d, 0, 127);
    if (c.col === 2 && S.kit) {
      const n = clamp((x.rep ?? 1) + dc, 1, 4), up = dr ? (dr < 0 ? 1 : 0) : x.up;
      if (n > 1) { x.rep = n; if (up) x.up = 1; else delete x.up; } else { delete x.rep; delete x.up; }
    } else if (c.col === 2) { x.len = clamp((x.len ?? 16 * ringSteps(ph, ui.phrase.row)) + d, 1, 1024); if (x === st) c.auto = null; }
    if (c.col === 3) st.micro = clamp((st.micro ?? 0) + (dc || -dr * 12), -48, 48);
  }
}
