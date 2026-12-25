// SKIP BACK (map: S under INST while a recording exists; it blinks after each new one until you
// come here). SHIFT+REC fills it with the last 20 s of the mix; the next skip back overwrites it.
// Here it is a small sampler: trim START and END, listen with PLAY or the piano (at its note),
// SAVE keeps the trimmed part as a sample of its own (for every sampler), DELETE throws it away.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { SKIP_ID } from '../audio/samples.js';

const ROWS = ['START', 'END', 'LISTEN', 'SAVE', 'DELETE'];
const ABOUT = [
  'CUTS OFF WHAT COMES BEFORE. EDIT+↑↓: FASTER', 'CUTS OFF WHAT COMES AFTER. EDIT+↑↓: FASTER', 'PLAY OR THE PIANO PLAYS THIS PART',
  'SAVES THIS PART TO YOUR SAMPLES', 'DELETES THE RECORDING (EDIT TWICE)',
];

/** The trimmed part as new channel data. */
export function trimmed(e, from, to) {
  const n = e.ch[0].length;
  const a = Math.floor(from * n), b = Math.max(a + 1, Math.floor(to * n));
  return e.ch.map((d) => d.slice(a, b));
}

function waveSvg(peaks, from, to, w, h) {
  let s = '';
  const n = peaks?.length ?? 0;
  for (let x = 0; x < w; x += 2) {
    const i = Math.floor((x / w) * n);
    const p = n ? Math.min(1, peaks[i] ?? 0) : 0;
    const hh = Math.max(2, Math.round((p * (h - 4)) / 2) * 2);
    const inside = x / w >= from && x / w <= to;
    s += `<rect class="${inside ? 'px' : 'px-d'}" x="${x}" y="${Math.round((h - hh) / 4) * 2}" width="2" height="${hh}"/>`;
  }
  for (const f of [from, to]) s += `<rect class="px-a" x="${Math.min(w - 2, Math.round((f * w) / 2) * 2)}" y="0" width="2" height="${h}"/>`;
  return s;
}

export const skip = {
  help: {
    about: 'THE LAST 20 SECONDS YOU HEARD, CAUGHT WITH SHIFT+REC. SAVE THE PART YOU LIKE: THE NEXT ONE REPLACES IT.',
    keys: [['A+LEFT/RIGHT', 'TRIM IT'], ['A+UP/DOWN', 'IN BIG STEPS'], ['PLAY / PIANO', 'LISTEN'], ['A ON SAVE', 'SAVE AS A SAMPLE'], ['A A ON DELETE', 'DELETE THE RECORDING']],
  },
  render(app) {
    const { ui, engine } = app;
    const s = ui.skip ??= { row: 0, from: 0, to: 1 };
    const e = engine.samples.info(SKIP_ID);
    const g = new Grid();
    if (e && !e.ch) engine.samples.ensure(SKIP_ID).then(() => app.dirty());
    const secs = e?.ch ? e.ch[0].length / e.sr : 0;
    title(g, 'SKIP BACK', e?.ch ? `${secs.toFixed(1)} S` : '');
    who(g, app);
    if (!e) { g.put(0, 3, 'NOTHING HERE. SHIFT+REC KEEPS', 'd').put(0, 4, 'THE LAST 20 SECONDS YOU HEARD', 'd'); }
    else {
      g.gfx(0, 2 + 4 / 17, 29, 5, waveSvg(e.peaks, s.from, s.to, 29 * 8, 5 * 17));
      const t = (f) => `${(f * secs).toFixed(2)} S`;
      const vals = [t(s.from), t(s.to), `${((s.to - s.from) * secs).toFixed(2)} S`, 'AS A NEW SAMPLE', s.confirm && performance.now() < s.until ? 'EDIT AGAIN!' : 'RECORDING'];
      ROWS.forEach((label, i) => {
        const y = 8 + i * 2, cur = s.row === i;
        g.put(0, y, label, cur ? 'h b' : 'd').put(9, y, vals[i], cur ? 'i c' : 'h');
        g.zone(0, y, 28, 1, label, `data-skiprow="${i}"`);
      });
      if (s.saved) g.put(0, 18, `SAVED TO SAMPLES AS ${s.saved}`, 'a');
    }
    rightPanel(g, app, 'skip');
    info(g, app, [[ABOUT[s.row], 'd']]);
    hints(g, s.row < 2 ? [['A+←→', 'FINE'], ['A+↑↓', 'COARSE'], ['PLAY', 'LISTEN']] : s.row === 3 ? [['A', 'SAVE'], ['PLAY', 'LISTEN']]
      : s.row === 4 ? [['A ×2', 'DELETE'], ['PLAY', 'LISTEN']] : [['A', 'LISTEN'], ['PIANO', 'AT A NOTE']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const s = ui.skip ??= { row: 0, from: 0, to: 1 };
    const e = engine.samples.info(SKIP_ID);
    const listen = (note = null) => { if (e) engine.auditionSample(SKIP_ID, note, s.from, s.to); };
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') s.row = (s.row + (ev.dir === 'up' ? ROWS.length - 1 : 1)) % ROWS.length;
        return true;
      case 'edit': {
        if (s.row > 1 || !e?.ch) return true;
        const secs = e.ch[0].length / e.sr;
        // fine: 10 ms, coarse: 5 % of the recording
        const d = (ev.dir === 'left' || ev.dir === 'down' ? -1 : 1) * (ev.dir === 'up' || ev.dir === 'down' ? 0.05 : 0.01 / secs);
        if (s.row === 0) s.from = clamp(s.from + d, 0, s.to - 0.001);
        else s.to = clamp(s.to + d, s.from + 0.001, 1);
        return true;
      }
      case 'play': case 'preview': listen(); return true;
      case 'pianoNote': listen(ev.note); return true;
      case 'a':
      case 'aDouble':
        if (!e?.ch) return true;
        if (s.row <= 2) { listen(); return true; }
        if (s.row === 3) {
          engine.samples.add('SKIPBACK', trimmed(e, s.from, s.to), e.sr)
            .then((r) => { s.saved = r.id; app.msg(`SAVED AS SAMPLE ${r.id}: USE IT IN A SAMPLER`); })
            .catch((err) => app.msg(`NOT SAVED: ${String(err.message || err).toUpperCase().slice(0, 24)}`));
          return true;
        }
        if (s.row === 4) {
          if (s.confirm && performance.now() < s.until) {
            s.confirm = false;
            engine.samples.clearSkip().then(() => { ui.skip = { row: 0, from: 0, to: 1 }; app.msg('RECORDING DELETED'); app.go('inst'); });
          } else { s.confirm = true; s.until = performance.now() + 2500; app.msg('EDIT AGAIN DELETES THE RECORDING'); }
          return true;
        }
        return true;
      default: return false;
    }
  },
};
