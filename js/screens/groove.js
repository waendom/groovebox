// GROOVE (map: G above CHAIN, shown only while on CHAIN): the grooves of the song, as on the M8, and which track plays which.
// A groove says how many ticks each step lasts (6 = straight); it repeats over the 16 steps and is
// stretched so that the bar keeps its length, so all tracks stay together. Groove 00 is straight and
// cannot be changed: tracks on it swing with SWING (PROJECT) and SW (MIXER). Rows:
//   0 GROOVE   which groove the page edits (01-0F)
//   1 LENGTH   how many steps it has (1-16), then it repeats
//   2 TICKS    the ticks of each step (01-18)
//   3 TRACKS   the groove of each track (00-0F)
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { defaultGrooves, groovePos, GROOVES, TICK_MAX, STRAIGHT } from '../state/groove.js';
import { wrap, STEP } from './common.js';
import { bankFrom } from '../state/tracks.js';

const ROW_NAMES = ['GROOVE', 'LENGTH', 'TICKS', 'TRACKS'];

function grooves(p) {
  if (!Array.isArray(p.grooves) || p.grooves.length !== GROOVES) p.grooves = defaultGrooves();
  return p.grooves;
}

/** The 16 steps of the groove against the straight grid: dim marks straight, bright where the groove plays. */
function timingSvg(ticks, w, h) {
  const pos = groovePos(ticks);
  let out = '';
  const x = (s) => Math.min(w - 2, Math.round((s / 16) * (w - 2) / 2) * 2);
  for (let k = 0; k < 16; k++) out += `<rect class="px-d" x="${x(k)}" y="${h - 6}" width="2" height="6"/>`;
  for (let k = 0; k < 16; k++) {
    const hh = k % 4 === 0 ? h - 10 : Math.round((h - 10) * 0.6 / 2) * 2;
    out += `<rect class="px" x="${x(pos[k])}" y="${h - 8 - hh}" width="2" height="${hh}"/>`;
  }
  return out;
}

