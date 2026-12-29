import { sungAt } from './singer.js';
import { rangeLabel, limitKey, pluckedStrings, expressiveReed } from '../state/acoustic.js';
// Tracker views: SONG (8 or 16 tracks of chains), CHAIN (16 phrases + transpose), PHRASE (its steps, 16 on a page),
// FXHELP (command list opened with A+up/down on a command).
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX, NOTE_OFF } from '../state/notes.js';
import { COMMANDS, COMMAND_ORDER, GROUPS } from '../sequencer/commands.js';
import { tableOf } from './table.js';
import { chainLength, chainBars, pagesOf, pageOf, stepName, lengthName, emptyPage } from '../state/phrases.js';
import { emptyChain } from '../state/demo.js';
import {
  wrap, STEP, MOVE, newChain, newPhrase, newInstrumentId, cloneChain, clonePhrase, cloneInstrument,
  gridEdit, markOf, selLines, pasteHint, withPlacing,
} from './common.js';
import { TOOL_ROW } from './tools.js';
import { synthPreset } from '../state/presets.js';
import { typeName } from './instrument.js';
import { sliceCountOf } from '../state/schema.js';
import { stepHasMotion } from '../state/motion.js';
import { bankFrom, bankTracks } from '../state/tracks.js';

const isPlayingChain = (app, track, chainId) => {
  const e = app.ui.play;
  return !!e && e.chains[track] === chainId;
};

/* ================= SONG ================= */
/**
 * Performance mode of the song view (map: a blinking F left of SONG). Editing works as in SONG;
 * only START differs: it starts the chain under the cursor on its track, and SEL+START takes the
 * track out of the rotation (it plays its chain to the end). See main.js playKey.
 */
const PERF_HELP = {
  about: 'EVERY TRACK LOOPS ITS OWN CHAIN. START AND STOP THEM ONE BY ONE WHILE THE MUSIC PLAYS.',
  keys: [['PLAY', 'START THIS CHAIN'], ['SHIFT+PLAY', 'STOP THIS TRACK / KEEP IT'],
    ['LEFT+PLAY', 'PLAY THE WHOLE ROW'], ['SHIFT+RIGHT', 'END PERFORM (BACK TO SONG)'],
    ['A / A+ARROWS', 'EDIT LIKE IN SONG'], ['B+PLAY / B+SHIFT', 'SOLO / MUTE TRACK']],
};


/* the views as grids for selecting, copying, pasting and moving (common.js gridEdit) */
const songSpec = (app) => ({
  view: 'song', rows: 64, fields: 8, field: (c) => c, colOf: (f) => f, kind: () => 'chain',
  get: (r, t) => app.project.song[r][t], set: (r, t, v) => { app.project.song[r][t] = v; },
  cur: () => ({ r: app.ui.song.row, c: app.ui.song.col }), goto: (r, c) => { app.ui.song.row = r; app.ui.song.col = c; app.ui.track = c; },
});
const chainSpec = (app, ch) => ({
  view: 'chain', rows: 16, fields: 2, field: (c) => c, colOf: (f) => f, kind: (f) => (f ? 'tsp' : 'phrase'),
  get: (r, f) => (f === 0 ? ch[r].p : ch[r].t), set: (r, f, v) => { if (f === 0) ch[r].p = v; else ch[r].t = v ?? 0; },
  cur: () => ({ r: app.ui.chain.row, c: app.ui.chain.col }), goto: (r, c) => { app.ui.chain.row = r; app.ui.chain.col = c; },
});
// phrase: note, vol, inst, then three commands (each spans two cursor columns: letters, value)
const PH_KIND = ['n', 'v', 'i', 'fx', 'fx', 'fx'];
const phraseSpec = (app, ph) => ({
  view: 'phrase', rows: ph.length, fields: 6, field: (c) => (c < 3 ? c : 3 + ((c - 3) >> 1)), colOf: (f) => (f < 3 ? f : 3 + (f - 3) * 2), kind: (f) => PH_KIND[f],
  get(r, f) {
    const { n, notes, len, micro, locks } = ph[r];
    if (!f && (notes || len || micro || locks)) return { n, notes, len, micro, locks };
    return f < 3 ? ph[r][PH_KIND[f]] : ph[r].fx[f - 3];
  },
  set(r, f, v) {
    if (!f) {
      const row = ph[r];
      for (const k of ['notes','len','micro','locks']) delete row[k];
      if (v && typeof v === 'object') Object.assign(row, v);
      else row.n = v;
    } else if (f < 3) ph[r][PH_KIND[f]] = v;
    else ph[r].fx[f - 3] = v;
  },
  cur: () => ({ r: app.ui.phrase.row, c: app.ui.phrase.col }), goto: (r, c) => { app.ui.phrase.row = r; app.ui.phrase.col = c; },
});

