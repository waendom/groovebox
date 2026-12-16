// TOUR: twelve speech bubbles over the app, about a minute. Opens by itself on the first visit (no
// autosave yet) and from PROJECT > TOUR. The app introduces itself, then the map and how to move on
// it, the song, chain and phrase, the keys, the instruments, the piano, recording and PROJECT.
// Everything but what a bubble talks about is darkened; two bubbles play a short animation of the
// keys on the real app (the cursor and the pages move); PLAY (bubble 4) and the piano (bubble 9) can
// be tried out. Before each bubble the tour checks that the app shows the page the bubble is about.
// SKIP ends it at any time; while it is open, no other tap or key reaches the app.
import { setKeyDown } from './deck.js';

export const TOUR_KEY = 'groovebox.tour';

/*
 * page: the page the bubble belongs to. spots: what stays bright, each one of
 *   'selector' (all it finds, framed as one) | { sel, live } (live: taps go through to the app) |
 *   { area } (a part of the screen: screen, song, chain, phrase, inst, export; navrows / editrows: the title
 *   and the rows around the cursor the animations move) | { map: true } (mini-map).
 * anim: a short loop of key presses on the real app. keys: computer keys that go through to the app.
 */
export const TOUR = [
  { page: 'song', text: 'HI, THIS IS GROOVEBOX: A POCKET STUDIO TO TURN YOUR PHONE INTO A TRACKER WITH A SYNTH ENGINE, EFFECTS, FREQUENCY MODULATION AND MUCH MORE.' },
  { page: 'song', text: 'THIS IS YOUR MAP, IT HIGHLIGHTS YOUR CURRENT PAGE. USE SHIFT + ARROWS TO MOVE ON THE MAP.', spots: [{ map: true }] },
  { page: 'song', text: 'ARROWS MOVE THE CURSOR. HOLD SHIFT AND PRESS AN ARROW TO CHANGE PAGE.', spots: ['.dpad', '[data-key="select"]', { area: 'navrows' }, { map: true }], anim: 'nav' },
  { page: 'song', text: 'SONG IS THE ARRANGEMENT: 8 TRACKS SIDE BY SIDE, EACH ROW ONE PART. EVERY NUMBER IS A CHAIN. PRESS PLAY TO START THE SONG.', spots: [{ area: 'song' }, { sel: '[data-key="start"]', live: true }], keys: [' '], watch: 'play' },
  { page: 'chain', text: 'A CHAIN LINES UP PHRASES AND CAN TRANSPOSE EACH ONE.', spots: [{ area: 'chain' }] },
  { page: 'phrase', text: 'A PHRASE HOLDS 16 STEPS: NOTE, VOLUME, INSTRUMENT AND 3 COMMANDS, SUCH AS CHORD, RETRIG OR SLIDE.', spots: [{ area: 'phrase' }] },
  { page: 'phrase', text: 'EDIT WRITES, EDIT + ARROWS CHANGES VALUES. OPTION OPENS LISTS AND TOOLS. THE BRIDGE BETWEEN THEM DELETES.', spots: ['[data-key="b"]', '[data-chord]', '[data-key="a"]', '.dpad', { area: 'editrows' }], anim: 'edit' },
  { page: 'inst', text: 'FIVE INSTRUMENT TYPES: MODULAR SYNTH, SAMPLER, DRUM KIT, MACRYSYN AND FM SYNTH, EACH WITH MODS AND A TABLE.', spots: [{ area: 'inst' }] },
  { page: 'inst', text: 'THE PIANO PLAYS THE CURRENT INSTRUMENT, + AND - SHIFT IT BY HALF AN OCTAVE.', spots: [{ sel: '[data-note]', live: true }, { sel: '[data-oct]', live: true }] },
  { page: 'inst', text: 'USE REC TO LIVE RECORD YOUR KEYS, AS WELL AS FILTER CHANGES. WITH REH YOU CAN REHEARSE ANYTIME. SHIFT + REC TO ACCESS THE 20-SECOND AUDIO SKIP BACK.', spots: ['[data-rec]', '[data-reh]', '[data-key="select"]'] },
  { page: 'project', text: 'RECORD WITH THE MIC, CHOP SAMPLES, LAUNCH CHAINS LIVE IN PERFORM MODE AND EXPORT WAV OR STEMS HERE.', spots: [{ area: 'export' }] },
  { page: 'song', text: '? EXPLAINS EVERY PAGE AND HOLDS THE MANUAL, THE MENU SHOWS ALL PAGES. THIS TOUR RESTARTS IN PROJECT.', spots: ['[data-help]', '[data-menu]'] },
];