export const groove = {
  help: {
    about: 'GROOVES: TICKS PER STEP (6 = STRAIGHT). EACH TRACK PICKS ONE. 00 = STRAIGHT WITH SWING.',
    keys: [['UP/DOWN', 'CHOOSE A ROW'], ['LEFT/RIGHT', 'STEP OR TRACK'], ['A+ARROWS', 'CHANGE'], ['A+B', 'BACK TO 6 / TO 00'], ['PLAY', 'PLAY THE SONG']],
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.groove ??= { row: 0, g: 1, col: 0 };
    const gs = grooves(p);
    const gr = gs[c.g];
    const len = gr.t.length;
    if (c.row === 2) c.col = clamp(c.col, 0, 15);
    if (c.row === 3) c.col = clamp(c.col, 0, p.tracks.length - 1);
    const from = bankFrom(c.row === 3 ? c.col : ui.track);
    const g = new Grid();
    title(g, 'GROOVE', `${hex(c.g)}`);
    who(g, app);
    const sel = (r) => c.row === r;
    g.put(0, 2, 'GROOVE', sel(0) ? 'h b' : 'd').put(9, 2, hex(c.g), sel(0) ? 'i c' : 'h');
    g.put(0, 3, 'LENGTH', sel(1) ? 'h b' : 'd').put(9, 3, hex(len), sel(1) ? 'i c' : 'h').put(12, 3, `STEP${len > 1 ? 'S' : ''}, THEN AGAIN`, 'd');
    g.put(0, 5, 'TICKS', sel(2) ? 'h b' : 'd');
    for (let k = 0; k < 16; k++) {
      const x = (k % 8) * 3 + 6, y = 5 + Math.floor(k / 8);
      const on = k < len;
      g.put(x, y, on ? hex(gr.t[k]) : '--', sel(2) && c.col === k ? 'i c' : on ? (gr.t[k] === 6 ? '' : 'a') : 'd');
    }
    g.gfx(0, 8, 29, 3, timingSvg(gr.t, 29 * 8, 3 * 17));
    g.put(0, 12, 'TRACKS', sel(3) ? 'h b' : 'd');
    for (let t = from; t < from + 8; t++) {
      const x = 6 + (t - from) * 3, v = p.tracks[t]?.groove ?? 0;
      g.put(x + (t < 9 ? 1 : 0), 12, String(t + 1), sel(3) && c.col === t ? 'h b' : 'd').put(x, 13, hex(v), sel(3) && c.col === t ? 'i c' : v ? 'a' : 'd');
      g.zone(x, 12, 2, 2, `Groove of track ${t + 1}`, `data-groovetrack="${t}"`);
    }
    g.put(0, 15, '00 = STRAIGHT, WITH SWING', 'd');
    rightPanel(g, app, 'groove');
    if (c.row === 0) info(g, app, [['EDIT+←→ PICKS THE GROOVE TO EDIT (01-0F)', 'd']]);
    else if (c.row === 1) info(g, app, [['AFTER ', 'd'], [`${len} STEP${len > 1 ? 'S' : ''}`, 'h'], [' THE GROOVE STARTS AGAIN', 'd']]);
    else if (c.row === 2) {
      const v = c.col < len ? gr.t[c.col] : null;
      info(g, app, v === null ? [[`STEP ${hex(c.col)}: OUTSIDE THE LENGTH`, 'd']] : [[`STEP ${hex(c.col)}: `, 'd'], [`${v} TICK${v > 1 ? 'S' : ''}`, 'h'], [v === 6 ? ' (STRAIGHT)' : v > 6 ? ' (LONGER)' : ' (SHORTER)', 'd']]);
    } else {
      const v = p.tracks[c.col]?.groove ?? 0;
      info(g, app, [[`T${c.col + 1} `, 'h'], [v ? `PLAYS GROOVE ${hex(v)}, SWING IS OFF` : 'STRAIGHT, SWINGS WITH SWING AND SW', 'd']]);
    }
    hints(g, c.row === 2 || c.row === 3 ? [['←→', c.row === 2 ? 'STEP' : 'TRACK'], ['A+←→', '±1'], ['A+B', c.row === 2 ? '6' : '00']] : [['↑↓', ROW_NAMES[c.row === 0 ? 1 : 2]], ['A+←→', 'CHANGE']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.groove ??= { row: 0, g: 1, col: 0 };
    const gs = grooves(p);
    const gr = gs[c.g];
    switch (ev.type) {
      case 'tapTrack': c.row = 3; c.col = clamp(ev.track, 0, p.tracks.length - 1); return true;
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), ROW_NAMES.length); return true; }
        if (c.row === 2) c.col = wrap(c.col + (ev.dir === 'left' ? -1 : 1), 16);
        else if (c.row === 3) c.col = wrap(c.col + (ev.dir === 'left' ? -1 : 1), p.tracks.length);
        return true;
      case 'edit': {
        const d = STEP[ev.dir], s = Math.sign(d);
        if (c.row === 0) c.g = clamp(c.g + s, 1, GROOVES - 1);
        else if (c.row === 1) {
          const n = clamp(gr.t.length + (Math.abs(d) > 1 ? s * 4 : s), 1, 16);
          while (gr.t.length < n) gr.t.push(6);
          gr.t.length = n;
        } else if (c.row === 2) {
          if (c.col >= gr.t.length) { while (gr.t.length <= c.col) gr.t.push(6); }
          gr.t[c.col] = clamp(gr.t[c.col] + (Math.abs(d) > 1 ? s * 6 : s), 1, TICK_MAX);
        } else {
          const t = p.tracks[c.col];
          t.groove = clamp((t.groove ?? 0) + s, 0, GROOVES - 1);
        }
        return true;
      }
      case 'del':
        if (c.row === 2 && c.col < gr.t.length) gr.t[c.col] = 6;
        else if (c.row === 3) p.tracks[c.col].groove = 0;
        else if (c.row === 1) gr.t = [...STRAIGHT];
        return true;
      case 'a': return true;
      default: return false;
    }
  },
};
