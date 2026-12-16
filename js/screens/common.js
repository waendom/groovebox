// Shared editing helpers: unused numbers, cloning, selection and clipboard.
import { emptyChain, emptyPhrase } from '../state/demo.js';
import { clone } from '../state/presets.js';

export const wrap = (v, n) => ((v % n) + n) % n;
export const STEP = { left: -1, right: 1, up: 16, down: -16 };
export const MOVE = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

const chainEmpty = (ch) => !ch || ch.every((r) => r.p === null);
const phraseEmpty = (ph) => !ph || ph.every((s) => s.n === null && s.v === null && s.i === null && s.fx.every((f) => !f));

export function usedChains(p) {
  const s = new Set();
  p.song.forEach((row) => row.forEach((c) => { if (c !== null) s.add(c); }));
  return s;
}
export function usedPhrases(p) {
  const s = new Set();
  Object.values(p.chains).forEach((ch) => ch.forEach((r) => { if (r.p !== null) s.add(r.p); }));
  return s;
}

/** M8 "new unused": the lowest number that is empty and not used anywhere. */
export function newChain(p) {
  const used = usedChains(p);
  for (let i = 0; i < 256; i++) if (!used.has(i) && chainEmpty(p.chains[i])) { p.chains[i] = emptyChain(); return i; }
  return null;
}
export function newPhrase(p) {
  const used = usedPhrases(p);
  for (let i = 0; i < 256; i++) if (!used.has(i) && phraseEmpty(p.phrases[i]) && !p.motion?.[i]) { p.phrases[i] = emptyPhrase(); return i; }
  return null;
}
export function newInstrumentId(p) {
  for (let i = 1; i < 256; i++) if (!p.instruments[i]) return i;
  return null;
}

export function cloneChain(p, id, deep = false) {
  const n = newChain(p);
  if (n === null) return null;
  p.chains[n] = clone(p.chains[id]);
  if (deep) {
    for (const r of p.chains[n]) {
      if (r.p === null) continue;
      const np = clonePhrase(p, r.p);
      if (np === null) break;
      r.p = np;
    }
  }
  return n;
}
export function clonePhrase(p, id) {
  const n = newPhrase(p);
  if (n !== null) {
    p.phrases[n] = clone(p.phrases[id]);
    if (p.motion?.[id]) p.motion[n] = clone(p.motion[id]);
  }
  return n;
}
export function cloneInstrument(p, id) {
  const n = newInstrumentId(p);
  if (n !== null) p.instruments[n] = clone(p.instruments[id]);
  return n;
}

/* ---------- selection, clipboard and placing (SONG, CHAIN, PHRASE, TABLE) ----------
   A grid view describes itself as a spec: { view, rows, fields, field(col), colOf(f), kind(f),
   get(r, f), set(r, f, v), cur() → { r, c }, goto(r, c) }. A field is one value of a row (a phrase
   command spans two cursor columns but is one field); kinds say where a value may go (a note only
   into a note column, a command into any command column).
   SHIFT+OPT selects (green), arrows extend it; OPT copies, EDIT+OPT cuts, OPT+arrows lifts the block to
   move it. SHIFT+EDIT with something copied in this view: the block waits at the cursor in red, with
   its values, over the cells it would overwrite; arrows (or OPT+arrows) move it, EDIT places it, OPT
   cancels. Moving waits the same way. Nothing changes before EDIT, so one undo takes it back. */
export function selRect(sel, r, f) {
  if (!sel) return null;
  return { r0: Math.min(sel.r, r), r1: Math.max(sel.r, r), f0: Math.min(sel.f, f), f1: Math.max(sel.f, f) };
}
export const inRect = (R, r, f) => !!R && r >= R.r0 && r <= R.r1 && f >= R.f0 && f <= R.f1;

