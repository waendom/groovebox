// TOUR: fifteen speech bubbles over the app. Opens by itself on the first visit (no autosave yet) and
// from PROJECT > TOUR. One thread from start to end, along one track of a demo song that runs through the
// whole song (tourTrack): start the song, move the cursor, open its chain (the map shows where you are),
// open the phrase, write a note, raise it, undo and redo it with two and three fingers, delete it, open
// its instrument, play the piano, then recording and where to find help.
// Every bubble: first read (only the part of the screen it talks about is lit, the text types itself),
// then, if it asks for something, act (only the keys to press are lit, a pixel hand points at them,
// YOUR TURN). The action itself starts the next bubble after a short GOOD! (and a jingle); bubbles that
// only explain wait for NEXT. The bubble stays where it is as long as it covers nothing it needs and
// glides when it has to move; the light glides from one place to the next, so the eye can follow.
// Strict on purpose: while the text types nothing reaches the app; then only the one input the bubble
// asks for (app.setInputGate), once. Every such input is tested in tests/run.py. SKIP ends it.

export const TOUR_KEY = 'groovebox.tour';

const key = (k) => ({ sel: `[data-key="${k}"]`, live: true });
const arrow = (d) => ({ sel: `.dpad [data-key="${d}"]`, live: true });
/** One page deeper: SHIFT + →. */
// one page deeper: SHIFT + →; the map shows the step while you do it
const SHIFT_RIGHT = (result, page, watch) => ({
  say: '[SHIFT] + [→]', result, page, watch: [...watch, { map: true }], spots: [key('select'), arrow('right')], codes: ['ShiftLeft', 'ArrowRight'],
  allow: (ev) => ev.type === 'nav' && ev.dir === 'right', done: (app) => app.ui.screen === page,
});
/** A phone or tablet (fingers on glass): the undo and redo gestures; else Ctrl+Z and Ctrl+Y. */
const touchy = () => (navigator.maxTouchPoints ?? 0) > 0 && !!window.matchMedia?.('(pointer: coarse)').matches;
/** The step the edit bubbles work on (read fresh: an undo puts a new copy of the song in place). */
const stepOf = (app, s) => app.project.phrases[s.ed.pid]?.[s.ed.row] ?? {};

/*
 * page: the page the bubble is on. text: what it says, one thought per line (\n), [KEY]: a picture of
 *   that key; a function of { fromProject } for the last one.
 * look: what is lit while you read, each one of 'selector' | { sel, live } | { area } (song, chain, phrase,
 *   inst, screen, songcell: the cell under the cursor, steprow: the step under the cursor) | { map: true } |
 *   { mapLetter }. setup(app, s): cursors before the text.
 * act: what you do then: say (YOUR TURN), result (GOOD!), spots (the keys: live, taps go through, a hand
 *   points at them), watch (where the action shows on the screen: stays lit while you do it), codes
 *   (computer keys), allow(ev) (the one key input the app may take), done(app, s), page (where it takes
 *   you); play: PLAY; gesture: 2 = undo, 3 = redo (two or three fingers tapped twice, shown by fingertips
 *   on the screen, or Ctrl+Z / Ctrl+Y); free: play around, NEXT goes on.
 * edit: 'start' takes an empty step for the edit bubbles, 'keep' stays on it; the phrase comes back after.
 * group: a chapter; its bubbles share one place (the bubble does not move inside it).
 * last: the closing page, one button that ends the tour.
 */
