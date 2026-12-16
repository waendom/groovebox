// TOUR: twelve speech bubbles over the app. Opens by itself on the first visit (no autosave yet) and
// from PROJECT > TOUR. Its thread: one demo song, from the whole song down to a single sound. You start
// the song, learn the map and the cursor, then go one level deeper at a time yourself (SHIFT + → into
// the chain, the phrase, the instrument), write and delete a note, play the piano, and end with
// recording and where to find help.
// Told like the tutorials of old console games: the text types itself letter by letter (a tap shows it
// all), keys appear as small pictures of the key ([SHIFT]), and when it is your turn a pixel hand points
// at the very key to press; a task done says GOOD! with a short jingle and waits for NEXT.
// Strict on purpose: while the text types nothing reaches the app; then a task frees only the keys it
// needs, and the app takes only the one input the task asks for (app.setInputGate), once. Every such
// input is tested in tests/run.py. Before and while each bubble the tour checks the page. SKIP ends it.
import { setKeyDown } from './deck.js';

export const TOUR_KEY = 'groovebox.tour';

const key = (k) => ({ sel: `[data-key="${k}"]`, live: true });
const arrow = (d) => ({ sel: `.dpad [data-key="${d}"]`, live: true });
// one page deeper: SHIFT + →, the map (where you are) stays in view
const DEEPER = (say, result, page, spots, setup) => ({
  say, result, page, spots: [...spots, { map: true }, key('select'), arrow('right')], codes: ['ShiftLeft', 'ArrowRight'], setup,
  allow: (ev) => ev.type === 'nav' && ev.dir === 'right', done: (app) => app.ui.screen === page,
});

/*
 * page: the page the bubble starts on. text: what it says ([KEY]: a picture of that key). spots: what stays bright, each one of
 *   'selector' (all it finds, framed as one) | { sel, live } (live: taps go through to the app, and a
 *   hand points at it once it is your turn) |
 *   { area } (a part of the screen: song, chain, phrase, inst; navrows / editrows: the title and the
 *   rows around the cursor) | { map: true } (the mini-map) | { mapLetter } (one letter of it).
 * tasks: one after the other. say: what to do; result: what happened; spots and codes (computer keys);
 *   allow(ev): the one key input the app may take; setup; done(app, state); page: where it takes you.
 * play: PLAY may start the song, and taps itself 3 seconds after the text.
 */
