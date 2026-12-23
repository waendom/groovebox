// RHYTHM (OPTION on TURING): which steps a Turing machine plays, and from here on the musicians. The page
// is about one instrument, the one the track plays (its number stands in line 1). STEPS edits a CUSTOM
// rhythm. State: p.machines[instrument] (state/turing.js), masks in state/rhythm.js.
import { LH } from '../ui/grid.js';
import { hex, clamp } from '../state/notes.js';
import { SOURCES, CYCLE_MAX, maskAt, cellsFrom, emptyCell, sanitizeRhythm } from '../state/rhythm.js';
import { bindable, bindMachine } from '../state/turing.js';
import { heardBars } from '../ensemble/take.js';
import { rowsPage, number, choice, door } from './rows.js';
import { machineHere, editMachine, instHere, moveInCopy } from './turing.js';
import { startLanes, editLanes } from './lanes.js';
import { SPANS } from '../state/lanes.js';

const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/**
 * A line of 16 steps: hits as blocks (accents taller), rests that are kept free as rings, the step that
 * plays inverse. cells: [{ on, acc, rest, dim } | null]; cur: a step to frame.
 */
export function lineSvg(cells, { play = -1, cur = -1, w = 14 } = {}) {
  let s = '';
  cells.forEach((c, i) => {
    const x = i * w, tall = c?.acc ? 14 : 10, y = LH - 2 - tall;
    if (i === play) s += rect('px-d', x, 0, w - 2, LH);
    if (c?.on) s += rect(c.dim ? 'px-d' : c.acc ? 'px-a' : 'px', x + 2, y, w - 6, tall);
    else if (c?.rest) s += rect('px-d', x + 2, LH - 12, w - 6, 2) + rect('px-d', x + 2, LH - 4, w - 6, 2) + rect('px-d', x + 2, LH - 12, 2, 10) + rect('px-d', x + w - 6, LH - 12, 2, 10);
    else s += rect(i % 4 ? 'px-e' : 'px-d', x + 4, LH - 8, 2, 2);
    if (i === cur) s += rect('px-a', x, LH - 1, w - 2, 1) + rect('px-a', x, 0, w - 2, 1);
  });
  return s;
}
/** The 16 steps the machine plays in the bar that sounds (or the first): from its mask, or the phrase's onsets. */
function preview(app, m, inst) {
  const { project: p, ui, player } = app, from = player.playing ? Math.floor(player.stepIndex / 16) * 16 : 0;
  if (m.src !== 'PHRASE') return Array.from({ length: 16 }, (_, i) => maskAt(m, from + i));
  const cid = p.song[ui.song.row]?.[ui.track], pid = player.tmPhrase?.[ui.track] ?? (cid != null ? p.chains[cid]?.find((r) => r.p !== null)?.p : null) ?? ui.phraseId;
  let at = null;
  const added = player.band.view.get(pid); // what a musician played between the written notes, dark
  return (p.phrases[pid] ?? Array(16).fill(null)).map((st, i) => { at = st?.i ?? at; return st && st.n !== null && st.n >= 0 && (at === null || at === inst) ? { on: 1, acc: (st.v ?? 127) > 0x68 } : added?.[i] ? { on: 1, dim: 1 } : null; });
}