export const song = {
  helpFor: (app) => (app.ui.perf ? PERF_HELP : song.help),
  help: {
    about: 'YOUR ARRANGEMENT. EACH COLUMN IS A TRACK, EACH CELL HOLDS A CHAIN. AN EMPTY ROW ENDS A SECTION, WHICH THEN LOOPS.',
    keys: [['A', 'ENTER YOUR LAST CHAIN'], ['A A', 'MAKE A NEW CHAIN'], ['A+ARROWS', 'CHOOSE ANOTHER CHAIN'],
      ['A+B', 'DELETE'], ['B+UP/DOWN', 'JUMP 16 ROWS'], ['B+LEFT/RIGHT', 'SOLO ALL TRACKS ON ONE SIDE'],
      ['SHIFT+RIGHT', 'OPEN THE CHAIN'], ['PLAY / LEFT+PLAY', 'PLAY / PLAY THIS ROW NEXT'], ['SHIFT+B', 'SELECT, THEN B COPIES'], ['B+ARROWS', 'MOVE WHAT IS SELECTED'], ['SHIFT+A', 'PASTE. TWICE: SEPARATE COPY'], ['SAME CHAIN', 'PASTE ON IT TO DUPLICATE'],
      ['SHIFT+B, THEN A', 'DUPLICATE THE CHAIN'], ['SHIFT+B, A A', 'ITS PHRASES AS WELL'], ['SHIFT+LEFT', 'PERFORM: PLAY PARTS LIVE'], ['TAP CELL', 'MOVE THE CURSOR THERE']],
  },
  render(app) { const spec = songSpec(app); return withPlacing(app, spec, () => song.draw(app, spec)); },
  draw(app, spec) {
    const { project: p, ui } = app;
    const c = ui.song;
    if (c.row < c.top) c.top = c.row;
    if (c.row > c.top + 15) c.top = c.row - 15;
    const mark = markOf(app, spec), lines = selLines(app, spec);
    const g = new Grid();
    const pl = app.player;
    const perf = ui.perf;
    // performance: rows that tracks play from right now (a track that follows the song plays the song row)
    const perfRows = new Set();
    if (perf && pl.playing) pl.live.forEach((L, t) => { if (L && !L.stop) perfRows.add(L.row); else if (!L && ui.play) perfRows.add(ui.play.row); });
    title(g, 'SONG', p.name);
    if (perf) g.put(22, 0, 'PERFORM', 'i');
    who(g, app);
    // track heads; in performance: ▶ own chain, blinking ▶ starts soon, blinking ■ stops soon, ■ silent
    const from = bankFrom(c.col); // the bank the cursor is in
    bankTracks(p, c.col).forEach((i) => {
      const t = p.tracks[i];
      let ch = t.mute ? 'M' : t.solo ? 'S' : String(i + 1);
      let cls = i === c.col ? 'h b' : t.mute ? 'r' : 'd';
      if (perf && !t.mute) {
        const st = pl.trackState(i);
        // small signs (▸ ▪): the full-size ▶ ■ crowd the track numbers
        if (st.cue?.stop) { ch = ui.blink ? '▪' : ' '; cls = 'a'; } else if (st.cue) { ch = ui.blink ? '▸' : ' '; cls = 'a'; } else if (st.now === 'stop') ch = '▪'; else if (st.now === 'chain') { ch = '▸'; cls = 'a'; }
      }
      g.put(4 + (i - from) * 3, 2, ch, cls);
    });
    for (let i = 0; i < 16; i++) {
      const r = c.top + i;
      const y = 3 + i;
      // the song position; in performance the rows the tracks play from (their own chains, or the song row)
      if (perf ? pl.playing && perfRows.has(r) : ui.play && ui.play.mode === 'song' && ui.play.row === r) g.put(-1, y, perf ? '▸' : '▶', 'a');
      if (app.player.cue === r) g.put(-1, y, '▷', 'a');
      g.put(0, y, hex(r), r === c.row ? 'h b' : r % 4 ? 'd' : '');
      for (let t = from; t < from + 8; t++) {
        const v = p.song[r][t], x = 4 + (t - from) * 3;
        g.put(x, y, v === null ? '--' : hex(v), mark(r, t) || (r === c.row && t === c.col ? 'i c' : v === null ? 'd' : ''));
        if (perf) {
          // the cell a track loops is marked ▶ (blinking ■ when it goes out), a waiting cell blinks ▶
          const st = pl.trackState(t);
          if (st.cue?.row === r && st.cue.cid !== undefined) { if (ui.blink) g.put(x - 1, y, '▸', 'a'); }
          else if (st.live?.row === r && !st.live.stop) g.put(x - 1, y, st.cue?.stop ? (ui.blink ? '▪' : ' ') : '▸', 'a');
        }
      }
    }
    // touch: a tap on a cell puts the cursor there (the position is read from the tap)
    g.zone(3, 3, 24, 16, 'Put the cursor on a cell', `data-songgrid="${c.top}"`);
    rightPanel(g, app, 'song');
    const v = p.song[c.row][c.col];
    if (perf) {
      const st = pl.trackState(c.col);
      const now = st.now === 'chain' ? `PLAYS CHAIN ${hex(st.live.cid)}` : st.now === 'stop' ? 'STOPPED' : 'FOLLOWS THE SONG';
      const at = p.rec?.launch === 1 ? 'CHAIN END' : 'NEXT BAR';
      const next = !st.cue ? '' : st.cue.song ? `, ${at}: SONG` : st.cue.out ? ', OUT AFTER THIS CHAIN' : st.cue.stop ? `, ${at}: STOP` : `, ${at}: ${hex(st.cue.cid)}`;
      info(g, app, lines ? lines.info : [[`T${c.col + 1} `, 'h'], [now + next, '']]);
      hints(g, lines ? lines.hints : pasteHint(app, 'song', [['PLAY', 'CELL'], ['SHIFT+PLAY', 'OUT'], ['SHIFT+→', 'SONG']]));
      return g;
    }
    if (lines) { info(g, app, lines.info); hints(g, lines.hints); return g; }
    const n = v === null ? 0 : chainLength(p.chains[v]);
    info(g, app, v === null ? [['EMPTY.', 'd'], [' EDIT INSERTS ', ''], [hex(ui.last.chain), 'h'], [', EDIT×2 A NEW ONE', '']]
      : [[`CHAIN ${hex(v)}`, 'h'], [`: ${n} PHRASE${n === 1 ? '' : 'S'}, STARTS AT `, 'd'], [rowTime(p, c.row), '']]);
    hints(g, pasteHint(app, 'song', v === null ? [['A', 'INSERT'], ['A A', 'NEW'], ['B+PLAY', 'SOLO']] : [['A+←→', 'CHAIN'], ['A+B', 'DEL'], ['SHIFT+→', 'OPEN'], ['A+↑↓', '±16']]));
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.song;
    if (gridEdit(app, ev, songSpec(app))) return true;
    const cell = p.song[c.row][c.col];
    switch (ev.type) {
      case 'move': {
        const [dr, dc] = MOVE[ev.dir];
        // the whole field, empty cells too (SHIFT+→ opens only a cell with a chain: goView)
        c.row = clamp(c.row + dr, 0, 63);
        c.col = clamp(c.col + dc, 0, p.tracks.length - 1);
        ui.track = c.col;
        return true;
      }
      case 'opt':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = clamp(c.row + (ev.dir === 'up' ? -16 : 16), 0, 63); return true; }
        p.tracks.forEach((t, i) => { t.solo = ev.dir === 'left' ? i <= c.col : i >= c.col; });
        app.engine.updateTracks();
        app.msg(`SOLO TRACKS ${ev.dir === 'left' ? `1-${c.col + 1}` : `${c.col + 1}-${p.tracks.length}`}`);
        return true;
      case 'a':
        if (cell === null) { app.ensureChain(ui.last.chain); p.song[c.row][c.col] = ui.last.chain; } else ui.last.chain = cell;
        return true;
      case 'aDouble': {
        const id = newChain(p);
        if (id === null) { app.msg('ALL CHAINS ARE IN USE'); return true; }
        p.song[c.row][c.col] = id; ui.last.chain = id;
        app.msg(`NEW CHAIN ${hex(id)}`);
        return true;
      }
      case 'edit': {
        const id = clamp((cell ?? ui.last.chain) + (cell === null ? 0 : STEP[ev.dir]), 0, 255);
        app.ensureChain(id);
        p.song[c.row][c.col] = id;
        ui.last.chain = id;
        return true;
      }
      case 'del':
        if (cell !== null) ui.last.chain = cell;
        p.song[c.row][c.col] = null;
        return true;
      case 'clone':
      case 'deepClone': {
        if (cell === null) return true;
        const id = cloneChain(p, cell, ev.type === 'deepClone');
        if (id === null) { app.msg('ALL CHAINS ARE IN USE'); return true; }
        p.song[c.row][c.col] = id; ui.last.chain = id;
        app.msg(`DUPLICATED AS CHAIN ${hex(id)}${ev.type === 'deepClone' ? ', PHRASES TOO' : ''}`);
        return true;
      }
      default: return false;
    }
  },
  context(app) {
    const { ui, project: p } = app;
    ui.track = ui.song.col;
    ui.chainId = p.song[ui.song.row][ui.song.col];
  },
};

