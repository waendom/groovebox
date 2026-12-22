// Shared screen furniture: right status column (cols 30-41), info line (19), key hints (20).
import { VIEWS, home, mapViews } from '../screens/map.js';
import { hex, noteName } from '../state/notes.js';
import { watch, turned } from '../state/morph.js';
import { heldPairs } from './modhints.js';

const X = 30;

/**
 * Key names as printed on the controls: the A key says EDIT, the B key says OPT (OPTION).
 * Key specs in the code still use A and B ("A+B", "SEL+A", "A A"); this turns them into the
 * labels on the keys. Only whole tokens are changed, so slot names like "A/B" stay.
 */
export function keyText(spec) {
  return spec
    .replace(/(^|[\s+(])A A(?=$|[\s+,:)])/g, '$1EDIT×2')
    .replace(/(^|[\s+(])A(?=$|[\s+,:)])/g, '$1EDIT')
    .replace(/(^|[\s+(])B(?=$|[\s+,:)])/g, '$1OPT');
}

// pixel arrows for the bottom line, in place of the font's: rects [x, y, w, h] in one 8 x 17 cell. They sit
// like the font's + (columns 1..7, centre column 4 and row 9; capitals stand in rows 4..13): across 7 x 5 px,
// up and down 5 x 7 px, a solid head on a one-pixel shaft. ← followed by → joins into one double arrow.
const ARROWS = {
  '→': [[1, 9, 4, 1], [5, 7, 1, 5], [6, 8, 1, 3], [7, 9, 1, 1]],
  '←': [[4, 9, 4, 1], [3, 7, 1, 5], [2, 8, 1, 3], [1, 9, 1, 1]],
  '↑': [[4, 6, 1, 1], [3, 7, 3, 1], [2, 8, 5, 1], [4, 9, 1, 4]],
  '↓': [[4, 6, 1, 4], [2, 10, 5, 1], [3, 11, 3, 1], [4, 12, 1, 1]],
};
const JOIN = [8, 9, 1, 1]; // the pixel between ← and a → after it
/** Text with the arrows drawn as pixel graphics (the cells keep a space), in the colour of the style. */
export function putArrows(g, x, y, text, cls = '') {
  const chars = [...text];
  g.put(x, y, chars.map((c) => (ARROWS[c] ? ' ' : c)).join(''), cls);
  const codes = cls.split(' ');
  const tone = codes.includes('a') ? 'a' : codes.includes('d') ? 'd' : codes.includes('h') ? 'h' : '';
  chars.forEach((c, i) => {
    if (!ARROWS[c]) return;
    const rects = c === '←' && chars[i + 1] === '→' ? [...ARROWS[c], JOIN] : ARROWS[c];
    g.gfx(x + i, y, 1, 1, rects.map(([rx, ry, w, h]) => `<rect x="${rx}" y="${ry}" width="${w}" height="${h}"/>`).join(''), `arrow${tone ? ` arrow-${tone}` : ''}`);
  });
  return g;
}

function meter(g, x, y, v, w) {
  const on = Math.round(Math.max(0, Math.min(1, v)) * w);
  g.put(x, y, '■'.repeat(on), 'a').put(x + on, y, '·'.repeat(w - on), 'd');
}