/** HOLD: the lanes stay as they play in this bar (their hits are written into the machine), or move again. */
function hold(app) {
  const x = editLanes(app), inst = instHere(app);
  if (!x) return;
  if (x.held) { delete x.held; app.msg('THE LANES MOVE AGAIN'); return; }
  let run = app.player?.playing ? app.player.laneRuns.get(inst) : null;
  if (!run) { run = app.player.lanes(inst); app.player.laneRuns.delete(inst); run.bar(x, 0); }
  x.held = run.hold(x);
  app.msg('THE PATTERN STAYS');
}
export const rhythm = rowsPage({
  id: 'rhythm', path: 'TURING/RHYTHM', parent: 'turing', inst: instHere,
  help: {
    about: 'WHICH STEPS THE TURING MACHINE PLAYS. PLAYER, BAND AND TAKE ARE THE MUSICIANS.',
    keys: [['PHRASE', 'THE NOTES YOU WROTE'], ['EUCLID', 'HITS SPREAD OVER THE CYCLE'], ['CUSTOM', 'STEP BY STEP, SEE STEPS'], ['LANES', 'A PATCH THAT KEEPS MOVING'], ['FORM, SPAN', 'FULLER, EMPTIER OVER BARS'], ['HOLD', 'THE PATTERN STAYS AS IT IS'], ['CYCLE', 'LENGTH OF THE RHYTHM'],
      ['LENGTH ON TURING', 'LENGTH OF THE MELODY'], ['A', 'OPEN, NEXT'], ['A+ARROWS', 'CHANGE'], ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['B', 'BACK']],
  },
  rows(app) {
    const { project: p, ui } = app, h = machineHere(app), m = h.tm, inst = h.inst;
    const rows = [];
    if (h.old) {
      const { why } = bindable(p, ui.track);
      rows.push({ label: 'SOURCE', value: 'TRACK MACHINE', about: 'AN OLDER MACHINE OF THE TRACK, NOT OF A SOUND', hint: [] });
      rows.push({ label: 'MOVE', value: why ? 'IN A COPY' : `TO INST ${hex(inst)}`, about: why ? `${why}`.slice(0, 43) : 'IT PLAYS THE SAME NOTES THERE', hint: [['A', why ? 'COPY AND MOVE' : 'MOVE']],
        act: () => app.msg(why ? moveInCopy(app) : (bindMachine(p, ui.track), `THE MACHINE BELONGS TO INST ${hex(inst)}`)) });
    } else {
      const src = m.src ?? 'PHRASE', mask = src !== 'PHRASE';
      const edit = (k, v) => { const x = editMachine(app); if (!x) return; x[k] = v; if (k === 'src') { if (v === 'CUSTOM' && !x.cells) x.cells = cellsFrom({ ...x, src: 'EUCLID', rot: 0 }); if (v === 'LANES' && !x.lanes) startLanes(app, x, h.inst ?? instHere(app)); if (v !== 'PHRASE' && !x.mode) x.mode = 1; } sanitizeRhythm(x); };
      rows.push(choice('SOURCE', src === 'PHRASE' ? 'THE NOTES IN THE PHRASE SAY WHEN' : src === 'EUCLID' ? 'HITS SPREAD EVENLY OVER THE CYCLE' : src === 'LANES' ? 'A PATCH OF EIGHT LANES THAT KEEPS MOVING' : 'EVERY STEP AS YOU SET IT', SOURCES, src, (v) => edit('src', v), String, { cls: mask && m.mode ? 'a' : 'h' }));
      if (src === 'LANES') {
        const on = m.lanes.filter((l) => l.on).length, change = (f) => { const x = editLanes(app); if (x) f(x); };
        rows.push({ ...door(app, 'LANES', 'THE PATCH: WHAT EACH LANE PLAYS, AND WHEN', 'lanes', `${on} OF ${m.lanes.length} ON`), cls: 'a' });
        rows.push(number('FORM', 'FULLER AND EMPTIER AS TIME GOES BY', { get: () => m.form, set: (v) => change((x) => { x.form = v; }), fmt: (v) => (v ? `${v}%` : 'STILL'), picture: true }));
        rows.push(choice('SPAN', 'HOW LONG ONE RISE AND FALL TAKES', SPANS, m.span, (v) => change((x) => { x.span = v; }), (v) => `${v} BARS`));
        rows.push({ label: 'HOLD', value: m.held ? 'THE PATTERN STAYS' : 'IT KEEPS MOVING', cls: m.held ? 'a' : 'h', about: m.held ? 'EDIT LETS IT MOVE AGAIN FROM THE START' : 'KEEPS THE LANES AS THEY PLAY NOW', hint: [['A', m.held ? 'LET GO' : 'HOLD']], edit: () => hold(app), act: () => hold(app) });
        rows.push({ label: 'NEW', value: 'THROW THE DICE', about: 'OTHER PLACES AND CHANCES, SAME SETTINGS', hint: [['A', 'THROW']], act: () => change((x) => { x.dice = ((x.dice ?? 0) + 1) % 10000; delete x.held; app.msg(`PATTERN ${x.dice + 1}`); }) });
      } else if (src === 'CUSTOM') rows.push({ label: 'HITS', value: `${(m.cells ?? []).slice(0, m.cycle).filter((c) => c.on).length} OF ${m.cycle}`, cls: 'h', about: 'SET THEM ON THE STEPS PAGE', act: () => app.goView('rsteps'), hint: [['A', 'STEPS']] });
      else rows.push(number('HITS', 'HOW MANY STEPS ARE PLAYED IN A CYCLE', { get: () => m.hits ?? 5, set: (v) => edit('hits', v), lo: 0, hi: m.cycle ?? 16, big: 4, fmt: (v) => (src === 'PHRASE' ? '--' : `${v} OF ${m.cycle}`) }, src === 'PHRASE' ? { edit: null, enc: null, hint: [], about: 'ONLY FOR EUCLID AND CUSTOM' } : {}));
      if (src !== 'LANES') rows.push(number('CYCLE', 'STEPS BEFORE THE RHYTHM COMES AGAIN', { get: () => m.cycle ?? 16, set: (v) => { const x = editMachine(app); if (!x) return; if (x.cells) while (x.cells.length < v) x.cells.push(emptyCell()); x.cycle = v; sanitizeRhythm(x); }, lo: 1, hi: CYCLE_MAX, big: 4, fmt: (v) => (src === 'PHRASE' ? '--' : `${v} STEPS`) }, src === 'PHRASE' ? { edit: null, enc: null, hint: [], about: 'ONLY FOR EUCLID AND CUSTOM' } : {}));
      if (src !== 'LANES') rows.push(number('ROTATE', 'TURNS THE RHYTHM, NOT THE MELODY', { get: () => m.rot ?? 0, set: (v) => edit('rot', v), lo: 0, hi: Math.max(0, (m.cycle ?? 16) - 1), big: 4, fmt: (v) => (src === 'PHRASE' ? '--' : v ? `${v} STEP${v > 1 ? 'S' : ''}` : '0') }, src === 'PHRASE' ? { edit: null, enc: null, hint: [], about: 'ONLY FOR EUCLID AND CUSTOM' } : {}));
      if (src === 'CUSTOM') rows.push({ ...door(app, 'STEPS', 'HIT, ACCENT, LENGTH, CHANCE, TIME, REST', 'rsteps'), gap: 3 });
    }
    const player = p.band?.players[inst], heard = heardBars(app.player.band).length;
    rows.push({ ...door(app, 'PLAYER', 'HOW THIS INSTRUMENT IS PLAYED, AND BY WHOM', 'plr', player ? player.role : 'NOBODY'), gap: h.old || (m.src ?? 'PHRASE') === 'CUSTOM' ? 1 : m.src === 'LANES' ? 3 : 5, cls: player ? 'h' : 'd' });
    rows.push({ ...door(app, 'BAND', 'WHO PLAYS, WHO LISTENS TO WHOM, CHORDS', 'band', p.band?.on ? `${p.band.style ?? 'OWN'}, ${Object.keys(p.band.players).length} PLAYERS` : 'OFF'), gap: 1, cls: p.band?.on ? 'a' : 'd' });
    rows.push({ ...door(app, 'TAKE', 'KEEP THE BARS YOU JUST HEARD', 'btake', heard ? `${heard} BAR${heard > 1 ? 'S' : ''} HEARD` : 'NOTHING YET'), gap: 1, cls: heard ? 'h' : 'd' });
    return rows;
  },
  draw(app, g) {
    const h = machineHere(app);
    if (h.old || h.tm.src === 'LANES') return;
    const { player } = app, e = app.ui.play;
    const cells = preview(app, h.tm, h.inst);
    for (let i = 0; i < 16; i += 4) g.put(Math.round(i * 1.75), 7, String(i / 4 + 1), 'd');
    g.gfx(0, 8, 28, 1, lineSvg(cells, { play: player.playing && e ? e.step : -1 }));
  },
});