export const TOUR = [
  { page: 'song', text: 'HI, THIS IS GROOVEBOX:\nA POCKET STUDIO TO TURN\nYOUR PHONE INTO A TRACKER\nWITH A SYNTH ENGINE, EFFECTS,\nFREQUENCY MODULATION\nAND MUCH MORE.' },
  { page: 'song', group: 'song', text: 'THIS IS THE SONG.\n8 TRACKS SIDE BY SIDE.\nEVERY NUMBER IS A CHAIN,\nONE PART OF ITS TRACK.', look: [{ area: 'song' }],
    act: { say: 'PRESS [PLAY]', result: 'IT PLAYS FROM THE TOP', watch: [{ area: 'song' }], spots: [key('start')], codes: ['Space'], play: true, done: (app) => app.player.playing } },
  { page: 'song', group: 'song', text: 'THE BRIGHT CELL\nIS YOUR CURSOR.\nTHE ARROWS MOVE IT.', look: [{ area: 'songcell' }],
    setup: (app, s) => { const c = navCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); app.ui.track = c.col; s.row = c.row; },
    act: { say: 'PRESS [↓]', result: 'ONE ROW DOWN', watch: [{ area: 'songcell' }], spots: [arrow('down')], codes: ['ArrowDown'],
      allow: (ev) => ev.type === 'move' && ev.dir === 'down', done: (app, s) => app.ui.song.row === s.row + 1 } },
  { page: 'song', group: 'song', text: 'UNDER THE CURSOR\nIS A CHAIN.\n[SHIFT] + [→] OPENS IT:\nONE LEVEL DEEPER.', look: [{ area: 'songcell' }],
    act: SHIFT_RIGHT('THE CHAIN IS OPEN', 'chain', [{ area: 'songcell' }]) },
  { page: 'chain', group: 'chain', text: 'THIS IS THE MAP.\nIT SHOWS WHERE YOU ARE:\nFROM S, THE SONG,\nYOU WENT TO C, THE CHAIN.\n[SHIFT] + ARROWS\nWALK THE MAP.', look: [{ map: true }] },
  { page: 'chain', group: 'chain', text: 'A CHAIN LINES UP PHRASES.\nEACH CAN BE TRANSPOSED.\n▶ SHOWS WHAT PLAYS NOW.', look: [{ area: 'chain' }],
    setup: (app) => { app.ui.chain.row = chainRow(app); app.ui.chain.col = 0; },
    act: SHIFT_RIGHT('THE PHRASE IS OPEN', 'phrase', [{ area: 'chain' }]) },
  { page: 'phrase', group: 'edit', text: 'A PHRASE IS 16 STEPS:\nNOTE, VOLUME, INSTRUMENT\nAND 3 COMMANDS.\nTHE CURSOR STANDS\nON AN EMPTY STEP.', look: [{ area: 'phrase' }], edit: 'start',
    act: { say: 'TAP [EDIT]', result: 'A NOTE IS WRITTEN', watch: [{ area: 'steprow' }], spots: [key('a')], codes: ['KeyX'],
      allow: (ev) => ev.type === 'a', done: (app, s) => stepOf(app, s).n !== null && stepOf(app, s).n !== undefined } },
  { page: 'phrase', group: 'edit', text: 'LISTEN:\nYOUR NOTE PLAYS ALONG.\n[EDIT] + ARROWS\nCHANGE IT.', look: [{ area: 'steprow' }], edit: 'keep',
    setup: (app, s) => { s.ed.n0 = stepOf(app, s).n; },
    act: { say: '[EDIT] + [↑]', result: 'ONE OCTAVE UP', watch: [{ area: 'steprow' }], spots: [key('a'), arrow('up')], codes: ['KeyX', 'ArrowUp'],
      allow: (ev) => ev.type === 'edit' && ev.dir === 'up', done: (app, s) => stepOf(app, s).n === s.ed.n0 + 12 } },
  // the fingers go anywhere on the screen; fingertips show how, the step stays lit: there the note changes
  { page: 'phrase', group: 'edit', text: 'CHANGED YOUR MIND?\nUNDO IS ALWAYS THERE.', look: [{ area: 'steprow' }], edit: 'keep',
    act: { say: () => (touchy() ? '2 FINGERS,\nTAP THE SCREEN TWICE' : '[CTRL] + [Z]'), result: 'UNDONE', watch: [{ area: 'steprow' }], spots: [], gesture: 2,
      done: (app, s) => stepOf(app, s).n === s.ed.n0 } },
  { page: 'phrase', group: 'edit', text: 'WANT IT BACK?\nREDO BRINGS IT BACK.', look: [{ area: 'steprow' }], edit: 'keep',
    act: { say: () => (touchy() ? '3 FINGERS,\nTAP THE SCREEN TWICE' : '[CTRL] + [Y]'), result: 'REDONE', watch: [{ area: 'steprow' }], spots: [], gesture: 3,
      done: (app, s) => stepOf(app, s).n === s.ed.n0 + 12 } },
  { page: 'phrase', group: 'edit', text: 'TO DELETE, PRESS\n[OPTION] + [EDIT].\nTHE GAP BETWEEN THEM\nPRESSES BOTH AT ONCE.', look: [{ area: 'steprow' }], edit: 'keep',
    // the lit part is the whole touch area of the link: the gap between the two keys, not just its small +
    act: { say: 'TAP THE GAP', result: 'DELETED', watch: [{ area: 'steprow' }], spots: [{ sel: '[data-chord] .k-hit', live: true }], codes: ['KeyZ', 'KeyX'],
      allow: (ev) => ev.type === 'del', done: (app, s) => stepOf(app, s).n === null } },
  { page: 'phrase', text: 'EVERY NOTE PLAYS\nAN INSTRUMENT.\nTHE CURSOR IS ON\nTHE FIRST NOTE.', look: [{ area: 'steprow' }],
    setup: (app) => { const ph = app.project.phrases[app.ui.phraseId] ?? []; app.ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined)); app.ui.phrase.col = 0; },
    act: SHIFT_RIGHT('ITS INSTRUMENT', 'inst', [{ area: 'steprow' }]) },
  { page: 'inst', text: 'FIVE INSTRUMENT TYPES:\nMODULAR SYNTH, SAMPLER,\nDRUM KIT, MACRYSYN\nAND FM SYNTH,\nEACH WITH MODS\nAND A TABLE.', look: [{ area: 'inst' }],
    act: { say: 'PLAY THE PIANO.\n[+] AND [-]: HALF AN OCTAVE', watch: [{ area: 'inst' }], spots: [{ sel: '[data-note]', live: true }, { sel: '[data-oct]', live: true }], free: true } },
  { page: 'inst', text: 'USE [REC] TO LIVE RECORD\nYOUR KEYS, AS WELL AS\nFILTER CHANGES.\nWITH [REH] YOU CAN\nREHEARSE ANYTIME.\n[SHIFT] + [REC] TO ACCESS\nTHE 20-SECOND AUDIO SKIP BACK.', look: ['[data-rec]', '[data-reh]', '[data-key="select"]'] },
  { page: 'inst', text: '[?] EXPLAINS EVERY PAGE\nAND HOLDS THE MANUAL.\n[MENU] SHOWS ALL PAGES.\nP ON THE MAP IS PROJECT:\nSAVE, EXPORT AS WAV,\nSTART THIS TOUR AGAIN.', look: ['[data-help]', '[data-menu]', { mapLetter: 'P' }] },
  { page: 'song', last: true, look: [{ area: 'song' }],
    text: (c) => (c.fromProject ? "NOW IT'S YOUR TURN.\nYOUR OWN SONG COMES BACK.\nHAVE FUN!" : "NOW IT'S YOUR TURN.\nTHE DEMO SONG STAYS:\nPLAY WITH IT\nAND MAKE IT YOUR OWN.") },
];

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
  // the song cell under the cursor; the phrase step under the cursor
  // (when the bubble's place is worked out, the cell below too: the cursor goes there)
  if (area === 'songcell') { const y = 3 + app.ui.song.row - (app.ui.song.top ?? 0); return [[3 + app.ui.song.col * 3, y, 4, plan ? 2 : 1]]; }
  if (area === 'steprow') return [[0, 3 + app.ui.phrase.row, 29, 1]];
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

