// TOUR: fourteen speech bubbles over the app, about two minutes. Opens by itself on the first visit (no
// autosave yet) and from PROJECT > TOUR. One thread along one track of a demo song that runs through the
// whole song (tourTrack): play the song, move the cursor, open its chain and its phrase, write a note and
// raise it, undo, open its instrument and change its sound, recording, the project's tempo, help.
// Every bubble goes the same way: introduce (the text types itself, only what it talks about is lit),
// demonstrate (the app does it by itself: a hand presses the keys, the cursor moves, the page changes; the
// result holds, then it goes back), explain (one sentence why, in place of the first text), your turn
// (only the keys to press are live, a hand points at them), confirm (a quiet check). NEXT opens only after all of it; ↺ shows the
// demonstration again. SKIP ends it at any time.
// Strict on purpose: nothing reaches the app but the demonstration's own inputs and, on your turn, the one
// input the bubble asks for, once (app.setInputGate). Every such input is tested in tests/run.py.

import { setKeyDown, setNoteDown, PIANO_CODES } from './deck.js';
import { SAMPLER_PARAMS, FM_PARAMS } from '../state/schema.js';

export const TOUR_KEY = 'groovebox.tour';

const key = (k) => ({ sel: `[data-key="${k}"]`, live: true });
const arrow = (d) => ({ sel: `.dpad [data-key="${d}"]`, live: true });
const NOTES = { sel: '[data-note]', live: true };
/** A phone or tablet (fingers on glass): the undo and redo gestures; else Ctrl+Z and Ctrl+Y. */
const touchy = () => (navigator.maxTouchPoints ?? 0) > 0 && !!window.matchMedia?.('(pointer: coarse)').matches;
/** The step the edit bubbles work on (read fresh: an undo puts a new copy of the song in place). */
const stepOf = (app, s) => app.project.phrases[s.ed.pid]?.[s.ed.row] ?? {};
/** The instrument of the tour's track (the one the instrument page shows) and its CUTOFF row there. */
const instOf = (app) => app.project.instruments[app.ui.instId];
function cutoffRow(inst) {
  if (inst?.type === 'sampler') return 4 + SAMPLER_PARAMS.findIndex((d) => d.k === 'cutoff');
  if (inst?.type === 'fm') return 3 + FM_PARAMS.findIndex((d) => d.k === 'cutoff');
  return -1;
}
const edit = (dir) => ({ type: 'edit', dir });
const upDown = (ev) => ev.type === 'edit' && (ev.dir === 'up' || ev.dir === 'down');
/** Your EDIT + ↑ / ↓ on a value that the song may move by itself too (a TPO command, recorded motion): done when your press changed it. */
const yourEdit = (get) => ({
  allow: (ev, app, s) => upDown(ev) && ((s.before = get(app)), true),
  done: (app, s) => s.before !== undefined && get(app) !== s.before,
});

/** One level deeper, shown: SHIFT + → opens the page, the map moves with it; SHIFT + ← goes back. */
const DEEPER = {
  say: '[SHIFT] + [→]', more: ['[SHIFT] + [←]'], keys: [key('select'), arrow('right'), arrow('left')], watch: [{ area: 'page' }, { map: true }],
  run: async (g) => {
    await g.press(['select', 'right'], { type: 'nav', dir: 'right' });
    await g.wait(2000);
    g.say('[SHIFT] + [←]');
    await g.press(['select', 'left'], { type: 'nav', dir: 'left' });
    await g.wait(400);
  },
};
/** Your turn for one level deeper: SHIFT + →; the map shows the step while you do it. */
const SHIFT_RIGHT = (result, page, watch) => ({
  say: '[SHIFT] + [→]', result, page, watch: [...watch, { map: true }], spots: [key('select'), arrow('right')], codes: ['ShiftLeft', 'ArrowRight'],
  allow: (ev) => ev.type === 'nav' && ev.dir === 'right', done: (app) => app.ui.screen === page,
});

/*
 * page: the page the bubble starts on. text: what it says first, one thought per line (\n), [KEY]: a
 *   picture of that key; a function of { fromProject } for the last one. look: what is lit while you read,
 *   each one of 'selector' | { sel, live } | { area } (song, chain, phrase, inst, page: the page shown now,
 *   screen, songcell: the cell under the cursor, steprow: the step under the cursor, instrow: the
 *   instrument row under the cursor, tempo) | { map: true }. setup(app, s): cursors before the text (again
 *   before a replay).
 * demo: what the app shows by itself: say (WATCH line), more (later WATCH lines, for the bubble's size),
 *   keys (lit while it runs), watch (where it shows: lit), run(g, app, s) (g.press(keys, event),
 *   g.note(), g.tap(selector, fn), g.fingers(2 | 3), g.wait(ms), g.say(text), g.revert(): the song back
 *   as before the demonstration).
 * why: the one sentence after it (in place of text). whyLook: what is lit while it types (else what your turn lights).
 * act: your turn: say (YOUR TURN), result (the check), spots (the keys: live, a hand points at them),
 *   watch (where it shows: stays lit), codes (computer keys), allow(ev) (the one key input the app may
 *   take), done(app, s), page (where it takes you), on (the page it happens on, if the demonstration
 *   ended elsewhere); play: PLAY; gesture: 2 = undo (two fingers tapped twice, or Ctrl+Z).
 * edit: 'start' takes an empty step for the edit bubbles, 'keep' stays on it; the phrase comes back after.
 * group: a chapter; its bubbles share one place (the bubble does not move inside it).
 * last: the closing page, one button that ends the tour.
 */
