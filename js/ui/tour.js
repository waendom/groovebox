// TOUR: twelve speech bubbles over the app, about a minute and a half. Opens by itself on the first
// visit (no autosave yet) and from PROJECT > TOUR. Its thread: one demo song, from the whole song down
// to a single sound. You start the song, learn the map and the cursor, then go one level deeper at a
// time yourself (SHIFT + → into the chain, the phrase, the instrument), write and delete a note, play
// the piano, and end with recording and where to find help.
// Everything but what a bubble talks about is darkened. Bubbles with tasks wait for the keys they light
// (only those keys work); NEXT skips a task. Before and while each bubble the tour checks that the app
// shows the page the bubble is about. SKIP ends it at any time; no other tap or key reaches the app.
import { setKeyDown } from './deck.js';

export const TOUR_KEY = 'groovebox.tour';

const NAV = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft']; // keyboard: arrows and SHIFT
const LIVE_NAV = [{ sel: '.dpad', live: true }, { sel: '[data-key="select"]', live: true }];

/*
 * page: the page the bubble starts on. text: what it says. spots: what stays bright, each one of
 *   'selector' (all it finds, framed as one) | { sel, live } (live: taps go through to the app) |
 *   { area } (a part of the screen: song, chain, phrase, inst; navrows / editrows: the title and the
 *   rows around the cursor) | { map: true } (the mini-map) | { mapLetter } (one letter of it).
 * tasks: done one after the other, each with its own say (the line under the text), spots, keyboard
 *   codes that work, setup and done(app, state); page: where the task takes you. auto: after the last
 *   task the next bubble comes by itself. play: PLAY works, and taps itself after 3 seconds.
 */
