// Shared screen furniture, the same on every page:
//   line 0   the page and what it shows           line 1   the track, and one fact about the page (who)
//   cols 1-29, lines 2-18   the page's own area: it starts where SONG's rows start, one cell from the frame
//   cols 32-42   transport, track levels, map, the notes of the phrase (roll.js): one cell from the frame as well
//   line 19  info        line 20   key hints
import { VIEWS, home, mapViews, tallMap } from '../screens/map.js';
import { rollSvg, ROLL_W, ROLL_H } from './roll.js';
import { CW, LH } from './grid.js';
import { hex, noteName } from '../state/notes.js';
import { conv } from '../state/schema.js';
import { watch, turned } from '../state/morph.js';
import { heldPairs } from './modhints.js';
import { bankFrom, bankTracks } from '../state/tracks.js';

const X = 32, W = 11;
export const PAGE_X = 1, PAGE_W = 29;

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

// ▶ and ■ as pixels in the same 8 x 8 field, centred on the capitals beside them (rows 4..13 of a line)
const RUNS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="0" y="${5 + i}" width="${2 * Math.min(i + 1, 8 - i)}" height="1"/>`).join('');
const STANDS = '<rect x="0" y="5" width="8" height="8"/>';

export const rightPanel = (g, app, screenId) => g.screen(() => {
  const { project: p, ui, engine, player } = app;
  g.gfx(X, 0, 1, 1, player.playing ? RUNS : STANDS, `arrow arrow-${player.playing ? 'a' : 'd'}`);
  g.put(X + 2, 0, p.bpm.toFixed(1), 'h').put(X + 8, 0, 'BPM', 'd');
  if (!engine.running) g.put(X, 1, 'TAP = SOUND', 'r');
  else if (ui.play) g.put(X, 1, 'POS', 'd').put(X + 4, 1, `${hex(ui.play.row)}:${hex(ui.play.step)}`);
  else g.put(X, 1, 'POS', 'd').put(X + 4, 1, '--:--', 'd');

  // the eight tracks: the note each plays and how loud
  const from = bankFrom(ui.track), banks = p.tracks.length > 8;
  if (banks) g.put(X, 2, `BANK ${from ? 'B' : 'A'}`, 'a').put(X + 7, 2, from ? '9-16' : ' 1-8', 'd').zone(X, 2, W, 1, 'The other bank', 'data-bank="1"');
  else g.put(X, 2, 'TRACK LEVEL', 'd');
  const now = engine.now;
  const solo = p.tracks.some((t) => t.solo);
  bankTracks(p, ui.track).forEach((i, k) => {
    const t = p.tracks[i], y = 3 + k, far = i > 8 ? 3 : 2; // (two digits need one more cell)
    g.put(X, y, String(i + 1), i === ui.track ? 'i p' : 'd');
    if (t.mute || (solo && !t.solo)) { g.put(X + far, y, 'MUTE', 'r'); return; }
    const n = ui.mon[i];
    g.put(X + far, y, noteName(n ?? null), n === null || n === undefined ? 'd' : '');
    const h = engine.hits[i];
    const lvl = h.time < 0 || now < h.time ? 0 : h.level * Math.exp(-(now - h.time) / 0.22);
    meter(g, X + 4 + far, y, lvl, W - 4 - far);
  });

  const views = mapViews(app), here = home(screenId);
  if (!views[here] && VIEWS[here]) views[here] = VIEWS[here];
  // Levels, map and roll stand under each other, centred, with the same room between them: 16 px from letter to letter
  // (the levels end 183 px down). The map's letters stand half a line lower (s-v) for that; a tall map has 8 px.
  // MAP_Y: the line of SONG, CHAIN, PHRASE, INST, MACROS on the small map
  const tall = tallMap(app, views), MAP_Y = tall ? 13 : 12, half = tall ? '' : ' v', room = tall ? 8 : 16, foot = 17; // foot: how far down a letter reaches in its line, with the shadow it throws
  const mapEnd = (MAP_Y + Math.max(0, ...Object.values(views).map((v) => v.r))) * LH + foot + (tall ? 0 : 8), rollY = Math.min(mapEnd + room, 19 * LH - ROLL_H);
  // live recording state, over the levels
  const ry = 2;
  if (ui.rec) {
    const counting = player.playing && player.countInEnd && engine.now < player.countInEnd;
    g.put(X, ry, ' '.repeat(W)).put(X, ry, counting ? 'COUNT-IN' : 'REC', 'i r').put(X + (counting ? 9 : 4), ry, `T${ui.track + 1}`, 'r');
    if (ui.rehearse && !counting) g.put(X + 7, ry, 'REH', 'a');
  } else if (ui.rehearse) g.put(X, ry, ' '.repeat(W)).put(X, ry, 'REHEARSAL', 'a');
  // LEARN of a macro (macros.js) runs over the pages until one goes back to K
  if (ui.learn) {
    const n = turned(p, ui.learn.tr, watch(p, ui.learn.tr, [ui.instId], ui.learn.was)).length;
    const y = Math.round(rollY / LH); // in place of the roll
    g.put(X, y, ` LEARN ${ui.learn.k + 1} `, ui.blink ? 'i a' : 'a b').put(X, y + 1, `${n} KNOB${n === 1 ? '' : 'S'}`, 'h').put(X + 8, y + 1, n ? '▸ K' : '', 'a b');
    g.zone(X, y, W, 2, 'Learning done', 'data-go="macros"');
  } else g.gfx(X + (W - (ROLL_W - 2) / CW) / 2, rollY / LH, ROLL_W / CW, ROLL_H / LH, rollSvg(app), 'roll');

  // above the levels: CLIP while the mix goes over 0 dBFS, or NOT SAVED when the autosave failed
  const alarm = ui.clipUntil > performance.now() ? 'CLIP >0 DB' : ui.saveError ? 'NOT SAVED!' : '';
  if (alarm) g.put(X, 2, ' '.repeat(W)).put(X, 2, alarm, 'i r');

  // mini-map: single letters like the M8 (rows -2..3, columns 0..5), two cells apart and centred under TRACK
  // LEVEL; the view you are in is inverse
  const mx = (c) => X + 2 * c - 1;
  const perfHere = ui.perf && here === 'song';
  for (const [id, v] of Object.entries(views)) {
    const cls = id === here && !perfHere ? 'i' : v.r === views[here]?.r ? '' : 'd';
    // while a macro learns, the way back to it blinks
    if (id === 'macros' && ui.learn) { if (ui.blink) g.put(mx(v.c), MAP_Y + v.r, 'K', `a m${half}`); }
    // a new skip back recording: its S blinks until you go there
    else if (id === 'skip' && ui.skipNew && id !== here) { if (ui.blink) g.put(mx(v.c), MAP_Y + v.r, 'S', `a m${half}`); }
    else g.put(mx(v.c), MAP_Y + v.r, v.code, `${cls ? `${cls} ` : ''}m${half}`);
    // the map can be tapped to go there, like the menu's list of views (S also ends PERFORM)
    if (id !== here || perfHere) g.zone(mx(v.c) - 0.5, MAP_Y + v.r + (tall ? 0 : 0.5), 2, 1, `Go to ${v.name}`, `data-go="${id}"`);
  }
  // performance mode: a blinking F left of S, only while it is on
  if (ui.perf) {
    if (ui.blink) g.put(mx(0), MAP_Y, 'F', `${perfHere ? 'i' : 'a'} m${half}`);
    if (!perfHere) g.zone(mx(0) - 0.5, MAP_Y + (tall ? 0 : 0.5), 2, 1, 'Go to PERFORM', 'data-go="perform"');
  }
});

/** Line 19: segments [[text, cls], ...]; a pending message replaces it. */
export function info(g, app, segs) {
  const m = app.ui.msg;
  if (m && performance.now() < m.until) segs = [[m.text, 'h']];
  let x = 0;
  g.screen(() => segs.forEach(([t, c = '']) => { g.put(x, 19, t, c); x += [...t].length; }));
}

/** Line 20: [[key, label], ...] keys in accent, labels dim. */
let held = [], hintApp = null;
/** main.js: the keys of SHIFT ('select'), EDIT ('a'), OPTION ('b') held for a moment (in that order), and the app. */
export function setHintMods(app, keys) { hintApp = app; held = keys; }

/** The hint line (line 20): the page's pairs [key spec, label]; while SHIFT, EDIT or OPTION is held, what
 *  that key does here instead (modhints.js), after the held key(s): "SHIFT+ → CHAIN  ↑ PROJECT ...". */
export const hints = (g, pairs) => g.screen(() => {
  const wide = g.back && !held.length ? 34 : 43;
  if (wide < 43) g.put(35, 20, 'OPT', 'a').put(39, 20, 'BACK', 'd');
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
});

/**
 * Line 0: the page in bold, after it what it shows. A page inside another has the way to it before its name
 * (◂INST/FILTER, a tap goes back), and the hint line ends in OPT BACK. From here on the page draws in its own area.
 */
export function title(g, text, sub) {
  const at = text.lastIndexOf('/') + 1, x = at ? 1 : 0;
  g.back = !!at;
  g.screen(() => {
    if (at) g.put(0, 0, '◂', 'a').put(x, 0, text.slice(0, at), 'd').zone(0, 0, at + 1, 1, `Back to ${text.slice(0, at - 1)}`, 'data-back="1"');
    g.put(x + at, 0, text.slice(at), 'h t');
    if (sub) g.put(x + [...text].length + 1, 0, [...sub].slice(0, 29 - x - [...text].length).join(''));
  });
  g.ox = PAGE_X;
}

/**
 * Line 1, the same on every page: TRACK and its number, once, then what the page works on there: the track's
 * name, an instrument (inst: its number) or nothing where line 0 names the instrument (inst: false). At the
 * right end of the page's area: extra (a text, or segments [[text, cls], ...]), else the track's effects that
 * are on and its level. channel: the name of a channel that is no track (MASTER, INPUT).
 */
export function who(g, app, { inst = null, extra = null, channel = null } = {}) {
  const { project: p, ui } = app, t = p.tracks[ui.track];
  let x = 0;
  const put = (text, cls) => { g.put(x, 1, text, cls); x += [...text].length + 1; };
  const fx = p.fx[ui.track].slots.map((s, i) => (s.on ? 'ABCD'[i] : '')).join('');
  const facts = extra === null ? (channel ? [] : [[fx && 'FX ', 'd'], [fx, 'a'], [` ${conv.db(t.vol)}`, 'd']]) : typeof extra === 'string' ? [[extra, 'd']] : extra;
  g.screen(() => {
    if (channel) put(channel);
    else {
      put('TRACK', 'd');
      put(String(ui.track + 1));
      if (inst === null) put(t.name);
      else if (inst !== false) { put('INST', 'd'); put(`${hex(inst)} ${p.instruments[inst]?.name ?? 'EMPTY'}`.slice(0, 11)); }
    }
    const width = (segs) => segs.reduce((n, [s]) => n + [...s].length, 0), end = PAGE_X + PAGE_W;
    // too long: the level goes first
    const segs = extra === null && end - width(facts) < x ? facts.slice(0, 2) : facts;
    let at = end - width(segs);
    if (at >= x) segs.forEach(([s, c = '']) => { g.put(at, 1, s, c); at += [...s].length; });
  });
}

/** Tabs of a page: the open one bold, the others tappable. cells: [x, name, zone data]. */
export function tabs(g, y, cells, open) {
  cells.forEach(([x, name, data], i) => g.put(x, y, name, i === open ? 'h b' : 'd').zone(x, y, name.length + 1, 1, name, data));
}
