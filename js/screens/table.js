// TABLE (map: B right of INST): a magnifier for one step of the phrase. SPEED cuts the step into
// 2, 3, 4 or 6 ticks; every tick has its own note, volume and command, played inside the step
// (flams, ratchets, grace notes, a command half a step later). Tick 0 is the step itself.
// The step is the one under the PHRASE cursor; OPT+UP/DOWN moves to the step before or after.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { COMMANDS, COMMAND_ORDER } from '../sequencer/commands.js';
import { STEP, wrap } from './common.js';

export const TABLE_SPEEDS = [2, 3, 4, 6];
const emptyTick = () => ({ n: null, v: null, fx: null });
/** The ticks of a step (made on first use): speed and six rows, row 0 stands for the step. */
export function ticksOf(st, make = false) {
  if (!st.tk && make) st.tk = { spd: 4, rows: Array.from({ length: 6 }, emptyTick) };
  return st.tk ?? null;
}
/** Does a step play anything in its ticks? (the phrase view marks it) */
export function hasTicks(st) {
  const tk = st?.tk;
  return !!tk && tk.rows.slice(1, tk.spd).some((r) => r.n !== null || r.fx);
}

// columns: note, volume, command letter, command value
const COLS = [{ x: 8, k: 'n' }, { x: 13, k: 'v' }, { x: 17, k: 'c' }, { x: 18, k: 'a' }];

/** The instrument a step plays: its own, or the last one written above it in the phrase. */
function stepInst(ph, s, fallback) {
  for (let r = s; r >= 0; r--) if (ph[r].i !== null) return ph[r].i;
  return fallback;
}

/** Row k of the table: the step itself (k = 0) or one of its ticks. */
function cell(st, k) {
  if (k === 0) return { n: st.n, v: st.v, fx: st.fx[0] };
  return ticksOf(st, true).rows[k];
}
function store(st, k, row) {
  if (k === 0) { st.n = row.n; st.v = row.v; st.fx[0] = row.fx; return; }
  ticksOf(st, true).rows[k] = row;
}