/** Whether the tour was finished or skipped in this browser. */
export function tourSeen() {
  try { return localStorage.getItem(TOUR_KEY) === 'done'; } catch { return false; }
}

/* ---------- pages ---------- */
/** A song cell to open: the first row with at least half the tracks, a melodic track first. */
export function songCell(p) {
  const rows = p.song.map((r, i) => [i, r.filter((c) => c !== null).length]).filter(([, n]) => n);
  const row = (rows.find(([, n]) => n >= 4) ?? rows[0] ?? [0])[0];
  const col = [5, 4, 3, 6, 7, 0, 1, 2].find((c) => p.song[row]?.[c] !== null && p.song[row]?.[c] !== undefined) ?? 0;
  return { row, col };
}
const EXPORT_ROW = 12; // PROJECT's list: EXPORT

/** Show a page the way the keys get there (each page from the one before it, with its cursor context). */
function goTo(app, id) {
  const { ui, project: p } = app;
  ui.menu.open = false;
  if (id === 'song') { if (ui.screen !== 'song') app.goView('song'); return; }
  if (id === 'project') {
    if (ui.screen !== 'project') app.goView('project');
    ui.project.row = EXPORT_ROW; ui.project.top = 0; ui.project.exp = 1;
    return;
  }
  if (id === 'chain') {
    if (ui.screen !== 'song') app.go('song');
    const { row, col } = songCell(p);
    ui.song.row = row; ui.song.col = col;
    app.goView('chain');
    return;
  }
  if (id === 'phrase') {
    if (ui.screen !== 'chain') goTo(app, 'chain');
    const rows = p.chains[ui.chainId] ?? [];
    ui.chain.row = Math.max(0, rows.findIndex((r) => r.p !== null));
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
  // where the animations change the screen: the page's title and the rows around the cursor
  if (area === 'navrows') { const y = 3 + app.ui.song.row - (app.ui.song.top ?? 0); return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
  if (area === 'editrows') { const y = 3 + app.ui.phrase.row; return [[0, 0, COLS, 1], [0, Math.max(1, y - 1), 30, 4]]; }
  if (area === 'export') { const y = 1 + EXPORT_ROW - (app.ui.project.top ?? 0); return [[0, y, 30, 1], [0, 19, COLS, 1]]; }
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
    else if (s.map) { const r = rectOfEls(document.querySelectorAll('#screen .s-m')); if (r) out.push({ ...r, live: false }); }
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

/* ---------- the animations: real key presses on the real app ---------- */
/**
 * nav: an arrow alone moves the cursor, SHIFT + arrow changes the page (SONG to CHAIN and back).
 * edit: on an empty step of the phrase EDIT writes a note, EDIT + arrows change it, OPTION opens the
 * tools and closes them, the bridge deletes the note. Both put everything back when they stop.
 */
function makeAnim(app, kind, caption) {
  const deck = document.getElementById('deck');
  const { ui, project: p } = app;
  const held = new Set();
  const press = (k) => { held.add(k); setKeyDown(deck, k, true); };
  const release = (k) => { held.delete(k); setKeyDown(deck, k, false); };
  let frames = [], restore = () => {};
  if (kind === 'nav') {
    const cell = songCell(p);
    if (ui.screen !== 'song') goTo(app, 'song');
    ui.song.row = cell.row; ui.song.col = cell.col;
    restore = () => { if (ui.screen !== 'song') app.goView('song'); ui.song.row = cell.row; ui.song.col = cell.col; };
    frames = [
      [0, () => { caption('↓ ALONE: THE CURSOR MOVES DOWN'); press('down'); app.input({ type: 'move', dir: 'down' }); }],
      [350, () => release('down')],
      [900, () => { caption('↑ ALONE: AND BACK UP'); press('up'); app.input({ type: 'move', dir: 'up' }); }],
      [1250, () => release('up')],
      [2000, () => { caption('SHIFT + →: THE NEXT PAGE, CHAIN'); press('select'); }],
      [2400, () => { press('right'); app.input({ type: 'nav', dir: 'right' }); }],
      [2750, () => release('right')],
      [3000, () => release('select')],
      [3900, () => { caption('SHIFT + ←: BACK TO SONG'); press('select'); }],
      [4300, () => { press('left'); app.input({ type: 'nav', dir: 'left' }); }],
      [4650, () => release('left')],
      [4900, () => release('select')],
      [5900, () => restore()],
    ];
  } else if (kind === 'edit') {
    if (ui.screen !== 'phrase') goTo(app, 'phrase');
    const pid = ui.phraseId, ph = p.phrases[pid];
    const copy = JSON.stringify(ph), cur = { ...ui.phrase }, last = JSON.stringify(ui.last);
    let row = ph.findIndex((st) => st.n === null && st.i === null && st.v === null && !st.fx.some(Boolean));
    if (row < 0) row = 15;
    const reset = () => {
      JSON.parse(copy).forEach((st, k) => { ph[k] = st; });
      Object.assign(ui.last, JSON.parse(last));
      if (ui.screen !== 'phrase') app.goView('phrase');
      ui.phraseId = pid; ui.phrase.row = row; ui.phrase.col = 0;
    };
    reset();
    restore = () => { reset(); Object.assign(ui.phrase, cur); };
    frames = [
      [0, () => { caption('EDIT: WRITES A NOTE'); press('a'); app.input({ type: 'a' }); }],
      [350, () => release('a')],
      [1100, () => { caption('EDIT + ↑ / →: CHANGES IT'); press('a'); }],
      [1400, () => { press('up'); app.input({ type: 'edit', dir: 'up' }); }],
      [1650, () => release('up')],
      [1900, () => { press('right'); app.input({ type: 'edit', dir: 'right' }); }],
      [2150, () => release('right')],
      [2400, () => release('a')],
      [3200, () => { caption('OPTION: OPENS THE TOOLS'); press('b'); }],
      [3500, () => { release('b'); app.input({ type: 'b' }); }],
      [4600, () => { caption('OPTION: AND CLOSES THEM'); press('b'); }],
      [4900, () => { release('b'); app.input({ type: 'b' }); }],
      [5600, () => { caption('OPTION + EDIT (THE BRIDGE): DELETES'); press('b'); press('a'); app.input({ type: 'del' }); }],
      [6000, () => { release('a'); release('b'); }],
      [7000, () => reset()],
    ];
  }
  let timers = [], alive = true;
  const run = () => {
    if (!alive) return;
    timers = frames.map(([at, fn]) => setTimeout(() => { if (!alive) return; fn(); app.dirty?.(); }, at));
    timers.push(setTimeout(run, frames[frames.length - 1][0] + 300));
  };
  run();
  return {
    stop() {
      alive = false;
      timers.forEach(clearTimeout);
      for (const k of [...held]) release(k);
      restore();
      app.dirty?.();
    },
  };
}

/* ---------- the overlay ---------- */
/** Start the tour. hooks.end(skipped): called once it closes (the app puts back what the tour changed). */
export function startTour(app, hooks = {}) {
  document.querySelector('.tour')?.remove();
  const el = document.createElement('div');
  el.className = 'tour';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Tour of the app');
  el.innerHTML = `<svg class="tour-dim" aria-hidden="true"><path fill-rule="evenodd"/></svg><div class="tour-lights"></div>
    <div class="tour-bubble" aria-live="polite">
      <div class="tour-text"></div>
      <div class="tour-cap" hidden></div>
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const svg = el.querySelector('.tour-dim'), path = svg.querySelector('path'), lights = el.querySelector('.tour-lights');
  const bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail'), cap = el.querySelector('.tour-cap');
  let i = 0, alive = true, raf = 0, anim = null, watch = 0;

  const caption = (t) => { cap.hidden = !t; cap.textContent = t ? `▸ ${t}` : ''; place(); };

  function place() {
    if (!alive) return;
    const step = TOUR[i];
    const vw = window.innerWidth, vh = window.innerHeight;
    const raw = spotRects(app, step.spots).map((r) => ({ ...grow(r), live: r.live }));
    const holes = merge(raw);
    // the darkening: the whole page with a hole for every light; it also takes the taps outside them
    svg.setAttribute('width', vw); svg.setAttribute('height', vh); svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    path.setAttribute('d', `M0 0H${vw}V${vh}H0Z` + holes.map((r) => `M${r.left} ${r.top}V${r.bottom}H${r.right}V${r.top}Z`).join(''));
    // a frame on every light; lights that are not live keep their taps from the app
    lights.innerHTML = holes.map((r) => `<div class="tour-ring" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('')
      + raw.filter((r) => !r.live).map((r) => `<div class="tour-block" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('');
    const w = bubble.offsetWidth, h = bubble.offsetHeight;
    if (!holes.length) {
      bubble.style.left = `${Math.round((vw - w) / 2)}px`;
      bubble.style.top = `${Math.round((vh - h) / 2)}px`;
      tail.hidden = true;
      return;
    }
    // where the bubble covers the smallest share of the lights (never a live one, if it can help it),
    // then: nearest to the first light
    const area = (r) => Math.max(1, (r.right - r.left) * (r.bottom - r.top));
    const anchor = holes.find((r) => meets(r, grow(raw[0]))) ?? holes[0];
    const cx = (anchor.left + anchor.right) / 2;
    const left = clamp(Math.round(cx - w / 2), 8, Math.max(8, vw - w - 8));
    const tops = [anchor.bottom + 14, anchor.top - h - 14, ...holes.flatMap((r) => [r.bottom + 14, r.top - h - 14]), vh - h - 8, 8]
      .map((t) => clamp(t, 8, Math.max(8, vh - h - 8)));
    let best = null;
    for (const top of tops) {
      const box = { left, top, right: left + w, bottom: top + h };
      const cost = holes.reduce((s, r) => s + overlap(box, r) / area(r), 0) + raw.filter((r) => r.live).reduce((s, r) => s + 10 * overlap(box, r) / area(r), 0);
      const dist = Math.min(Math.abs(top - anchor.bottom), Math.abs(top + h - anchor.top));
      if (!best || cost < best.cost - 0.01 || (Math.abs(cost - best.cost) <= 0.01 && dist < best.dist)) best = { top, cost, dist };
    }
    bubble.style.left = `${left}px`;
    bubble.style.top = `${Math.round(best.top)}px`;
    // the tail when the bubble sits right above or below its light
    const side = Math.abs(best.top - (anchor.bottom + 14)) < 1 ? 'top' : Math.abs(best.top + h - (anchor.top - 14)) < 1 ? 'bottom' : null;
    tail.hidden = !side;
    if (side) {
      tail.dataset.side = side;
      tail.style.left = `${Math.round(clamp(cx - left, 16, w - 16))}px`;
    }
  }

  function show() {
    const step = TOUR[i];
    anim?.stop(); anim = null;
    clearInterval(watch);
    cap.hidden = true; cap.textContent = '';
    // the page this bubble is about, before anything is measured
    goTo(app, step.page);
    app.dirty?.();
    el.querySelector('.tour-text').textContent = step.text;
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    el.querySelector('[data-tour="next"]').textContent = i === TOUR.length - 1 ? 'DONE' : 'NEXT →';
    if (step.anim) anim = makeAnim(app, step.anim, caption);
    // keep checking: the right page (unless an animation moves it), and what PLAY did
    watch = setInterval(() => {
      if (!alive) return;
      if (!step.anim && app.ui.screen !== step.page) { goTo(app, step.page); app.dirty?.(); requestAnimationFrame(place); }
      if (step.watch === 'play') { const t = app.player.playing ? 'THE SONG PLAYS. PLAY AGAIN STOPS IT' : 'TAP PLAY'; if (cap.textContent !== `▸ ${t}`) caption(t); }
    }, 250);
    if (step.watch === 'play') caption(app.player.playing ? 'THE SONG PLAYS. PLAY AGAIN STOPS IT' : 'TAP PLAY');
    // measure after the page has drawn: two frames
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); });
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    anim?.stop(); anim = null;
    clearInterval(watch);
    cancelAnimationFrame(raf);
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function onKey(e) {
    // keys of this bubble (Space = PLAY on bubble 4) go to the app, every other key stays here
    if (TOUR[i].keys?.includes(e.key)) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) next(); }
    else e.preventDefault();
  }

  // on release of the tap, like the menu: a quick second tap has no click on phones (no double-tap zoom)
  let downOn = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); downOn = e.target.closest('[data-tour], .tour-text'); });
  el.addEventListener('pointerup', (e) => {
    const t = e.target.closest('[data-tour], .tour-text');
    if (!t || t !== downOn) return;
    downOn = null;
    if (t.dataset.tour === 'skip') close(true); else next();
  });
  el.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('resize', place);
  window.addEventListener('keydown', onKey, true);
  show();
  return { close: () => close(true), next, step: () => i };
}