const CELL = [
  ['HIT', 'ON OR OFF', (c) => (c.rest ? 'KEPT FREE' : c.on ? 'ON' : 'OFF'), (c, s) => { if (c.rest) { c.rest = 0; c.on = s > 0 ? 1 : 0; } else if (s > 0 && c.on) { c.on = 0; c.rest = 1; } else c.on = c.on ? 0 : 1; }],
  ['ACCENT', 'LOUDER, AND ON A CHORD NOTE', (c) => (c.acc ? 'YES' : 'NO'), (c) => { c.acc = c.acc ? 0 : 1; }],
  ['LENGTH', 'HOW LONG IT RINGS, IN STEPS', (c) => `${c.len} STEP${c.len > 1 ? 'S' : ''}`, (c, s) => { c.len = clamp(c.len + s, 1, 16); }],
  ['CHANCE', 'HOW OFTEN IT IS PLAYED', (c) => `${c.cha}%`, (c, s, b) => { c.cha = clamp(c.cha + s * (b ? 25 : 5), 0, 100); }],
  ['TIME', 'EARLY OR LATE, IN 1/96 STEP', (c) => (c.mic > 0 ? `+${c.mic}` : String(c.mic)), (c, s, b) => { c.mic = clamp(c.mic + s * (b ? 8 : 1), -48, 48); }],
];
/** The steps of a CUSTOM rhythm: ←→ choose a step, ↑↓ what is set there. */
export const rsteps = rowsPage({
  id: 'rsteps', path: 'RHYTHM/STEPS', parent: 'rhythm', inst: instHere,
  help: {
    about: 'THE STEPS OF A CUSTOM RHYTHM. A STEP CAN ALSO BE KEPT FREE: THEN NOBODY PLAYS THERE.',
    keys: [['LEFT/RIGHT', 'CHOOSE A STEP'], ['UP/DOWN', 'WHAT TO SET'], ['A', 'HIT, FREE OR NOTHING'], ['A+ARROWS', 'CHANGE'], ['A+B', 'EMPTY THE STEP'], ['B', 'BACK']],
  },
  rows(app) {
    const { tm: m } = machineHere(app), c = (app.ui.band ??= {}).rsteps ??= { row: 0 };
    c.at = clamp(c.at ?? 0, 0, Math.max(0, (m.cycle ?? 16) - 1));
    const cell = m.cells?.[c.at] ?? emptyCell();
    const set = (f, s, b) => { const x = editMachine(app); if (!x?.cells) return; f((x.cells[c.at] ??= emptyCell()), s, b); };
    return CELL.map(([label, about, text, change], i) => ({
      label, about, value: text(cell), gap: i ? 0 : 5, cls: i && !cell.on ? 'd' : 'h', hint: [['←→', 'STEP'], ['A+←→', 'CHANGE'], ...(i ? [] : [['A+B', 'EMPTY']])],
      edit: (dir) => set(change, dir === 'left' || dir === 'down' ? -1 : 1, dir === 'up' || dir === 'down'), act: () => set(change, 1, false), del: () => set((x) => Object.assign(x, emptyCell())),
    }));
  },
  input(app, ev) {
    if (ev.type !== 'move' || (ev.dir !== 'left' && ev.dir !== 'right')) return false;
    const { tm: m } = machineHere(app), c = app.ui.band.rsteps, n = m.cycle ?? 16;
    c.at = ((c.at ?? 0) + (ev.dir === 'left' ? n - 1 : 1)) % n;
    return true;
  },
  tap(app, id) {
    if (!id.startsWith('s')) return false;
    const c = app.ui.band.rsteps, i = Number(id.slice(1));
    if (c.at === i) { app.snapshot(); const x = editMachine(app); if (x?.cells) CELL[0][3](x.cells[i] ??= emptyCell(), 1); } else c.at = i;
    return true;
  },
  draw(app, g) {
    const { tm: m } = machineHere(app), c = app.ui.band.rsteps, n = m.cycle ?? 16;
    const cells = Array.from({ length: n }, (_, i) => m.cells?.[i] ?? null).map((x) => (x && (x.on || x.rest) ? x : null));
    g.put(0, 2, `STEP ${c.at + 1}`, 'h').put(9, 2, `OF ${n}`, 'd');
    for (let l = 0; l * 16 < n; l++) {
      g.gfx(0, 3 + l * 2, 28, 1, lineSvg(cells.slice(l * 16, l * 16 + 16), { cur: c.at - l * 16 }));
      for (let i = 0; i < Math.min(16, n - l * 16); i++) g.zone(i * 1.75, 3 + l * 2, 1.75, 1, `Step ${l * 16 + i + 1}`, `data-tap="s${l * 16 + i}"`);
    }
  },
});
