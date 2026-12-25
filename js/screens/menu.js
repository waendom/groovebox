// Menu over any view, in levels. Level 1 is a map of all views (also of those the small map beside the pages
// leaves out for the moment: hiddenViews in map.js) with ALL KEYS and UNDO below it. The help of the view opens with the ? key of the top bar
// (helpState). The gamepad controls only the eight deck keys.
// The view you are in is inverse everywhere; the menu cursor is a [ ] frame, never inverse.
import { Grid } from '../ui/grid.js';
import { VIEWS, home, neighbour, viewPath, mapViews } from './map.js';
import { keyText, putArrows } from '../ui/panel.js';
import { MANUAL } from './manual.js';

export const GLOBAL = [
  ['SHIFT+ARROW', 'GO TO ANOTHER PAGE'], ['PLAY', 'PLAY / STOP'], ['SHIFT+PLAY', 'PLAY SONG'],
  ['B+PLAY', 'SOLO TRACK'], ['B+SHIFT', 'MUTE TRACK'], ['B+SHIFT+PLAY', 'CLEAR MUTES, SOLOS'],
  ['SHIFT+B, SHIFT+A', 'SELECT, PASTE'], ['A+B', 'DELETE'],
  ['A+B HOLD+ARROW', 'DELETE SEVERAL'], ['REC', 'RECORDING ON / OFF'], ['REC REC', 'RECORD WITH A COUNT-IN'],
  ['REC HELD', 'WHAT YOU JUST PLAYED'], ['A+REC', 'KEEP THIS MOMENT'],
  ['SHIFT+REC', 'KEEP THE LAST 20 SECONDS'], ['B+REC', 'WRITE WHAT YOU JUST PLAYED'],
  ['REH', 'PLAY WITHOUT RECORDING'],
  ['PC: Y X LSHIFT SPACE', 'OPT EDIT SHIFT PLAY'], ['PC: A-Ä R Q C/V M', 'PIANO REC REH OCT MARK'],
];
const LABEL = { song: 'SONG', chain: 'CHAIN', phrase: 'PHRASE', inst: 'INST', project: 'PROJECT', mixer: 'MIXER', fx: 'FX', mods: 'MODS', pads: 'PADS', voice: 'DRUMSYN', turing: 'TURING', rhythm: 'RHYTHM', band: 'BAND', jam: 'JAM', skip: 'SKIP', groove: 'GROOVE', step: 'NOTE', curves: 'CURVES', macros: 'MACROS' };
const COLX = [1, 5, 12, 20, 29, 36];
const yOf = (r) => 6 + r * 2;
const LIST = ['keys', 'undo', 'redo', 'history'];
const LIST_Y = 15;
const HELP_KEYS = 4;