export const TOUR = [
  { page: 'song', text: 'HI! THIS IS GROOVEBOX,\nA POCKET MUSIC STUDIO.\nIN 2 MINUTES YOU PLAY\nAND CHANGE A SONG.\nSKIP ANYTIME:\n[?] HELPS ON ANY PAGE.' },
  { page: 'song', group: 'song', text: 'THIS IS A SONG:\n8 TRACKS PLAYING\nSIDE BY SIDE.', look: [{ area: 'song' }],
    act: { say: 'PRESS [PLAY]', result: 'IT PLAYS', watch: [{ area: 'song' }], spots: [key('start')], codes: ['Space'], play: true, done: (app) => app.player.playing } },
  { page: 'song', group: 'song', text: 'THE BRIGHT CELL\nIS YOUR CURSOR.', look: [{ area: 'songcell' }],
    setup: (app, s) => { const c = navCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); app.ui.track = c.col; s.row = c.row; },
    demo: { say: '[↓] AND [↑]', keys: [arrow('down'), arrow('up')], watch: [{ area: 'songcell' }],
      run: async (g) => {
        await g.press(['down'], { type: 'move', dir: 'down' }); await g.wait(300);
        await g.press(['down'], { type: 'move', dir: 'down' }); await g.wait(1400);
        await g.press(['up'], { type: 'move', dir: 'up' }); await g.wait(200);
        await g.press(['up'], { type: 'move', dir: 'up' }); await g.wait(300);
      } },
    why: 'THE ARROWS MOVE IT.\nWHAT YOU DO HAPPENS\nWHERE IT STANDS.',
    act: { say: 'PRESS [↓]', result: 'ONE ROW DOWN', watch: [{ area: 'songcell' }], spots: [arrow('down')], codes: ['ArrowDown'],
      allow: (ev) => ev.type === 'move' && ev.dir === 'down', done: (app, s) => app.ui.song.row === s.row + 1 } },
  { page: 'song', group: 'song', text: 'THE CURSOR STANDS ON\nA CHAIN: ONE PART\nOF THIS TRACK.', look: [{ area: 'songcell' }],
    demo: DEEPER, why: '[SHIFT] + ARROWS\nMOVE BETWEEN LEVELS.\nTHE MAP SHOWS WHERE.',
    act: SHIFT_RIGHT('THE CHAIN IS OPEN', 'chain', [{ area: 'songcell' }]) },
  { page: 'chain', text: 'A CHAIN PLAYS\nPHRASES IN A ROW.\nTSP TRANSPOSES THEM:\nHIGHER OR LOWER.', look: [{ area: 'chain' }],
    setup: (app) => { app.ui.chain.row = chainRow(app); app.ui.chain.col = 0; },
    demo: DEEPER, why: 'A PHRASE HOLDS\nTHE NOTES.',
    act: SHIFT_RIGHT('THE PHRASE IS OPEN', 'phrase', [{ area: 'chain' }]) },
  { page: 'phrase', group: 'edit', edit: 'start', text: 'A PHRASE: 16 STEPS,\nTOP TO BOTTOM.\nTHE CURSOR IS ON\nAN EMPTY STEP.', look: [{ area: 'phrase' }],
    demo: { say: '[EDIT]', keys: [key('a')], watch: [{ area: 'steprow' }],
      run: async (g) => { await g.press(['a'], { type: 'a' }); await g.wait(2000); await g.revert(); await g.wait(300); } },
    why: '[EDIT] WRITES A NOTE.\nIT PLAYS ALONG.',
    act: { say: 'TAP [EDIT]', result: 'A NOTE', watch: [{ area: 'steprow' }], spots: [key('a')], codes: ['KeyX'],
      allow: (ev) => ev.type === 'a', done: (app, s) => stepOf(app, s).n !== null && stepOf(app, s).n !== undefined } },
  { page: 'phrase', group: 'edit', edit: 'keep', text: 'LISTEN TO YOUR NOTE.\nNOW MAKE IT HIGHER.', look: [{ area: 'steprow' }],
    setup: (app, s) => { s.ed.n0 = stepOf(app, s).n; },
    demo: { say: '[EDIT] + [↑]', keys: [key('a'), arrow('up')], watch: [{ area: 'steprow' }],
      run: async (g) => { await g.press(['a', 'up'], edit('up')); await g.wait(2000); await g.revert(); await g.wait(300); } },
    why: 'WITH [EDIT] HELD,\n[↑] [↓]: OCTAVES,\n[←] [→]: HALF STEPS.',
    act: { say: '[EDIT] + [↑]', result: 'ONE OCTAVE UP', watch: [{ area: 'steprow' }], spots: [key('a'), arrow('up')], codes: ['KeyX', 'ArrowUp'],
      allow: (ev) => ev.type === 'edit' && ev.dir === 'up', done: (app, s) => stepOf(app, s).n === s.ed.n0 + 12 } },
  // the fingers go anywhere on the screen; fingertips show how, the step stays lit: there the note changes
  { page: 'phrase', group: 'edit', edit: 'keep', text: 'CHANGED YOUR MIND?\nUNDO IS ALWAYS THERE.', look: [{ area: 'steprow' }],
    demo: { say: () => (touchy() ? '2 FINGERS' : '[CTRL] + [Z]'), more: () => [touchy() ? '3 FINGERS' : '[CTRL] + [Y]'], keys: [], watch: [{ area: 'steprow' }],
      run: async (g) => { await g.fingers(2); await g.wait(1500); g.say(touchy() ? '3 FINGERS' : '[CTRL] + [Y]'); await g.fingers(3); await g.wait(900); } },
    why: () => (touchy() ? '2 FINGERS UNDO,\n3 FINGERS REDO,\nON EVERY PAGE.' : '[CTRL] + [Z] UNDOES,\n[CTRL] + [Y] REDOES,\nON EVERY PAGE.'),
    act: { say: () => (touchy() ? '2 FINGERS,\nTAP THE SCREEN TWICE' : '[CTRL] + [Z]'), result: 'UNDONE', watch: [{ area: 'steprow' }], spots: [], gesture: 2,
      done: (app, s) => stepOf(app, s).n === s.ed.n0 } },
  { page: 'phrase', text: 'EVERY NOTE PLAYS\nAN INSTRUMENT.', look: [{ area: 'steprow' }],
    setup: (app) => { const ph = app.project.phrases[app.ui.phraseId] ?? []; app.ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined)); app.ui.phrase.col = 0; },
    demo: DEEPER, why: 'ITS PAGE SHAPES\nHOW IT SOUNDS.',
    act: SHIFT_RIGHT('ITS INSTRUMENT', 'inst', [{ area: 'steprow' }]) },
  { page: 'inst', text: 'THE PIANO PLAYS IT.\nCUTOFF MAKES IT\nDARKER OR BRIGHTER.', look: [{ area: 'instrow' }, '[data-note]'],
    // the cursor on CUTOFF; the sound comes back when the tour ends
    setup: (app, s) => {
      const id = app.ui.instId, inst = instOf(app), row = cutoffRow(inst);
      if (row >= 0) app.ui.inst.row = row;
      s.cut0 = inst?.p?.cutoff;
      s.remember('cutoff', () => { const x = app.project.instruments[id]; if (x?.p && s.cut0 !== undefined) { x.p.cutoff = s.cut0; app.engine.paramChanged?.(id); } });
    },
    demo: { say: '[EDIT] + [↓]', keys: ['[data-note]', key('a'), arrow('down')], watch: [{ area: 'instrow' }],
      run: async (g) => {
        await g.note(); await g.wait(250);
        await g.press(['a', 'down'], edit('down')); await g.press(['a', 'down'], edit('down')); await g.wait(150);
        await g.note(); await g.wait(1300); await g.revert(); await g.wait(300);
      } },
    why: 'CHANGE IT WHILE THE\nSONG PLAYS: YOU HEAR\nTHE SONG CHANGE TOO.',
    act: { say: 'PLAY, THEN\n[EDIT] + [↓] OR [↑]', result: 'A NEW SOUND', watch: [{ area: 'instrow' }], spots: [NOTES, key('a'), arrow('down'), arrow('up')],
      codes: [...PIANO_CODES, 'KeyX', 'ArrowDown', 'ArrowUp'], ...yourEdit((app) => instOf(app)?.p?.cutoff) } },
  { page: 'inst', text: '[REC] RECORDS WHAT\nYOU PLAY INTO THE\nSONG AS IT PLAYS.', look: ['[data-rec]'],
    setup: (app, s) => { s.remember('rec', () => { if (app.ui.rec) app.toggleRec(); }); },
    demo: { say: '[REC]', keys: ['[data-rec]'], watch: [],
      run: async (g, app) => { await g.tap('[data-rec]', () => app.toggleRec()); await g.wait(1800); await g.tap('[data-rec]', () => app.toggleRec()); await g.wait(300); } },
    why: '[REH] IS REHEARSAL:\nYOU PLAY, NOTHING\nIS RECORDED.', whyLook: ['[data-rec]', '[data-reh]'] },
  { page: 'song', text: 'ABOVE THE SONG\nIS THE PROJECT.', look: [{ map: true }],
    // the tempo comes back when the tour ends
    setup: (app, s) => { app.ui.project.row = 1; s.bpm0 ??= app.project.bpm; s.remember('bpm', () => { app.project.bpm = s.bpm0; app.engine.retime?.(); }); },
    demo: { say: '[SHIFT] + [↑]', more: ['[EDIT] + [↑]', '[EDIT] + [↓]'], keys: [key('select'), arrow('up'), key('a'), arrow('down')], watch: [{ area: 'page' }, { map: true }],
      run: async (g) => {
        await g.press(['select', 'up'], { type: 'nav', dir: 'up' }); await g.wait(800);
        g.say('[EDIT] + [↑]'); await g.press(['a', 'up'], edit('up')); await g.wait(1800);
        g.say('[EDIT] + [↓]'); await g.press(['a', 'down'], edit('down')); await g.wait(400);
      } },
    why: 'SWING ADDS A SHUFFLE,\nQUANTIZE TIDIES WHAT\nYOU RECORD. NEW, LOAD\nAND EXPORT ARE BELOW.\nYOUR SONG AUTOSAVES.', whyLook: [{ area: 'page' }],
    act: { on: 'project', say: '[EDIT] + [↑]', result: 'A NEW TEMPO', watch: [{ area: 'tempo' }], spots: [key('a'), arrow('up'), arrow('down')], codes: ['KeyX', 'ArrowUp', 'ArrowDown'],
      ...yourEdit((app) => app.project.bpm) } },
  { page: 'project', text: 'STUCK? [?] EXPLAINS\nTHE PAGE YOU ARE ON.', look: ['[data-help]'],
    setup: (app, s) => { s.remember('help', () => { app.ui.menu.open = false; }); },
    demo: { say: '[?]', keys: ['[data-help]'], watch: [{ area: 'screen' }],
      run: async (g) => { await g.tap('[data-help]', helpTap); await g.wait(2600); await g.tap('[data-help]', helpTap); await g.wait(300); } },
    why: '[MENU] SHOWS ALL PAGES.', whyLook: ['[data-help]', '[data-menu]'] },
  { page: 'song', last: true, look: [{ area: 'song' }],
    text: (c) => `A SONG PLAYS CHAINS,\nA CHAIN PLAYS PHRASES,\nA PHRASE PLAYS NOTES\nON INSTRUMENTS.\n${c.fromProject ? "NOW IT'S YOUR TURN.\nYOUR SONG COMES BACK." : "NOW IT'S YOUR TURN:\nMAKE THIS SONG YOURS."}` },
];
/** The ? button as a tap (it opens the page's help, and closes it again). */
function helpTap() { document.querySelector('[data-help]')?.dispatchEvent(new PointerEvent('pointerup', { button: 0, pointerType: 'mouse' })); }

/** Whether the tour was finished or skipped in this browser. */
export function tourSeen() {
  try { return localStorage.getItem(TOUR_KEY) === 'done'; } catch { return false; }
}

/* ---------- pages ---------- */
/**
 * The track the tour goes down: not drums, the same chain in every row of the song, and that chain one
 * phrase throughout, so the playhead is in view on SONG, CHAIN and PHRASE (each demo song has one). -1: none.
 */