export function rightPanel(g, app, screenId) {
  const { project: p, ui, engine, player } = app;
  g.put(X, 0, player.playing ? '▶' : '■', player.playing ? 'a' : 'd').put(X + 2, 0, p.bpm.toFixed(1), 'h').put(X + 8, 0, 'BPM', 'd');
  if (!engine.running) g.put(X, 1, 'TAP=SOUND ON', 'r');
  else if (ui.play) g.put(X, 1, 'POS', 'd').put(X + 4, 1, `${hex(ui.play.row)}:${hex(ui.play.step)}`);
  else g.put(X, 1, 'POS', 'd').put(X + 4, 1, '--:--', 'd');

  const now = engine.now;
  const solo = p.tracks.some((t) => t.solo);
  p.tracks.forEach((t, i) => {
    const y = 3 + i;
    g.put(X, y, String(i + 1), i === ui.track ? 'i p' : 'd');
    if (t.mute || (solo && !t.solo)) { g.put(X + 2, y, 'MUTE', 'r'); return; }
    const n = ui.mon[i];
    g.put(X + 2, y, noteName(n ?? null), n === null || n === undefined ? 'd' : '');
    const h = engine.hits[i];
    const lvl = h.time < 0 || now < h.time ? 0 : h.level * Math.exp(-(now - h.time) / 0.22);
    meter(g, X + 6, y, lvl, 6);
  });

  // live recording state
  if (ui.rec) {
    const counting = player.playing && player.countInEnd && engine.now < player.countInEnd;
    g.put(X, 2, counting ? 'COUNT-IN' : 'REC', 'i r').put(X + (counting ? 9 : 4), 2, `T${ui.track + 1}`, 'r');
    if (ui.rehearse && !counting) g.put(X + 7, 2, 'REH', 'a');
  } else if (ui.rehearse) g.put(X, 2, 'REHEARSAL', 'a');
  // menu hint, or CLIP while the mix goes over 0 dBFS, or NOT SAVED when the autosave failed
  if (ui.clipUntil > performance.now()) g.put(X, 12, 'CLIP >0 DB', 'i r');
  else if (ui.saveError) g.put(X, 12, 'NOT SAVED!', 'i r');
  else if (!ui.learn) g.put(X, 12, 'HELP, MENU ↗', 'd');
  // LEARN of a macro (macros.js) runs over the pages until one goes back to K
  if (ui.learn) {
    const n = turned(p, ui.learn.tr, watch(p, ui.learn.tr, [ui.instId], ui.learn.was)).length;
    g.put(X, 11, ` LEARN ${ui.learn.k + 1} `, ui.blink ? 'i a' : 'a b').put(X, 12, `${n} KNOB${n === 1 ? '' : 'S'}`, 'h').put(X + 9, 12, n ? '▸ K' : '', 'a b');
    g.zone(X, 11, 12, 2, 'Learning done', 'data-go="macros"');
  }

  // mini-map: single letters like the M8 (rows -1..2, columns 0..5); the view you are in is inverse.
  // Columns 1..5 sit centred under HELP, MENU (12 cells): two cells apart, moved half a cell left
  // (class m), so the letters stand at X+1.5, X+3.5 .. X+9.5 and their touch zones with them.
  const mx = (c) => X + c * 2;
  const here = home(screenId);
  const perfHere = ui.perf && here === 'song';
  const views = mapViews(app);
  if (!views[here] && VIEWS[here]) views[here] = VIEWS[here];
  for (const [id, v] of Object.entries(views)) {
    const cls = id === here && !perfHere ? 'i' : v.r === views[here]?.r ? '' : 'd';
    // while a macro learns, the way back to it blinks
    if (id === 'macros' && ui.learn) { if (ui.blink) g.put(mx(v.c), 15 + v.r, 'K', 'a m'); }
    // a new skip back recording: its S blinks until you go there
    else if (id === 'skip' && ui.skipNew && id !== here) { if (ui.blink) g.put(mx(v.c), 15 + v.r, 'S', 'a m'); }
    else g.put(mx(v.c), 15 + v.r, v.code, cls ? `${cls} m` : 'm');
    // the map can be tapped to go there, like the menu's list of views (S also ends PERFORM)
    if (id !== here || perfHere) g.zone(mx(v.c) - 1, 15 + v.r, 2, 1, `Go to ${v.name}`, `data-go="${id}"`);
  }
  // performance mode: a blinking F left of S, only while it is on
  if (ui.perf) {
    if (ui.blink) g.put(mx(0), 15, 'F', perfHere ? 'i m' : 'a m');
    if (!perfHere) g.zone(mx(0) - 1, 15, 2, 1, 'Go to PERFORM', 'data-go="perform"');
  }
}

/** Line 19: segments [[text, cls], ...]; a pending message replaces it. */
export function info(g, app, segs) {
  const m = app.ui.msg;
  if (m && performance.now() < m.until) segs = [[m.text, 'h']];
  let x = 0;
  segs.forEach(([t, c = '']) => { g.put(x, 19, t, c); x += [...t].length; });
}

/** Line 20: [[key, label], ...] keys in accent, labels dim. */
let held = [], hintApp = null;
/** main.js: the keys of SHIFT ('select'), EDIT ('a'), OPTION ('b') held for a moment (in that order), and the app. */
export function setHintMods(app, keys) { hintApp = app; held = keys; }

/** The hint line (line 20): the page's pairs [key spec, label]; while SHIFT, EDIT or OPTION is held, what
 *  that key does here instead (modhints.js), after the held key(s): "SHIFT+ → CHAIN  ↑ PROJECT ...". */
export function hints(g, pairs) {
  const wide = g.back && !held.length ? 33 : 42;
  if (wide < 42) g.put(34, 20, 'OPT', 'a').put(38, 20, 'BACK', 'd');
  let x = 0;
  let list = pairs;
  if (held.length && hintApp) {
    const h = heldPairs(hintApp, held, pairs);
    g.put(0, 20, h.prefix, 'h');
    x = [...h.prefix].length + 1;
    list = h.pairs;
  }
  list.forEach(([key, l]) => {
    const k = keyText(key);
    if (x + [...k].length + [...l].length + 1 > wide) return;
    putArrows(g, x, 20, k, 'a');
    x += [...k].length + 1;
    putArrows(g, x, 20, l, 'd');
    x += [...l].length + 2;
  });
}

/**
 * Line 0: the page in bold, after it what it shows. A page inside another has the way to it before its name
 * (◂INST/FILTER, a tap goes back), and the hint line ends in OPT BACK.
 */
export function title(g, text, sub) {
  const at = text.lastIndexOf('/') + 1, x = at ? 1 : 0;
  g.back = !!at;
  if (at) g.put(0, 0, '◂', 'a').put(x, 0, text.slice(0, at), 'd').zone(0, 0, at + 1, 1, `Back to ${text.slice(0, at - 1)}`, 'data-back="1"');
  g.put(x + at, 0, text.slice(at), 'h b');
  if (sub) g.put(x + [...text].length + 1, 0, [...sub].slice(0, 28 - x - [...text].length).join(''));
}
/** Tabs of a page: the open one bold on a thick line, the others tappable on a thin one. cells: [x, name, zone data]. */
export function tabs(g, y, cells, open) {
  const end = Math.max(...cells.map(([x, name]) => x + name.length));
  let line = `<rect class="px-d" x="0" y="16" width="${end * 8}" height="1"/>`;
  cells.forEach(([x, name, data], i) => {
    g.put(x, y, name, i === open ? 'h b' : 'd').zone(x, y, name.length + 1, 1, name, data);
    if (i === open) line += `<rect class="px" x="${x * 8}" y="15" width="${name.length * 8}" height="3"/>`;
  });
  g.gfx(0, y, end, 1, line);
}
