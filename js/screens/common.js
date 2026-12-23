// Shared editing helpers: unused numbers, cloning, selection and clipboard.
import { freeUid } from '../state/band.js';
import { emptyChain, emptyPhrase } from '../state/demo.js';
import { hex } from '../state/notes.js';
import { clone } from '../state/presets.js';

export const wrap = (v, n) => ((v % n) + n) % n;
export const STEP = { left: -1, right: 1, up: 16, down: -16 };
export const MOVE = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

const chainEmpty = (ch) => !ch || ch.every((r) => r.p === null);
const phraseEmpty = (ph) => !ph || ph.every((s) => s.n === null && s.v === null && s.i === null && !s.locks?.length && !s.micro && !s.notes?.length && s.fx.every((f) => !f));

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
  if (n === null) return n;
  p.instruments[n] = clone(p.instruments[id]);
  // a copy keeps the way it is played, but goes its own way from here on
  if (p.machines?.[id]) { p.machines[n] = clone(p.machines[id]); delete p.machines[n].old; }
  const player = p.band?.players[id];
  if (player) {
    p.band.players[n] = { ...clone(player), uid: freeUid(p.band) };
    for (const l of p.band.links.filter((x) => x.b === id)) p.band.links.push({ ...l, b: n });
  }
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
// A copied reference dropped on the same number is a request for a
// separate object. Plan the whole block first, without reserving project
// slots during drawing. A repeated ID stays linked inside the copied block.
const references = {
  song:   { kind: 'chain',  key: 'chains',      label: 'CHAIN' },
  chain:  { kind: 'phrase', key: 'phrases',     label: 'PHRASE' },
  phrase: { kind: 'i',      key: 'instruments', label: 'INST' },
};
function planPaste(p, spec, P, independent = false) {
  P.canCopy = false;
  P.preview = P.cells;
  P.copies = null;
  P.error = null;
  const ref = references[spec.view];
  if (!ref || P.from || P.cut) return;
  if (!P.kinds.includes(ref.kind)) return;
  const objects = p[ref.key];
  const matches = [];
  P.cells.forEach((row, i) => row.forEach((id, j) => {
    if (P.kinds[j] !== ref.kind || id == null) return;
    P.canCopy = true;
    if (independent || id === spec.get(P.r + i, P.f + j)) matches.push({ i, j, id });
  }));
  if (!matches.length) return;
  let taken;
  if (ref.kind === 'chain') taken = usedChains(p);
  else if (ref.kind === 'phrase') taken = usedPhrases(p);
  else {
    taken = new Set([0]);
    for (const ph of Object.values(p.phrases)) for (const step of ph) if (step.i != null) taken.add(step.i);
    for (const tm of Object.values(p.turing ?? {})) if (tm?.recv != null) taken.add(tm.recv);
  }
  for (const row of P.cells) row.forEach((v,j) => { if (P.kinds[j] === ref.kind) taken.add(v); });
  const free = n => !taken.has(n) && (ref.kind === 'chain'
    ? chainEmpty(objects[n]) && !objects[n]?.some(r => r.t)
    : ref.kind === 'phrase' ? phraseEmpty(objects[n]) && !p.motion?.[n] : !objects[n]);
  const ids = new Map(), preview = P.cells.map(row => row.slice());
  for (const { i, j, id } of matches) {
    if (!objects[id]) { P.error = 'MISSING ' + ref.label + ' ' + hex(id); return; }
    if (!ids.has(id)) {
      let n = (id + 1) & 255;
      while (n !== id && !free(n)) n = (n + 1) & 255;
      if (n === id) { P.error = 'NO FREE ' + ref.label + 'S'; return; }
      taken.add(n);
      ids.set(id, n);
    }
    preview[i][j] = ids.get(id);
  }
  P.preview = preview;
  P.copies = ids;
  const [a,b] = ids.entries().next().value;
  P.message = ids.size === 1 ? ref.label + ' ' + hex(a) + ' TO ' + hex(b) : ids.size + ' NEW ' + ref.label + 'S';
}
// The same allocator serves the PHRASE TOOLS action and a pasted block.
export function phraseCopyTarget(app) {
  const { project: p, ui } = app;
  const chain = p.chains[ui.chainId], row = ui.chain.row, id = ui.phraseId;
  if (!chain || chain[row]?.p !== id || !p.phrases[id]) return {error:'OPEN FROM CHAIN'};
  const dest = chain.findIndex((r,i) => i > row && r.p === null && !r.t);
  if (dest < 0) return {error:'NO EMPTY ROW BELOW'};
  const plan = {view:'chain', cells:[[id]], kinds:['phrase'], r:dest, f:0};
  planPaste(p, {view:'chain'}, plan, true);
  return plan;
}