export function tourTrack(p) {
  const last = p.song.reduce((m, row, r) => (row.some((v) => v !== null) ? r : m), -1);
  for (const t of [4, 5, 6, 3, 7, 2, 1, 0]) {
    const rows = p.song.slice(0, last + 1).map((r) => r[t]);
    if (last < 0 || rows.some((v) => v === null) || new Set(rows).size !== 1) continue;
    const phs = new Set((p.chains[rows[0]] ?? []).map((r) => r.p).filter((v) => v !== null));
    if (phs.size !== 1) continue;
    const st = p.phrases[[...phs][0]]?.find((x) => x.i !== null);
    if (st && p.instruments[st.i] && p.instruments[st.i].type !== 'kit') return t;
  }
  return -1;
}
/** The instrument the tour changes: the one on the tour's track (null: none). */
export function tourInstrument(p) {
  const t = tourTrack(p);
  if (t < 0) return null;
  const ph = (p.chains[p.song[0][t]] ?? []).find((r) => r.p !== null)?.p;
  const st = p.phrases[ph]?.find((x) => x.i !== null);
  return st ? p.instruments[st.i] ?? null : null;
}
/** Whether the tour can change that instrument's sound (it has a CUTOFF row). */
export const tourCanShape = (inst) => cutoffRow(inst) >= 0;
/** The chain row to stand on: the one playing now on this track, else the first with a phrase. */
function chainRow(app) {
  const rows = app.project.chains[app.ui.chainId] ?? [];
  const now = app.ui.play?.crows?.[app.ui.track];
  return now !== undefined && now !== null && rows[now]?.p !== null && rows[now]?.p !== undefined ? now : Math.max(0, rows.findIndex((r) => r.p !== null));
}
/** A song cell to open: on the tour's track if there is one, else the first row with at least half the tracks, a melodic track first. */
export function songCell(p) {
  const tt = tourTrack(p);
  if (tt >= 0) return { row: 0, col: tt };
  const rows = p.song.map((r, i) => [i, r.filter((c) => c !== null).length]).filter(([, n]) => n);
  const row = (rows.find(([, n]) => n >= 4) ?? rows[0] ?? [0])[0];
  const col = [5, 4, 3, 6, 7, 0, 1, 2].find((c) => p.song[row]?.[c] !== null && p.song[row]?.[c] !== undefined) ?? 0;
  return { row, col };
}

/** A song cell with a chain and another chain right below it (for ↓, then SHIFT + → into that chain). */
export function navCell(p) {
  const tt = tourTrack(p);
  if (tt >= 0) return { row: 0, col: tt };
  const has = (r, c) => p.song[r]?.[c] !== null && p.song[r]?.[c] !== undefined;
  for (let r = 0; r < p.song.length - 1; r++) for (const c of [5, 4, 3, 6, 7, 0, 1, 2]) if (has(r, c) && has(r + 1, c)) return { row: r, col: c };
  return { ...songCell(p), row: Math.max(0, songCell(p).row - 1) };
}

/** Show a page the way the keys get there (each page from the one before it, with its cursor context). */
function goTo(app, id) {
  const { ui, project: p } = app;
  ui.menu.open = false;
  if (ui.screen === id) return; // already there (perhaps by your own keys): keep what you opened
  if (id === 'song') { if (ui.screen !== 'song') app.goView('song'); return; }
  if (id === 'project') { app.goView('project'); return; }
  if (id === 'chain') {
    if (ui.screen !== 'song') app.go('song');
    const { row, col } = songCell(p);
    ui.song.row = row; ui.song.col = col;
    app.goView('chain');
    return;
  }
  if (id === 'phrase') {
    if (ui.screen !== 'chain') goTo(app, 'chain');
    ui.chain.row = chainRow(app);
    app.goView('phrase');
    return;
  }
  if (id === 'inst') {
    if (ui.screen !== 'phrase') goTo(app, 'phrase');
    const ph = p.phrases[ui.phraseId] ?? [];
    ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined));
    ui.phrase.col = 0;
    app.goView('inst');
  }
}

