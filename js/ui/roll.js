// The notes of the phrase, small, in the right column under the map (panel.js), after the piano roll of DOOM OS (custom
// firmware of the SP-404MKII): no lines and no frame, one dot per step on the rows of the black keys, a block at their left
// end, notes as bars, and the step that plays as a dark column.
import { home, COLUMN } from '../screens/map.js';

export const ROLL_W = 72, ROLL_H = 42; // px: as wide as the letters S to K above it
const STEP = 4, LEFT = 5, black = (n) => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
const X = (i) => LEFT + i * STEP + (i >> 2); // (one pixel more between the beats)

/** Sixteen steps from top on: [{ n, from, to }], in steps. A note without a length lasts until the next one, a drum one step. */
export function rollNotes(ph, top, isKit) {
  const out = []; let open = [], inst = null;
  for (let i = top; i >= 0 && inst === null; i--) inst = ph[i]?.i ?? null;
  for (let i = 0; i < 16; i++) {
    const st = ph[top + i]; if (!st) break;
    inst = st.i ?? inst; if (st.n === null) continue;
    for (const x of open) x.to = Math.min(x.to, i);
    open = st.n < 0 ? [] : [st, ...(st.notes ?? [])].map((x) => ({ n: x.n, from: i, to: isKit(inst) ? i + 1 : x.len ? Math.min(16, i + Math.max(0.5, x.len / 16)) : 16 }));
    out.push(...open);
  }
  return out;
}

/** The pitches shown: [lowest, how many, px per row]. An octave and a bit if the notes fit, else finer rows; what is still higher or lower stands on the edge. */
export function rollRange(notes) {
  const all = notes.map((x) => x.n), lo = all.length ? Math.min(...all) : 60, hi = all.length ? Math.max(...all) : 71, px = [3, 2, 1].find((p) => hi - lo < ROLL_H / p) ?? 1, rows = ROLL_H / px;
  return [Math.round((lo + hi - rows + 1) / 2), rows, px];
}

/** The phrase in hand on PHRASE and its pages, elsewhere what the track in hand plays; and the step that sounds in it (-1: none). */
function shown({ project: p, ui }) {
  const plays = ui.play?.phrases?.[ui.track] ?? null, id = COLUMN.includes(home(ui.screen)) || plays === null ? ui.phraseId : plays;
  return { ph: p.phrases[id] ?? [], at: plays === id ? ui.play.steps?.[ui.track] ?? ui.play.step : -1, row: COLUMN.includes(home(ui.screen)) ? ui.phrase?.row ?? 0 : 0 };
}

export function rollSvg(app) {
  const { ph, at, row } = shown(app), top = (at >= 0 ? at : row) & ~15, now = at >= 0 ? at - top : -1, notes = rollNotes(ph, top, (i) => app.project.instruments[i]?.type === 'kit'), [lo, rows, px] = rollRange(notes);
  const y = (n) => ROLL_H - px * (Math.max(0, Math.min(rows - 1, n - lo)) + 1), d = { px: '', 'px-d': '', 'px-bg': '', 'px-a': '' }, box = (cls, x, t, w, h) => { d[cls] += `M${x} ${t}h${w}v${h}h${-w}z`; };
  for (let n = lo; n < lo + rows; n++) if (black(n) && (px > 1 || ((n % 12) + 12) % 12 === 1)) { // (rows of one pixel: only C#, once an octave)
    box('px-d', 0, y(n), 3, Math.max(1, px - 1));
    for (let i = 0; i < 16; i++) box(i === now ? 'px-bg' : 'px-d', X(i) + 1, y(n) + (px >> 1), 1, 1);
  }
  let col = '';
  if (now >= 0) col = `<path class="px" d="M${X(now) - 1} 0h5v${ROLL_H}h-5z"/>`;
  for (const x of notes) {
    const whole = Math.floor(x.to), end = X(whole) + Math.round((x.to - whole) * STEP) - 1 - (whole % 4 === 0 && x.to === whole ? 1 : 0), on = now >= x.from && now < x.to;
    box('px', X(x.from), y(x.n), Math.max(2, end - X(x.from)), px);
    if (on) { box('px-bg', X(now) - 1, y(x.n), 5, px); box('px-a', X(now), y(x.n), 3, px); }
  }
  return col + ['px-d', 'px', 'px-bg', 'px-a'].filter((k) => d[k]).map((k) => `<path class="${k}" d="${d[k]}"/>`).join('');
}
