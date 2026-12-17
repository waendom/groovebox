// SAMPLE EDIT (sub-view of the SAMPLES list: EDIT+RIGHT on a sample). Works like the sample edit of an
// SP-404: set START and END, fades at both ends, NORMALIZE and REVERSE, listen to the result, then
// SAVE makes it a new sample of your own. The original stays as it is (factory samples too).
//   rows: START, END, FADE IN, FADE OUT, NORMALIZE, REVERSE, SAVE
// PLAY, a piano key or EDIT on the first rows play the edited sound.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { clamp } from '../state/notes.js';

const ROWS = ['START', 'END', 'FADE IN', 'FADE OUT', 'NORMALIZE', 'REVERSE', 'SAVE'];
const ABOUT = [
  'EDIT+←→ 10 MS, EDIT+↑↓ 5 % OF THE SAMPLE', 'EDIT+←→ 10 MS, EDIT+↑↓ 5 % OF THE SAMPLE',
  'EDIT+←→ 5 MS, EDIT+↑↓ 50 MS', 'EDIT+←→ 5 MS, EDIT+↑↓ 50 MS',
  'LOUDEST PEAK UP TO -0.4 DBFS', 'THE PART PLAYS BACKWARDS',
  'KEEPS THE RESULT AS A NEW SAMPLE',
];
/** Peak after NORMALIZE: the level an imported file gets as well. */
export const NORM_PEAK = 0.95;

/**
 * The edited sound as new channel data: the part from START to END, reversed if asked, faded in and
 * out (in seconds, after the reversal: what you hear), then normalized. The input stays unchanged.
 */
export function processSample(ch, sr, { from = 0, to = 1, fin = 0, fout = 0, norm = false, rev = false }) {
  const n = ch[0].length;
  const a = clamp(Math.floor(from * n), 0, n - 1), b = clamp(Math.floor(to * n), a + 1, n);
  const out = ch.map((d) => d.slice(a, b));
  if (rev) out.forEach((d) => d.reverse());
  const len = b - a;
  const fi = Math.min(len, Math.round(fin * sr)), fo = Math.min(len, Math.round(fout * sr));
  for (const d of out) {
    for (let i = 0; i < fi; i++) d[i] *= i / fi;
    for (let i = 0; i < fo; i++) d[len - 1 - i] *= i / fo;
  }
  if (norm) {
    let m = 0;
    for (const d of out) for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
    if (m > 1e-5) { const g = NORM_PEAK / m; for (const d of out) for (let i = 0; i < d.length; i++) d[i] *= g; }
  }
  return out;
}

/** The waveform with START and END, the fades and NORMALIZE shown on the part that stays. */
function waveSvg(peaks, s, secs, w, h) {
  let out = '';
  const n = peaks?.length ?? 0;
  let top = 0;
  for (let i = Math.floor(s.from * n); i < Math.ceil(s.to * n); i++) top = Math.max(top, peaks[i] ?? 0);
  const gain = s.norm && top > 1e-5 ? NORM_PEAK / top : 1;
  for (let x = 0; x < w; x += 2) {
    const f = x / w;
    const inside = f >= s.from && f <= s.to;
    // REVERSE: the part is drawn mirrored, so the picture is what you will hear
    const src = inside && s.rev ? s.from + s.to - f : f;
    let p = n ? Math.min(1, peaks[Math.floor(src * n)] ?? 0) : 0;
    if (inside) {
      const t = (f - s.from) * secs, rest = (s.to - f) * secs;
      if (s.fin > 0 && t < s.fin) p *= t / s.fin;
      if (s.fout > 0 && rest < s.fout) p *= rest / s.fout;
      p = Math.min(1, p * gain);
    }
    const hh = Math.max(2, Math.round((p * (h - 4)) / 2) * 2);
    out += `<rect class="${inside ? 'px' : 'px-d'}" x="${x}" y="${Math.round((h - hh) / 4) * 2}" width="2" height="${hh}"/>`;
  }
  for (const f of [s.from, s.to]) out += `<rect class="px-a" x="${Math.min(w - 2, Math.round((f * w) / 2) * 2)}" y="0" width="2" height="${h}"/>`;
  return out;
}

/** Open the editor for sample id (from the SAMPLES list). */
export function openSampleEdit(app, id) {
  app.ui.smpedit = { id, row: 0, from: 0, to: 1, fin: 0, fout: 0, norm: false, rev: false, saved: null };
  app.engine.samples.ensure(id).then(() => app.dirty());
  app.go('smpedit');
}

