// SLICES (sub-view of a sampler in SLICES FREE): the instrument's own slice points over the sample.
// Opened with EDIT on the SLICES row of the sampler page; OPT goes back.
//   row 0  FIND HITS: EDIT puts the slice points on the hits of the sample again
//   row 1  the slices: LEFT/RIGHT pick one, EDIT plays it, EDIT+LEFT/RIGHT moves its start a little,
//          EDIT+UP/DOWN a lot, EDIT twice adds a slice in the middle of it, EDIT+OPT deletes it
// The slice on C-4 is slice 1, C#4 slice 2 and so on.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { sampleGraph } from '../ui/graphs.js';
import { hex, clamp } from '../state/notes.js';
import { SLICE_FREE } from '../state/schema.js';
import { cutsOf, detectHits } from '../audio/onsets.js';
import { currentInst, sampleLabel } from './instrument.js';
import { wrap } from './common.js';

const MAX = 16;
const FINE = 1 / 2000, COARSE = 1 / 100, MIN_GAP = 1 / 400;
const secs = (x) => `${x.toFixed(3)}S`;

export const cuts = {
  help: {
    about: 'THE SAMPLE CUT INTO SLICES. EACH KEY FROM C-4 UP PLAYS ONE OF THEM.',
    keys: [['LEFT/RIGHT', 'OTHER SLICE'], ['PLAY', 'LISTEN TO IT'], ['A+LEFT/RIGHT', 'MOVE ITS START'], ['A+UP/DOWN', 'IN BIG STEPS'],
      ['A A', 'CUT THE SLICE IN TWO'], ['A+B', 'DELETE THE SLICE'], ['A ON FIND HITS', 'NEW SLICES, ONE PER HIT'], ['B', 'BACK']],
  },
  render(app) {
    const { ui, engine } = app;
    const obj = currentInst(app);
    const g = new Grid();
    if (obj?.type !== 'sampler' || obj.p.slice !== SLICE_FREE) { ui.screen = 'inst'; return g; }
    const c = (ui.cuts ??= { row: 1, sel: 0 });
    title(g, 'INST/SLICES', sampleLabel(app, obj.sample).slice(0, 16));
    who(g, app, { inst: ui.instId });
    const lib = engine.samples, e = lib.info(obj.sample), list = cutsOf(obj, lib);
    g.put(0, 2, 'FIND HITS', c.row === 0 ? 'h b' : 'd').put(12, 2, 'EDIT CUTS AGAIN', c.row === 0 ? 'i c' : 'd');
    if (!list || !e?.peaks) {
      g.put(0, 6, e?.failed ? 'SAMPLE NOT FOUND HERE' : 'LOADING THE SAMPLE…', 'd');
      rightPanel(g, app, 'cuts');
      hints(g, []);
      return g;
    }
    c.sel = clamp(c.sel, 0, list.length - 1);
    g.gfx(0, 4, 28, 6, sampleGraph(e.peaks, obj.p, 0, 28 * 8, 6 * 17, list, c.sel));
    const dur = lib.seconds(obj.sample) || 0;
    const a = list[c.sel], z = list[c.sel + 1] ?? 1;
    g.put(0, 11, 'SLICE', c.row === 1 ? 'h b' : 'd').put(9, 11, `${String(c.sel + 1).padStart(2, '0')} OF ${list.length}`, c.row === 1 ? 'i c' : 'h');
    g.put(0, 12, 'KEY', 'd').put(9, 12, ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'][(60 + c.sel) % 12] + (4 + Math.floor(c.sel / 12)), 'h');
    g.put(0, 13, 'STARTS', 'd').put(9, 13, secs(a * dur), 'h');
    g.put(0, 14, 'LENGTH', 'd').put(9, 14, secs((z - a) * dur), 'h');
    g.zone(0, 4, 28, 6, 'Next slice', 'data-cutnext="1"');
    rightPanel(g, app, 'cuts');
    info(g, app, [[c.row === 0 ? 'CUTS AT UP TO 16 HITS, REPLACES YOUR SLICES' : 'PLAY LISTENS, EDIT+OPT DELETES', 'd']]);
    hints(g, c.row === 0 ? [['A', 'FIND HITS'], ['↓', 'SLICES']] : [['←→', 'SLICE'], ['A+←→', 'MOVE'], ['A A', 'ADD']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const obj = currentInst(app);
    if (ev.type === 'b') { app.go('inst'); return true; }
    if (obj?.type !== 'sampler' || obj.p.slice !== SLICE_FREE) return false;
    const c = (ui.cuts ??= { row: 1, sel: 0 });
    const lib = engine.samples, list = cutsOf(obj, lib);
    if (!list) return true;
    const play = () => engine.preview(ui.instId, 60 + c.sel);
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { c.row = c.row ? 0 : 1; return true; }
        if (c.row === 1) { c.sel = wrap(c.sel + (ev.dir === 'left' ? -1 : 1), list.length); play(); }
        return true;
      case 'play': case 'preview': play(); return true;
      case 'a':
        if (c.row === 0) {
          const e = lib.info(obj.sample);
          obj.cuts = detectHits(e.ch, e.sr, MAX); obj.cutsFor = obj.sample; c.sel = 0;
          app.msg(`${obj.cuts.length} SLICE${obj.cuts.length > 1 ? 'S' : ''} AT THE HITS`);
        }
        return true;
      case 'aDouble':
        if (c.row !== 1) return true;
        if (list.length >= MAX) { app.msg('16 SLICES AT MOST'); return true; }
        list.splice(c.sel + 1, 0, (list[c.sel] + (list[c.sel + 1] ?? 1)) / 2);
        c.sel++;
        app.msg(`SLICE ADDED, NOW ${list.length}`);
        return true;
      case 'edit': {
        if (c.row !== 1) return true;
        const d = ev.dir === 'left' ? -FINE : ev.dir === 'right' ? FINE : ev.dir === 'up' ? COARSE : -COARSE;
        const lo = c.sel ? list[c.sel - 1] + MIN_GAP : 0, hi = (list[c.sel + 1] ?? 1) - MIN_GAP;
        list[c.sel] = clamp(list[c.sel] + d, lo, hi);
        return true;
      }
      case 'del':
        if (c.row !== 1) return true;
        if (list.length <= 1) { app.msg('THE LAST SLICE CANNOT BE DELETED'); return true; }
        list.splice(c.sel, 1);
        if (c.sel === 0) list[0] = 0; // the next slice takes over from the start
        c.sel = Math.max(0, c.sel - 1);
        return true;
      default: return false;
    }
  },
};