export function duplicatePhrase(app) {
  const { project: p, ui } = app, plan = phraseCopyTarget(app);
  if (plan.error) return plan.error;
  const chain = p.chains[ui.chainId];
  const id = plan.preview[0][0];
  duplicateReferences(app, plan);
  chain[plan.r] = {p:id, t:chain[ui.chain.row].t};
  ui.chain.row = plan.r;
  ui.phraseId = id;
  ui.placedAt = performance.now();
  ui.tools.row = 0;
  app.go('phrase');
  return plan.message;
}
function duplicateReferences(app, P) {
  const ref = references[P.view], p = app.project;
  for (const [source, id] of P.copies) {
    p[ref.key][id] = clone(p[ref.key][source]);
    if (ref.kind === 'phrase' && p.motion?.[source]) p.motion[id] = clone(p.motion[source]);
    app.ui.last[ref.kind === 'i' ? 'inst' : ref.kind] = id;
  }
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
  if (P?.error || P?.copies) return { info: [[P.error ?? 'DUPLICATE ' + P.message, 'h']],
    hints: P.error ? [['ARROWS', 'MOVE'], ['B', 'CANCEL']] : [['A', 'PLACE'], ['ARROWS', 'MOVE'], ['B', 'CANCEL']] };
  if (P?.canCopy) return { info: [['EDIT LINKS. SHIFT+EDIT DUPLICATES.', 'h']],
    hints: [['A', 'LINK'], ['SHIFT+A', 'DUPLICATE'], ['B', 'CANCEL']] };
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
  (P.preview ?? P.cells).forEach((row, i) => row.forEach((v, j) => put(P.r + i, P.f + j, clone(v))));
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
    if (ev.type === 'move' || ev.type === 'opt') { shiftPlace(spec, P, ev.dir); planPaste(app.project, spec, P); return true; }
    if (ev.type === 'a' || ev.type === 'aDouble' || ev.type === 'paste') {
      planPaste(app.project, spec, P, ev.type === 'paste' && P.canCopy);
      if (P.error) { app.msg(P.error); return true; }
      if (P.copies) duplicateReferences(app, P);
      if (P.from) for (let r = P.from.r0; r <= P.from.r1; r++) for (let f = P.from.f0; f <= P.from.f1; f++) spec.set(r, f, null);
      P.preview.forEach((row, i) => row.forEach((v, j) => spec.set(P.r + i, P.f + j, clone(v))));
      ui.place = null; ui.placedAt = performance.now();
      app.msg(P.from ? 'MOVED' : P.copies ? P.message : 'PASTED');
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
    ui.place = { view: spec.view, cells: cl.cells, kinds: cl.kinds, r: Math.max(0, Math.min(spec.rows - cl.cells.length, cur.r)), f, from: null, cut: cl.cut };
    planPaste(app.project, spec, ui.place);
    spec.goto(ui.place.r, spec.colOf(f));
    app.msg(ui.place.error ?? (ui.place.copies ? ui.place.message + '. EDIT PLACES IT' : 'RED SHOWS WHERE IT GOES. EDIT PLACES IT'));
    return true;
  }
  if (ui.sel?.view !== spec.view) return false;
  const R = selRect(ui.sel, cur.r, spec.field(cur.c));
  const size = `${R.r1 - R.r0 + 1}x${R.f1 - R.f0 + 1}`;
  if (ev.type === 'b') { ui.clip = { view: spec.view, cells: cellsOf(spec, R), kinds: kindsOf(spec, R) }; ui.sel = null; app.msg(`COPIED ${size}. SHIFT+EDIT PASTES`); return true; }
  if (ev.type === 'del') {
    ui.clip = { view: spec.view, cells: cellsOf(spec, R), kinds: kindsOf(spec, R), cut: true };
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
