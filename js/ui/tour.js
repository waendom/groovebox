// TOUR: twelve speech bubbles over the app. Opens by itself on the first visit (no autosave yet) and
// from PROJECT > TOUR. Its thread: one demo song, from the whole song down to a single sound. You start
// the song, learn the map and the cursor, then go one level deeper at a time yourself (SHIFT + → into
// the chain, the phrase, the instrument), write and delete a note, play the piano, and end with
// recording and where to find help.
// Calm on purpose: NEXT opens only after a reading time, a task done shows what happened and waits for
// NEXT, bubbles and lights fade in. Everything but what a bubble talks about is darkened.
// Strict on purpose: a task lights and frees only the keys it needs, and the app takes only the one
// input the task asks for (app.setInputGate); between tasks it takes none. Every such input is tested
// in tests/run.py. Before and while each bubble the tour checks the page. SKIP ends it at any time.
import { setKeyDown } from './deck.js';

export const TOUR_KEY = 'groovebox.tour';

const key = (k) => ({ sel: `[data-key="${k}"]`, live: true });
const arrow = (d) => ({ sel: `.dpad [data-key="${d}"]`, live: true });
const DEEPER = (say, result, page, spots, setup) => ({
  say, result, page, spots: [...spots, key('select'), arrow('right')], codes: ['ShiftLeft', 'ArrowRight'], setup,
  allow: (ev) => ev.type === 'nav' && ev.dir === 'right', done: (app) => app.ui.screen === page,
});

/*
 * page: the page the bubble starts on. text: what it says. spots: what stays bright, each one of
 *   'selector' (all it finds, framed as one) | { sel, live } (live: taps go through to the app) |
 *   { area } (a part of the screen: song, chain, phrase, inst; navrows / editrows: the title and the
 *   rows around the cursor) | { map: true } (the mini-map) | { mapLetter } (one letter of it).
 * tasks: one after the other. say: what to do; result: what happened; spots and codes (computer keys);
 *   allow(ev): the one key input the app may take; setup; done(app, state); page: where it takes you.
 * play: PLAY may start the song, and taps itself after 3 seconds.
 */