/** When a row of the song starts, counted from the first row of its block (the rows without a gap), as m:ss. */
function rowTime(p, row) {
  const bars = (r) => Math.max(0, ...p.song[r].map((id) => (id === null ? 0 : chainBars(p, p.chains[id]))));
  let n = 0;
  for (let r = row - 1; r >= 0 && bars(r); r--) n += bars(r);
  const s = Math.round(n * 240 / p.bpm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
/** How often the song or the chains use something: an edit there is heard at all those places. */
const uses = (n) => (n > 1 ? `  USED ${n}×` : '');

/* ================= CHAIN ================= */
const tsp = (t) => (t === 0 ? '00' : `${t > 0 ? '+' : '-'}${hex(Math.abs(t))}`);

function songRowsOfTrack(p, track) {
  return p.song.map((row, r) => (row[track] !== null ? r : -1)).filter((r) => r >= 0);
}

export const chain = {
  help: {
    about: 'A LIST OF PHRASES, PLAYED FROM TOP TO BOTTOM. TSP SHIFTS THE PITCH OF A PHRASE.',
    keys: [['A', 'ENTER YOUR LAST PHRASE'], ['A A', 'MAKE A NEW PHRASE'], ['A+ARROWS', 'CHANGE PHRASE OR PITCH'],
      ['A+B', 'DELETE'], ['B+UP/DOWN', 'PREV/NEXT CHAIN IN SONG'], ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'],
      ['SHIFT+RIGHT', 'OPEN THE PHRASE'], ['PLAY', 'LOOP THIS CHAIN'], ['SHIFT+B', 'SELECT, THEN B COPIES'], ['B+ARROWS', 'MOVE WHAT IS SELECTED'], ['SHIFT+A', 'PASTE. TWICE: SEPARATE COPY'], ['SAME PHRASE', 'PASTE ON IT TO DUPLICATE'], ['SHIFT+B, THEN A', 'DUPLICATE THE PHRASE']],
  },
  render(app) {
    const id = app.ui.chainId;
    const ch = id === null || id === undefined ? null : app.project.chains[id];
    if (!ch) return chain.draw(app, null, null);
    const spec = chainSpec(app, ch);
    return withPlacing(app, spec, () => chain.draw(app, ch, spec));
  },
  draw(app, ch, spec) {
    const { project: p, ui } = app;
    const c = ui.chain;
    const id = ui.chainId;
    const mark = spec ? markOf(app, spec) : () => '';
    const lines = spec ? selLines(app, spec) : null;
    const g = new Grid();
    title(g, 'CHAIN', ch ? hex(id) + uses(p.song.flat().filter((x) => x === id).length) : '--');
    who(g, app);
    g.put(4, 2, 'PH', ch && c.col === 0 ? 'h b' : 'd').put(7, 2, 'TSP', ch && c.col === 1 ? 'h b' : 'd');
    if (!ch) {
      g.put(0, 4, 'NO CHAIN HERE.', 'd').put(0, 5, 'GO TO SONG (SHIFT+LEFT),', 'd').put(0, 6, 'PRESS EDIT×2 FOR A NEW CHAIN.', 'd');
    } else {
      const playing = isPlayingChain(app, ui.track, id);
      for (let r = 0; r < 16; r++) {
        const y = 3 + r;
        const row = ch[r];
        if (playing && (ui.play.crows?.[ui.track] ?? ui.play.crow) === r) g.put(-1, y, '▶', 'a');
        g.put(0, y, hex(r), r === c.row ? 'h b' : r % 4 ? 'd' : '');
        g.put(4, y, row.p === null ? '--' : hex(row.p), mark(r, 0) || (c.row === r && c.col === 0 ? 'i c' : row.p === null ? 'd' : ''));
        g.put(7, y, tsp(row.t), mark(r, 1) || (c.row === r && c.col === 1 ? 'i c' : row.t ? '' : 'd'));
        // (a phrase that is not 16 steps long says so)
        const ph = row.p === null ? null : p.phrases[row.p];
        if (ph && ph.length !== 16) g.put(12, y, ph.length % 16 ? lengthName(ph) : `${pagesOf(ph)} BARS`, 'd');
      }
    }
    rightPanel(g, app, 'chain');
    const row = ch?.[c.row];
    if (lines) { info(g, app, lines.info); hints(g, lines.hints); return g; }
    info(g, app, !row ? [['', '']] : c.col === 1 ? [['TRANSPOSE ', 'd'], [`${row.t >= 0 ? '+' : ''}${row.t} SEMITONES`, '']]
      : row.p === null ? [['EMPTY.', 'd'], [' EDIT INSERTS ', ''], [hex(ui.last.phrase), 'h'], [', EDIT×2 A NEW ONE', '']]
        : [[`PHRASE ${hex(row.p)}`, 'h'], [`: ${p.phrases[row.p]?.filter((s) => s.n !== null).length ?? 0} NOTES${(p.phrases[row.p]?.length ?? 16) !== 16 ? `, ${lengthName(p.phrases[row.p])}` : ''}`, '']]);
    hints(g, pasteHint(app, 'chain', c.col === 1 ? [['A+←→', '±1'], ['A+↑↓', 'OCTAVE'], ['A+B', 'RESET']] : row?.p == null ? [['A', 'INSERT'], ['A A', 'NEW'], ['A+B', 'DEL']] : [['A', 'INSERT'], ['A+B', 'DEL'], ['SHIFT+→', 'OPEN'], ['A+←→', '±1'], ['A+↑↓', '±16']]));
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.chain;
    // selecting, pasting and moving first: there OPT+arrows move the block
    const cur = ui.chainId === null || ui.chainId === undefined ? null : p.chains[ui.chainId];
    if (cur && gridEdit(app, ev, chainSpec(app, cur))) return true;
    if (ev.type === 'opt') {
      if (ev.dir === 'left' || ev.dir === 'right') {
        app.nextTrack(ev.dir === 'left' ? -1 : 1);
        ui.song.col = ui.track;
        ui.chainId = p.song[ui.song.row][ui.track];
      } else {
        const rows = songRowsOfTrack(p, ui.track);
        const next = ev.dir === 'down' ? rows.find((r) => r > ui.song.row) : [...rows].reverse().find((r) => r < ui.song.row);
        if (next !== undefined) { ui.song.row = next; ui.chainId = p.song[next][ui.track]; }
      }
      return true;
    }
    let ch = ui.chainId === null || ui.chainId === undefined ? null : p.chains[ui.chainId];
    if (!ch && ev.type === 'aDouble') {
      const id = newChain(p);
      p.song[ui.song.row][ui.track] = id; ui.chainId = id; ch = p.chains[id];
      app.msg(`NEW CHAIN ${hex(id)}`);
      return true;
    }
    if (!ch) return false;
    const row = ch[c.row];
    switch (ev.type) {
      case 'move': {
        const [dr, dc] = MOVE[ev.dir];
        c.row = wrap(c.row + dr, 16);
        c.col = clamp(c.col + dc, 0, 1);
        return true;
      }
      case 'a':
        if (c.col !== 0) return true;
        if (row.p === null) { app.ensurePhrase(ui.last.phrase); row.p = ui.last.phrase; } else ui.last.phrase = row.p;
        return true;
      case 'aDouble': {
        if (c.col !== 0) return true;
        const id = newPhrase(p);
        if (id === null) { app.msg('ALL PHRASES ARE IN USE'); return true; }
        row.p = id; ui.last.phrase = id;
        app.msg(`NEW PHRASE ${hex(id)}`);
        return true;
      }
      case 'edit':
        if (c.col === 0) {
          const id = clamp((row.p ?? ui.last.phrase) + (row.p === null ? 0 : STEP[ev.dir]), 0, 255);
          app.ensurePhrase(id);
          row.p = id; ui.last.phrase = id;
        } else row.t = clamp(row.t + { left: -1, right: 1, up: 12, down: -12 }[ev.dir], -48, 48);
        return true;
      case 'del':
        // the phrase column clears the row (transpose too)
        if (c.col === 0) { if (row.p !== null) ui.last.phrase = row.p; row.p = null; row.t = 0; } else row.t = 0;
        return true;
      case 'clone': case 'deepClone': {
        if (c.col !== 0 || row.p === null) return true;
        const id = clonePhrase(p, row.p);
        if (id === null) { app.msg('ALL PHRASES ARE IN USE'); return true; }
        row.p = id; ui.last.phrase = id;
        app.msg(`DUPLICATED AS PHRASE ${hex(id)}`);
        return true;
      }
      default: return false;
    }
  },
  context(app) {
    const { ui, project: p } = app;
    const r = ui.chainId === null || ui.chainId === undefined ? null : p.chains[ui.chainId]?.[ui.chain.row];
    if (r && r.p !== null) ui.phraseId = r.p;
  },
};

/* ================= PHRASE ================= */
// cursor columns: note, vol, inst, then command (three letters) + value for each of the three FX
// columns. As on the M8 the step is one hex digit; it shows the playhead (inverse) and recorded
// knob motion (accent) by its colour, so the three commands fit before the right panel.
const COLS = [
  { x: 2, k: 'n' }, { x: 6, k: 'v' }, { x: 9, k: 'i' },
  { x: 12, f: 0, part: 'c' }, { x: 15, f: 0, part: 'a' },
  { x: 18, f: 1, part: 'c' }, { x: 21, f: 1, part: 'a' },
  { x: 24, f: 2, part: 'c' }, { x: 27, f: 2, part: 'a' },
];

function instLabel(p, id) {
  const inst = p.instruments[id];
  return inst ? `${hex(id)} ${inst.name}` : `${hex(id)} EMPTY`;
}

/**
 * A new note brings the last volume and an instrument along. The instrument is the one already
 * playing in this phrase above the cursor; in a phrase without one, the last instrument used.
 */
export function fillNote(ui, st, n, ph = null, row = 0, home = null) {
  st.n = n;
  if (st.v === null) st.v = ui.last.vol;
  if (st.i === null) {
    let ctx = null;
    if (ph) for (let r = row - 1; r >= 0; r--) if (ph[r].i !== null) { ctx = ph[r].i; break; }
    st.i = ctx ?? home ?? ui.last.inst;
  }
  ui.last.note = n;
}
/** A on an existing note makes its values the "last" ones. */
function pickUp(ui, st) {
  ui.last.note = st.n;
  if (st.v !== null) ui.last.vol = st.v;
  if (st.i !== null) ui.last.inst = st.i;
}

/** Instrument in effect at a step: its own, else the last one above it, else the last used. */
export function instAt(app, ph, row) {
  for (let r = row; r >= 0; r--) if (ph[r].i !== null) return ph[r].i;
  return homeInst(app) ?? app.ui.last.inst;
}
/** The instrument whose musician has this track (BAND), or null. */
const homeInst = ({ project: p, ui }) => { const i = p.band?.home?.[ui.track]; return i != null && p.instruments[i] ? i : null; };

export const phrase = {
  help: {
    about: 'WRITE NOTES HERE, STEP BY STEP. COLUMNS: NOTE, VOLUME, INSTRUMENT AND THREE COMMANDS (FX).',
    keys: [['A', 'ENTER THE LAST VALUE'], ['A+LEFT/RIGHT', 'CHANGE A LITTLE'],
      ['A+UP/DOWN', 'OCTAVE, ±10, LIST OF FX'], ['A+B', 'DELETE / OFF ON EMPTY NOTE'], ['B+UP/DOWN', 'PREV/NEXT PAGE OR PHRASE'],
      ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['PIANO / PLAY', 'WRITE A NOTE / LOOP'], ['SHIFT+RIGHT', 'OPEN THE INSTRUMENT'], ['A A', 'NEW INSTRUMENT (IN COL. I)'], ['SHIFT+UP', 'NOTE PAGE: CHORDS, LENGTH'], ['B (TAP)', 'PHRASE LENGTH AND TOOLS'],
      ['SHIFT+B', 'SELECT, THEN B COPIES'], ['B+ARROWS', 'MOVE WHAT IS SELECTED'], ['SHIFT+A', 'PASTE. TWICE: SEPARATE COPY'], ['SAME INST', 'PASTE ON IT TO DUPLICATE']],
  },
  helpFor(app) {
    const {ui, project} = app;
    const steps = project.phrases[ui.phraseId];
    const obj = steps && project.instruments[instAt(app, steps, ui.phrase.row)];
    if (obj?.type !== 'acoustic') return phrase.help;
    if (expressiveReed(obj.p.model)) return {
      about: 'THIS TRACK PLAYS A WIND INSTRUMENT. BRH40 ON A NOTE AND BRHCF TWO STEPS LATER MAKE IT SWELL.',
      keys: [['BRH00 / BRHFF', 'NO AIR / FULL PRESSURE'], ['GLD18', 'SLIDE INTO THE NEXT NOTE'],
        ['PUP / PDN', 'BEND UP / DOWN'], ['VIB', 'ADD VIBRATO'], ...phrase.help.keys],
    };
    if (!pluckedStrings(obj.p.model)) return phrase.help;
    return {
      about: 'THIS TRACK PLAYS STRINGS. STRUM A CHORD: CHD50 AND STR03 IN TWO FX COLUMNS OF ONE NOTE.',
      keys: [['A+UP/DOWN', 'FX LIST ON COMMAND'], ['STR03 / STR83', 'STRUM DOWN / UP'], ['DMP00 / DMPFF', 'OPEN / DAMPED'],
        ['PUP / PDN', 'BEND UP / DOWN'], ['GLD18', 'SLIDE ON THE NEXT NOTE'], ['PIT / FIN', 'SEMITONES / CENTS'], ...phrase.help.keys],
    };
  },
  render(app) {
    app.ensurePhrase(app.ui.phraseId);
    const ph = app.project.phrases[app.ui.phraseId];
    const spec = phraseSpec(app, ph);
    return withPlacing(app, spec, () => phrase.draw(app, ph, spec));
  },
  draw(app, ph, spec) {
    const { project: p, ui } = app;
    const c = ui.phrase;
    const mark = markOf(app, spec), lines = selLines(app, spec);
    const g = new Grid();
    const pages = pagesOf(ph), top = pageOf(c.row), used = uses(Object.values(p.chains).reduce((n, ch) => n + ch.filter((r) => r.p === ui.phraseId).length, 0));
    title(g, 'PHRASE', hex(ui.phraseId) + (pages > 1 ? ' '.repeat(9) : '') + used);
    who(g, app, { inst: instAt(app, ph, c.row) });
    [[2, 'N'], [6, 'V'], [9, 'I'], [12, 'FX1'], [18, 'FX2'], [24, 'FX3']].forEach(([x, name], i) => g.put(x, 2, name, (COLS[c.col].f === undefined ? c.col : 3 + COLS[c.col].f) === i ? 'h b' : 'd'));
    const e = ui.play;
    const play = e && e.phrases[ui.track] === ui.phraseId ? (e.steps?.[ui.track] ?? e.step) : -1;
    // a long phrase: which page this is (a touch turns it), and the one that plays when that is another
    if (pages > 1) {
      const on = play >= 0 && pageOf(play) !== top ? ` ▶${(play >> 4) + 1}` : '';
      g.screen(() => g.put(10, 0, '◂', 'a').put(11, 0, `${(top >> 4) + 1}/${pages}`, 'h').put(14, 0, '▸', 'a').put(15, 0, on, 'a')
        .zone(9, 0, 4, 1, 'Page before', 'data-tap="-1"').zone(13, 0, 4, 1, 'Next page', 'data-tap="1"'));
    }
    // what a musician or a machine added here last: dark, with a ring; nothing of it is written
    const added = app.player.band?.shown(p, ui.phraseId);
    for (let s = 0; s < 16; s++) {
      const y = 3 + s, at = top + s, st = ph[at];
      if (!st) { g.put(2, y, `↻ ${lengthName(ph)}`, 'd').zone(0, y, 28, 1, 'Length of the phrase', 'data-tap="len"'); break; } // it ends within this page
      const moved = stepHasMotion(p, ui.phraseId, at);
      const markStep = st.notes?.length ? '+' : st.locks?.length ? '~' : st.micro ? (st.micro < 0 ? '<' : '>') : st.len ? '·' : '';
      const ghost = added?.[at] ?? null, empty = st.n === null;
      // the first step of each beat (0, 4, 8, C): a bold number and empty cells a shade darker
      const beat = s % 4 === 0, none = beat ? 'q' : 'd';
      if (markStep) g.put(1, y, markStep, 'a'); else if (ghost) g.put(1, y, '○', 'd');
      g.put(0, y, s.toString(16).toUpperCase(), at === play ? (moved ? 'i a' : 'i') : at === c.row ? (moved ? 'a b' : 'h b') : moved ? (beat ? 'a b' : 'a') : beat ? 'h b' : 'd');
      COLS.forEach((d, col) => {
        let text, cls;
        if (ghost && empty && (d.k === 'n' || (d.k === 'v' && st.v === null))) { text = d.k === 'n' ? noteName(ghost.n) : hex(ghost.v ?? 127); cls = 'd'; }
        else if (d.k === 'n') { text = noteName(st.n); cls = st.n === null ? none : st.n === NOTE_OFF ? 'r' : 'h'; }
        else if (d.k) { const v = st[d.k]; text = v === null ? '--' : hex(v); cls = v === null ? none : ''; }
        else {
          const fx = st.fx[d.f];
          text = d.part === 'c' ? (fx ? fx.c : '---') : (fx ? hex(fx.a) : '--');
          cls = fx ? 'a' : none;
        }
        cls = mark(at, col) || (c.row === at && c.col === col ? 'i c' : cls);
        g.put(d.x, y, text, cls);
      });
    }
    rightPanel(g, app, 'phrase');

    const st = ph[c.row];
    const d = COLS[c.col];
    if (lines) { info(g, app, lines.info); hints(g, lines.hints); return g; }
    const ph0 = (pairs) => hints(g, pasteHint(app, 'phrase', pairs));
    if (d.k === 'n') {
      const inst = p.instruments[instAt(app, ph, c.row)];
      const n = st.n;
      const ghost = added?.[c.row], who = p.band?.players?.[instAt(app, ph, c.row)]?.role ?? 'TURING';
      let txt = n === null && ghost ? `${who} PLAYS ${noteName(ghost.n)} HERE. TAKE WRITES IT` : emptyPage(ph, c.row >> 4) ? `PAGE ${(c.row >> 4) + 1} IS EMPTY. OPT, THEN EDIT DELETES IT` : n === null ? `${pages > 1 ? stepName(ph, c.row) + ' ' : ''}EMPTY. EDIT INSERTS ${noteName(limitKey(inst, ui.last.note))}` : n === NOTE_OFF ? 'NOTE OFF' : noteName(n);
      if (n !== null && n !== NOTE_OFF && inst?.type === 'kit') txt += `  PAD ${n - 59} ${inst.pads[n - 60]?.name ?? '-'}`;
      if (n !== null && n !== NOTE_OFF && inst?.type === 'sampler' && sliceCountOf(inst)) txt += n - 60 >= 0 && n - 60 < sliceCountOf(inst) ? `  SLICE ${n - 59}` : '  NO SLICE HERE';
      if (n !== null && n !== NOTE_OFF && inst?.type === 'singer') { const w = sungAt(app, app.ui.phraseId, c.row, instAt(app, ph, c.row)); if (w) txt += '  ' + w; }
      if ((inst?.type === 'acoustic' || inst?.type === 'choir') && inst.p.range) {
        if (limitKey(inst, n) !== n) txt += ' PLAYS ' + noteName(limitKey(inst, n));
        txt += '  ' + rangeLabel(inst);
      }
      info(g, app, [[txt, n === null ? 'd' : 'h']]);
      ph0([['A+←→', 'SEMI'], ['A+↑↓', 'OCT'], n !== null && n !== NOTE_OFF ? ['SHIFT+↑', 'NOTE'] : ['A+B', n === null ? 'OFF' : 'DEL'], ...(n !== null && n !== NOTE_OFF ? [['A+B', 'DEL']] : [])]);
    } else if (d.k === 'v') {
      info(g, app, st.v === null ? [['VOLUME: FULL (7F)', 'd']] : [['VOLUME ', 'd'], [`${hex(st.v)} = ${Math.round((st.v / 127) * 100)}%`, 'h']]);
      ph0([['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'DEL']]);
    } else if (d.k === 'i') {
      info(g, app, st.i === null ? [['USES ', 'd'], [instLabel(p, instAt(app, ph, c.row)), ''], [' FROM ABOVE', 'd']]
        : [['INS ', 'd'], [instLabel(p, st.i), 'h'], [`  ${p.instruments[st.i] ? typeName(p.instruments[st.i]) : 'EMPTY: SHIFT+→ TO CREATE'}`, 'd']]);
      ph0([['A A', 'NEW'], ['A+←→', '±1'], ['SHIFT+→', 'INST']]);
    } else {
      const fx = st.fx[d.f];
      info(g, app, fx ? [[fx.c + hex(fx.a), 'a'], [` ${COMMANDS[fx.c]?.help(fx.a) ?? 'UNKNOWN COMMAND'}`, '']] : st.n === null
        ? [['CHANGES THE RINGING NOTE. ', 'd'], ['EDIT+↑: LIST', 'h']]
        : [['EMPTY. EDIT ENTERS ', 'd'], [ui.last.fx.c + hex(ui.last.fx.a), 'h']]);
      ph0(d.part === 'c' ? [['A', 'INSERT'], ['A+↑↓', 'LIST'], ['A+←→', 'NEXT']] : [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'DEL']]);
    }
    return g;
  },

  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.phrase;
    app.ensurePhrase(ui.phraseId);
    const ph = p.phrases[ui.phraseId];
    const st = ph[c.row];
    const d = COLS[c.col];
    if (gridEdit(app, ev, phraseSpec(app, ph))) return true;
    const inRange = n => limitKey(p.instruments[instAt(app, ph, c.row)], n);
    const preview = () => { if (!app.player.playing && st.n !== null && st.n !== NOTE_OFF) app.engine.preview(instAt(app, ph, c.row), st.n); };

    switch (ev.type) {
      case 'move': {
        const [dr, dc] = MOVE[ev.dir];
        c.row = wrap(c.row + dr, ph.length); // (a long phrase turns its page)
        c.col = clamp(c.col + dc, 0, COLS.length - 1);
        return true;
      }
      case 'opt': {
        if (ev.dir === 'up' || ev.dir === 'down') {
          // the pages of a long phrase first, then the phrase before or after it in the chain
          const ch = p.chains[ui.chainId], up = ev.dir === 'up', to = pageOf(c.row) + (up ? -16 : 16), was = ui.phraseId;
          if (to >= 0 && to < ph.length) { c.row = Math.min(ph.length - 1, to + (c.row & 15)); return true; }
          const land = () => { const n = p.phrases[ui.phraseId]?.length ?? 16; if (ui.phraseId !== was) c.row = Math.min(n - 1, (up ? pageOf(n - 1) : 0) + (c.row & 15)); };
          if (!ch) { ui.phraseId = clamp(ui.phraseId + (ev.dir === 'up' ? -1 : 1), 0, 255); land(); return true; }
          const rows = ch.map((r, i) => (r.p !== null ? i : -1)).filter((i) => i >= 0);
          const next = ev.dir === 'down' ? rows.find((r) => r > ui.chain.row) : [...rows].reverse().find((r) => r < ui.chain.row);
          if (next !== undefined) { ui.chain.row = next; ui.phraseId = ch[next].p; land(); }
        } else {
          app.nextTrack(ev.dir === 'left' ? -1 : 1);
          ui.song.col = ui.track;
          ui.chainId = p.song[ui.song.row][ui.track];
          const pid = ui.chainId === null ? null : p.chains[ui.chainId]?.[ui.chain.row]?.p;
          if (pid !== null && pid !== undefined) ui.phraseId = pid;
          else app.msg(`TRACK ${ui.track + 1}: NO PHRASE AT THIS POSITION`);
        }
        return true;
      }
      case 'a':
        if (d.k === 'n') {
          if (st.n === null) fillNote(ui, st, inRange(ui.last.note), ph, c.row, homeInst(app));
          else if (st.n !== NOTE_OFF) pickUp(ui, st);
          preview();
        } else if (d.k === 'v') { if (st.v === null) st.v = ui.last.vol; else ui.last.vol = st.v; }
        else if (d.k === 'i') { if (st.i === null) st.i = ui.last.inst; else ui.last.inst = st.i; }
        else if (!st.fx[d.f]) st.fx[d.f] = { ...ui.last.fx }; else ui.last.fx = { ...st.fx[d.f] };
        return true;
      case 'aDouble':
        if (d.k === 'i') {
          const id = newInstrumentId(p);
          if (id === null) { app.msg('ALL INSTRUMENTS ARE IN USE'); return true; }
          p.instruments[id] = synthPreset('INIT');
          st.i = id; ui.last.inst = id;
          ui.inst.row = 0; ui.inst.top = 0;
          app.msg(`NEW INSTRUMENT ${hex(id)}. SHIFT+→ OPENS IT`);
        }
        return true;
      case 'edit':
        if (d.k === 'n') {
          if (st.n === null || st.n === NOTE_OFF) fillNote(ui, st, inRange(ui.last.note), ph, c.row, homeInst(app));
          else st.n = inRange(clamp(st.n + { left: -1, right: 1, up: 12, down: -12 }[ev.dir], NOTE_MIN, NOTE_MAX));
          ui.last.note = st.n;
          preview();
        } else if (d.k === 'v') { st.v = clamp((st.v ?? ui.last.vol) + STEP[ev.dir], 0, 0x7f); ui.last.vol = st.v; }
        else if (d.k === 'i') { st.i = clamp((st.i ?? ui.last.inst) + STEP[ev.dir], 0, 0xff); ui.last.inst = st.i; }
        else {
          const fx = st.fx[d.f] ?? { ...ui.last.fx };
          if (d.part === 'c') {
            if (ev.dir === 'up' || ev.dir === 'down') { openCommands(app, 'phrase', c.row, d.f, fx.c); return true; }
            fx.c = COMMAND_ORDER[wrap(COMMAND_ORDER.indexOf(fx.c) + (ev.dir === 'right' ? 1 : -1), COMMAND_ORDER.length)];
          } else fx.a = clamp(fx.a + STEP[ev.dir], 0, 255);
          st.fx[d.f] = fx;
          ui.last.fx = { ...fx };
        }
        return true;
      case 'del':
        // the note column clears the whole step (volume, instrument, commands); on an empty step
        // a single delete writes OFF, a sweep (EDIT+OPT held + arrows) never does
        if (d.k === 'n') {
          const details = st.notes || st.len || st.micro || st.locks;
          delete st.notes; delete st.len; delete st.micro; delete st.locks; delete st.rep; delete st.up;
          if (!details && st.n === null && !st.v && st.i === null && !st.fx.some(Boolean)) { if (!ev.sweep) st.n = NOTE_OFF; }
          else { if (st.v !== null) ui.last.vol = st.v; st.n = null; st.v = null; st.i = null; st.fx = [null, null, null]; }
        } else if (d.k) { if (d.k === 'v' && st.v !== null) ui.last.vol = st.v; st[d.k] = null; }
        else { if (st.fx[d.f]) ui.last.fx = { ...st.fx[d.f] }; st.fx[d.f] = null; }
        return true;
      case 'clone':
        // SHIFT+OPT, then EDIT duplicates in SONG and CHAIN; here the tools open on DUPLICATE, which says where the copy goes
        app.goView('phtools'); app.ui.tools.row = TOOL_ROW.DUPLICATE; ui.msg = null; // (nothing is being selected any more)
        return true;
      case 'b':
        // an OPT tap (not part of a combination) opens the tools for the whole phrase; from an empty page on PAGE, which deletes it
        app.goView('phtools'); if (emptyPage(ph, c.row >> 4)) app.ui.tools.row = TOOL_ROW.PAGE;
        return true;
      case 'deepClone':
        if (d.k === 'i' && st.i !== null && p.instruments[st.i]) {
          const id = cloneInstrument(p, st.i);
          if (id === null) { app.msg('ALL INSTRUMENTS ARE IN USE'); return true; }
          st.i = id; ui.last.inst = id;
          app.msg(`DUPLICATED AS INSTRUMENT ${hex(id)}`);
        }
        return true;
      default: return false;
    }
  },

  /** Piano in the phrase view writes the note at the cursor and steps down. */
  pianoNote(app, n) {
    const ui = app.ui;
    if (COLS[ui.phrase.col].k !== 'n') return false;
    const ph = app.project.phrases[ui.phraseId];
    const st = ph[ui.phrase.row];
    fillNote(ui, st, n, ph, ui.phrase.row, homeInst(app));
    ui.phrase.row = wrap(ui.phrase.row + 1, ph.length);
    return true;
  },
  /** A touch: another page of a long phrase, or the line under a short one, which opens LENGTH. */
  tap(app, v) {
    const c = app.ui.phrase, ph = app.project.phrases[app.ui.phraseId];
    if (v === 'len') { app.goView('phtools'); app.ui.tools.row = 0; return; }
    c.row = Math.min(ph.length - 1, wrap((c.row >> 4) + Number(v), pagesOf(ph)) * 16 + (c.row & 15));
    app.dirty();
  },

  context(app) {
    const ph = app.project.phrases[app.ui.phraseId];
    if (ph) app.ui.instId = instAt(app, ph, app.ui.phrase.row);
  },
};

/* ================= FX COMMAND LIST ================= */
// All commands by group (SEQUENCER, CURRENT INSTRUMENT, INSTRUMENT MODS, MIXER/EFFECTS). One group is
// open at a time (accordion); the list scrolls, so every command can be seen and picked. It writes
// into the phrase step or the instrument table row it was opened from.
const LIST_TOP = 3, LIST_ROWS = 16;

/** Open the list for FX column f of a phrase step or a table row; the current command's group is open. */
export function openCommands(app, src, step, f, code) {
  const g = COMMANDS[code]?.g ?? GROUPS[0].id;
  app.ui.fxhelp = { src, step, f, inst: app.ui.instId, open: g, cur: COMMANDS[code] ? code : `g:${g}`, top: 0 };
  app.go('fxhelp');
}
function listItems(h) {
  const out = [];
  for (const gr of GROUPS) {
    const codes = COMMAND_ORDER.filter((k) => COMMANDS[k].g === gr.id);
    out.push({ key: `g:${gr.id}`, group: gr, count: codes.length });
    if (h.open === gr.id) for (const k of codes) out.push({ key: k, code: k });
  }
  return out;
}
/** The FX entries the list writes into: the phrase step's or the table row's. */
function targetFx(app, h, make = false) {
  if (h.src === 'table') {
    const inst = app.project.instruments[h.inst];
    return inst ? tableOf(inst, make)?.rows[h.step]?.fx ?? null : null;
  }
  return app.project.phrases[app.ui.phraseId]?.[h.step]?.fx ?? null;
}
export const fxhelp = {
  help: {
    about: 'ALL COMMANDS, SORTED BY WHAT THEY CHANGE. THE BOTTOM LINE EXPLAINS THE ONE YOU ARE ON.',
    keys: [['A', 'OPEN A GROUP / USE COMMAND'], ['LEFT/RIGHT', 'CLOSE / OPEN GROUP'], ['B', 'BACK WITHOUT CHANGE']],
  },
  render(app) {
    const h = app.ui.fxhelp;
    const g = new Grid();
    title(g, h.src === 'table' ? 'TABLE/COMMANDS' : 'PHRASE/COMMANDS', `${h.src === 'table' ? 'ROW' : 'STEP'} ${h.step.toString(16).toUpperCase()} FX${h.f + 1}`);
    who(g, app, { inst: h.src === 'table' ? h.inst : app.project.phrases[app.ui.phraseId] ? instAt(app, app.project.phrases[app.ui.phraseId], h.step) : null });
    const items = listItems(h);
    let i = items.findIndex((it) => it.key === h.cur);
    if (i < 0) { i = Math.max(0, items.findIndex((it) => it.key === `g:${h.open}`)); h.cur = items[i].key; }
    if (i < h.top) h.top = i;
    if (i >= h.top + LIST_ROWS) h.top = i - LIST_ROWS + 1;
    h.top = clamp(h.top, 0, Math.max(0, items.length - LIST_ROWS));
    const cur = targetFx(app, h)?.[h.f]?.a ?? app.ui.last.fx.a;
    items.slice(h.top, h.top + LIST_ROWS).forEach((it, k) => {
      const y = LIST_TOP + k;
      const sel = it.key === h.cur;
      if (it.group) {
        const open = h.open === it.group.id;
        g.put(0, y, `${open ? '▼' : '▶'} ${it.group.name}`, sel ? 'i c' : open ? 'h' : '').put(22, y, `(${it.count})`, 'd');
      } else g.put(2, y, it.code, sel ? 'i c' : 'a').put(6, y, COMMANDS[it.code].name, sel ? 'h' : '');
      g.zone(0, y, 28, 1, it.group ? it.group.name : it.code, `data-cmd="${it.key}"`);
    });
    if (h.top > 0) g.put(28, LIST_TOP, '▲', 'd');
    if (h.top + LIST_ROWS < items.length) g.put(28, LIST_TOP + LIST_ROWS - 1, '▼', 'd');
    rightPanel(g, app, 'fxhelp');
    const it = items[i];
    if (it.group) {
      info(g, app, [[`${it.count} COMMANDS. `, 'd'], [h.open === it.group.id ? 'EDIT CLOSES THE GROUP' : 'EDIT OPENS THE GROUP', '']]);
      hints(g, [['↑↓', 'CHOOSE'], ['A', h.open === it.group.id ? 'CLOSE' : 'OPEN']]);
    } else {
      info(g, app, [[`${it.code}${hex(cur)} `, 'a'], [COMMANDS[it.code].help(cur).slice(0, 35), 'd']]);
      hints(g, [['↑↓', 'CHOOSE'], ['A', 'USE'], ['←', 'CLOSE']]);
    }
    return g;
  },
  input(app, ev) {
    const { ui } = app;
    const h = ui.fxhelp;
    const items = listItems(h);
    const i = Math.max(0, items.findIndex((it) => it.key === h.cur));
    const it = items[i];
    const back = () => app.go(h.src === 'table' ? 'table' : 'phrase');
    const toggle = (gid) => { h.open = h.open === gid ? null : gid; h.cur = `g:${gid}`; };
    if ((ev.type === 'move' || ev.type === 'edit') && (ev.dir === 'up' || ev.dir === 'down')) { h.cur = items[wrap(i + (ev.dir === 'up' ? -1 : 1), items.length)].key; return true; }
    if (ev.type === 'move' && ev.dir === 'left') { if (h.open) { h.cur = `g:${h.open}`; h.open = null; } return true; }
    if (ev.type === 'move' && ev.dir === 'right') {
      if (it.group && h.open !== it.group.id) { h.open = it.group.id; h.cur = COMMAND_ORDER.find((k) => COMMANDS[k].g === h.open); }
      return true;
    }
    if (ev.type === 'tapCmd') {
      const t = items.find((x) => x.key === ev.key);
      if (!t) return true;
      if (t.group) { toggle(t.group.id); return true; }
      if (h.cur !== t.key) { h.cur = t.key; return true; }
    }
    if (ev.type === 'a' || ev.type === 'tapCmd') {
      if (it.group) { toggle(it.group.id); return true; }
      const fx = targetFx(app, h, true);
      if (!fx) { back(); return true; }
      fx[h.f] = { c: it.code, a: fx[h.f]?.a ?? ui.last.fx.a };
      ui.last.fx = { ...fx[h.f] };
      back();
      return true;
    }
    if (ev.type === 'b') { back(); return true; }
    return false;
  },
};

export { emptyChain };
