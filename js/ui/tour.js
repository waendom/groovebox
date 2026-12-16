// TOUR: twelve speech bubbles over the app, under a minute. Opens by itself on the first visit (no
// autosave yet) and from PROJECT > TOUR. The app introduces itself, what it is for, what it can do
// and which parts do what; it changes pages on its own (SONG, CHAIN, PHRASE, INST, PROJECT) and points
// at keys and the screen. NEXT on the first bubble starts the demo song. SKIP ends it at any time.
// While it is open it takes every tap and key, so nothing is changed by accident.

export const TOUR_KEY = 'groovebox.tour';

/**
 * text: the bubble; go: the page it shows first; at: what it points at (selectors, each one framed as
 * a whole, 'map' = the letters of the mini-map), none = in the middle of the screen.
 */
export const TOUR = [
  { text: 'HI, I AM GROOVEBOX: A POCKET STUDIO THAT TURNS YOUR PHONE INTO A TRACKER AND A SAMPLER. NEXT STARTS THE DEMO SONG.', go: 'song' },
  { text: 'SONG IS THE ARRANGEMENT: 8 TRACKS SIDE BY SIDE, EACH ROW ONE PART. EVERY NUMBER IS A CHAIN.', go: 'song', at: ['#screen'] },
  { text: 'ARROWS MOVE THE CURSOR. HOLD SHIFT AND PRESS AN ARROW TO CHANGE PAGE. PLAY STARTS AND STOPS.', at: ['.dpad', '[data-key="select"]', '[data-key="start"]'] },
  { text: 'A CHAIN LINES UP PHRASES AND CAN TRANSPOSE EACH ONE.', go: 'chain', at: ['#screen'] },
  { text: 'A PHRASE HOLDS 16 STEPS: NOTE, VOLUME, INSTRUMENT AND 3 COMMANDS, SUCH AS CHORD, RETRIG OR SLIDE.', go: 'phrase', at: ['#screen'] },
  { text: 'EDIT WRITES, EDIT + ARROWS CHANGES VALUES. OPTION OPENS LISTS AND TOOLS. THE BRIDGE BETWEEN THEM DELETES.', at: ['[data-key="a"]', '[data-key="b"]', '[data-chord]'] },
  { text: 'FIVE INSTRUMENT TYPES: MODULAR SYNTH, SAMPLER, DRUM KIT, MACRYSYN AND FM SYNTH, EACH WITH MODS AND A TABLE.', go: 'inst', at: ['#screen'] },
  { text: 'THE MAP SHOWS WHERE YOU ARE. TAP A LETTER TO JUMP: MIXER, 37 EFFECTS, GROOVE, TURING MACHINE AND MORE.', at: ['map'] },
  { text: 'THE PIANO PLAYS THE CURRENT INSTRUMENT, + AND - SHIFT IT. IN A PHRASE IT WRITES THE NOTES.', at: ['[data-note]', '[data-oct]'] },
  { text: 'REC RECORDS WHAT YOU PLAY INTO THE SONG, REH PRACTISES WITHOUT WRITING. SHIFT + REC KEEPS THE LAST 20 SECONDS.', at: ['[data-rec]', '[data-reh]'] },
  { text: 'RECORD WITH THE MIC, CHOP SAMPLES, LAUNCH CHAINS LIVE IN PERFORM MODE AND EXPORT WAV OR STEMS HERE.', go: 'project', at: ['#screen'] },
  { text: '? EXPLAINS EVERY PAGE AND HOLDS THE MANUAL, THE MENU SHOWS ALL PAGES. THIS TOUR RESTARTS IN PROJECT.', go: 'song', at: ['[data-help]', '[data-menu]'] },
];

/** Whether the tour was finished or skipped in this browser. */
export function tourSeen() {
  try { return localStorage.getItem(TOUR_KEY) === 'done'; } catch { return false; }
}

/* ---------- pages ---------- */
/** A song cell to open: the first row with at least half the tracks, a melodic track first. */
function songCell(p) {
  const rows = p.song.map((r, i) => [i, r.filter((c) => c !== null).length]).filter(([, n]) => n);
  const row = (rows.find(([, n]) => n >= 4) ?? rows[0] ?? [0])[0];
  const col = [5, 4, 3, 6, 7, 0, 1, 2].find((c) => p.song[row]?.[c] !== null && p.song[row]?.[c] !== undefined) ?? 0;
  return { row, col };
}