export const table = {
  help: {
    about: 'ONE STEP OF THE PHRASE IN TICKS: NOTES AND COMMANDS INSIDE THE STEP.',
    keys: [['UP/DOWN', 'TICK / SPEED'], ['A+←→ ON SPEED', '2, 3, 4 OR 6 TICKS'], ['A', 'INSERT LAST VALUE'], ['A+ARROWS', 'CHANGE VALUE'],
      ['A+B', 'DELETE (ON EMPTY NOTE: OFF)'], ['B+UP/DOWN', 'STEP BEFORE / AFTER'], ['PIANO', 'WRITE NOTE, NEXT TICK'], ['PLAY', 'LOOP THE PHRASE']],
  },
  render(app) {
    const { project: p, ui } = app;
    app.ensurePhrase(ui.phraseId);
    const ph = p.phrases[ui.phraseId];
    const s = ui.phrase.row;
    const st = ph[s];
    const c = ui.table ??= { row: 1, col: 0 };
    const tk = st.tk;
    const spd = tk?.spd ?? 4;
    c.row = clamp(c.row, 0, spd);
    const g = new Grid();
    title(g, 'TABLE', `PHRASE ${hex(ui.phraseId)} STEP ${hex(s)}`);
    g.put(0, 2, 'SPEED', c.row === 0 ? 'h' : 'd').put(8, 2, `${spd} TICKS`, c.row === 0 ? 'i' : 'h');
    g.put(0, 4, 'TICK', 'd').put(8, 4, 'N', 'd').put(13, 4, 'V', 'd').put(17, 4, 'FX', 'd').put(21, 4, 'AT', 'd');
    const e = ui.play;
    const playing = e && e.phrases[ui.track] === ui.phraseId && e.step === s;
    for (let k = 0; k < spd; k++) {
      const y = 5 + k * 2;
      const r = k === 0 ? { n: st.n, v: st.v, fx: st.fx[0] } : (tk?.rows[k] ?? emptyTick());
      const cur = (col) => c.row === k + 1 && c.col === col;
      g.put(0, y, `${hex(s)}.${k}`, k ? 'd' : 'h');
      if (playing && k === 0) g.put(5, y, '▶', 'a');
      g.put(8, y, noteName(r.n), cur(0) ? 'i' : r.n === null ? 'd' : r.n === NOTE_OFF ? 'r' : 'h');
      g.put(13, y, r.v === null ? '--' : hex(r.v), cur(1) ? 'i' : r.v === null ? 'd' : '');
      g.put(17, y, r.fx ? r.fx.c : '-', cur(2) ? 'i' : r.fx ? 'a' : 'd').put(18, y, r.fx ? hex(r.fx.a) : '--', cur(3) ? 'i' : r.fx ? 'a' : 'd');
      g.put(21, y, k === 0 ? 'STEP' : `${k}/${spd}`, 'd');
      g.zone(8, y, 13, 1, `Tick ${k}`, `data-tick="${k}"`);
    }
    rightPanel(g, app, 'table');
    if (c.row === 0) {
      info(g, app, [['TICKS PER STEP: EACH ONE IS ', 'd'], [`1/${spd} STEP`, 'h']]);
      hints(g, [['A+←→', 'SPEED'], ['B+↑↓', 'STEP'], ['SHIFT+←', 'INST']]);
    } else {
      const k = c.row - 1;
      const r = k === 0 ? { n: st.n, v: st.v, fx: st.fx[0] } : (tk?.rows[k] ?? emptyTick());
      const col = COLS[c.col].k;
      if (col === 'n') info(g, app, [[k === 0 ? 'THE STEP ITSELF (PHRASE)' : r.n === null ? `EMPTY. EDIT INSERTS ${noteName(ui.last.note)}` : r.n === NOTE_OFF ? 'NOTE OFF IN THE STEP' : `${noteName(r.n)} ${k}/${spd} INTO THE STEP`, r.n === null ? 'd' : 'h']]);
      else if (col === 'v') info(g, app, [[r.v === null ? 'VOLUME: AS THE STEP' : `VOLUME ${hex(r.v)}`, 'd']]);
      else info(g, app, r.fx ? [[r.fx.c + hex(r.fx.a), 'a'], [` ${COMMANDS[r.fx.c].help(r.fx.a)}`, '']] : [['EMPTY. EDIT INSERTS ', 'd'], [ui.last.fx.c + hex(ui.last.fx.a), 'h']]);
      hints(g, [['A+←→', col === 'c' ? 'CMD' : col === 'n' ? 'SEMI' : '±1'], ['A+B', 'DEL'], ['B+↑↓', 'STEP']]);
    }
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    app.ensurePhrase(ui.phraseId);
    const ph = p.phrases[ui.phraseId];
    const st = ph[ui.phrase.row];
    const c = ui.table ??= { row: 1, col: 0 };
    const spd = st.tk?.spd ?? 4;
    const k = c.row - 1;
    const col = COLS[c.col]?.k;
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), spd + 1);
        else c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, COLS.length - 1);
        return true;
      case 'opt':
        if (ev.dir === 'up' || ev.dir === 'down') { ui.phrase.row = wrap(ui.phrase.row + (ev.dir === 'up' ? -1 : 1), 16); return true; }
        return false;
      case 'a': case 'aDouble': {
        if (c.row === 0) return true;
        const r = { ...cell(st, k) };
        if (col === 'n') { if (r.n === null) r.n = ui.last.note; else if (r.n !== NOTE_OFF) ui.last.note = r.n; }
        else if (col === 'v') { if (r.v === null) r.v = ui.last.vol; else ui.last.vol = r.v; }
        else if (!r.fx) r.fx = { ...ui.last.fx }; else ui.last.fx = { ...r.fx };
        store(st, k, r);
        if (col === 'n' && r.n !== null && r.n !== NOTE_OFF && !app.player.playing) app.engine.preview(stepInst(ph, ui.phrase.row, ui.last.inst), r.n);
        return true;
      }
      case 'edit': {
        if (c.row === 0) {
          const tk = ticksOf(st, true);
          tk.spd = TABLE_SPEEDS[clamp(TABLE_SPEEDS.indexOf(tk.spd) + (ev.dir === 'left' || ev.dir === 'down' ? -1 : 1), 0, TABLE_SPEEDS.length - 1)];
          return true;
        }
        const r = { ...cell(st, k) };
        if (col === 'n') {
          r.n = r.n === null || r.n === NOTE_OFF ? ui.last.note : clamp(r.n + { left: -1, right: 1, up: 12, down: -12 }[ev.dir], NOTE_MIN, NOTE_MAX);
          ui.last.note = r.n;
        } else if (col === 'v') { r.v = clamp((r.v ?? ui.last.vol) + STEP[ev.dir], 0, 0x7f); ui.last.vol = r.v; }
        else {
          const fx = { ...(r.fx ?? ui.last.fx) };
          if (col === 'c') fx.c = COMMAND_ORDER[wrap(COMMAND_ORDER.indexOf(fx.c) + (ev.dir === 'right' || ev.dir === 'up' ? 1 : -1), COMMAND_ORDER.length)];
          else fx.a = clamp(fx.a + STEP[ev.dir], 0, 255);
          r.fx = fx; ui.last.fx = { ...fx };
        }
        store(st, k, r);
        return true;
      }
      case 'del': {
        if (c.row === 0) { delete st.tk; app.msg('TICKS OF THIS STEP CLEARED'); return true; }
        const r = { ...cell(st, k) };
        if (col === 'n') {
          if (r.n === null && r.v === null && !r.fx) { if (!ev.sweep) r.n = NOTE_OFF; } else { r.n = null; r.v = null; r.fx = null; }
        } else if (col === 'v') r.v = null;
        else r.fx = null;
        store(st, k, r);
        return true;
      }
      default: return false;
    }
  },
  /** Piano: the note into the tick under the cursor, then the next tick. */
  pianoNote(app, n) {
    const ui = app.ui;
    const c = ui.table ??= { row: 1, col: 0 };
    if (c.row === 0 || COLS[c.col].k !== 'n') return false;
    const st = app.project.phrases[ui.phraseId]?.[ui.phrase.row];
    if (!st) return false;
    const r = { ...cell(st, c.row - 1), n };
    store(st, c.row - 1, r);
    ui.last.note = n;
    const spd = st.tk?.spd ?? 4;
    c.row = c.row >= spd ? 1 : c.row + 1;
    return true;
  },
};
