// TABLE (map: B right of INST): the table of the current instrument, as on the M8. 16 rows, each with
// N (transpose in semitones, signed hex: 0C = +12, F4 = -12), V (volume, multiplies the note's) and
// three FX commands. Every note of the instrument starts the table at row 0; it goes one row on every
// TABLE TIC ticks (INST, top row: 01 = every tick, 6 ticks = 1 step, 00 = one row per note) and loops;
// HOP in a row jumps, TIC changes the rate. On a drum kit N tunes the hits of RET, V is the kit's level.
// Notes played live (mini piano, live pads) run the table too.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { COMMANDS, COMMAND_ORDER, PHRASE_ONLY, signed } from '../sequencer/commands.js';
import { emptyTableRow } from '../state/migrate.js';
import { STEP, wrap, MOVE, gridEdit, markOf, selLines, pasteHint, withPlacing } from './common.js';
import { cycleInst } from './instrument.js';
import { openCommands } from './tracker.js';

/** The instrument's table (made on first use when make is set). */
export function tableOf(inst, make = false) {
  if (!inst) return null;
  if (!inst.table && make) inst.table = { rows: Array.from({ length: 16 }, emptyTableRow) };
  return inst.table ?? null;
}

// cursor columns: N, V, then command + value of the three FX columns
const COLS = [
  { x: 3, k: 'n' }, { x: 6, k: 'v' },
  { x: 9, f: 0, part: 'c' }, { x: 12, f: 0, part: 'a' },
  { x: 15, f: 1, part: 'c' }, { x: 18, f: 1, part: 'a' },
  { x: 21, f: 2, part: 'c' }, { x: 24, f: 2, part: 'a' },
];
const ROW_TOP = 3;
const ticLabel = (tic) => (tic === 0 ? 'ONE ROW PER NOTE' : tic === 1 ? '1 TICK PER ROW' : `${tic} TICKS PER ROW`);
const sg = (n) => { const v = signed(n); return v > 0 ? `+${v}` : `${v}`; };

// the table as a grid for selecting, copying, pasting and moving (common.js gridEdit): N, V, three commands
const TB_KIND = ['n', 'v', 'fx', 'fx', 'fx'];
const tableSpec = (app, inst) => ({
  view: 'table', rows: 16, fields: 5, field: (c) => (c < 2 ? c : 2 + ((c - 2) >> 1)), colOf: (f) => (f < 2 ? f : 2 + (f - 2) * 2), kind: (f) => TB_KIND[f],
  get: (r, f) => { const row = tableOf(inst)?.rows[r] ?? emptyTableRow(); return f < 2 ? row[TB_KIND[f]] : row.fx[f - 2]; },
  set: (r, f, v) => { const row = tableOf(inst, true).rows[r]; if (f === 0) row.n = v ?? 0; else if (f === 1) row.v = v; else row.fx[f - 2] = v; },
  cur: () => ({ r: app.ui.table.row, c: app.ui.table.col }), goto: (r, c) => { app.ui.table.row = r; app.ui.table.col = c; },
});

/** The row the table of this instrument plays now (on the current track first), or -1. */
function playingRow(app, instId) {
  const tbl = app.player?.tbl;
  if (!app.player?.playing || !tbl) return -1;
  const order = [app.ui.track, ...[0, 1, 2, 3, 4, 5, 6, 7].filter((t) => t !== app.ui.track)];
  for (const t of order) if (tbl[t]?.instId === instId) return tbl[t].row;
  return -1;
}