/** A short rising jingle when a task is done (square waves, straight to the output like the metronome). */
function jingle(app) {
  const e = app.engine, ctx = e?.ctx;
  if (!ctx || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + 0.02;
  [[1047, 0, 0.07], [1319, 0.08, 0.07], [1568, 0.16, 0.07], [2093, 0.24, 0.2]].forEach(([f, dt, len]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + dt;
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09, t + 0.004);
    g.gain.setValueAtTime(0.09, t + len * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(e.clickOut ?? ctx.destination);
    o.start(t); o.stop(t + len + 0.02);
  });
}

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
      <rect class="tour-shade" mask="url(#tour-mask)"/><path class="tour-hit" fill-rule="evenodd"/></svg><div class="tour-rings"></div><div class="tour-lights"></div><div class="tour-hands"></div><div class="tour-taps" hidden></div>
    <div class="tour-bubble" aria-live="polite">
      <div class="tour-text"></div>
      <div class="tour-cap" hidden></div>
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"><span class="tour-label"></span><svg class="tour-arrow" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M0 0h10v2H8v2H6v2H4V4H2V2H0z"/></svg></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const NS = 'http://www.w3.org/2000/svg';
  const svg = el.querySelector('.tour-dim'), path = svg.querySelector('.tour-hit'), lights = el.querySelector('.tour-lights'), handsEl = el.querySelector('.tour-hands');
  const ringsEl = el.querySelector('.tour-rings'), tapsEl = el.querySelector('.tour-taps');
  const ctx = { fromProject: !!hooks.fromProject };
  const textOf = (st) => (typeof st.text === 'function' ? st.text(ctx) : st.text);
  const shade = svg.querySelector('.tour-shade'), maskAll = svg.querySelector('.tour-m-all'), maskHoles = svg.querySelector('.tour-m-holes'), soft = svg.querySelector('#tour-soft');
  const bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail'), cap = el.querySelector('.tour-cap'), textEl = el.querySelector('.tour-text');
  const nextBtn = el.querySelector('[data-tour="next"]'), label = el.querySelector('.tour-label');
  let i = 0, alive = true, raf = 0, watch = 0, timer = 0, typeT = 0, ready = 0;
  let phase = 'look'; // look: you read; act: your turn; done: GOOD!, the next bubble comes by itself
  let state = {}, editCopy = null; // what this bubble keeps (the edit bubbles share one), the phrase they change
  let typing = false, typed = false, finishTyping = () => {};
  let layout = null, prevLayout = null; // where the bubble sits (the last one: it stays there if it can)
  const act = () => TOUR[i].act;
  const sayOf = (a) => (typeof a.say === 'function' ? a.say() : a.say);

  /** The line under the text: your turn (YOUR TURN), what it did (GOOD!); it fades in when it changes. */
  const caption = (t, kind = '') => {
    const text = t ? `${kind === 'turn' ? 'YOUR TURN: ' : kind === 'done' ? 'GOOD! ' : ''}${t}` : '';
    if (cap.dataset.t === text) return;
    cap.dataset.t = text;
    cap.hidden = !t; cap.innerHTML = keyHtml(text); cap.dataset.kind = kind;
    cap.classList.remove('tour-fade'); void cap.offsetWidth; cap.classList.add('tour-fade');
    place();
  };
  /** What is lit: while you read, what the bubble talks about; from your turn on, what you press and where it shows. */
  const spotsNow = () => ((phase === 'look' || !act() ? TOUR[i].look : [...(act().watch ?? []), ...act().spots]) ?? []);
  /** The pages the bubble may show: its own and, from your turn on, where its action leads. */
  const pagesOk = () => [TOUR[i].page, ...(phase !== 'look' && act()?.page ? [act().page] : [])];
  const pageNow = () => (phase === 'done' && act()?.page) || TOUR[i].page;
  /** NEXT: faint while the text types or the action waits; open (with its nodding ▼) after ms. */
  const openNext = (ms, text) => {
    ready = performance.now() + ms;
    if (text) label.textContent = text;
    nextBtn.classList.add('is-waiting');
    clearTimeout(nextBtn.t); nextBtn.t = setTimeout(() => nextBtn.classList.remove('is-waiting'), ms);
  };
  const waitNext = (text) => { ready = Infinity; label.textContent = text; nextBtn.classList.add('is-waiting'); clearTimeout(nextBtn.t); };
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

  /**
   * One place for a chapter of bubbles (or one bubble): over what they light while you read, where their
   * actions show and the keys you press, it covers the smallest share of them (small lights weigh more),
   * never a key, a hand or the map if it can help it; where the last bubble stood if that is nearly as good,
   * else it glides; narrower if that helps, never so narrow that a line breaks; as tall as its longest text.
   */
  function layoutNow(vw, vh, members) {
    const sets = members.map((k) => {
      const st = TOUR[k], a = st.act;
      const actR = a ? lightsOf(a.spots) : [];
      return { st, a, lookR: lightsOf(st.look ?? [], true), watchR: a ? lightsOf(a.watch ?? [], true) : [], actR, hands: handsOf(actR, merge(actR), vw, vh).map((x) => x.box) };
    });
    const all = sets.flatMap((x) => [...x.lookR, ...x.watchR, ...x.actR]);
    // the narrowest bubble that keeps every line of its texts (and YOUR TURN lines) whole
    const probe = document.createElement('div');
    probe.className = 'tour-probe';
    el.appendChild(probe);
    const lineW = (t) => { probe.innerHTML = keyHtml(t); return probe.offsetWidth; };
    const minW = Math.max(0, ...sets.flatMap(({ st, a }) => [...textOf(st).split('\n'), ...(a ? sayOf(a).split('\n').map((l, k) => (k ? l : `YOUR TURN: ${l}`)) : [])]).map(lineW)) + 32;
    probe.remove();
    // measured on a hidden copy of the bubble, so the bubble itself (and its typing text) stays as it is
    const ghost = bubble.cloneNode(true);
    ghost.classList.remove('is-placed', 'tour-enter');
    Object.assign(ghost.style, { visibility: 'hidden', left: '-9999px', top: '0px', minHeight: '', transition: 'none' });
    ghost.removeAttribute('aria-live');
    el.appendChild(ghost);
    const gText = ghost.querySelector('.tour-text'), gCap = ghost.querySelector('.tour-cap');
    const setWidth = (width) => { ghost.style.width = width ? `${width}px` : ''; return ghost.offsetWidth; };
    // as tall as the tallest of them, with its longest YOUR TURN / GOOD! line
    const measure = () => Math.max(...sets.map(({ st, a }) => {
      gText.innerHTML = keyHtml(textOf(st));
      const line = a ? [`YOUR TURN: ${sayOf(a)}`, a.result ? `GOOD! ${a.result}` : ''].sort((x, y) => y.length - x.length)[0] : '';
      gCap.hidden = !line; gCap.innerHTML = keyHtml(line);
      return ghost.offsetHeight;
    }));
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
    // two or three fingertips that tap twice on the screen, where the bubble leaves room: how undo and redo go
    const g = phase === 'act' ? act()?.gesture : 0;
    tapsEl.hidden = !g || !touchy();
    if (!tapsEl.hidden) {
      if (tapsEl.childElementCount !== g) tapsEl.innerHTML = Array.from({ length: g }, (_, k) => `<i class="tour-tap" style="--k:${k}"></i>`).join('');
      const scr = document.querySelector('.window')?.getBoundingClientRect();
      const b = bubble.getBoundingClientRect(), tw0 = tapsEl.offsetWidth || g * 44 + 36, th0 = tapsEl.offsetHeight || 76;
      if (scr) {
        const free = [[scr.top, Math.min(scr.bottom, b.top)], [Math.max(scr.top, b.bottom), scr.bottom]].filter(([t0, t1]) => t1 - t0 > th0 + 16);
        const steps = holes.map((r) => [r.top, r.bottom]);
        // the middle of the largest free part of the screen, off the lit step
        const [t0, t1] = free.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] ?? [scr.top, scr.bottom];
        let y = (t0 + t1) / 2 - th0 / 2;
        for (const [s0, s1] of steps) if (y < s1 + 8 && y + th0 > s0 - 8) y = s1 + 8 + th0 < t1 ? s1 + 8 : s0 - 8 - th0;
        Object.assign(tapsEl.style, { left: `${Math.round((scr.left + scr.right) / 2 - tw0 / 2)}px`, top: `${Math.round(y)}px` });
      }
    }
    // the bubble: one place per bubble (again only when the window changes size)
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
    // the tail when the bubble sits right above or below what is lit now
    const a0 = holes[0], w = layout.w, h = layout.h;
    const cx = a0 ? (a0.left + a0.right) / 2 : 0;
    const over = a0 && cx > layout.left + 16 && cx < layout.left + w - 16;
    const side = !over ? null : Math.abs(layout.top - (a0.bottom + 16)) < 2 ? 'top' : Math.abs(layout.top + h - (a0.top - 16)) < 2 ? 'bottom' : null;
    tail.hidden = !side;
    if (side) { tail.dataset.side = side; tail.style.left = `${Math.round(clamp(cx - layout.left, 16, w - 16))}px`; }
  }
  const replace = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); }); };

  /** The text types itself letter by letter; a tap (or Enter) shows it all at once. Then done(tapped). */
  function type(text, done) {
    clearTimeout(typeT);
    const ps = pieces(text);
    textEl.innerHTML = `<span class="tour-sr">${esc(plain(text))}</span><span aria-hidden="true">${ps.map((p) => `<span class="tour-ch">${p}</span>`).join('')}</span>`;
    const chs = textEl.querySelectorAll('.tour-ch');
    typing = true; typed = false;
    bubble.classList.add('is-typing');
    finishTyping = (tapped) => {
      if (!typing) return;
      clearTimeout(typeT);
      chs.forEach((c) => c.classList.add('on'));
      typing = false; typed = true;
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

  // the app takes only the input the bubble asks for, once (a second press in a hurry does nothing); if
  // that one input did not do it, it takes it again a moment later. While you read: nothing
  let used = false;
  const rearm = (a) => setTimeout(() => { if (alive && act() === a && phase === 'act' && !a.done?.(app, state)) used = false; }, 400);
  app.setInputGate?.((ev) => {
    const a = act();
    if (phase !== 'act' || !a) return false;
    if (a.play) return ev.type === 'play' && !app.player.playing;
    if (a.free || a.gesture || !a.allow || used || !a.allow(ev, app, state)) return false;
    used = true; rearm(a);
    return true;
  });
  /** Undo (2) or redo (3), from the fingers or Ctrl+Z / Ctrl+Y, when the bubble asks for exactly that. */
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

  /** Your turn: only the keys to press are lit, a hand points at them. */
  function startAct() {
    const a = act();
    phase = 'act'; used = false;
    caption(sayOf(a), 'turn');
    clearTimeout(nextBtn.s);
    if (a.free) openNext(700, 'NEXT');
    else {
      waitNext('NEXT');
      // a way on if it cannot be done (it should not happen): after 20 seconds NEXT skips it
      nextBtn.s = setTimeout(() => { if (alive && act() === a && phase === 'act') openNext(0, 'SKIP STEP'); }, 20000);
    }
    replace();
  }
  /** Done: GOOD! with a jingle, then the next bubble by itself. */
  function finishAct() {
    const a = act();
    phase = 'done';
    clearTimeout(nextBtn.s);
    waitNext('NEXT');
    caption(a.result, 'done');
    jingle(app);
    replace();
    timer = setTimeout(() => { if (alive) advance(); }, 1100);
  }
  /** The text is there: your turn, or NEXT. */
  function onTyped(tapped) {
    if (act()) startAct();
    else openNext(tapped ? 500 : 250);
    replace();
  }

  function show(first = false) {
    const st = TOUR[i];
    clearInterval(watch); clearTimeout(timer); clearTimeout(nextBtn.s);
    if (!st.edit) restoreEdit();
    if (st.edit !== 'keep') state = {};
    phase = 'look';
    // a new chapter: a new place (the last one is where it starts from); in a chapter the place stays
    if (!(TOUR[i].group && i > 0 && TOUR[i - 1].group === TOUR[i].group && layout && !layout.solo)) { prevLayout = layout; layout = null; }
    cap.hidden = true; cap.textContent = ''; cap.dataset.t = '';
    handsEl.innerHTML = '';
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
    if (mem[0] === i) for (const k of mem.slice(1).reverse()) TOUR[k].setup?.(app, { ed: state.ed && { ...state.ed } });
    st.setup?.(app, state);
    app.dirty?.();
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    // the closing page: one button that ends the tour
    el.querySelector('[data-tour="skip"]').hidden = !!st.last;
    waitNext(st.last ? "LET'S GO" : 'NEXT');
    // the first bubble fades in; later ones stay (or glide) and only their text changes
    if (first) { bubble.classList.add('tour-enter'); setTimeout(() => bubble.classList.add('is-placed'), 400); }
    type(textOf(st), onTyped);
    let seen = '';
    watch = setInterval(() => {
      if (!alive) return;
      const ui = app.ui, a = act();
      // done? (before the page check: the action may have opened the next page)
      if (phase === 'act' && a && !a.free && a.done(app, state)) finishAct();
      // the right page: the one the bubble (or its action) is about
      if (!pagesOk().includes(ui.screen)) { goTo(app, pageNow()); app.dirty?.(); replace(); }
      // the edit bubbles work on one step: the cursor stays on it
      if (st.edit && editCopy && state.ed && (ui.phrase.row !== state.ed.row || ui.phrase.col !== 0)) { ui.phrase.row = state.ed.row; ui.phrase.col = 0; app.dirty?.(); }
      // the lights follow the page and the cursor
      const now = [ui.screen, ui.song.row, ui.song.top, ui.chain.row, ui.phrase.row, phase].join();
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
    clearInterval(watch); clearTimeout(timer); clearTimeout(typeT); clearTimeout(nextBtn.t); clearTimeout(nextBtn.s);
    cancelAnimationFrame(raf); cancelAnimationFrame(twRaf);
    app.setInputGate?.(null);
    restoreEdit();
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerup', gxUp, true);
    window.removeEventListener('pointercancel', gxUp, true);
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    if (typing) { finishTyping(true); return; } // the first tap shows the whole text
    if (performance.now() < ready) return; // the action is not done yet
    advance();
  }

  function onKey(e) {
    // undo and redo on a computer: Ctrl+Z, Ctrl+Y (or Ctrl+Shift+Z), when the bubble asks for them
    if (!typing && act()?.gesture && (e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.code === 'KeyZ' ? (e.shiftKey ? 3 : 2) : e.code === 'KeyY' ? 3 : 0;
      if (k) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) gesture(k); return; }
    }
    // the keys of the action go to the app (arrows, left Shift, X = EDIT, Z = OPTION, Space = PLAY), but
    // only on your turn; every other key stays here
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
    if (typing) { finishTyping(true); return; }
    if (t && t === was) next();
  });
  el.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('resize', place);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerup', gxUp, true);
  window.addEventListener('pointercancel', gxUp, true);
  show(true);
  return { close: () => close(true), next, step: () => i, phase: () => phase };
}