export const TOUR = [
  { page: 'song', text: 'HI, THIS IS GROOVEBOX: A POCKET STUDIO TO TURN YOUR PHONE INTO A TRACKER WITH A SYNTH ENGINE, EFFECTS, FREQUENCY MODULATION AND MUCH MORE. LET US TAKE A DEMO SONG APART, FROM THE WHOLE SONG DOWN TO ONE SOUND.' },
  { page: 'song', text: 'SONG IS THE ARRANGEMENT: 8 TRACKS SIDE BY SIDE, EACH ROW ONE PART. EVERY NUMBER IS A CHAIN. PRESS PLAY TO START THE SONG.', spots: [{ area: 'song' }, key('start')], codes: ['Space'], play: true },
  { page: 'song', text: 'THIS IS YOUR MAP, IT HIGHLIGHTS YOUR CURRENT PAGE. USE SHIFT + ARROWS TO MOVE ON THE MAP.', spots: [{ map: true }] },
  { page: 'song', text: 'ARROWS MOVE THE CURSOR. HOLD SHIFT AND PRESS AN ARROW TO CHANGE PAGE.', tasks: [
    { say: 'PRESS ↓ ONCE', result: 'THE CURSOR MOVED ONE ROW DOWN', spots: [arrow('down'), { area: 'navrows' }], codes: ['ArrowDown'],
      setup: (app, s) => { const c = navCell(app.project); Object.assign(app.ui.song, { row: c.row, col: c.col }); s.row = c.row; },
      allow: (ev) => ev.type === 'move' && ev.dir === 'down', done: (app, s) => app.ui.song.row === s.row + 1 },
    DEEPER('NOW HOLD SHIFT AND PRESS →', 'THE CHAIN UNDER THE CURSOR IS OPEN', 'chain', [{ area: 'navrows' }, { map: true }]),
  ] },
  { page: 'chain', text: 'A CHAIN LINES UP PHRASES AND CAN TRANSPOSE EACH ONE. GO ONE LEVEL DEEPER:', tasks: [
    DEEPER('HOLD SHIFT AND PRESS →', 'THE PHRASE IS OPEN', 'phrase', [{ area: 'chain' }],
      (app) => { const rows = app.project.chains[app.ui.chainId] ?? []; app.ui.chain.row = Math.max(0, rows.findIndex((r) => r.p !== null)); }),
  ] },
  { page: 'phrase', text: 'A PHRASE HOLDS 16 STEPS: NOTE, VOLUME, INSTRUMENT AND 3 COMMANDS, SUCH AS CHORD, RETRIG OR SLIDE.', spots: [{ area: 'phrase' }] },
  { page: 'phrase', text: 'NOW YOU: WRITE A NOTE INTO AN EMPTY STEP, CHANGE IT AND DELETE IT AGAIN. THE SONG STAYS AS IT WAS.', edit: true, tasks: [
    { say: 'TAP EDIT', result: 'A NOTE IS WRITTEN', spots: [key('a'), { area: 'editrows' }], codes: ['KeyX'],
      allow: (ev) => ev.type === 'a', done: (app, s) => s.ph[s.row].n !== null },
    { say: 'HOLD EDIT, THEN PRESS ↑', result: 'THE NOTE IS AN OCTAVE HIGHER', spots: [key('a'), arrow('up'), { area: 'editrows' }], codes: ['KeyX', 'ArrowUp'],
      setup: (app, s) => { s.n = s.ph[s.row].n; }, allow: (ev) => ev.type === 'edit' && ev.dir === 'up', done: (app, s) => s.ph[s.row].n !== null && s.ph[s.row].n !== s.n },
    { say: 'TAP THE LINK BETWEEN OPTION AND EDIT', result: 'THE NOTE IS DELETED', spots: [{ sel: '[data-chord]', live: true }, { area: 'editrows' }], codes: ['KeyZ', 'KeyX'],
      allow: (ev) => ev.type === 'del', done: (app, s) => s.ph[s.row].n === null },
  ] },
  { page: 'phrase', text: 'EVERY NOTE PLAYS AN INSTRUMENT. OPEN THE ONE OF THE FIRST NOTE:', tasks: [
    DEEPER('HOLD SHIFT AND PRESS →', 'THIS IS ITS INSTRUMENT', 'inst', [{ area: 'editrows' }],
      (app) => { const ph = app.project.phrases[app.ui.phraseId] ?? []; app.ui.phrase.row = Math.max(0, ph.findIndex((st) => st.i !== null && st.i !== undefined)); app.ui.phrase.col = 0; }),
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

/** A song cell with a chain and another chain right below it (for ↓, then SHIFT + → into that chain). */
export function navCell(p) {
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
/** Reading time before NEXT opens: about a quarter second a word, 1.5 to 5 seconds. */
const readTime = (text) => Math.max(1500, Math.min(5000, text.split(' ').length * 230));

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
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"><span class="tour-fill"></span><span class="tour-label"></span></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const svg = el.querySelector('.tour-dim'), path = svg.querySelector('path'), lights = el.querySelector('.tour-lights');
  const bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail'), cap = el.querySelector('.tour-cap');
  const nextBtn = el.querySelector('[data-tour="next"]'), fill = el.querySelector('.tour-fill'), label = el.querySelector('.tour-label');
  const deck = document.getElementById('deck');
  let i = 0, alive = true, raf = 0, watch = 0, timer = 0, ready = 0;
  let task = -1, taskDone = false, state = {}, editCopy = null; // the task of this bubble, its state, the phrase the edit tasks change

  /** The line under the text: a task (YOUR TURN), what it did (DONE) or a state; it fades in when it changes. */
  const caption = (t, kind = '') => {
    const text = t ? `${kind === 'turn' ? 'YOUR TURN: ' : kind === 'done' ? 'DONE: ' : ''}${t}` : '';
    if (cap.textContent === text) return;
    cap.hidden = !t; cap.textContent = text; cap.dataset.kind = kind;
    cap.classList.remove('tour-fade'); void cap.offsetWidth; cap.classList.add('tour-fade');
    place();
  };
  const current = () => { const step = TOUR[i]; return step.tasks?.[task] ?? step; };
  /** The pages this bubble may show now: where it started and where its tasks so far lead. */
  const pagesNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task + 1).map((t) => t.page).filter(Boolean)]; };
  /** Where the bubble belongs now: the page of the last task already done, else where it started. */
  const pageNow = () => { const step = TOUR[i]; return [step.page, ...(step.tasks ?? []).slice(0, task + (taskDone ? 1 : 0)).map((t) => t.page).filter(Boolean)].pop(); };
  /** NEXT opens after the reading time (its bar fills meanwhile); during a task it waits for the task. */
  const openNext = (ms, text) => {
    ready = performance.now() + ms;
    label.textContent = text;
    nextBtn.classList.add('is-waiting');
    fill.style.transition = 'none'; fill.style.width = '0%'; void fill.offsetWidth;
    fill.style.transition = `width ${ms}ms linear`; fill.style.width = '100%';
    clearTimeout(nextBtn.t); nextBtn.t = setTimeout(() => nextBtn.classList.remove('is-waiting'), ms);
  };
  const lockNext = (text) => { ready = Infinity; label.textContent = text; nextBtn.classList.add('is-waiting'); fill.style.transition = 'none'; fill.style.width = '0%'; };

  function place() {
    if (!alive) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const raw = spotRects(app, current().spots ?? TOUR[i].spots).map((r) => ({ ...grow(r), live: r.live }));
    const holes = merge(raw);
    // the darkening: the whole page with a hole for every light; it also takes the taps outside them
    svg.setAttribute('width', vw); svg.setAttribute('height', vh); svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    path.setAttribute('d', `M0 0H${vw}V${vh}H0Z` + holes.map((r) => `M${r.left} ${r.top}V${r.bottom}H${r.right}V${r.top}Z`).join(''));
    // a frame on every light; lights that are not live keep their taps from the app
    const html = holes.map((r) => `<div class="tour-ring" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('')
      + raw.filter((r) => !r.live).map((r) => `<div class="tour-block" style="left:${r.left}px;top:${r.top}px;width:${r.right - r.left}px;height:${r.bottom - r.top}px"></div>`).join('');
    if (lights.innerHTML !== html) lights.innerHTML = html;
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
    const tops = [anchor.bottom + 16, anchor.top - h - 16, ...holes.flatMap((r) => [r.bottom + 16, r.top - h - 16]), vh - h - 8, 8]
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
    const side = Math.abs(best.top - (anchor.bottom + 16)) < 1 ? 'top' : Math.abs(best.top + h - (anchor.top - 16)) < 1 ? 'bottom' : null;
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

  // the app takes only the input the task asks for, once (a second press in a hurry does nothing); if
  // that one input did not do the task, the task takes it again a moment later
  let used = false;
  app.setInputGate?.((ev) => {
    const step = TOUR[i];
    if (step.play) return ev.type === 'play' && !app.player.playing;
    const t = step.tasks?.[task];
    if (!t || taskDone || used || !t.allow(ev, app, state)) return false;
    used = true;
    setTimeout(() => { if (alive && TOUR[i].tasks?.[task] === t && !t.done(app, state)) used = false; }, 400);
    return true;
  });

  function startTask(k) {
    task = k; taskDone = false; used = false;
    const t = TOUR[i].tasks[k];
    t.setup?.(app, state);
    app.dirty?.();
    caption(t.say, 'turn');
    lockNext('NEXT →');
    // a way on if a task cannot be done (it should not happen): after 20 seconds NEXT skips it
    clearTimeout(nextBtn.s);
    nextBtn.s = setTimeout(() => { if (alive && TOUR[i].tasks?.[task] === t && !taskDone) openNext(0, 'SKIP STEP'); }, 20000);
    replace();
  }

  function show() {
    const step = TOUR[i];
    clearInterval(watch); clearTimeout(timer);
    restoreEdit();
    task = -1; taskDone = false; state = {};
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
    // a calm entrance: the bubble and the lights fade in
    bubble.classList.remove('tour-enter'); lights.classList.remove('tour-enter'); void bubble.offsetWidth;
    bubble.classList.add('tour-enter'); lights.classList.add('tour-enter');
    if (step.tasks) startTask(0);
    else openNext(readTime(step.text), i === TOUR.length - 1 ? 'DONE' : 'NEXT →');
    // PLAY: tap it, or it taps itself after 3 seconds
    let left = 3;
    const playLine = () => caption(app.player.playing ? 'THE SONG PLAYS' : `TAP PLAY, OR IT STARTS BY ITSELF IN ${left}`, app.player.playing ? '' : 'turn');
    if (step.play) playLine();
    let ticks = 0, seen = '';
    watch = setInterval(() => {
      if (!alive) return;
      const ui = app.ui;
      // the right page: the one the bubble (or its task) is about
      if (!pagesNow().includes(ui.screen)) { goTo(app, pageNow()); app.dirty?.(); replace(); }
      // the edit tasks work on one step: the cursor stays on it
      if (step.edit && editCopy && (ui.phrase.row !== state.row || ui.phrase.col !== 0)) { ui.phrase.row = state.row; ui.phrase.col = 0; app.dirty?.(); }
      if (step.play) {
        if (!app.player.playing && left > 0 && ++ticks % 4 === 0) {
          left--;
          if (!left) { setKeyDown(deck, 'start', true); app.input({ type: 'play' }); setTimeout(() => setKeyDown(deck, 'start', false), 300); }
        }
        playLine();
      }
      // the lights follow the page and the cursor
      const now = [ui.screen, ui.song.row, ui.song.top, ui.chain.row, ui.phrase.row].join();
      if (now !== seen) { seen = now; replace(); }
      // a task done: say what happened, pause, then the next task, or NEXT after the last one
      const t = step.tasks?.[task];
      if (t && !taskDone && t.done(app, state)) {
        taskDone = true;
        caption(t.result, 'done');
        const last = task === step.tasks.length - 1;
        if (last) openNext(1400, 'NEXT →');
        else timer = setTimeout(() => startTask(task + 1), 1800);
      }
    }, 250);
    replace();
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    clearInterval(watch); clearTimeout(timer); clearTimeout(nextBtn.t); clearTimeout(nextBtn.s);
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
    if (performance.now() < ready) return; // still reading, or the task is not done yet
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function onKey(e) {
    // the keys of this bubble or task go to the app (arrows, left Shift, X = EDIT, Z = OPTION, Space = PLAY);
    // every other key stays here
    if ((current().codes ?? TOUR[i].codes ?? []).includes(e.code)) return;
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) next(); }
    else e.preventDefault();
  }

  // on release of the tap, like the menu: a quick second tap has no click on phones (no double-tap zoom)
  let downOn = null;
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); downOn = e.target.closest('[data-tour]'); });
  el.addEventListener('pointerup', (e) => {
    const t = e.target.closest('[data-tour]');
    if (!t || t !== downOn) return;
    downOn = null;
    if (t.dataset.tour === 'skip') close(true); else next();
  });
  el.addEventListener('click', (e) => e.preventDefault());
  window.addEventListener('resize', place);
  window.addEventListener('keydown', onKey, true);
  show();
  return { close: () => close(true), next, step: () => i, task: () => task };
}