const cellsOf = (spec, R) => {
  const cells = [];
  for (let r = R.r0; r <= R.r1; r++) {
    const row = [];
    for (let f = R.f0; f <= R.f1; f++) row.push(clone(spec.get(r, f) ?? null));
    cells.push(row);
  }
  return cells;
};
const kindsOf = (spec, R) => Array.from({ length: R.f1 - R.f0 + 1 }, (_, j) => spec.kind(R.f0 + j));
const fitsAt = (spec, kinds, f) => f >= 0 && f + kinds.length <= spec.fields && kinds.every((k, j) => spec.kind(f + j) === k);
/** The field nearest to want where a block of these kinds fits, or null. */
function fitField(spec, kinds, want) {
  for (let d = 0; d < spec.fields; d++) {
    if (fitsAt(spec, kinds, want - d)) return want - d;
    if (fitsAt(spec, kinds, want + d)) return want + d;
  }
  return null;
}
/** The waiting block one step on: rows stay inside the view, fields go to the next place they fit. */
function shiftPlace(spec, P, dir) {
  const h = P.cells.length;
  if (dir === 'up' || dir === 'down') P.r = Math.max(0, Math.min(spec.rows - h, P.r + (dir === 'up' ? -1 : 1)));
  else {
    const d = dir === 'left' ? -1 : 1;
    for (let f = P.f + d; f >= 0 && f < spec.fields; f += d) if (fitsAt(spec, P.kinds, f)) { P.f = f; break; }
  }
  spec.goto(P.r, spec.colOf(P.f));
}
const placing = (app, spec) => (app.ui.place?.view === spec.view ? app.ui.place : null);

/** The text a cell of a grid view gets for selection and placing: 'i r' red (where the block goes), 'i g' green (selected), '' none. */
export function markOf(app, spec) {
  const P = placing(app, spec);
  if (P) {
    const h = P.cells.length, w = P.kinds.length;
    return (r, col) => { const f = spec.field(col); return r >= P.r && r < P.r + h && f >= P.f && f < P.f + w ? 'i r' : ''; };
  }
  const cur = spec.cur();
  const R = app.ui.sel?.view === spec.view ? selRect(app.ui.sel, cur.r, spec.field(cur.c)) : null;
  return (r, col) => (R && inRect(R, r, spec.field(col)) ? 'i g' : '');
}
/** The selection of this view as rows × fields, or null. */
export function selectionOf(app, spec) {
  const cur = spec.cur();
  return app.ui.sel?.view === spec.view ? selRect(app.ui.sel, cur.r, spec.field(cur.c)) : null;
}
/** Info and hints while selecting or placing, else null (the view shows its own). */
export function selLines(app, spec) {
  const P = placing(app, spec);
  if (P) return { info: [[`${P.from ? 'MOVE' : 'PASTE'} ${P.cells.length}x${P.kinds.length}: `, 'h'], ['RED CELLS GET OVERWRITTEN', '']], hints: [['A', 'PLACE'], ['ARROWS', 'MOVE'], ['B', 'CANCEL']] };
  const R = selectionOf(app, spec);
  if (R) return { info: [[`${R.r1 - R.r0 + 1} ROWS x ${R.f1 - R.f0 + 1} COLUMNS SELECTED`, 'h']], hints: [['B', 'COPY'], ['A+B', 'CUT'], ['B+ARROWS', 'MOVE']] };
  return null;
}
/** SHIFT+EDIT PASTE first in the hints while something copied in this view waits. */
export const pasteHint = (app, view, pairs) => (app.ui.clip?.view === view ? [['SHIFT+A', 'PASTE'], ...pairs] : pairs);
/** Draws the view with the waiting block written in (and, when moving, taken from where it was), then puts every cell back. */
export function withPlacing(app, spec, draw) {
  const P = placing(app, spec);
  if (!P) return draw();
  const keep = [];
  const put = (r, f, v) => { if (r < 0 || r >= spec.rows || f < 0 || f >= spec.fields) return; keep.push([r, f, clone(spec.get(r, f) ?? null)]); spec.set(r, f, v); };
  if (P.from) for (let r = P.from.r0; r <= P.from.r1; r++) for (let f = P.from.f0; f <= P.from.f1; f++) put(r, f, null);
  P.cells.forEach((row, i) => row.forEach((v, j) => put(P.r + i, P.f + j, clone(v))));
  try { return draw(); } finally { for (const [r, f, v] of keep.reverse()) spec.set(r, f, v); }
}