function wrapText(text, width) {
  const lines = [];
  let line = '';
  for (const w of text.split(' ')) {
    if ((line + ' ' + w).trim().length > width) { lines.push(line.trim()); line = w; } else line += ' ' + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function keyRows(g, keys, y0) {
  keys.forEach(([key, v], i) => {
    const k = keyText(key);
    const x = Math.max(15, [...k].length + 1);
    g.put(0, y0 + i, k, 'a').put(x, y0 + i, v.slice(0, 42 - x));
  });
}

/** Fresh menu state, cursor on the view you are in. */
export function menuState(screenId) {
  return { open: true, level: 'map', cur: home(screenId), mapCur: home(screenId) };
}
/** The help of the view, opened with the ? key; OPT closes it again. */
export function helpState(screenId) {
  return { ...menuState(screenId), level: 'help', cur: 'help', via: 'help' };
}
/** The chapter of the manual that belongs to the page you are on (an instrument page: the one of its type). */
export function chapterOf(app) {
  const { ui, project: p } = app, id = ui.perf && ui.screen === 'song' ? 'perform' : ui.screen;
  const at = (key) => MANUAL.findIndex((c) => c.on.includes(key));
  const type = id === 'inst' ? at(`inst:${p.instruments[ui.instId]?.type}`) : -1;
  return Math.max(0, type >= 0 ? type : at(id) >= 0 ? at(id) : at(home(id)));
}
/** What JAM HISTORY opens with on a page (screens/history.js contextOf), as a line of its help. */
const HELD = { macros: 'YOUR LAST MACRO MOVES', macro: 'YOUR LAST MACRO MOVES', fx: 'YOUR LAST KNOB MOVES', inst: 'YOUR LAST KNOB MOVES', voice: 'YOUR LAST KNOB MOVES', pads: 'YOUR LAST HITS AND MOVES', mixer: 'YOUR LAST FADER MOVES',
  phrase: 'WHAT THIS TRACK PLAYED', chain: 'WHAT THIS TRACK PLAYED', step: 'WHAT THIS TRACK PLAYED', curves: 'YOUR LAST KNOB MOVES', turing: 'WHAT IT REALLY PLAYED', rhythm: 'WHAT IT REALLY PLAYED', lanes: 'WHAT THEY REALLY PLAYED',
  band: 'WHAT ALL OF THEM PLAYED', jam: 'WHAT ALL OF THEM PLAYED', song: 'ALL YOU DID AND HEARD' };
function helpOf(app, screen) {
  const help = (screen.helpFor ? screen.helpFor(app) : screen.help) ?? { about: '', keys: [] }, held = HELD[app.ui.screen];
  if (!held || help.keys.length < 4 || help.keys.length > 21) return help;
  return { ...help, keys: [...help.keys.slice(0, 4), ['REC HELD', held], ...help.keys.slice(4)] };
}

export function renderMenu(app, screen, screenId) {
  const g = new Grid();
  const m = app.ui.menu;
  const here = home(screenId);
  const help = helpOf(app, screen);
  const perfHere = app.ui.perf && here === 'song';
  const head = m.level === 'map' || m.level === 'keys' ? ' MENU ' : ' HELP ';
  g.put(0, 0, head, 'i').put(7, 0, perfHere ? 'SONG/PERFORM' : viewPath(screenId), 'h t');
  g.ox = 1; // like the pages: one cell from the frame
  // the help window has two tabs: this page's keys, and the manual (MORE KEYS has its own line there)
  if (m.via === 'help' && m.level !== 'more') {
    const onMan = m.level === 'manual' || m.level === 'manpage';
    g.put(0, 1, ' THIS PAGE ', onMan ? 'd' : 'i').put(12, 1, ' MANUAL ', onMan ? 'i' : 'd');
    g.zone(0, 1, 11, 1, 'Help for this page', 'data-item="tabhelp"').zone(12, 1, 8, 1, 'Manual', 'data-item="tabman"');
  }
  if (m.level === 'manual') {
    // two columns (the chapters in order, down the left one first), clear of the key line at the bottom
    const half = Math.ceil(MANUAL.length / 2);
    MANUAL.forEach((c, i) => {
      const x = i < half ? 1 : 22, y = 3 + (i % half);
      g.put(x, y, '▸', 'a').put(x + 2, y, c.title, m.mcat === i ? 'i c' : 'h');
      g.zone(x, y, 20, 1, c.title, `data-item="man${i}"`);
    });
    g.put(0, 20, 'EDIT', 'a').put(5, 20, 'READ', 'd').put(11, 20, 'OPT', 'a').put(15, 20, 'CLOSE', 'd').put(24, 20, 'PAGE HELP', 'd');
    putArrows(g, 22, 20, '←', 'a');
    g.zone(11, 20, 9, 1, 'Close', 'data-item="back"');
    return g;
  }
  if (m.level === 'manpage') {
    const pages = manualPages(m.mcat);
    m.mpage = Math.max(0, Math.min(pages.length - 1, m.mpage ?? 0));
    g.put(0, 2, MANUAL[m.mcat].title, 'a').put(30, 2, `PAGE ${m.mpage + 1}/${pages.length}`, 'd');
    pages[m.mpage].forEach((l, i) => g.put(0, 3 + i, l.t, l.h ? 'a' : undefined));
    g.put(0, 20, '◀ PREV', m.mpage ? 'a' : 'd').put(8, 20, 'NEXT ▶', m.mpage < pages.length - 1 ? 'a' : 'd').put(16, 20, 'OPT', 'a').put(20, 20, 'CONTENTS', 'd');
    g.zone(0, 20, 6, 1, 'Previous page', 'data-item="mprev"').zone(8, 20, 6, 1, 'Next page', 'data-item="mnext"').zone(16, 20, 12, 1, 'Contents', 'data-item="back"');
    return g;
  }

  if (m.level === 'map') {
    // one line per SELECT+arrow step
    g.put(10, yOf(0), '─').put(18, yOf(0), '─').put(27, yOf(0), '─').put(34, yOf(0), '─');
    const views = mapViews(app, m.cur);
    // RHYTHM belongs to TURING and JAM to BAND, not to CHAIN above them
    g.put(18, yOf(VIEWS.rhythm.r), '─').put(18, yOf(VIEWS.jam.r), '─');
    // a vertical line between two views that sit on top of each other
    const at = new Set(Object.values(views).map((v) => `${v.c}:${v.r}`));
    for (const v of Object.values(views)) if (v.c !== VIEWS.rhythm.c || v.r < 0) if (at.has(`${v.c}:${v.r + 1}`)) g.put(COLX[v.c] + 1, yOf(v.r) + 1, '│', 'd');
    for (const [id, v] of Object.entries(views)) {
      const x = COLX[v.c], y = yOf(v.r), l = LABEL[id];
      if (!(id === 'skip' && app.ui.skipNew && !app.ui.blink && id !== here)) g.put(x, y, l, id === here && !perfHere ? 'i' : id === 'skip' && app.ui.skipNew ? 'a' : v.soon ? 'd' : '');
      if (id === m.cur) g.put(x - 1, y, '[', 'a').put(x + l.length, y, ']', 'a');
      g.zone(x, y, l.length, 1, `Go to ${v.name}`, `data-go="${id}"`);
    }
    // performance mode: a blinking F left of SONG while it is on
    if (app.ui.perf) {
      g.put(3, yOf(0), '─');
      if (app.ui.blink) g.put(COLX[0], yOf(0), 'F', perfHere ? 'i' : 'a');
      g.zone(COLX[0], yOf(0), 2, 1, 'Go to PERFORM', 'data-go="perform"');
    }
    const n = app.undoCount(), r = app.redoCount();
    const items = { keys: 'ALL KEYS', undo: n ? `UNDO (${n})` : 'UNDO (NOTHING TO UNDO)', redo: r ? `REDO (${r})` : 'REDO (NOTHING TO REDO)', history: app.recorder?.tape.bars.length && app.recorder.on ? 'JAM HISTORY (OR HOLD REC)' : 'JAM HISTORY (PLAY FIRST)' };
    LIST.forEach((id, i) => {
      const y = LIST_Y + i, l = items[id];
      g.put(1, y, '▸', 'a').put(3, y, l, (id === 'undo' && !n) || (id === 'redo' && !r) ? 'd' : '');
      if (m.cur === id) g.put(2, y, '[', 'a').put(3 + l.length, y, ']', 'a');
      g.zone(1, y, l.length + 2, 1, l, `data-item="${id}"`);
    });
    g.put(0, 20, 'EDIT', 'a').put(5, 20, 'OPEN', 'd').put(11, 20, 'OPT', 'a').put(15, 20, 'CLOSE', 'd').put(27, 20, 'MOVE', 'd');
    putArrows(g, 22, 20, '←↑↓→', 'a');
    g.zone(11, 20, 9, 1, 'Close menu', 'data-close="1"');
    return g;
  }

  if (m.level === 'help') {
    const about = wrapText(help.about, 42).slice(0, 3);
    about.forEach((l, i) => g.put(0, 2 + i, l));
    keyRows(g, help.keys.slice(0, HELP_KEYS), 3 + about.length);
    const more = help.keys.length - HELP_KEYS;
    if (more > 0) {
      const y = 4 + about.length + HELP_KEYS;
      const l = `MORE (${more})`;
      g.put(1, y, '▸', 'a').put(2, y, '[', 'a').put(3, y, l).put(3 + l.length, y, ']', 'a');
      g.zone(1, y, l.length + 3, 1, 'More keys', 'data-item="more"');
    }
  } else if (m.level === 'more') {
    g.put(0, 1, 'MORE KEYS', 'd');
    keyRows(g, help.keys.slice(HELP_KEYS), 2);
  } else if (m.level === 'keys') {
    g.put(0, 1, 'EVERYWHERE', 'd');
    keyRows(g, GLOBAL, 2);
  }
  const canOpen = m.level === 'help' && help.keys.length > HELP_KEYS;
  let x = 0;
  if (canOpen) { g.put(0, 20, 'EDIT', 'a').put(5, 20, 'MORE', 'd'); x = 11; }
  g.put(x, 20, 'OPT', 'a').put(x + 4, 20, 'BACK', 'd');
  if (m.via === 'help' && m.level === 'help') putArrows(g, x + 10, 20, '→', 'a').put(x + 12, 20, 'MANUAL', 'd');
  g.zone(x, 20, 8, 1, 'Back', 'data-item="back"');
  return g;
}

/** A manual category as pages of 16 lines, each line { t, h } (h: a subheading). A paragraph that starts with
 *  "# " begins a section: a blank line above it (not at the top of a page). A section that does not fit on the
 *  rest of a page starts on the next one; one longer than a page breaks between paragraphs, and its heading keeps
 *  at least one paragraph with it. Other paragraphs follow on the next line, without a blank line. */
export function manualPages(i) {
  const sections = [[]];
  MANUAL[i].text.split('\n').forEach((para) => {
    if (para.startsWith('# ')) sections.push([[{ t: para.slice(2), h: true }]]);
    else sections.at(-1).push(wrapText(para, 42).map((t) => ({ t })));
  });
  const pages = [];
  let page = [];
  const full = () => { if (page.length) pages.push(page); page = []; };
  const size = (paras) => paras.reduce((n, p) => n + p.length, 0);
  sections.filter((sec) => sec.length).forEach((sec) => {
    const [head, ...rest] = sec[0][0]?.h ? [sec[0], ...sec.slice(1)] : [[], ...sec];
    const room = () => 16 - page.length - (page.length ? 1 : 0);
    if (page.length && size(sec) > room() && (size(sec) <= 16 || head.length + (rest[0]?.length ?? 0) > room())) full();
    if (page.length) page.push({ t: '' });
    page.push(...head);
    rest.forEach((p) => {
      if (page.length + p.length > 16) full();
      p.forEach((l) => { if (page.length === 16) full(); page.push(l); });
    });
  });
  full();
  return pages.length ? pages : [[{ t: '' }]];
}

function open(app, what) {
  const m = app.ui.menu;
  if (what === 'tabhelp') { m.level = 'help'; return; }
  if (what === 'tabman') { m.level = 'manual'; m.mcat ??= chapterOf(app); return; }
  if (what.startsWith?.('man') && what !== 'manual') { m.mcat = +what.slice(3); m.level = 'manpage'; m.mpage = 0; return; }
  if (what === 'mprev') { m.mpage = Math.max(0, (m.mpage ?? 0) - 1); return; }
  if (what === 'mnext') { m.mpage = Math.min(manualPages(m.mcat).length - 1, (m.mpage ?? 0) + 1); return; }
  if (what === 'undo') { app.closeMenu(); app.undo(); return; }
  if (what === 'redo') { app.closeMenu(); app.redo(); return; }
  if (what === 'history') { app.closeMenu(); app.openHistory(); return; }
  if (what === 'keys') { m.level = what; m.cur = what; return; }
  if (what === 'more') { if (m.level === 'help') m.level = 'more'; return; }
  if (what === 'back') { back(app); return; }
  app.closeMenu();
  app.goView(what);
}

function back(app) {
  const m = app.ui.menu;
  if (m.level === 'more') m.level = 'help';
  else if (m.level === 'manpage') m.level = 'manual';
  else if ((m.level === 'help' || m.level === 'manual') && m.via === 'help') app.closeMenu();
  else if (m.level !== 'map') m.level = 'map';
  else app.closeMenu();
}

/** A tap on a list entry or on BACK. */
export function menuTap(app, what) { open(app, what); }

export function menuInput(app, ev) {
  const m = app.ui.menu;
  if (ev.type === 'b') { back(app); return true; }
  if (m.level === 'manual') {
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) m.mcat = (m.mcat + (ev.dir === 'up' ? MANUAL.length - 1 : 1)) % MANUAL.length;
    if (ev.type === 'move' && ev.dir === 'left') m.level = 'help';
    if (ev.type === 'a' || ev.type === 'aDouble' || (ev.type === 'move' && ev.dir === 'right')) { m.level = 'manpage'; m.mpage = 0; }
    return true;
  }
  if (m.level === 'manpage') {
    if (ev.type === 'move') open(app, ev.dir === 'left' || ev.dir === 'up' ? 'mprev' : 'mnext');
    return true;
  }
  if (m.level !== 'map') {
    if (ev.type === 'a' && m.level === 'help') open(app, 'more');
    if (ev.type === 'move' && ev.dir === 'right' && m.via === 'help' && m.level === 'help') { m.level = 'manual'; m.mcat ??= chapterOf(app); }
    return true;
  }
  if (ev.type === 'move' || ev.type === 'nav') {
    const i = LIST.indexOf(m.cur);
    if (i < 0) {
      // on the map: the arrows walk it like SELECT+arrow; below the map the list starts
      const n = neighbour(m.cur, ev.dir, mapViews(app, m.cur));
      if (n) { m.cur = n; m.mapCur = n; } else if (ev.dir === 'down') m.cur = LIST[0];
    } else if (ev.dir === 'up') m.cur = i > 0 ? LIST[i - 1] : m.mapCur;
    else if (ev.dir === 'down') m.cur = LIST[Math.min(LIST.length - 1, i + 1)];
    return true;
  }
  if (ev.type === 'a' || ev.type === 'aDouble') { open(app, m.cur); return true; }
  return true; // everything else is swallowed while the menu is open
}
