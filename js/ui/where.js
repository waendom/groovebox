// Where a track is in its phrase while it plays, and which phrase comes next: the bar over the sliders of page K.
import { hex } from '../state/notes.js';
import { chainAt, pagesOf } from '../state/phrases.js';

/** { p, step (0 to 15 of the page), page, pages, next, loop } or null when the track plays nothing. next: the phrase of the next bar, null = none. */
export function phraseNow(app, tr = app.ui.track) {
  const { project: p, ui, player } = app, ev = ui.play, id = ev?.phrases?.[tr], ph = p.phrases[id];
  if (!ev || id == null || !ph) return null;
  const ps = ev.steps[tr] ?? 0, page = ps >> 4, pages = pagesOf(ph), loop = ev.mode === 'phrase';
  let next = id;
  if (page + 1 >= pages && !loop) {
    let row = ev.row, bar = ev.crow + 1, cid = ev.chains[tr];
    if (ev.mode === 'song' && !player.live?.[tr] && bar >= player.rowLength(row)) { bar = 0; row = player.rowHasChains(row + 1) ? row + 1 : player.blockStart(row); cid = p.song[row]?.[tr]; }
    const at = cid == null ? null : chainAt(p, p.chains[cid], bar);
    next = at ? p.chains[cid][at.row].p : null;
  }
  return { p: id, step: ps & 15, page, pages, next, loop };
}
const name = (id) => (id == null ? '--' : hex(id));
/** The last beat before another phrase (or the same again) begins. */
export const soon = (w) => w.step >= 12 && w.page + 1 >= w.pages;

/** PHRASE 0C ▸ 0D at the right end of line 0: the new one stands out for its first beat, the next one in the last beat. */
export function phraseLine(g, w) {
  g.screen(() => {
    if (!w) { g.put(19, 0, 'PHRASE --', 'd'); return; }
    const fresh = w.step < 4 && w.page === 0 ? 'i' : 'h', long = w.pages > 1, x = long ? 11 : 14, last = soon(w);
    g.put(x, 0, 'PHRASE', 'd').put(x + 7, 0, name(w.p), fresh);
    if (long) g.put(x + 10, 0, `${w.page + 1}/${w.pages}`, 'h');
    if (w.loop) g.put(long ? 25 : 24, 0, 'LOOP', last ? 'a' : 'd');
    else g.put(24, 0, '▸', last ? 'a' : 'd').put(26, 0, name(w.next), last ? 'i a' : 'd');
  });
}
/** The sixteen steps in four beats, `width` pixels wide: what has been, the step that plays, what is to come. */
export function stepsSvg(w, width) {
  let out = '';
  const beat = Math.floor((width + 6) / 4), sw = Math.floor((beat - 4) / 4), last = w && soon(w);
  for (let i = 0; i < 16; i++) {
    const x = (i >> 2) * beat + (i & 3) * sw, [cls, y, h] = !w || i > w.step ? [i & 3 ? 'px-e' : 'px-d', 13, 2] : i === w.step ? [last ? 'px-a' : 'px', 1, 14] : ['px-d', 6, 9];
    out += `<rect class="${cls}" x="${x}" y="${y}" width="${sw - 2}" height="${h}"/>`;
  }
  return out;
}