/**
 * Selection, copy, cut, paste and move for a grid view. Returns true when the event was used.
 */
export function gridEdit(app, ev, spec) {
  const { ui } = app;
  const cur = spec.cur();
  const P = placing(app, spec);
  if (P) {
    if (ev.type === 'move' || ev.type === 'opt') { shiftPlace(spec, P, ev.dir); return true; }
    if (ev.type === 'a' || ev.type === 'aDouble' || ev.type === 'paste') {
      if (P.from) for (let r = P.from.r0; r <= P.from.r1; r++) for (let f = P.from.f0; f <= P.from.f1; f++) spec.set(r, f, null);
      P.cells.forEach((row, i) => row.forEach((v, j) => spec.set(P.r + i, P.f + j, clone(v))));
      ui.place = null; ui.placedAt = performance.now();
      app.msg(P.from ? 'MOVED' : 'PASTED');
      return true;
    }
    if (ev.type === 'b' || ev.type === 'selToggle') { ui.place = null; app.msg('CANCELLED'); return true; }
    return ['edit', 'del', 'clone', 'deepClone', 'aUp'].includes(ev.type);
  }
  if (ev.type === 'selToggle') {
    if (ui.sel?.view === spec.view) { ui.sel = null; app.msg('SELECTION OFF'); }
    else { ui.sel = { view: spec.view, r: cur.r, f: spec.field(cur.c) }; app.msg('SELECTING: THE ARROWS GROW IT'); }
    return true;
  }
  if (ev.type === 'paste') {
    const cl = ui.clip;
    if (!cl || cl.view !== spec.view) { app.msg('NOTHING COPIED HERE: SHIFT+OPT SELECTS'); return true; }
    const f = fitField(spec, cl.kinds, spec.field(cur.c));
    if (f === null) { app.msg('DOES NOT FIT IN THESE COLUMNS'); return true; }
    ui.sel = null;
    ui.place = { view: spec.view, cells: cl.cells, kinds: cl.kinds, r: Math.max(0, Math.min(spec.rows - cl.cells.length, cur.r)), f, from: null };
    spec.goto(ui.place.r, spec.colOf(f));
    app.msg('RED SHOWS WHERE IT GOES. EDIT PLACES IT');
    return true;
  }
  if (ui.sel?.view !== spec.view) return false;
  const R = selRect(ui.sel, cur.r, spec.field(cur.c));
  const size = `${R.r1 - R.r0 + 1}x${R.f1 - R.f0 + 1}`;
  if (ev.type === 'b') { ui.clip = { view: spec.view, cells: cellsOf(spec, R), kinds: kindsOf(spec, R) }; ui.sel = null; app.msg(`COPIED ${size}. SHIFT+EDIT PASTES`); return true; }
  if (ev.type === 'del') {
    ui.clip = { view: spec.view, cells: cellsOf(spec, R), kinds: kindsOf(spec, R) };
    for (let r = R.r0; r <= R.r1; r++) for (let f = R.f0; f <= R.f1; f++) spec.set(r, f, null);
    ui.sel = null; app.msg(`CUT ${size}. SHIFT+EDIT PASTES`); return true;
  }
  if (ev.type === 'opt') {
    // OPT+arrow: the block lifts and waits in red, one step on; EDIT puts it there
    ui.sel = null;
    ui.place = { view: spec.view, cells: cellsOf(spec, R), kinds: kindsOf(spec, R), r: R.r0, f: R.f0, from: R };
    shiftPlace(spec, ui.place, ev.dir);
    app.msg('MOVE: ARROWS, EDIT PLACES, OPT CANCELS');
    return true;
  }
  if (ev.type === 'clone' || ev.type === 'deepClone') { ui.sel = null; return false; }
  // while selecting, EDIT and EDIT+arrows change nothing (EDIT is half of EDIT+OPT)
  return ['a', 'aDouble', 'edit'].includes(ev.type);
}