export const TOUR = [
  { page: 'song', text: 'HI, THIS IS GROOVEBOX: A POCKET STUDIO TO TURN YOUR PHONE INTO A TRACKER WITH A SYNTH ENGINE, EFFECTS, FREQUENCY MODULATION AND MUCH MORE.' },
  { page: 'song', text: 'SONG IS THE ARRANGEMENT: 8 TRACKS SIDE BY SIDE, EACH ROW ONE PART. EVERY NUMBER IS A CHAIN. PRESS [PLAY] TO START THE SONG.', spots: [{ area: 'song' }, key('start')], codes: ['Space'], play: true },
  { page: 'song', text: 'THIS IS YOUR MAP, IT HIGHLIGHTS YOUR CURRENT PAGE. USE [SHIFT] + ARROWS TO MOVE ON THE MAP.', spots: [{ map: true }] },
  { page: 'song', text: 'ARROWS MOVE THE CURSOR. HOLD [SHIFT] AND PRESS AN ARROW TO CHANGE PAGE.', tasks: [
    { say: 'PRESS [↓] ONCE', result: 'THE CURSOR MOVED ONE ROW DOWN', spots: [arrow('down'), { area: 'navrows' }], codes: ['ArrowDown'],
      setup: (app, s) => { const c = navCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); s.row = c.row; },
      allow: (ev) => ev.type === 'move' && ev.dir === 'down', done: (app, s) => app.ui.song.row === s.row + 1 },
    DEEPER('NOW HOLD [SHIFT] AND PRESS [→]', 'THE CHAIN UNDER THE CURSOR IS OPEN', 'chain', [{ area: 'navrows' }]),
  ] },
  { page: 'chain', text: 'A CHAIN LINES UP PHRASES AND CAN TRANSPOSE EACH ONE. GO ONE LEVEL DEEPER:', tasks: [
    DEEPER('HOLD [SHIFT] AND PRESS [→]', 'THE PHRASE IS OPEN', 'phrase', [{ area: 'chain' }],
      (app) => { app.ui.chain.row = chainRow(app); }),
  ] },
  { page: 'phrase', text: 'A PHRASE HOLDS 16 STEPS: NOTE, VOLUME, INSTRUMENT AND 3 COMMANDS, SUCH AS CHORD, RETRIG OR SLIDE.', spots: [{ area: 'phrase' }] },
  { page: 'phrase', text: 'NOW YOU: WRITE A NOTE INTO AN EMPTY STEP, CHANGE IT AND DELETE IT AGAIN. THE SONG STAYS AS IT WAS.', edit: true, tasks: [
    { say: 'TAP [EDIT]', result: 'A NOTE IS WRITTEN', spots: [key('a'), { area: 'editrows' }], codes: ['KeyX'],
      allow: (ev) => ev.type === 'a', done: (app, s) => s.ph[s.row].n !== null },
    { say: 'HOLD [EDIT], THEN PRESS [↑]', result: 'THE NOTE IS AN OCTAVE HIGHER', spots: [key('a'), arrow('up'), { area: 'editrows' }], codes: ['KeyX', 'ArrowUp'],
      setup: (app, s) => { s.n = s.ph[s.row].n; }, allow: (ev) => ev.type === 'edit' && ev.dir === 'up', done: (app, s) => s.ph[s.row].n !== null && s.ph[s.row].n !== s.n },
    // the lit part is the whole touch area of the link: the gap between the two keys, not just its small +
    { say: 'TAP THE LIT GAP BETWEEN [OPTION] AND [EDIT], NO NEED TO HIT THE SMALL [+]', result: 'THE NOTE IS DELETED', spots: [{ sel: '[data-chord] .k-hit', live: true }, { area: 'editrows' }], codes: ['KeyZ', 'KeyX'],
      allow: (ev) => ev.type === 'del', done: (app, s) => s.ph[s.row].n === null },
  ] },
  { page: 'phrase', text: 'EVERY NOTE PLAYS AN INSTRUMENT. OPEN THE ONE OF THE FIRST NOTE:', tasks: [
    DEEPER('HOLD [SHIFT] AND PRESS [→]', 'THIS IS ITS INSTRUMENT', 'inst', [{ area: 'editrows' }],
      (app) => { const ph = app.project.phrases[app.ui.phraseId] ?? []; app.ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined)); app.ui.phrase.col = 0; }),
  ] },
  { page: 'inst', text: 'FIVE INSTRUMENT TYPES: MODULAR SYNTH, SAMPLER, DRUM KIT, MACRYSYN AND FM SYNTH, EACH WITH MODS AND A TABLE.', spots: [{ area: 'inst' }] },
  { page: 'inst', text: 'THE PIANO PLAYS THIS INSTRUMENT, [+] AND [-] SHIFT IT BY HALF AN OCTAVE. TRY IT.', spots: [{ sel: '[data-note]', live: true }, { sel: '[data-oct]', live: true }] },
  { page: 'inst', text: 'USE [REC] TO LIVE RECORD YOUR KEYS, AS WELL AS FILTER CHANGES. WITH [REH] YOU CAN REHEARSE ANYTIME. [SHIFT] + [REC] TO ACCESS THE 20-SECOND AUDIO SKIP BACK.', spots: ['[data-rec]', '[data-reh]', '[data-key="select"]'] },
  { page: 'inst', text: '[?] EXPLAINS EVERY PAGE AND HOLDS THE MANUAL, [MENU] SHOWS ALL PAGES. P ON THE MAP IS PROJECT: SAVE, EXPORT AS WAV, START THIS TOUR AGAIN.', spots: ['[data-help]', '[data-menu]', { mapLetter: 'P' }] },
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
function areaCells(app, area) {
  if (area === 'chain') return [[0, 0, 11, 19]];
  if (area === 'song' || area === 'phrase' || area === 'inst') return [[0, 0, 29, 19]];
  // where the tasks change the screen: the page's title and the rows around the cursor
  if (area === 'navrows') { const y = 3 + app.ui.song.row - (app.ui.song.top ?? 0); return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
  if (area === 'editrows') { const y = 3 + app.ui.phrase.row; return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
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
function spotRects(app, spots) {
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
    else if (s.area) for (const c of areaCells(app, s.area)) { const r = cellRect(c); if (r) out.push({ ...r, live: false }); }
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
    else for (const ch of part) out.push(esc(ch));
  }
  return out;
}
const keyHtml = (text) => pieces(text).join('');
const plain = (text) => text.replace(/[[\]]/g, '');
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
      <rect class="tour-shade" mask="url(#tour-mask)"/><path class="tour-hit" fill-rule="evenodd"/></svg><div class="tour-lights"></div><div class="tour-hands"></div>
    <div class="tour-bubble" aria-live="polite">
      <div class="tour-text"></div>
      <div class="tour-cap" hidden></div>
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"><span class="tour-label"></span><svg class="tour-arrow" viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M0 0h10v2H8v2H6v2H4V4H2V2H0z"/></svg></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const svg = el.querySelector('.tour-dim'), path = svg.querySelector('.tour-hit'), lights = el.querySelector('.tour-lights'), handsEl = el.querySelector('.tour-hands');
  const shade = svg.querySelector('.tour-shade'), maskAll = svg.querySelector('.tour-m-all'), maskHoles = svg.querySelector('.tour-m-holes'), soft = svg.querySelector('#tour-soft');
  const bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail'), cap = el.querySelector('.tour-cap'), textEl = el.querySelector('.tour-text');
  const nextBtn = el.querySelector('[data-tour="next"]'), label = el.querySelector('.tour-label');
  const deck = document.getElementById('deck');
  let i = 0, alive = true, raf = 0, watch = 0, timer = 0, typeT = 0, ready = 0;
  let layout = null; // where this bubble sits: worked out once from all its tasks, so it does not jump between them
  let task = -1, taskDone = false, state = {}, editCopy = null; // the task of this bubble, its state, the phrase the edit tasks change
  let typing = false, typed = false, finishTyping = () => {}, playAt = Infinity;

  /** The line under the text: your turn (YOUR TURN), what it did (GOOD!); it fades in when it changes. */
  const caption = (t, kind = '') => {
    const text = t ? `${kind === 'turn' ? 'YOUR TURN: ' : kind === 'done' ? 'GOOD! ' : ''}${t}` : '';
    if (cap.dataset.t === text) return;
    cap.dataset.t = text;
    cap.hidden = !t; cap.innerHTML = keyHtml(text); cap.dataset.kind = kind;
    cap.classList.remove('tour-fade'); void cap.offsetWidth; cap.classList.add('tour-fade');
    place();
  };
  const current = () => { const step = TOUR[i]; return step.tasks?.[Math.max(0, task)] ?? step; };
  /** The pages this bubble may show now: where it started and where its tasks so far lead. */
  const pagesNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task + 1).map((t) => t.page).filter(Boolean)]; };
  /** Where the bubble belongs now: the page of the last task already done, else where it started. */
  const pageNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task + (taskDone ? 1 : 0)).map((t) => t.page).filter(Boolean)].pop(); };
  /** NEXT: faint while the text types or the task waits; open (with its nodding ▼) after ms. */
  const openNext = (ms, text) => {
    ready = performance.now() + ms;
    if (text) label.textContent = text;
    nextBtn.classList.add('is-waiting');
    clearTimeout(nextBtn.t); nextBtn.t = setTimeout(() => nextBtn.classList.remove('is-waiting'), ms);
  };
  const waitNext = (text) => { ready = Infinity; label.textContent = text; nextBtn.classList.add('is-waiting'); clearTimeout(nextBtn.t); };
  /** A hand points at the keys to press: once the text is there, while the task (or PLAY) waits for you. */
  const pointing = () => typed && (TOUR[i].tasks ? task >= 0 && !taskDone : TOUR[i].play ? !app.player.playing : true);

  /** The hands for the live lights of one set of lights (from the left first, clear of the others). */
  const handsOf = (raw, holes, vw, vh) => {
    const hands = [];
    for (const r of raw.filter((x) => x.live)) {
      const h = handFor(r, [...holes, ...hands.map((x) => x.box)], vw, vh);
      if (h) hands.push(h);
    }
    return hands;
  };
  const lightsOf = (spots) => spotRects(app, spots).map((r) => ({ ...grow(r), live: r.live, keep: r.keep }));

  /**
   * The bubble's place for the whole bubble: over the lights and hands of all its tasks together, it covers
   * the smallest share of them (never a live key, a hand or the map, if it can help it), narrower if that
   * helps, then the nearest to the first light. Its height is kept for the longest YOUR TURN / GOOD! line.
   */
  function layoutNow(vw, vh) {
    const step = TOUR[i];
    const raws = (step.tasks ? step.tasks.map((t) => t.spots ?? []) : [step.spots ?? []]).map(lightsOf);
    const all = raws.flat();
    // the longest line under the text, to keep its room from the start
    const lines = (step.tasks ?? []).flatMap((t) => [`YOUR TURN: ${t.say}`, `GOOD! ${t.result}`]).sort((x, y) => y.length - x.length);
    const measure = () => {
      if (!lines.length) return bubble.offsetHeight;
      const was = { hidden: cap.hidden, html: cap.innerHTML };
      cap.hidden = false; cap.innerHTML = keyHtml(lines[0]);
      const h = bubble.offsetHeight;
      cap.hidden = was.hidden; cap.innerHTML = was.html;
      return h;
    };
    bubble.style.minHeight = '';
    if (!all.length) {
      bubble.style.width = '';
      const w = bubble.offsetWidth, h = measure();
      return { left: Math.round((vw - w) / 2), top: Math.round((vh - h) / 2), h, side: null };
    }
    const holes = merge(all);
    const hands = raws.flatMap((raw) => handsOf(raw, merge(raw), vw, vh)).map((x) => x.box);
    const keep = [...all.filter((r) => r.live || r.keep), ...hands];
    const anchor = holes.find((r) => meets(r, raws.find((x) => x.length)[0])) ?? holes[0];
    const cx = (anchor.left + anchor.right) / 2;
    const area = (r) => Math.max(1, (r.right - r.left) * (r.bottom - r.top));
    let best = null;
    for (const width of [null, 270, 230]) {
      bubble.style.width = width ? `${width}px` : '';
      const w = bubble.offsetWidth, h = measure();
      if (width && w >= best?.w) continue;
      const lefts = [clamp(Math.round(cx - w / 2), 8, Math.max(8, vw - w - 8)), 8, Math.max(8, vw - w - 8)];
      const tops = [anchor.bottom + 16, anchor.top - h - 16, ...[...holes, ...hands].flatMap((r) => [r.bottom + 16, r.top - h - 16]), vh - h - 8, 8]
        .map((t) => clamp(t, 8, Math.max(8, vh - h - 8)));
      for (const left of lefts) for (const top of tops) {
        const box = { left, top, right: left + w, bottom: top + h };
        const cost = holes.reduce((sum, r) => sum + overlap(box, r) / area(r), 0) + keep.reduce((sum, r) => sum + 10 * overlap(box, r) / area(r), 0) + (width ? 0.05 : 0);
        const dist = Math.min(Math.abs(top - anchor.bottom), Math.abs(top + h - anchor.top)) + Math.abs(left + w / 2 - cx) / 4;
        if (!best || cost < best.cost - 0.01 || (Math.abs(cost - best.cost) <= 0.01 && dist < best.dist)) best = { width, w, h, left, top, cost, dist };
      }
    }
    bubble.style.width = best.width ? `${best.width}px` : '';
    // the tail when the bubble sits right above or below its first light
    const over = cx > best.left + 16 && cx < best.left + best.w - 16;
    const side = !over ? null : Math.abs(best.top - (anchor.bottom + 16)) < 1 ? 'top' : Math.abs(best.top + best.h - (anchor.top - 16)) < 1 ? 'bottom' : null;
    return { left: best.left, top: best.top, h: best.h, side, tail: Math.round(cx - best.left) };
  }

  function place() {
    if (!alive) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const raw = lightsOf(current().spots ?? TOUR[i].spots);
    const holes = merge(raw);
    // the darkening: soft, rounded holes in the shade; the invisible path takes the taps outside them
    for (const x of [svg]) { x.setAttribute('width', vw); x.setAttribute('height', vh); x.setAttribute('viewBox', `0 0 ${vw} ${vh}`); }
    for (const x of [shade, maskAll]) { x.setAttribute('width', vw); x.setAttribute('height', vh); }
    soft.setAttribute('x', 0); soft.setAttribute('y', 0); soft.setAttribute('width', vw); soft.setAttribute('height', vh);
    const mh = holes.map((r) => `<rect x="${r.left - 3}" y="${r.top - 3}" width="${r.right - r.left + 6}" height="${r.bottom - r.top + 6}" rx="12"/>`).join('');
    if (maskHoles.innerHTML !== mh) maskHoles.innerHTML = mh;
    path.setAttribute('d', `M0 0H${vw}V${vh}H0Z` + holes.map((r) => `M${r.left} ${r.top}V${r.bottom}H${r.right}V${r.top}Z`).join(''));
    // a soft frame on every light; lights that are not live (or not yet: the text still types) keep their taps
    const html = holes.map((r) => `<div class="tour-ring" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('')
      + raw.filter((r) => !r.live || !typed).map((r) => `<div class="tour-block" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('');
    if (lights.innerHTML !== html) lights.innerHTML = html;
    // the hands for the live lights of this task, once it is your turn
    const hands = handsOf(raw, holes, vw, vh);
    const hhtml = pointing() ? hands.map(({ dir, box }) => `<div class="tour-hand" style="left:${Math.round(box.left)}px;top:${Math.round(box.top)}px;--bx:${HANDS[dir].bob[0]}px;--by:${HANDS[dir].bob[1]}px">${HANDS[dir].svg}</div>`).join('') : '';
    if (handsEl.innerHTML !== hhtml) handsEl.innerHTML = hhtml;
    // the bubble: one place per bubble (again only when the window changes size)
    const key = `${i}|${vw}|${vh}`;
    if (layout?.key !== key) layout = { key, ...layoutNow(vw, vh) };
    bubble.style.minHeight = `${layout.h}px`;
    bubble.style.left = `${layout.left}px`;
    bubble.style.top = `${Math.round(layout.top)}px`;
    tail.hidden = !layout.side;
    if (layout.side) {
      tail.dataset.side = layout.side;
      tail.style.left = `${clamp(layout.tail, 16, bubble.offsetWidth - 16)}px`;
    }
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
    typeT = setTimeout(tick, 300); // once the bubble has faded in
  }

  /** The phrase the edit tasks write into, as it was: put back when the bubble ends. */
  function restoreEdit() {
    if (!editCopy) return;
    const { pid, copy, last, cur } = editCopy;
    const ph = app.project.phrases[pid];
    if (ph) JSON.parse(copy).forEach((st, k) => { ph[k] = st; });
    Object.assign(app.ui.last, JSON.parse(last));
    Object.assign(app.ui.phrase, cur);
    editCopy = null;
  }

  // the app takes only the input the task asks for, once (a second press in a hurry does nothing); if
  // that one input did not do the task, the task takes it again a moment later. While the text types:
  // nothing
  let used = false;
  app.setInputGate?.((ev) => {
    const step = TOUR[i];
    if (!typed) return false;
    if (step.play) return ev.type === 'play' && !app.player.playing;
    const t = step.tasks?.[task];
    if (!t || task < 0 || taskDone || used || !t.allow(ev, app, state)) return false;
    used = true;
    setTimeout(() => { if (alive && TOUR[i].tasks?.[task] === t && !t.done(app, state)) used = false; }, 400);
    return true;
  });

  function startTask(k) {
    task = k; taskDone = false; used = false;
    const t = TOUR[i].tasks[k];
    if (k > 0) t.setup?.(app, state); // the first one ran when the bubble opened
    app.dirty?.();
    caption(t.say, 'turn');
    waitNext('NEXT');
    // a way on if a task cannot be done (it should not happen): after 20 seconds NEXT skips it
    clearTimeout(nextBtn.s);
    nextBtn.s = setTimeout(() => { if (alive && TOUR[i].tasks?.[task] === t && !taskDone) openNext(0, 'SKIP STEP'); }, 20000);
    replace();
  }

  /** The text is there: the first task starts, PLAY waits 3 seconds for you, or NEXT opens. */
  function onTyped(tapped) {
    const step = TOUR[i];
    if (step.tasks) startTask(0);
    else if (step.play && !app.player.playing) playAt = performance.now() + 3000;
    else openNext(tapped ? 500 : 250);
    replace();
  }

  function show() {
    const step = TOUR[i];
    clearInterval(watch); clearTimeout(timer); clearTimeout(nextBtn.s);
    restoreEdit();
    task = -1; taskDone = false; state = {}; playAt = Infinity; layout = null;
    cap.hidden = true; cap.textContent = ''; cap.dataset.t = '';
    handsEl.innerHTML = '';
    // the page this bubble is about, before anything is measured
    goTo(app, step.page);
    if (step.edit) {
      // an empty step of this phrase for the edit tasks; the phrase comes back as it was
      const pid = app.ui.phraseId, ph = app.project.phrases[pid];
      let row = ph.findIndex((st) => st.n === null && st.i === null && st.v === null && !st.fx.some(Boolean));
      if (row < 0) row = 15;
      editCopy = { pid, copy: JSON.stringify(ph), last: JSON.stringify(app.ui.last), cur: { ...app.ui.phrase } };
      app.ui.phrase.row = row; app.ui.phrase.col = 0;
      Object.assign(state, { ph, row });
    }
    // the first task's cursor from the start: its lights are in place while the text types
    step.tasks?.[0].setup?.(app, state);
    app.dirty?.();
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    waitNext(i === TOUR.length - 1 ? 'DONE' : 'NEXT');
    // the bubble and the lights fade in, then the text types itself
    bubble.classList.remove('tour-enter'); lights.classList.remove('tour-enter'); void bubble.offsetWidth;
    bubble.classList.add('tour-enter'); lights.classList.add('tour-enter');
    type(step.text, onTyped);
    let seen = '';
    watch = setInterval(() => {
      if (!alive) return;
      const ui = app.ui;
      // the right page: the one the bubble (or its task) is about
      if (!pagesNow().includes(ui.screen)) { goTo(app, pageNow()); app.dirty?.(); replace(); }
      // the edit tasks work on one step: the cursor stays on it
      if (step.edit && editCopy && (ui.phrase.row !== state.row || ui.phrase.col !== 0)) { ui.phrase.row = state.row; ui.phrase.col = 0; app.dirty?.(); }
      if (step.play && typed) {
        // PLAY: tap it, or 3 seconds after the text it taps itself; NEXT opens once the song plays
        if (!app.player.playing && performance.now() >= playAt) {
          playAt = Infinity;
          setKeyDown(deck, 'start', true); app.input({ type: 'play' }); setTimeout(() => setKeyDown(deck, 'start', false), 300);
        }
        if (app.player.playing && ready === Infinity) { openNext(400); replace(); }
      }
      // the lights follow the page and the cursor
      const now = [ui.screen, ui.song.row, ui.song.top, ui.chain.row, ui.phrase.row].join();
      if (now !== seen) { seen = now; replace(); }
      // a task done: GOOD! with a jingle, a pause, then the next task, or NEXT after the last one
      const t = task >= 0 ? step.tasks?.[task] : null;
      if (t && !taskDone && t.done(app, state)) {
        taskDone = true;
        clearTimeout(nextBtn.s);
        caption(t.result, 'done');
        jingle(app);
        replace();
        const last = task === step.tasks.length - 1;
        if (last) openNext(900, 'NEXT');
        else timer = setTimeout(() => startTask(task + 1), 1800);
      }
    }, 250);
    replace();
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    clearInterval(watch); clearTimeout(timer); clearTimeout(typeT); clearTimeout(nextBtn.t); clearTimeout(nextBtn.s);
    cancelAnimationFrame(raf);
    app.setInputGate?.(null);
    restoreEdit();
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    if (typing) { finishTyping(true); return; } // the first tap shows the whole text
    if (performance.now() < ready) return; // the task is not done yet
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function onKey(e) {
    // the keys of this task go to the app (arrows, left Shift, X = EDIT, Z = OPTION, Space = PLAY), but
    // only once the text is there; every other key stays here
    if (!typing && (current().codes ?? TOUR[i].codes ?? []).includes(e.code)) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) next(); }
    else e.preventDefault();
  }

  // on release of the tap, like the menu: a quick second tap has no click on phones (no double-tap zoom).
  // While the text types, a tap anywhere shows it all
  let downOn = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); downOn = e.target.closest('[data-tour]') ?? el; });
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
  show();
  return { close: () => close(true), next, step: () => i, task: () => task };
}