export const table = {
  help: {
    about: 'THE TABLE OF THE INSTRUMENT: TRANSPOSE, VOLUME AND 3 COMMANDS PER ROW, RUN AT TABLE TIC.',
    keys: [['A', 'INSERT LAST VALUE'], ['A+←→ ON N', 'TRANSPOSE ±1, A+↑↓ ±12'], ['A+↑↓ ON A COMMAND', 'COMMANDS LIST'], ['A+B', 'DELETE'],
      ['B+←→', 'PREV/NEXT INSTRUMENT'], ['TABLE 01', 'SPEED, ON THE INST TOP ROW'], ['PLAY', 'LOOP THE PHRASE'],
      ['SHIFT+B', 'SELECT (GREEN), B COPY'], ['B+ARROWS', 'MOVE THE SELECTION'], ['SHIFT+A', 'PASTE: RED, A PLACES IT']],
  },
  render(app) {
    const inst = app.project.instruments[app.ui.instId];
    app.ui.table ??= { row: 0, col: 0 };
    if (!inst) return table.draw(app, null, null);
    const spec = tableSpec(app, inst);
    return withPlacing(app, spec, () => table.draw(app, inst, spec));
  },
  draw(app, inst, spec) {
    const { ui } = app;
    const c = ui.table;
    c.row = clamp(c.row, 0, 15); c.col = clamp(c.col, 0, COLS.length - 1);
    const g = new Grid();
    title(g, 'INST/TABLE', `${hex(ui.instId)} ${inst?.name ?? 'EMPTY'}`);
    who(g, app, { inst: false, extra: inst ? [['TIC ', 'd'], [hex(inst.tic ?? 1), 'h'], [` ${ticLabel(inst.tic ?? 1)}`, 'd']] : '' });
    if (!inst) {
      g.put(0, 3, 'NO INSTRUMENT HERE.', 'd');
      g.put(0, 4, 'B+←→ PICKS ANOTHER INSTRUMENT.', 'd');
      rightPanel(g, app, 'table');
      hints(g, [['B+←→', 'INST']]);
      return g;
    }
    const tb = tableOf(inst);
    [[3, 'N'], [6, 'V'], [9, 'FX1'], [15, 'FX2'], [21, 'FX3']].forEach(([x, name], i) => g.put(x, 2, name, (COLS[c.col].f === undefined ? c.col : 2 + COLS[c.col].f) === i ? 'h b' : 'd'));
    const play = playingRow(app, ui.instId);
    const mark = markOf(app, spec), lines = selLines(app, spec);
    for (let k = 0; k < 16; k++) {
      const y = ROW_TOP + k;
      const r = tb?.rows[k] ?? emptyTableRow();
      g.put(0, y, k.toString(16).toUpperCase(), k === play ? 'i' : k === c.row ? 'h b' : k % 4 ? 'd' : '');
      COLS.forEach((d, col) => {
        let text, cls;
        if (d.k === 'n') { text = hex(r.n ?? 0); cls = r.n ? 'h' : 'd'; }
        else if (d.k === 'v') { text = r.v === null ? '--' : hex(r.v); cls = r.v === null ? 'd' : ''; }
        else {
          const fx = r.fx[d.f];
          text = d.part === 'c' ? (fx ? fx.c : '---') : (fx ? hex(fx.a) : '--');
          cls = fx ? (PHRASE_ONLY.has(fx.c) ? 'd' : 'a') : 'd';
        }
        cls = mark(k, col) || (c.row === k && c.col === col ? 'i c' : cls);
        g.put(d.x, y, text, cls);
      });
      g.zone(0, y, 27, 1, `Row ${k}`, `data-tblrow="${k}"`);
    }
    rightPanel(g, app, 'table');
    if (lines) { info(g, app, lines.info); hints(g, lines.hints); return g; }
    const hint = (pairs) => hints(g, pasteHint(app, 'table', pairs));
    const r = tb?.rows[c.row] ?? emptyTableRow();
    const d = COLS[c.col];
    if (d.k === 'n') {
      const kit = inst.type === 'kit';
      info(g, app, r.n ? [[kit ? 'HITS OF THIS ROW ' : 'TRANSPOSE ', 'd'], [`${sg(r.n)} SEMITONES`, 'h'], [kit ? ' (RET)' : ' IN THIS ROW', 'd']] : [[kit ? 'HITS IN THIS ROW AT THEIR PITCH' : 'NO TRANSPOSE IN THIS ROW', 'd']]);
      hint([['A+←→', '±1'], ['A+↑↓', '±12'], ['A+B', '00']]);
    } else if (d.k === 'v') {
      info(g, app, r.v === null ? [['VOLUME: AS THE NOTE', 'd']] : [['VOLUME ', 'd'], [`${hex(r.v)} = ${Math.round((Math.min(r.v, 0x7f) / 127) * 100)}% OF THE ${inst.type === 'kit' ? 'KIT' : 'NOTE'}`, 'h']]);
      hint([['A', 'INSERT'], ['A+←→', '±1'], ['A+B', 'DEL']]);
    } else {
      const fx = r.fx[d.f];
      if (fx && PHRASE_ONLY.has(fx.c)) info(g, app, [[fx.c + hex(fx.a), 'd'], [' ACTS ONLY IN PHRASES', 'd']]);
      else info(g, app, fx ? [[fx.c + hex(fx.a), 'a'], [` ${COMMANDS[fx.c]?.help(fx.a) ?? 'UNKNOWN COMMAND'}`, '']] : [['EMPTY. EDIT INSERTS ', 'd'], [ui.last.fx.c + hex(ui.last.fx.a), 'h']]);
      hint(d.part === 'c' ? [['A', 'INSERT'], ['A+↑↓', 'LIST'], ['A+←→', 'NEXT']] : [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'DEL']]);
    }
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const inst = p.instruments[ui.instId];
    const c = ui.table ??= { row: 0, col: 0 };
    // selecting, pasting and moving first: there OPT+arrows move the block
    if (inst && gridEdit(app, ev, tableSpec(app, inst))) return true;
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) { cycleInst(app, ev.dir === 'left' ? -1 : 1); return true; }
    if (!inst && ev.type === 'b') { app.go('inst'); return true; }
    if (!inst) return ev.type === 'move' || ev.type === 'edit' || ev.type === 'a';
    const d = COLS[c.col];
    const rows = () => tableOf(inst, true).rows;
    switch (ev.type) {
      case 'b': app.go('inst'); return true;
      case 'tapRow': c.row = clamp(ev.row, 0, 15); return true;
      case 'move': {
        const [dr, dc] = MOVE[ev.dir];
        c.row = wrap(c.row + dr, 16);
        c.col = clamp(c.col + dc, 0, COLS.length - 1);
        return true;
      }
      case 'a': case 'aDouble': {
        const r = rows()[c.row];
        if (d.k === 'v') { if (r.v === null) r.v = ui.last.vol; else ui.last.vol = r.v; }
        else if (!d.k) { if (!r.fx[d.f]) r.fx[d.f] = { ...ui.last.fx }; else ui.last.fx = { ...r.fx[d.f] }; }
        return true;
      }
      case 'edit': {
        const r = rows()[c.row];
        if (d.k === 'n') r.n = clamp(signed(r.n ?? 0) + { left: -1, right: 1, up: 12, down: -12 }[ev.dir], -48, 48) & 255;
        else if (d.k === 'v') { r.v = clamp((r.v ?? ui.last.vol) + STEP[ev.dir], 0, 0x7f); ui.last.vol = r.v; }
        else {
          const fx = r.fx[d.f] ?? { ...ui.last.fx };
          if (d.part === 'c') {
            if (ev.dir === 'up' || ev.dir === 'down') { r.fx[d.f] = fx; openCommands(app, 'table', c.row, d.f, fx.c); return true; }
            fx.c = COMMAND_ORDER[wrap(COMMAND_ORDER.indexOf(fx.c) + (ev.dir === 'right' ? 1 : -1), COMMAND_ORDER.length)];
          } else fx.a = clamp(fx.a + STEP[ev.dir], 0, 255);
          r.fx[d.f] = fx;
          ui.last.fx = { ...fx };
        }
        return true;
      }
      case 'del': {
        if (!tableOf(inst)) return true;
        const r = rows()[c.row];
        if (d.k === 'n') r.n = 0;
        else if (d.k === 'v') { if (r.v !== null) ui.last.vol = r.v; r.v = null; }
        else { if (r.fx[d.f]) ui.last.fx = { ...r.fx[d.f] }; r.fx[d.f] = null; }
        return true;
      }
      default: return false;
    }
  },
};