/** Show a page the way the keys get there (each page from the one before it, with its cursor context). */
function goTo(app, id) {
  const { ui, project: p } = app;
  ui.menu.open = false;
  if (id === 'song' || id === 'project') { if (ui.screen !== id) app.goView(id === 'project' ? 'project' : 'song'); return; }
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
    app.goView('inst');
  }
}

/* ---------- drawing ---------- */
/** The rectangle around everything a selector finds (or the mini-map's letters). */
function rectOf(sel) {
  const els = sel === 'map' ? document.querySelectorAll('#screen .s-m') : document.querySelectorAll(sel);
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const el of els) {
    const x = el.getBoundingClientRect();
    if (!x.width && !x.height) continue;
    l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom);
  }
  return l === Infinity ? null : { left: l, top: t, right: r, bottom: b };
}
const union = (rs) => rs.reduce((u, x) => ({ left: Math.min(u.left, x.left), top: Math.min(u.top, x.top), right: Math.max(u.right, x.right), bottom: Math.max(u.bottom, x.bottom) }));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Start the tour. hooks.play(): start the demo song (the first NEXT is a tap, so audio may start);
 * hooks.end(skipped): called when it closes.
 */
export function startTour(app, hooks = {}) {
  document.querySelector('.tour')?.remove();
  const el = document.createElement('div');
  el.className = 'tour';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Tour of the app');
  el.innerHTML = `<div class="tour-frames"></div>
    <div class="tour-bubble" aria-live="polite">
      <div class="tour-text"></div>
      <div class="tour-row"><span class="tour-count"></span><button type="button" class="tour-btn" data-tour="skip">SKIP</button><button type="button" class="tour-btn tour-btn--next" data-tour="next"></button></div>
      <div class="tour-tail"></div>
    </div>`;
  document.body.appendChild(el);
  const frames = el.querySelector('.tour-frames'), bubble = el.querySelector('.tour-bubble'), tail = el.querySelector('.tour-tail');
  let i = 0, alive = true, raf = 0;

  function place() {
    if (!alive) return;
    const step = TOUR[i];
    const rects = (step.at ?? []).map(rectOf).filter(Boolean);
    frames.innerHTML = rects.map((x) => `<div class="tour-frame" style="left:${x.left - 4}px;top:${x.top - 4}px;width:${x.right - x.left + 8}px;height:${x.bottom - x.top + 8}px"></div>`).join('');
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = bubble.offsetWidth, h = bubble.offsetHeight;
    if (!rects.length) {
      bubble.style.left = `${Math.round((vw - w) / 2)}px`;
      bubble.style.top = `${Math.round((vh - h) / 2)}px`;
      tail.hidden = true;
      return;
    }
    const u = union(rects), cx = (u.left + u.right) / 2;
    const below = vh - u.bottom >= h + 20, above = u.top >= h + 20;
    let top, side;
    if (below && (!above || u.top + u.bottom < vh)) { top = u.bottom + 14; side = 'top'; }
    else if (above) { top = u.top - h - 14; side = 'bottom'; }
    else { top = clamp(u.bottom - h - 10, 8, vh - h - 8); side = null; } // a large target: inside its lower edge
    const left = clamp(Math.round(cx - w / 2), 8, Math.max(8, vw - w - 8));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${Math.round(top)}px`;
    tail.hidden = !side;
    if (side) {
      tail.dataset.side = side;
      tail.style.left = `${Math.round(clamp(cx - left, 16, w - 16))}px`;
    }
  }

  function show() {
    const step = TOUR[i];
    if (step.go) goTo(app, step.go);
    app.dirty?.();
    el.querySelector('.tour-text').textContent = step.text;
    el.querySelector('.tour-count').textContent = `${i + 1}/${TOUR.length}`;
    el.querySelector('[data-tour="next"]').textContent = i === TOUR.length - 1 ? 'DONE' : 'NEXT →';
    // after the page has drawn: two frames
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(place); });
  }

  function close(skipped) {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    el.remove();
    window.removeEventListener('resize', place);
    window.removeEventListener('keydown', onKey, true);
    if (app.ui.screen !== 'song') goTo(app, 'song');
    app.dirty?.();
    hooks.end?.(skipped);
  }

  function next() {
    if (i === 0) hooks.play?.();
    if (i >= TOUR.length - 1) { close(false); return; }
    i++;
    show();
  }

  function onKey(e) {
    // the tour keeps every key from the app while it is open
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) next(); }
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
