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

/* ---------- selection mode and clipboard ---------- */
export function selRect(sel, r, c) {
  if (!sel) return null;
  return { r0: Math.min(sel.r, r), r1: Math.max(sel.r, r), c0: Math.min(sel.c, c), c1: Math.max(sel.c, c) };
}
export const inRect = (R, r, c) => !!R && r >= R.r0 && r <= R.r1 && c >= R.c0 && c <= R.c1;

export function copyRect(ui, view, R, get) {
  const cells = [];
  for (let r = R.r0; r <= R.r1; r++) {
    const row = [];
    for (let c = R.c0; c <= R.c1; c++) row.push(clone(get(r, c) ?? null));
    cells.push(row);
  }
  ui.clip = { view, cells };
}
export function clearRect(R, set) {
  for (let r = R.r0; r <= R.r1; r++) for (let c = R.c0; c <= R.c1; c++) set(r, c, null);
}
export function pasteAt(ui, view, r0, c0, set, rows, cols) {
  const cl = ui.clip;
  if (!cl || cl.view !== view) return false;
  cl.cells.forEach((row, i) => row.forEach((v, j) => {
    const r = r0 + i, c = c0 + j;
    if (r < rows && c < cols) set(r, c, clone(v));
  }));
  return true;
}

/**
 * Selection-mode events for a grid view. get/set read and write one cell.
 * Returns true when the event was used.
 */
export function selectionInput(app, ev, view, cur, get, set, rows, cols) {
  const { ui } = app;
  if (ev.type === 'selToggle') {
    if (ui.sel?.view === view) { ui.sel = null; app.msg('SELECTION OFF'); }
    else { ui.sel = { view, r: cur.r, c: cur.c }; app.msg('SELECT: ARROWS, OPT COPY, EDIT+OPT CUT'); }
    return true;
  }
  if (ev.type === 'paste') {
    if (pasteAt(ui, view, cur.r, cur.c, set, rows, cols)) app.msg('PASTED'); else app.msg('NOTHING TO PASTE HERE');
    return true;
  }
  if (ui.sel?.view !== view) return false;
  const R = selRect(ui.sel, cur.r, cur.c);
  if (ev.type === 'b') { copyRect(ui, view, R, get); ui.sel = null; app.msg(`COPIED ${R.r1 - R.r0 + 1}x${R.c1 - R.c0 + 1}`); return true; }
  if (ev.type === 'del') { copyRect(ui, view, R, get); clearRect(R, set); ui.sel = null; app.msg('CUT'); return true; }
  if (ev.type === 'clone' || ev.type === 'deepClone') { ui.sel = null; return false; }
  return false;
}