export const TOUR = [
  { page: 'song', text: 'HI, THIS IS GROOVEBOX: A POCKET STUDIO TO TURN YOUR PHONE INTO A TRACKER WITH A SYNTH ENGINE, EFFECTS, FREQUENCY MODULATION AND MUCH MORE. LET US TAKE A DEMO SONG APART, FROM THE WHOLE SONG DOWN TO ONE SOUND.' },
  { page: 'song', text: 'SONG IS THE ARRANGEMENT: 8 TRACKS SIDE BY SIDE, EACH ROW ONE PART. EVERY NUMBER IS A CHAIN. PRESS PLAY TO START THE SONG.', spots: [{ area: 'song' }, { sel: '[data-key="start"]', live: true }], codes: ['Space'], play: true },
  { page: 'song', text: 'THIS IS YOUR MAP, IT HIGHLIGHTS YOUR CURRENT PAGE. USE SHIFT + ARROWS TO MOVE ON THE MAP.', spots: [{ map: true }] },
  { page: 'song', text: 'ARROWS MOVE THE CURSOR. HOLD SHIFT AND PRESS AN ARROW TO CHANGE PAGE.', auto: true, tasks: [
    { say: 'PRESS ↓ OR ↑: THE CURSOR MOVES', spots: [{ sel: '.dpad', live: true }, { area: 'navrows' }], codes: NAV.slice(0, 4),
      setup: (app, s) => { const c = songCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); s.row = c.row; }, done: (app, s) => app.ui.song.row !== s.row },
    { say: 'NOW HOLD SHIFT AND PRESS →: THE CHAIN UNDER THE CURSOR OPENS', spots: [...LIVE_NAV, { area: 'navrows' }, { map: true }], codes: NAV, page: 'chain',
      setup: (app) => { const c = songCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); }, done: (app) => app.ui.screen === 'chain' },
  ] },
  { page: 'chain', text: 'A CHAIN LINES UP PHRASES AND CAN TRANSPOSE EACH ONE.', auto: true, tasks: [
    { say: 'HOLD SHIFT AND PRESS → TO OPEN THE PHRASE', spots: [{ area: 'chain' }, ...LIVE_NAV], codes: NAV, page: 'phrase',
      setup: (app) => { const rows = app.project.chains[app.ui.chainId] ?? []; app.ui.chain.row = Math.max(0, rows.findIndex((r) => r.p !== null)); },
      done: (app) => app.ui.screen === 'phrase' },
  ] },
  { page: 'phrase', text: 'A PHRASE HOLDS 16 STEPS: NOTE, VOLUME, INSTRUMENT AND 3 COMMANDS, SUCH AS CHORD, RETRIG OR SLIDE.', spots: [{ area: 'phrase' }] },
  { page: 'phrase', text: 'NOW YOU: WRITE A NOTE, CHANGE IT AND DELETE IT AGAIN. THE SONG STAYS AS IT WAS.', auto: true, edit: true, tasks: [
    { say: 'TAP EDIT: IT WRITES A NOTE', spots: [{ sel: '[data-key="a"]', live: true }, { area: 'editrows' }], codes: ['KeyX'],
      done: (app, s) => s.ph[s.row].n !== null },
    { say: 'HOLD EDIT AND PRESS ↑: ONE OCTAVE UP', spots: [{ sel: '[data-key="a"]', live: true }, { sel: '.dpad', live: true }, { area: 'editrows' }], codes: ['KeyX', ...NAV.slice(0, 4)],
      setup: (app, s) => { s.n = s.ph[s.row].n; }, done: (app, s) => s.ph[s.row].n !== null && s.ph[s.row].n !== s.n },
    { say: 'TAP THE LINK BETWEEN OPTION AND EDIT: IT DELETES', spots: [{ sel: '[data-chord]', live: true }, { area: 'editrows' }], codes: ['KeyX', 'KeyZ'],
      done: (app, s) => s.ph[s.row].n === null },
  ] },
  { page: 'phrase', text: 'EVERY NOTE PLAYS AN INSTRUMENT.', auto: true, tasks: [
    { say: 'HOLD SHIFT AND PRESS → TO OPEN IT', spots: [{ area: 'editrows' }, ...LIVE_NAV], codes: NAV, page: 'inst',
      setup: (app) => { const ph = app.project.phrases[app.ui.phraseId] ?? []; app.ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined)); app.ui.phrase.col = 0; },
      done: (app) => app.ui.screen === 'inst' },
  ] },
  { page: 'inst', text: 'FIVE INSTRUMENT TYPES: MODULAR SYNTH, SAMPLER, DRUM KIT, MACRYSYN AND FM SYNTH, EACH WITH MODS AND A TABLE.', spots: [{ area: 'inst' }] },
  { page: 'inst', text: 'THE PIANO PLAYS THIS INSTRUMENT, + AND - SHIFT IT BY HALF AN OCTAVE. TRY IT.', spots: [{ sel: '[data-note]', live: true }, { sel: '[data-oct]', live: true }] },
  { page: 'inst', text: 'USE REC TO LIVE RECORD YOUR KEYS, AS WELL AS FILTER CHANGES. WITH REH YOU CAN REHEARSE ANYTIME. SHIFT + REC TO ACCESS THE 20-SECOND AUDIO SKIP BACK.', spots: ['[data-rec]', '[data-reh]', '[data-key="select"]'] },
  { page: 'inst', text: '? EXPLAINS EVERY PAGE AND HOLDS THE MANUAL, THE MENU SHOWS ALL PAGES. P ON THE MAP IS PROJECT: SAVE, EXPORT AS WAV, START THIS TOUR AGAIN.', spots: ['[data-help]', '[data-menu]', { mapLetter: 'P' }] },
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
    else if (s.map) { const r = rectOfEls(document.querySelectorAll('#screen .s-m')); if (r) out.push({ ...r, live: false }); }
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
  const deck = document.getElementById('deck');
  let i = 0, alive = true, raf = 0, watch = 0, timer = 0;
  let task = -1, state = {}, editCopy = null; // the task of this bubble, its state, the phrase the edit tasks change

  const caption = (t) => { if (cap.textContent === (t ? `▸ ${t}` : '')) return; cap.hidden = !t; cap.textContent = t ? `▸ ${t}` : ''; place(); };
  const nextBtn = () => el.querySelector('[data-tour="next"]');
  const current = () => { const step = TOUR[i]; return step.tasks?.[task] ?? step; };
  /** The pages this bubble may show now: where it started and where its tasks so far lead. */
  const pagesNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task + 1).map((t) => t.page).filter(Boolean)]; };
  /** Where the bubble belongs now: the page of the last task already done, else where it started. */
  const pageNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task).map((t) => t.page).filter(Boolean)].pop(); };

  function place() {
    if (!alive) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const raw = spotRects(app, current().spots ?? TOUR[i].spots).map((r) => ({ ...grow(r), live: r.live }));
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
      const cost = holes.reduce((sum, r) => sum + overlap(box, r) / area(r), 0) + raw.filter((r) => r.live).reduce((sum, r) => sum + 10 * overlap(box, r) / area(r), 0);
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
  const replace = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); }); };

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

  function startTask(k) {
    task = k;
    const t = TOUR[i].tasks[k];
    t.setup?.(app, state);
    app.dirty?.();
    caption(t.say);
    replace();
  }

  function show() {
    const step = TOUR[i];
    clearInterval(watch); clearTimeout(timer);
    restoreEdit();
    task = -1; state = {};
    cap.hidden = true; cap.textContent = '';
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
    app.dirty?.();
    el.querySelector('.tour-text').textContent = step.text;
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    nextBtn().textContent = i === TOUR.length - 1 ? 'DONE' : step.tasks ? 'SKIP STEP' : 'NEXT →';
    if (step.tasks) startTask(0);
    // PLAY: tap it, or it taps itself after 3 seconds
    let left = 3;
    const playLine = () => caption(app.player.playing ? 'THE SONG PLAYS. PLAY AGAIN STOPS IT' : `TAP PLAY, OR IT STARTS BY ITSELF IN ${left}`);
    if (step.play) playLine();
    let ticks = 0, doneAt = 0, seen = '', hintUntil = 0;
    watch = setInterval(() => {
      if (!alive) return;
      const ui = app.ui;
      // the right page: the one the bubble (or its task) is about
      if (!pagesNow().includes(ui.screen)) { goTo(app, pageNow()); app.dirty?.(); replace(); }
      // the edit tasks work on one step: a cursor moved off it comes back (EDIT was not held)
      if (step.edit && editCopy && (ui.phrase.row !== state.row || ui.phrase.col !== 0)) {
        ui.phrase.row = state.row; ui.phrase.col = 0; app.dirty?.();
        hintUntil = performance.now() + 1600; caption('KEEP EDIT HELD WHILE YOU PRESS THE ARROW');
      }
      if (hintUntil && performance.now() > hintUntil && !doneAt) { hintUntil = 0; caption(step.tasks?.[task]?.say ?? null); }
      // the lights follow the page and the cursor
      const now = [ui.screen, ui.song.row, ui.song.top, ui.chain.row, ui.phrase.row].join();
      if (now !== seen) { seen = now; replace(); }
      if (step.play) {
        if (!app.player.playing && left > 0 && ++ticks % 4 === 0) {
          left--;
          if (!left) { setKeyDown(deck, 'start', true); app.input({ type: 'play' }); setTimeout(() => setKeyDown(deck, 'start', false), 250); }
        }
        playLine();
      }
      const t = step.tasks?.[task];
      if (t && !doneAt && t.done(app, state)) {
        doneAt = performance.now();
        caption('DONE');
        timer = setTimeout(() => {
          doneAt = 0;
          if (task < step.tasks.length - 1) startTask(task + 1);
          else if (step.auto) next();
          else { caption(null); nextBtn().textContent = 'NEXT →'; }
        }, 700);
      }
    }, 250);
    replace();
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    clearInterval(watch); clearTimeout(timer);
    cancelAnimationFrame(raf);
    restoreEdit();
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    // a task left undone: where it would have led, the next bubble starts anyway (its own page)
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function onKey(e) {
    // the keys of this bubble or task (on the keyboard: arrows, left Shift, X = EDIT, Y/Z = OPTION, Space = PLAY)
    // go to the app; every other key stays here
    if ((current().codes ?? TOUR[i].codes ?? []).includes(e.code)) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter' || (e.key === 'ArrowRight' && !TOUR[i].tasks)) { e.preventDefault(); if (!e.repeat) next(); }
    else e.preventDefault();
  }

  // on release of the tap, like the menu: a quick second tap has no click on phones (no double-tap zoom)
  let downOn = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); downOn = e.target.closest('[data-tour], .tour-text'); });
  el.addEventListener('pointerup', (e) => {
    const t = e.target.closest('[data-tour], .tour-text');
    if (!t || t !== downOn) return;
    downOn = null;
    if (t.dataset.tour === 'skip') close(true);
    else if (t.dataset.tour === 'next' || !TOUR[i].tasks) next();
  });
  el.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('resize', place);
  window.addEventListener('keydown', onKey, true);
  show();
  return { close: () => close(true), next, step: () => i, task: () => task };
}