export const smpedit = {
  help: {
    about: 'EDIT A SAMPLE: START, END, FADES, NORMALIZE, REVERSE. SAVE MAKES A NEW ONE.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A+LEFT/RIGHT', 'FINE'], ['A+UP/DOWN', 'COARSE'], ['A ON NORMALIZE/REVERSE', 'ON OR OFF'],
      ['PLAY / PIANO', 'LISTEN (AT THE NOTE)'], ['A ON SAVE', 'KEEP AS A NEW SAMPLE'], ['B', 'BACK TO THE LIST']],
  },
  render(app) {
    const { ui, engine } = app;
    const s = ui.smpedit ??= { id: null, row: 0, from: 0, to: 1, fin: 0, fout: 0, norm: false, rev: false, saved: null };
    const e = s.id ? engine.samples.info(s.id) : null;
    const g = new Grid();
    title(g, 'SAMPLES/EDIT', e ? `${e.id} ${e.name}` : '');
    if (!e) {
      g.put(0, 2, 'NO SAMPLE. IN THE SAMPLE LIST, EDIT+→', 'd').put(0, 3, 'ON A SAMPLE OPENS IT HERE.', 'd');
      rightPanel(g, app, 'smpedit');
      hints(g, [['B', 'BACK']]);
      return g;
    }
    if (!e.ch) {
      g.put(0, 2, e.failed ? 'SAMPLE NOT FOUND IN THIS BROWSER' : 'LOADING THE SAMPLE…', 'd');
      rightPanel(g, app, 'smpedit');
      hints(g, [['B', 'BACK']]);
      return g;
    }
    const secs = e.ch[0].length / e.sr;
    g.gfx(0, 2, 29, 5, waveSvg(e.peaks, s, secs, 29 * 8, 5 * 17));
    const t = (f) => `${(f * secs).toFixed(3)} S`;
    const ms = (x) => (x > 0 ? `${Math.round(x * 1000)} MS` : 'OFF');
    const vals = [t(s.from), t(s.to), ms(s.fin), ms(s.fout), s.norm ? 'ON' : 'OFF', s.rev ? 'ON' : 'OFF', 'AS A NEW SAMPLE'];
    ROWS.forEach((label, i) => {
      const y = 8 + i * 1 + (i >= 4 ? 1 : 0) + (i === 6 ? 1 : 0);
      const cur = s.row === i;
      g.put(0, y, label, cur ? 'h' : 'd').put(10, y, vals[i], cur ? 'i c' : (i === 4 && s.norm) || (i === 5 && s.rev) || ((i === 2 || i === 3) && vals[i] !== 'OFF') ? 'a' : 'h');
      g.zone(0, y, 28, 1, label, `data-smprow="${i}"`);
    });
    g.put(0, 17, `LENGTH ${((s.to - s.from) * secs).toFixed(3)} S OF ${secs.toFixed(2)} S`, 'd');
    if (s.saved) g.put(0, 18, `SAVED AS ${s.saved}`, 'a');
    rightPanel(g, app, 'smpedit');
    info(g, app, [[ABOUT[s.row], 'd']]);
    hints(g, s.row < 4 ? [['A+←→', 'FINE'], ['A+↑↓', 'COARSE'], ['PLAY', 'LISTEN']] : s.row < 6 ? [['A', 'ON/OFF'], ['PLAY', 'LISTEN'], ['B', 'BACK']] : [['A', 'SAVE'], ['PLAY', 'LISTEN'], ['B', 'BACK']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const s = ui.smpedit;
    if (ev.type === 'b') { engine.stopAudition(); app.go('samples'); return true; }
    const e = s?.id ? engine.samples.info(s.id) : null;
    if (!e?.ch) return ev.type === 'move' || ev.type === 'edit' || ev.type === 'a';
    const secs = e.ch[0].length / e.sr;
    const result = () => processSample(e.ch, e.sr, s);
    const listen = (note = null) => engine.auditionChannels(result(), e.sr, note, e.root ?? 60);
    const maxFade = () => ((s.to - s.from) * secs) / 2;
    switch (ev.type) {
      case 'tapRow': if (s.row === ev.row && ev.row >= 4) return this.input(app, { type: 'a' }); s.row = clamp(ev.row, 0, ROWS.length - 1); return true;
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') s.row = (s.row + (ev.dir === 'up' ? ROWS.length - 1 : 1)) % ROWS.length;
        return true;
      case 'edit': {
        const sign = ev.dir === 'left' || ev.dir === 'down' ? -1 : 1, coarse = ev.dir === 'up' || ev.dir === 'down';
        if (s.row <= 1) {
          // START and END: 10 ms, or 5 % of the sample
          const d = sign * (coarse ? 0.05 : 0.01 / secs);
          if (s.row === 0) s.from = clamp(s.from + d, 0, s.to - 0.002);
          else s.to = clamp(s.to + d, s.from + 0.002, 1);
          s.fin = Math.min(s.fin, maxFade()); s.fout = Math.min(s.fout, maxFade());
        } else if (s.row <= 3) {
          const k = s.row === 2 ? 'fin' : 'fout';
          s[k] = clamp(Math.round((s[k] + sign * (coarse ? 0.05 : 0.005)) * 1000) / 1000, 0, Math.floor(maxFade() * 1000) / 1000);
        } else if (s.row === 4) s.norm = !s.norm;
        else if (s.row === 5) s.rev = !s.rev;
        return true;
      }
      case 'play': case 'preview': listen(); return true;
      case 'pianoNote': listen(ev.note); return true;
      case 'a':
      case 'aDouble':
        if (s.row === 4) { s.norm = !s.norm; return true; }
        if (s.row === 5) { s.rev = !s.rev; return true; }
        if (s.row === 6) {
          const name = `${e.name.slice(0, 10).trimEnd()} E`;
          engine.samples.add(name, result(), e.sr, e.root ?? 60)
            .then((r) => {
              s.saved = r.id;
              // the list shows the new sample under its cursor when you go back
              const list = engine.samples.list();
              const k = list.findIndex((x) => x.id === r.id);
              if (k >= 0 && ui.samples) ui.samples.row = 3 + k;
              app.msg(`SAVED AS ${r.id}, THE ORIGINAL STAYS`);
              app.dirty();
            })
            .catch((err) => app.msg(`NOT SAVED: ${String(err.message || err).toUpperCase().slice(0, 24)}`));
          return true;
        }
        listen();
        return true;
      default: return false;
    }
  },
};