/* ---------- where things are ---------- */
const COLS = 42;
/** Screen cells [x, y, w, h] as a rectangle on the page. */
function cellRect([x, y, w, h]) {
  const scr = document.querySelector('#screen'), lines = scr?.querySelectorAll('.ln');
  if (!lines?.[y] || !lines[y + h - 1]) return null;
  const s = scr.getBoundingClientRect(), cw = s.width / COLS;
  return { left: s.left + x * cw, right: s.left + (x + w) * cw, top: lines[y].getBoundingClientRect().top, bottom: lines[y + h - 1].getBoundingClientRect().bottom };
}
/** The parts of the screen a bubble can talk about (the page's own columns, without the right panel). */
function areaCells(app, area, plan = false) {
  if (area === 'chain') return [[0, 0, 11, 19]];
  if (area === 'song' || area === 'phrase' || area === 'inst') return [[0, 0, 29, 19]];
  // where the tasks change the screen: the page's title and the rows around the cursor
  if (area === 'navrows') { const y = 3 + app.ui.song.row - (app.ui.song.top ?? 0); return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
  if (area === 'editrows') { const y = 3 + app.ui.phrase.row; return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
  // the page shown now (a demonstration changes it)
  if (area === 'page') return app.ui.screen === 'chain' ? [[0, 0, 11, 19]] : [[0, 0, 29, 19]];
  // the song cell under the cursor; the phrase step under the cursor
  // (when the bubble's place is worked out, the cells below too: the cursor goes there)
  if (area === 'songcell') { const y = 3 + app.ui.song.row - (app.ui.song.top ?? 0); return [[3 + app.ui.song.col * 3, y, 4, plan ? 3 : 1]]; }
  if (area === 'steprow') return [[0, 3 + app.ui.phrase.row, 29, 1]];
  // the instrument row under the cursor (sound settings start lower on a sampler); TEMPO on PROJECT
  if (area === 'instrow') {
    const c = app.ui.inst, smp = app.project.instruments[app.ui.instId]?.type === 'sampler';
    return [[0, (smp ? 8 + c.row - 4 : 5 + c.row - 3) - (c.top ?? 0), 29, 1]];
  }
  if (area === 'tempo') return [[0, 2 - (app.ui.project.top ?? 0), 29, 1]];
  return [];
}
/** The drawn part of elements: keys of the deck without their larger, invisible touch areas (.k-hit). */
function visible(els) {
  return [...els].flatMap((el) => (el.matches('g') ? [...el.querySelectorAll('rect, path, polygon, text')].filter((x) => !x.closest('.k-hit') && !x.matches('.k-hit')) : [el]));
}
function rectOfEls(els) {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const el of visible(els)) {
    const x = el.getBoundingClientRect();
    if (!x.width && !x.height) continue;
    l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom);
  }
  return l === Infinity ? null : { left: l, top: t, right: r, bottom: b };
}
/** Every spot of a bubble as rectangles: { left, top, right, bottom, live }. */
function spotRects(app, spots, plan = false) {
  const out = [];
  for (const s0 of spots ?? []) {
    const s = typeof s0 === 'string' ? { sel: s0 } : s0;
    if (s.sel) { const r = rectOfEls(document.querySelectorAll(s.sel)); if (r) out.push({ ...r, live: !!s.live }); }
    else if (s.map) { const r = rectOfEls(document.querySelectorAll('#screen .s-m')); if (r) out.push({ ...r, live: false, keep: true }); }
    else if (s.mapLetter) {
      // the letter on the map (P: the topmost one, PROJECT above SONG)
      const el = [...document.querySelectorAll('#screen .s-m')].filter((x) => x.textContent === s.mapLetter).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
      const r = el && rectOfEls([el]); if (r) out.push({ ...r, live: false });
    }
    else if (s.area === 'screen') { const r = rectOfEls([document.querySelector('.window')].filter(Boolean)); if (r) out.push({ ...r, live: false }); }
    else if (s.area) for (const c of areaCells(app, s.area, plan)) { const r = cellRect(c); if (r) out.push({ ...r, live: false }); }
  }
  return out;
}
const PAD = 4;
const grow = (r) => ({ ...r, left: r.left - PAD, top: r.top - PAD, right: r.right + PAD, bottom: r.bottom + PAD });
const meets = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** Overlapping lights become one (the darkening has one hole per light). */
function merge(rs) {
  const out = rs.map((r) => ({ ...r }));
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length; j++) {
      if (!meets(out[i], out[j])) continue;
      const a = out[i], b = out[j];
      out[i] = { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) };
      out.splice(j, 1);
      again = true;
      break;
    }
  }
  return out;
}
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- the overlay ---------- */
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MENU_ICON = '<svg viewBox="0 0 16 14" width="12" height="10" aria-hidden="true"><rect y="0" width="16" height="2"/><rect y="6" width="16" height="2"/><rect y="12" width="16" height="2"/></svg>';
/** The arrows as on the D-pad: a pixel triangle (rows of 9, 7, 5, 3, 1), turned for each direction. */
const tri = (dir) => {
  const rows = [0, 1, 2, 3, 4].map((k) => [k, 9 - 2 * k]);
  const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  const shape = { down: rows.map(([k, n]) => r(k, k, n, 1)), up: rows.map(([k, n]) => r(k, 4 - k, n, 1)), right: rows.map(([k, n]) => r(k, k, 1, n)), left: rows.map(([k, n]) => r(4 - k, k, 1, n)) }[dir];
  const [w, h] = dir === 'up' || dir === 'down' ? [9, 5] : [5, 9];
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" aria-hidden="true">${shape.join('')}</svg>`;
};
const ICONS = { MENU: MENU_ICON, '↑': tri('up'), '↓': tri('down'), '←': tri('left'), '→': tri('right') };
const ICON_NAMES = { MENU: 'MENU', '↑': 'UP', '↓': 'DOWN', '←': 'LEFT', '→': 'RIGHT' };
/** A text in pieces: one per letter, and one per key ([SHIFT] becomes a picture of the key). */
function pieces(text) {
  const out = [];
  for (const part of text.split(/(\[[^\]]+\])/)) {
    const k = part.match(/^\[(.+)\]$/);
    if (k) out.push(ICONS[k[1]] ? `<span class="tour-key" role="img" aria-label="${ICON_NAMES[k[1]]}">${ICONS[k[1]]}</span>` : `<span class="tour-key">${esc(k[1])}</span>`);
    else for (const ch of part) out.push(ch === '\n' ? '<br>' : esc(ch));
  }
  return out;
}
const keyHtml = (text) => pieces(text).join('');
const plain = (text) => text.replace(/[[\]]/g, '').replace(/\n/g, ' ');
/** Typing speed: a letter every 30 ms, a pause after a sentence. */
const CHAR_MS = 30;
const pauseAfter = (p) => (p === '.' || p === ':' ? 240 : p === ',' ? 110 : 0);
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* the hand that points at the key to press: pixel art, o outline, w glove; drawn for four directions */
const HAND = [
  '....oooo........',
  '...owwwwooooooo.',
  '..owwwwwwwwwwwwo',
  '..owwwwwwwwwwwwo',
  '.owwwwwwooooooo.',
  'owwwwwwwwo......',
  'owwwwwwwoo......',
  'owwwwwwwwo......',
  'owwwwwwwoo......',
  '.owwwwwwwo......',
  '..oooooooo......',
];
const HS = 3; // screen pixels per hand pixel
const at = (x, y) => HAND[y]?.[x] ?? '.';
const HANDS = {
  // tip: where the finger ends, in hand pixels; bob: the way it nods towards the key
  right: { w: 16, h: 11, get: (x, y) => at(x, y), tip: [16, 3], bob: [4, 0] },
  left: { w: 16, h: 11, get: (x, y) => at(15 - x, y), tip: [0, 3], bob: [-4, 0] },
  down: { w: 11, h: 16, get: (x, y) => at(y, 10 - x), tip: [8, 16], bob: [0, 4] },
  up: { w: 11, h: 16, get: (x, y) => at(15 - y, x), tip: [3, 0], bob: [0, -4] },
};
for (const v of Object.values(HANDS)) {
  let r = '';
  for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w;) {
    const c = v.get(x, y);
    let n = 1;
    while (x + n < v.w && v.get(x + n, y) === c) n++;
    if (c !== '.') r += `<rect x="${x}" y="${y}" width="${n}" height="1" class="h-${c}"/>`;
    x += n;
  }
  v.svg = `<svg viewBox="0 0 ${v.w} ${v.h}" width="${v.w * HS}" height="${v.h * HS}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
const GAP = 6; // between the finger and the key's light
/** Where a hand for this light goes, facing it: from the left first, like a menu cursor. */
function handFor(r, others, vw, vh) {
  const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
  const tipAt = { right: [r.left - GAP, cy], down: [cx, r.top - GAP], left: [r.right + GAP, cy], up: [cx, r.bottom + GAP] };
  let best = null;
  Object.entries(tipAt).forEach(([dir, [tx, ty]], k) => {
    const v = HANDS[dir], left = tx - v.tip[0] * HS, top = ty - v.tip[1] * HS;
    const box = { left, top, right: left + v.w * HS, bottom: top + v.h * HS };
    if (box.left < 2 || box.top < 2 || box.right > vw - 2 || box.bottom > vh - 2) return;
    const cost = others.reduce((sum, o) => sum + overlap(box, o), 0) + k; // what it would cover, then the order
    if (!best || cost < best.cost) best = { dir, box, cost };
  });
  return best;
}

/** A quiet two-note chime when a task is done (soft sines, straight to the output like the metronome). */
function chime(app) {
  const e = app.engine, ctx = e?.ctx;
  if (!ctx || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + 0.02;
  [[1319, 0, 0.14], [1760, 0.1, 0.26]].forEach(([f, dt, len]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + dt;
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(e.clickOut ?? ctx.destination);
    o.start(t); o.stop(t + len + 0.02);
  });
}
/** Pixel pictures from rows of text (x: a pixel). */
const pix = (rows) => {
  const w = rows[0].length, h = rows.length;
  const r = rows.flatMap((row, y) => [...row].map((c, x) => (c === 'x' ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : ''))).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
};
const CHECK = pix(['.......x', '......xx', 'x....xx.', 'xx..xx..', '.xxxx...', '..xx....']);
const REPLAY = pix(['..xxxx.x', '.x....xx', 'x....xxx', 'x.......', 'x......x', '.x....x.', '..xxxx..']);

const DIRS = ['up', 'down', 'left', 'right'];
const keySel = (k) => (DIRS.includes(k) ? `.dpad [data-key="${k}"]` : `[data-key="${k}"]`);
const ABORT = Symbol('tour demo stopped');

/** Start the tour. hooks.end(skipped): called once it closes (the app puts back what the tour changed). */
export function startTour(app, hooks = {}) {
  document.querySelector('.tour')?.remove();
  const el = document.createElement('div');
  el.className = 'tour';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Tour of the app');
  // the darkening: a shade with soft, rounded holes (a mask of blurred rounded rectangles) and, apart
  // from it, an invisible path with sharp holes that takes the taps outside the lights
  el.innerHTML = `<svg class="tour-dim" aria-hidden="true"><defs><filter id="tour-soft" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="6"/></filter>
      <mask id="tour-mask" maskUnits="userSpaceOnUse"><rect class="tour-m-all" fill="white"/><g class="tour-m-holes" fill="black" filter="url(#tour-soft)"></g></mask></defs>
      <rect class="tour-shade" mask="url(#tour-mask)"/><path class="tour-hit" fill-rule="evenodd"/></svg><div class="tour-rings"></div><div class="tour-lights"></div><div class="tour-hands"></div><div class="tour-ghosts"></div><div class="tour-taps" hidden></div>
    <div class="tour-bubble" aria-live="polite">
      <div class="tour-text"></div>
      <div class="tour-cap" hidden></div>
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn tour-btn--icon" data-tour="replay" aria-label="Show it again" hidden>${REPLAY}</button><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"><span class="tour-label"></span><svg class="tour-arrow" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M0 0h10v2H8v2H6v2H4V4H2V2H0z"/></svg></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = el.querySelector('.tour-dim'), path = svg.querySelector('.tour-hit'), lights = el.querySelector('.tour-lights'), handsEl = el.querySelector('.tour-hands');
  const ringsEl = el.querySelector('.tour-rings'), tapsEl = el.querySelector('.tour-taps'), ghostsEl = el.querySelector('.tour-ghosts');
  const ctx = { fromProject: !!hooks.fromProject };
  const val = (x) => (typeof x === 'function' ? x(ctx) : x);
  const textOf = (st) => val(st.text) ?? '';
  const whyOf = (st) => val(st.why) ?? '';
  const sayOf = (x) => val(x?.say) ?? '';
  const shade = svg.querySelector('.tour-shade'), maskAll = svg.querySelector('.tour-m-all'), maskHoles = svg.querySelector('.tour-m-holes'), soft = svg.querySelector('#tour-soft');
  const bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail'), cap = el.querySelector('.tour-cap');
  const textEl = el.querySelector('.tour-text');
  const nextBtn = el.querySelector('[data-tour="next"]'), label = el.querySelector('.tour-label'), replayBtn = el.querySelector('[data-tour="replay"]');
  let i = 0, alive = true, raf = 0, watch = 0, typeT = 0, ready = 0;
  // look: you read; demo: the app shows it; why: the sentence after it; act: your turn; done: the check;
  // read: nothing to do, NEXT is open
  let phase = 'look', whyDone = false;
  let editCopy = null; // the phrase the edit bubbles change
  const restores = new Map(); // what the tour changed in the song, put back when it ends
  const newState = (ed) => ({ remember: (k, fn) => { if (!restores.has(k)) restores.set(k, fn); }, ...(ed ? { ed } : {}) });
  let state = newState();
  let typing = false, finishTyping = () => {};
  let layout = null, prevLayout = null; // where the bubble sits (the last one: it stays there if it can)
  const act = () => TOUR[i].act;

  /** The line under the text: WATCH (the demonstration), YOUR TURN, the quiet check; it fades in when it changes. */
  const caption = (t, kind = '') => {
    const text = t ? `${kind === 'turn' ? 'YOUR TURN: ' : kind === 'watch' ? 'WATCH: ' : ''}${t}` : '';
    const sig = `${kind}|${text}`;
    if (cap.dataset.t === sig) return;
    cap.dataset.t = sig;
    cap.hidden = !t; cap.innerHTML = (kind === 'done' && t ? `<span class="tour-check">${CHECK}</span>` : '') + keyHtml(text); cap.dataset.kind = kind;
    cap.classList.remove('tour-fade'); void cap.offsetWidth; cap.classList.add('tour-fade');
    place();
  };
  /** What your turn lights: where the action shows and the keys to press (without a task: what it talks about). */
  const turnLights = () => (act() ? [...(act().watch ?? []), ...act().spots] : TOUR[i].look ?? []);
  /** What is lit now: while you read, what the bubble talks about; while the app shows it, its keys and where it shows. */
  const spotsNow = () => {
    const st = TOUR[i];
    if (phase === 'look') return st.look ?? [];
    if (phase === 'demo') return [...(st.demo.keys ?? []), ...(st.demo.watch ?? [])];
    if (phase === 'why' || phase === 'read') return st.whyLook ?? turnLights();
    return turnLights();
  };
  /** The pages the bubble may show: its own while you read; then where your turn is and where it leads. */
  const turnPage = () => act()?.on ?? TOUR[i].page;
  const pagesOk = () => (phase === 'look' ? [TOUR[i].page] : [turnPage(), ...(act()?.page ? [act().page] : [])]);
  const pageNow = () => (phase === 'look' ? TOUR[i].page : phase === 'done' && act()?.page ? act().page : turnPage());
  /** NEXT: faint until the bubble is through (text, demonstration, your turn); open, with its nodding ▼, after ms. */
  const openNext = (ms, text) => {
    ready = performance.now() + ms;
    if (text) label.textContent = text;
    nextBtn.classList.add('is-waiting');
    clearTimeout(nextBtn.t); nextBtn.t = setTimeout(() => nextBtn.classList.remove('is-waiting'), ms);
  };
  const waitNext = (text) => { ready = Infinity; if (text) label.textContent = text; nextBtn.classList.add('is-waiting'); clearTimeout(nextBtn.t); };
  /** A hand points at the keys to press while it is your turn (PLAY: until the song plays). */
  const pointing = () => phase === 'act' && (!act().play || !app.player.playing);

  /** The hands for the live lights of one set of lights (from the left first, clear of the others). */
  const handsOf = (raw, holes, vw, vh) => {
    const hands = [];
    for (const r of raw.filter((x) => x.live)) {
      const h = handFor(r, [...holes, ...hands.map((x) => x.box)], vw, vh);
      if (h) hands.push(h);
    }
    return hands;
  };
  const lightsOf = (spots, plan = false) => spotRects(app, spots, plan).map((r) => ({ ...grow(r), live: r.live, keep: r.keep }));

  /** The bubbles that share one place with this one: its chapter (consecutive bubbles of the same group). */
  const chapter = (k) => {
    const g = TOUR[k].group;
    if (!g) return [k];
    let a0 = k, a1 = k;
    while (a0 > 0 && TOUR[a0 - 1].group === g) a0--;
    while (a1 < TOUR.length - 1 && TOUR[a1 + 1].group === g) a1++;
    return Array.from({ length: a1 - a0 + 1 }, (_, j) => a0 + j);
  };
  /** The texts of a bubble, each with the lines that can stand under it: WATCH with the first text, YOUR TURN and the check with the sentence after it. */
  const pagesOf = (st) => {
    const watch = st.demo ? [sayOf(st.demo), ...(val(st.demo.more) ?? [])].map((t) => `WATCH: ${t}`) : [];
    const turn = st.act ? [`YOUR TURN: ${sayOf(st.act)}`, st.act.result ? `✓ ${st.act.result}` : ''].filter(Boolean) : [];
    return whyOf(st) ? [[textOf(st), watch], [whyOf(st), turn]] : [[textOf(st), [...watch, ...turn]]];
  };

  /**
   * One place for a chapter of bubbles (or one bubble): over what they light (while you read, while the
   * app shows it, on your turn), it covers the smallest share of them (small lights weigh more), never a
   * key, a hand or the map if it can help it; where the last bubble stood if that is nearly as good, else
   * it glides; narrower if that helps, never so narrow that a line breaks; as tall as its longest text.
   */
  function layoutNow(vw, vh, members) {
    const sets = members.map((k) => {
      const st = TOUR[k], a = st.act, d = st.demo;
      const actR = a ? lightsOf(a.spots) : [];
      return { st, lookR: lightsOf(st.look ?? [], true), watchR: a ? lightsOf(a.watch ?? [], true) : [], actR,
        demoK: d ? lightsOf(d.keys ?? []).map((r) => ({ ...r, keep: true })) : [], demoW: d ? lightsOf(d.watch ?? [], true) : [],
        whyR: st.whyLook ? lightsOf(st.whyLook, true) : [], hands: handsOf(actR, merge(actR), vw, vh).map((x) => x.box) };
    });
    // (the same light in several phases counts once; a key to keep stays one to keep)
    const byRect = new Map();
    for (const r of sets.flatMap((x) => [...x.lookR, ...x.watchR, ...x.actR, ...x.demoK, ...x.demoW, ...x.whyR])) {
      const k = [r.left, r.top, r.right, r.bottom].map(Math.round).join();
      const was = byRect.get(k);
      byRect.set(k, was ? { ...was, live: was.live || r.live, keep: was.keep || r.keep } : r);
    }
    const all = [...byRect.values()];
    // the narrowest bubble that keeps every line of its texts (and the lines under them) whole
    const probe = document.createElement('div');
    probe.className = 'tour-probe';
    el.appendChild(probe);
    const lineW = (t) => { probe.innerHTML = keyHtml(t); return probe.offsetWidth; };
    const lines = sets.flatMap(({ st }) => pagesOf(st).flatMap(([t, caps]) => [...t.split('\n'), ...caps.flatMap((c) => c.split('\n'))]));
    const minW = Math.max(0, ...lines.map(lineW)) + 32;
    probe.remove();
    // measured on a hidden copy of the bubble, so the bubble itself (and its typing text) stays as it is
    const ghost = bubble.cloneNode(true);
    ghost.classList.remove('is-placed', 'tour-enter');
    Object.assign(ghost.style, { visibility: 'hidden', left: '-9999px', top: '0px', minHeight: '', transition: 'none' });
    ghost.removeAttribute('aria-live');
    ghost.querySelector('[data-tour="replay"]').hidden = false;
    el.appendChild(ghost);
    const gText = ghost.querySelector('.tour-text'), gCap = ghost.querySelector('.tour-cap');
    const setWidth = (width) => { ghost.style.width = width ? `${width}px` : ''; return ghost.offsetWidth; };
    // as tall as the tallest of them: each of its texts with its tallest line under it
    const measure = () => Math.max(...sets.flatMap(({ st }) => pagesOf(st).map(([t, caps]) => {
      gText.innerHTML = keyHtml(t);
      let h = 0;
      for (const line of caps.length ? caps : ['']) { gCap.hidden = !line; gCap.innerHTML = keyHtml(line); h = Math.max(h, ghost.offsetHeight); }
      return h;
    })));
    const holes = merge(all);
    const hands = sets.flatMap((x) => x.hands);
    const keep = [...all.filter((r) => r.live || r.keep), ...hands, ...lightsOf([{ map: true }])];
    // the bubble after the chapter counts a little too: a place that suits both need not move afterwards
    const nx = TOUR[members[members.length - 1] + 1];
    const nxR = nx ? [...lightsOf(nx.look ?? []), ...(nx.act ? lightsOf(nx.act.spots) : [])] : [];
    const nxKeep = nx?.act ? [...nxR.filter((r) => r.live), ...handsOf(lightsOf(nx.act.spots), merge(lightsOf(nx.act.spots)), vw, vh).map((x) => x.box)] : [];
    const first = sets.find((x) => x.lookR.length || x.actR.length);
    const anchor = first ? holes.find((r) => meets(r, first.lookR[0] ?? first.actR[0])) ?? holes[0] : null;
    const area = (r) => Math.max(1, (r.right - r.left) * (r.bottom - r.top));
    const tries = [];
    if (prevLayout && anchor && (!prevLayout.width || prevLayout.width >= minW)) {
      const w = setWidth(prevLayout.width), h = measure();
      tries.push({ width: prevLayout.width ?? null, w, h, left: prevLayout.left, top: clamp(prevLayout.top, 8, Math.max(8, vh - h - 8)), stay: 1 });
    }
    for (const width of [null, 300, 270, 230]) {
      if (width && width < minW) continue;
      const w = setWidth(width), h = measure();
      if (!anchor) { tries.push({ width, w, h, left: Math.round((vw - w) / 2), top: Math.round((vh - h) / 2), stay: 0 }); break; }
      const cx = (anchor.left + anchor.right) / 2;
      const lefts = [clamp(Math.round(cx - w / 2), 8, Math.max(8, vw - w - 8)), 8, Math.max(8, vw - w - 8)];
      const tops = [anchor.bottom + 16, anchor.top - h - 16, ...[...holes, ...hands].flatMap((r) => [r.bottom + 16, r.top - h - 16]), vh - h - 8, 8]
        .map((t) => clamp(t, 8, Math.max(8, vh - h - 8)));
      for (const left of lefts) for (const top of tops) tries.push({ width, w, h, left, top, stay: 0 });
    }
    // a small light (a cell, a step, a key) weighs more than a part of a large one (the whole song)
    const weight = (r) => (area(r) < 12000 ? 5 : 1);
    // (each light on its own, not merged: a cell inside the lit song keeps its own weight)
    const ownOf = (box) => all.reduce((sum, r) => sum + weight(r) * overlap(box, r) / area(r), 0) + keep.reduce((sum, r) => sum + 10 * overlap(box, r) / area(r), 0);
    let best = null, stay = null;
    for (const t of tries) {
      const box = { left: t.left, top: t.top, right: t.left + t.w, bottom: t.top + t.h };
      const own = ownOf(box);
      if (t.stay) { stay = { ...t, own }; continue; }
      const cost = own + 0.3 * nxR.reduce((sum, r) => sum + overlap(box, r) / area(r), 0) + 0.5 * nxKeep.reduce((sum, r) => sum + overlap(box, r) / area(r), 0)
        + (t.width ? 0.05 : 0);
      const dist = anchor ? Math.min(Math.abs(t.top - anchor.bottom), Math.abs(t.top + t.h - anchor.top)) + Math.abs(t.left + t.w / 2 - (anchor.left + anchor.right) / 2) / 4 : 0;
      if (!best || cost < best.cost - 0.01 || (Math.abs(cost - best.cost) <= 0.01 && dist < best.dist)) best = { ...t, cost, own, dist };
    }
    // where the last bubble was, unless it covers a key, a hand, the map or clearly more of these
    // lights than the best new place: the eye stays, the move comes later, if at all
    if (stay && stay.own < 1 && stay.own <= (best?.own ?? 0) + 0.35) best = stay;
    ghost.remove();
    return { left: best.left, top: best.top, h: best.h, width: best.width, w: best.w, own: best.own };
  }

  /* the lights glide from where they were to where they go (the eye follows them) */
  let shown = [], goalKey = null, tw = null, twRaf = 0;
  const rk = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round).join();
  const mid = (r) => { const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return { left: x, top: y, right: x, bottom: y }; };
  const lerp = (a, b, k) => ({ left: a.left + (b.left - a.left) * k, top: a.top + (b.top - a.top) * k, right: a.right + (b.right - a.right) * k, bottom: a.bottom + (b.bottom - a.bottom) * k });
  function drawLights(rects) {
    while (maskHoles.children.length < rects.length) { const m = document.createElementNS(NS, 'rect'); m.setAttribute('rx', 12); maskHoles.appendChild(m); }
    while (maskHoles.children.length > rects.length) maskHoles.lastChild.remove();
    while (ringsEl.children.length < rects.length) { const d = document.createElement('div'); d.className = 'tour-ring'; ringsEl.appendChild(d); }
    while (ringsEl.children.length > rects.length) ringsEl.lastChild.remove();
    rects.forEach((r, j) => {
      const m = maskHoles.children[j];
      m.setAttribute('x', r.left - 3); m.setAttribute('y', r.top - 3); m.setAttribute('width', Math.max(0, r.right - r.left + 6)); m.setAttribute('height', Math.max(0, r.bottom - r.top + 6));
      Object.assign(ringsEl.children[j].style, { left: `${r.left}px`, top: `${r.top}px`, width: `${Math.max(0, r.right - r.left)}px`, height: `${Math.max(0, r.bottom - r.top)}px` });
    });
  }
  function setLights(target) {
    const key = target.map(rk).join('|');
    if (key === goalKey) return;
    goalKey = key;
    const near = (t) => {
      if (!shown.length) return mid(t);
      const c = mid(t);
      return shown.reduce((b, r) => { const m = mid(r), d = Math.hypot(m.left - c.left, m.top - c.top); return !b || d < b.d ? { r, d } : b; }, null).r;
    };
    // nothing to light any more: the lights close to their middles
    tw = target.length ? { from: target.map(near), to: target, end: target } : { from: shown, to: shown.map(mid), end: [] };
    tw.t0 = performance.now(); tw.dur = calm() ? 0 : 480;
    cancelAnimationFrame(twRaf); twRaf = requestAnimationFrame(stepLights);
  }
  function stepLights(now) {
    if (!alive || !tw) return;
    const k = tw.dur ? Math.min(1, Math.max(0, (now - tw.t0) / tw.dur)) : 1;
    const e = k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
    shown = tw.to.map((r, j) => lerp(tw.from[j], r, e));
    if (k >= 1) { shown = tw.end; tw = null; }
    drawLights(shown);
    if (tw) twRaf = requestAnimationFrame(stepLights);
  }

  /** Two or three fingertips that tap twice: on your turn of undo (again and again), in its demonstration (once). */
  let tapsOnce = 0;
  function placeTaps(holes) {
    const g = tapsOnce || (phase === 'act' ? act()?.gesture ?? 0 : 0);
    tapsEl.hidden = !g || !touchy();
    tapsEl.classList.toggle('is-once', !!tapsOnce);
    if (tapsEl.hidden) return;
    if (tapsEl.childElementCount !== g) tapsEl.innerHTML = Array.from({ length: g }, (_, k) => `<i class="tour-tap" style="--k:${k}"></i>`).join('');
    const scr = document.querySelector('.window')?.getBoundingClientRect();
    const b = bubble.getBoundingClientRect(), tw0 = tapsEl.offsetWidth || g * 44 + 36, th0 = tapsEl.offsetHeight || 76;
    if (!scr) return;
    const free = [[scr.top, Math.min(scr.bottom, b.top)], [Math.max(scr.top, b.bottom), scr.bottom]].filter(([t0, t1]) => t1 - t0 > th0 + 16);
    // the middle of the largest free part of the screen, off the lit step
    const [t0, t1] = free.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] ?? [scr.top, scr.bottom];
    let y = (t0 + t1) / 2 - th0 / 2;
    for (const r of holes) if (y < r.bottom + 8 && y + th0 > r.top - 8) y = r.bottom + 8 + th0 < t1 ? r.bottom + 8 : r.top - 8 - th0;
    Object.assign(tapsEl.style, { left: `${Math.round((scr.left + scr.right) / 2 - tw0 / 2)}px`, top: `${Math.round(y)}px` });
  }

  function place() {
    if (!alive) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const raw = lightsOf(spotsNow());
    const holes = merge(raw);
    for (const x of [svg]) { x.setAttribute('width', vw); x.setAttribute('height', vh); x.setAttribute('viewBox', `0 0 ${vw} ${vh}`); }
    for (const x of [shade, maskAll]) { x.setAttribute('width', vw); x.setAttribute('height', vh); }
    soft.setAttribute('x', 0); soft.setAttribute('y', 0); soft.setAttribute('width', vw); soft.setAttribute('height', vh);
    setLights(holes);
    // taps: the invisible path takes them outside the lights; lights that are not live (or not yet) keep theirs
    path.setAttribute('d', `M0 0H${vw}V${vh}H0Z` + holes.map((r) => `M${r.left} ${r.top}V${r.bottom}H${r.right}V${r.top}Z`).join(''));
    const html = raw.filter((r) => !r.live || phase !== 'act').map((r) => `<div class="tour-block" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('');
    if (lights.innerHTML !== html) lights.innerHTML = html;
    // the hands for the keys to press, while it is your turn
    const hands = handsOf(raw, holes, vw, vh);
    const hhtml = pointing() ? hands.map(({ dir, box }) => `<div class="tour-hand" style="left:${Math.round(box.left)}px;top:${Math.round(box.top)}px;--bx:${HANDS[dir].bob[0]}px;--by:${HANDS[dir].bob[1]}px">${HANDS[dir].svg}</div>`).join('') : '';
    if (handsEl.innerHTML !== hhtml) handsEl.innerHTML = hhtml;
    // the bubble: one place per chapter (again only when the window changes size); a chapter that has
    // no good place together gets one per bubble
    const members = chapter(i);
    const key = `${members.length > 1 && !layout?.solo ? members[0] : i}|${vw}|${vh}`;
    if (layout?.key !== key) {
      const l = members.length > 1 ? layoutNow(vw, vh, members) : null;
      layout = l && l.own < 1 ? { key: `${members[0]}|${vw}|${vh}`, ...l } : { key: `${i}|${vw}|${vh}`, solo: members.length > 1, ...layoutNow(vw, vh, [i]) };
    }
    bubble.style.width = layout.width ? `${layout.width}px` : '';
    bubble.style.minHeight = `${layout.h}px`;
    bubble.style.left = `${layout.left}px`;
    bubble.style.top = `${Math.round(layout.top)}px`;
    placeTaps(holes);
    // the tail when the bubble sits right above or below what is lit now
    const a0 = holes[0], w = layout.w, h = layout.h;
    const cx = a0 ? (a0.left + a0.right) / 2 : 0;
    const over = a0 && cx > layout.left + 16 && cx < layout.left + w - 16;
    const side = !over ? null : Math.abs(layout.top - (a0.bottom + 16)) < 2 ? 'top' : Math.abs(layout.top + h - (a0.top - 16)) < 2 ? 'bottom' : null;
    tail.hidden = !side;
    if (side) { tail.dataset.side = side; tail.style.left = `${Math.round(clamp(cx - layout.left, 16, w - 16))}px`; }
  }
  const replace = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); }); };

  /** A text types itself, letter by letter; a tap (or Enter) shows it all. Then done(tapped). */
  function type(text, target, done) {
    clearTimeout(typeT);
    const ps = pieces(text);
    target.innerHTML = `<span class="tour-sr">${esc(plain(text))}</span><span aria-hidden="true">${ps.map((p) => `<span class="tour-ch">${p}</span>`).join('')}</span>`;
    const chs = target.querySelectorAll('.tour-ch');
    typing = true;
    bubble.classList.add('is-typing');
    finishTyping = (tapped) => {
      if (!typing) return;
      clearTimeout(typeT);
      chs.forEach((c) => c.classList.add('on'));
      typing = false;
      bubble.classList.remove('is-typing');
      done(tapped);
    };
    if (calm()) { finishTyping(false); return; }
    let k = 0;
    const tick = () => {
      if (!alive || !typing) return;
      if (k >= chs.length) { finishTyping(false); return; }
      chs[k].classList.add('on');
      typeT = setTimeout(tick, CHAR_MS + pauseAfter(ps[k++]));
    };
    typeT = setTimeout(tick, 350); // once the bubble is in place
  }

  /** The phrase the edit bubbles write into, as it was: put back after the last of them. */
  function restoreEdit() {
    if (!editCopy) return;
    const { pid, copy, last, cur } = editCopy;
    const ph = app.project.phrases[pid];
    if (ph) JSON.parse(copy).forEach((st, k) => { ph[k] = st; });
    Object.assign(app.ui.last, JSON.parse(last));
    Object.assign(app.ui.phrase, cur);
    editCopy = null;
  }

  // the app takes the demonstration's own inputs and, on your turn, only the input the bubble asks for,
  // once (a second press in a hurry does nothing); if that one input did not do it, it takes it again a
  // moment later. Otherwise: nothing
  let used = false, ghostEv = false;
  const rearm = (a) => setTimeout(() => { if (alive && act() === a && phase === 'act' && !a.done?.(app, state)) used = false; }, 400);
  app.setInputGate?.((ev) => {
    if (ghostEv) return true;
    const a = act();
    if (phase !== 'act' || !a) return false;
    if (a.play) return ev.type === 'play' && !app.player.playing;
    if (a.gesture || !a.allow || used || !a.allow(ev, app, state)) return false;
    used = true; rearm(a);
    return true;
  });
  /** Undo (2) or redo (3), from the fingers or Ctrl+Z / Ctrl+Y, when your turn asks for exactly that. */
  function gesture(k) {
    const a = act();
    if (phase !== 'act' || a?.gesture !== k || used) return;
    used = true; rearm(a);
    if (k === 2) app.undo(); else app.redo();
    app.dirty?.();
  }
  // two or three fingers, tapped twice quickly, anywhere on the tour (as on the screen of the app)
  const GX = { together: 150, hold: 350, gap: 400 };
  const gx = { down: new Map(), start: 0, n: 0, failed: false, taps: 0, kind: 0, lastEnd: -1e9 };
  const gxDown = (e) => {
    if (e.pointerType !== 'touch') return;
    const now = e.timeStamp;
    if (!gx.down.size) { if (now - gx.lastEnd > GX.gap) gx.taps = 0; gx.start = now; gx.n = 1; gx.failed = false; }
    else if (now - gx.start <= GX.together && gx.n < 3) gx.n++;
    else gx.failed = true;
    gx.down.set(e.pointerId, now);
  };
  const gxUp = (e) => {
    if (!gx.down.delete(e.pointerId) || gx.down.size) return;
    const now = e.timeStamp;
    if (gx.n >= 2 && !gx.failed && now - gx.start <= GX.hold) {
      if (gx.taps && gx.kind !== gx.n) gx.taps = 0;
      gx.kind = gx.n; gx.taps++; gx.lastEnd = now;
      if (gx.taps === 2) { gx.taps = 0; gesture(gx.kind); }
    } else gx.taps = 0;
  };

  /* ---------- the demonstration: the app does it by itself, a hand on each key it presses ---------- */
  let demoId = 0, mark = null;
  const ghostHands = new Set(), ghostKeys = new Set(), ghostNotes = new Set();
  /** A hand on its way to a key: facing it, clear of the bubble and of the other hands. */
  function ghostHand(sel) {
    const r0 = rectOfEls(document.querySelectorAll(sel));
    if (!r0) return null;
    const b = bubble.getBoundingClientRect();
    const h = handFor(grow(r0), [{ left: b.left, top: b.top, right: b.right, bottom: b.bottom }, ...[...ghostHands].map((x) => x.box)], window.innerWidth, window.innerHeight);
    if (!h) return null;
    const d = document.createElement('div');
    d.className = 'tour-ghost';
    d.style.cssText = `left:${Math.round(h.box.left)}px;top:${Math.round(h.box.top)}px;--bx:${HANDS[h.dir].bob[0]}px;--by:${HANDS[h.dir].bob[1]}px`;
    d.innerHTML = HANDS[h.dir].svg;
    d.box = h.box;
    ghostsEl.appendChild(d); ghostHands.add(d);
    return d;
  }
  const dropHand = (d) => { if (!d) return; ghostHands.delete(d); d.classList.add('is-gone'); setTimeout(() => d.remove(), 220); };
  /** Everything the demonstration holds lets go (it ended, or the tour moved on in the middle of it). */
  function releaseGhosts() {
    for (const k of ghostKeys) setKeyDown(document, k, false);
    for (const n of ghostNotes) { setNoteDown(document, n, false); app.pianoUp(n); }
    ghostKeys.clear(); ghostNotes.clear();
    for (const d of ghostHands) d.remove();
    ghostHands.clear();
    if (tapsOnce) { tapsOnce = 0; place(); }
  }
  const ghostInput = (ev) => { ghostEv = true; try { app.input(ev); } finally { ghostEv = false; } };
  function runDemo() {
    const d = TOUR[i].demo, id = ++demoId;
    phase = 'demo';
    replayBtn.hidden = true;
    clearTimeout(nextBtn.s);
    waitNext();
    caption(sayOf(d), 'watch');
    replace();
    const live = () => { if (!alive || id !== demoId) throw ABORT; };
    const wait = (ms) => new Promise((res, rej) => setTimeout(() => (alive && id === demoId ? res() : rej(ABORT)), ms));
    const g = {
      wait,
      say: (t) => { live(); caption(t, 'watch'); },
      /** Keys pressed one after the other (SHIFT first), the input when the last goes down, all let go together. */
      press: async (keys, ev, hold = 380) => {
        live();
        const hs = keys.map((k) => ghostHand(keySel(k)));
        await wait(280);
        for (const [j, k] of keys.entries()) {
          if (j) await wait(160);
          setKeyDown(document, k, true); ghostKeys.add(k); hs[j]?.classList.add('is-down');
        }
        ghostInput(ev);
        await wait(hold);
        for (const [j, k] of keys.entries()) { setKeyDown(document, k, false); ghostKeys.delete(k); hs[j]?.classList.remove('is-down'); }
        await wait(180);
        hs.forEach(dropHand);
      },
      /** A C on the piano, held for half a second. */
      note: async () => {
        live();
        const els = [...document.querySelectorAll('[data-note]')];
        const k = els.find((x) => Number(x.dataset.note) % 12 === 0) ?? els[0];
        if (!k) return;
        const n = Number(k.dataset.note), h = ghostHand(`[data-note="${n}"]`);
        await wait(280);
        h?.classList.add('is-down'); setNoteDown(document, n, true); ghostNotes.add(n); app.pianoDown(n);
        await wait(520);
        h?.classList.remove('is-down'); setNoteDown(document, n, false); ghostNotes.delete(n); app.pianoUp(n);
        await wait(180);
        dropHand(h);
      },
      /** A tap on a button that is not a key of the deck (REC, ?). */
      tap: async (sel, fn) => {
        live();
        const h = ghostHand(sel);
        await wait(300);
        h?.classList.add('is-down'); fn(); app.dirty?.();
        await wait(320);
        h?.classList.remove('is-down');
        await wait(180);
        dropHand(h);
      },
      /** Two fingers tapped twice: undo; three: redo (fingertips on the screen; on a computer the WATCH line has the keys). */
      fingers: async (k) => {
        live();
        tapsOnce = touchy() ? k : 0; place();
        await wait(740);
        if (k === 2) app.undo(); else app.redo();
        app.dirty?.();
        await wait(900);
        tapsOnce = 0; place();
      },
      /** The song as before the demonstration (its edits taken back, without a trace in undo). */
      revert: async () => {
        live();
        app.undoBack(mark);
        app.engine?.retime?.();
        app.dirty?.();
      },
    };
    (async () => {
      try {
        mark = app.undoMark();
        await wait(450); // the lights glide there first
        await d.run(g, app, state);
      } catch (e) {
        releaseGhosts();
        if (e === ABORT) return;
        console.error(e); // a demonstration that fails must not stop the tour
      }
      releaseGhosts();
      if (alive && id === demoId) afterDemo(false);
    })();
  }

  /** The sentence after the demonstration, in place of the first text (once), then your turn. */
  function afterDemo(tapped) {
    const why = whyOf(TOUR[i]);
    if (why && !whyDone) {
      phase = 'why';
      caption('');
      replace();
      type(why, textEl, (t) => { whyDone = true; startTurn(t); });
      return;
    }
    startTurn(tapped);
  }
  /** Your turn: only the keys to press are live, a hand points at them. Nothing to do: NEXT opens. */
  function startTurn(tapped) {
    const a = act(), st = TOUR[i];
    replayBtn.hidden = !st.demo;
    clearTimeout(nextBtn.s);
    if (a) {
      phase = 'act'; used = false;
      if (a.done(app, state)) { finishAct(); return; } // the song plays already
      caption(sayOf(a), 'turn');
      waitNext('NEXT');
      // a way on if it cannot be done (it should not happen): after 20 seconds NEXT skips it
      nextBtn.s = setTimeout(() => { if (alive && act() === a && phase === 'act') openNext(0, 'SKIP STEP'); }, 20000);
    } else {
      phase = 'read';
      if (!st.demo) caption('');
      openNext(tapped ? 500 : 250);
    }
    replace();
  }
  /** Done: a quiet check and a soft chime; NEXT opens (no moving on by itself). */
  function finishAct() {
    phase = 'done';
    clearTimeout(nextBtn.s);
    replayBtn.hidden = true;
    caption(act().result, 'done');
    chime(app);
    openNext(450, 'NEXT');
    replace();
  }
  /** ↺: the demonstration again, from where it started (before your turn is done). */
  function replay() {
    const st = TOUR[i];
    if (!alive || !st.demo || (phase !== 'act' && phase !== 'read')) return;
    if (app.ui.screen !== st.page) goTo(app, st.page);
    st.setup?.(app, state);
    app.dirty?.();
    runDemo();
  }

  function show(first = false) {
    const st = TOUR[i];
    clearInterval(watch); clearTimeout(nextBtn.s);
    demoId++; releaseGhosts();
    if (!st.edit) restoreEdit();
    if (st.edit !== 'keep') state = newState();
    phase = 'look'; whyDone = false;
    // a new chapter: a new place (the last one is where it starts from); in a chapter the place stays
    if (!(TOUR[i].group && i > 0 && TOUR[i - 1].group === TOUR[i].group && layout && !layout.solo)) { prevLayout = layout; layout = null; }
    cap.hidden = true; cap.textContent = ''; cap.dataset.t = '';
    handsEl.innerHTML = '';
    replayBtn.hidden = true;
    // the page this bubble is about, before anything is measured
    goTo(app, st.page);
    if (st.edit === 'start') {
      // an empty step of this phrase for the edit bubbles; the phrase comes back as it was
      const pid = app.ui.phraseId, ph = app.project.phrases[pid];
      let row = ph.findIndex((x) => x.n === null && x.i === null && x.v === null && !x.fx.some(Boolean));
      if (row < 0) row = 15;
      editCopy = { pid, copy: JSON.stringify(ph), last: JSON.stringify(app.ui.last), cur: { ...app.ui.phrase } };
      app.ui.phrase.row = row; app.ui.phrase.col = 0;
      state.ed = { pid, row };
    }
    // a chapter starts: the cursors of its later bubbles first (their place is worked out for all of
    // them), then this bubble's own
    const mem = chapter(i);
    if (mem[0] === i) for (const k of mem.slice(1).reverse()) TOUR[k].setup?.(app, newState(state.ed && { ...state.ed }));
    st.setup?.(app, state);
    app.dirty?.();
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    // the closing page: one button that ends the tour
    el.querySelector('[data-tour="skip"]').hidden = !!st.last;
    waitNext(st.last ? "LET'S GO" : 'NEXT');
    // the first bubble fades in; later ones stay (or glide) and only their text changes
    if (first) { bubble.classList.add('tour-enter'); setTimeout(() => bubble.classList.add('is-placed'), 400); }
    type(textOf(st), textEl, (tapped) => (st.demo ? runDemo() : afterDemo(tapped)));
    let seen = '';
    watch = setInterval(() => {
      if (!alive) return;
      const ui = app.ui, a = act();
      // done? (before the page check: the action may have opened the next page)
      if (phase === 'act' && a && a.done(app, state)) finishAct();
      // the right page: the one the bubble (or your turn) is about; a demonstration goes where it goes
      if (phase !== 'demo' && !pagesOk().includes(ui.screen)) { goTo(app, pageNow()); app.dirty?.(); replace(); }
      // the edit bubbles work on one step: the cursor stays on it
      if (st.edit && editCopy && state.ed && (ui.phrase.row !== state.ed.row || ui.phrase.col !== 0)) { ui.phrase.row = state.ed.row; ui.phrase.col = 0; app.dirty?.(); }
      // the lights follow the page and the cursors
      const now = [ui.screen, ui.song.row, ui.song.top, ui.chain.row, ui.phrase.row, ui.inst.row, ui.inst.top, ui.project.row, ui.menu.open, phase].join();
      if (now !== seen) { seen = now; replace(); }
    }, 250);
    replace();
  }

  function advance() {
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    demoId++;
    clearInterval(watch); clearTimeout(typeT); clearTimeout(nextBtn.t); clearTimeout(nextBtn.s);
    cancelAnimationFrame(raf); cancelAnimationFrame(twRaf);
    releaseGhosts();
    app.setInputGate?.(null);
    restoreEdit();
    for (const fn of restores.values()) { try { fn(); } catch (e) { console.error(e); } }
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerup', gxUp, true);
    window.removeEventListener('pointercancel', gxUp, true);
    app.ui.menu.open = false;
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    if (typing) { finishTyping(true); return; } // the first tap shows the whole text
    if (performance.now() < ready) return; // the bubble is not through yet
    advance();
  }

  function onKey(e) {
    // undo and redo on a computer: Ctrl+Z, Ctrl+Y (or Ctrl+Shift+Z), when your turn asks for them
    if (!typing && act()?.gesture && (e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.code === 'KeyZ' ? (e.shiftKey ? 3 : 2) : e.code === 'KeyY' ? 3 : 0;
      if (k) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) gesture(k); return; }
    }
    // the keys of your turn go to the app (arrows, left Shift, X = EDIT, Space = PLAY, the piano keys),
    // but only then; every other key stays here
    if (phase === 'act' && !e.ctrlKey && !e.metaKey && (act()?.codes ?? []).includes(e.code)) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) next(); }
    else e.preventDefault();
  }

  // on release of the tap, like the menu: a quick second tap has no click on phones (no double-tap zoom).
  // While the text types, a tap anywhere shows it all
  let downOn = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); gxDown(e); downOn = e.target.closest('[data-tour]') ?? el; });
  el.addEventListener('pointerup', (e) => {
    if (!downOn) return;
    const t = e.target.closest('[data-tour]');
    const was = downOn;
    downOn = null;
    if (t && t === was && t.dataset.tour === 'skip') { close(true); return; }
    if (t && t === was && t.dataset.tour === 'replay') { replay(); return; }
    if (typing) { finishTyping(true); return; }
    if (t && t === was) next();
  });
  el.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('resize', place);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerup', gxUp, true);
  window.addEventListener('pointercancel', gxUp, true);
  show(true);
  return { close: () => close(true), next, replay, step: () => i, phase: () => phase };
}
