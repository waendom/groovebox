// PROJECT/EXPORT: the export window. The whole song, always (every block, first row to last, render.js
// songBlocks): as a groovebox file (with its samples), as a WAV of the whole mix, or chosen channels
// (one WAV each, before the master, or together in one WAV through the master). LOOPS: how often the
// song plays in a row. EXPERT (opens and closes): bit depth, sample rate, the end (ring out or seamless).
// main.js app.exportProject / app.exportAudio do the work; ui.export keeps the choices for the session.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { wrap } from './common.js';
import { renderPlan, tracksInSong, heardTracks, MAX_LOOPS } from '../audio/render.js';

export const AS = ['GROOVEBOX FILE', 'WAV: WHOLE MIX', 'WAV: CHANNELS'];
const FILES = ['ONE PER CHANNEL', 'ALL IN ONE'];
export const BITS = ['auto', 16, 24, 32];
export const RATES = [48000, 44100];
export const ENDS = ['ring', 'seamless'];
const END_NAMES = ['RING OUT', 'SEAMLESS LOOP'];
const LABELS = { as: 'AS', loops: 'LOOPS', tracks: 'CHANNELS', files: 'FILES', expert: 'EXPERT', bits: ' BIT DEPTH', rate: ' SAMPLE RATE', end: ' END', go: 'EXPORT' };
const VX = 13; // where the values start: the longest (15) ends two cells before the right panel
const NOTE_W = 29; // the notes below stay left of the right panel

/** The window's choices, as main.js ui.export holds them (with defaults). */
export function exportDefaults() {
  return { row: 0, as: 0, loops: 1, tracks: null, tcol: 0, files: 0, expert: false, bits: 0, rate: 0, end: 0 };
}

/** The rows the window shows for these choices. */
export function exportRows(s) {
  if (s.as === 0) return ['as', 'go'];
  return ['as', 'loops', ...(s.as === 2 ? ['tracks', 'files'] : []), 'expert', ...(s.expert ? ['bits', 'rate', 'end'] : []), 'go'];
}

/** Bit depth that is used: AUTO is 32 bit float for channels one per file (before the master they may go over 0 dBFS), else 24. */
export function bitsFor(s) {
  const b = BITS[s.bits];
  if (b !== 'auto') return b;
  return s.as === 2 && s.files === 0 ? 32 : 24;
}

/** The channels chosen, kept to tracks that hold chains; none chosen yet: all of those. */
function chosen(app) {
  const s = app.ui.export, used = tracksInSong(app.project);
  if (!s.tracks || !s.tracks.some((on, t) => on && used.includes(t))) s.tracks = app.project.tracks.map((_, t) => used.includes(t));
  return used.filter((t) => s.tracks[t]);
}

/** Words to lines of at most width characters. */
function wrapText(text, width) {
  const lines = [];
  let line = '';
  for (const w of text.split(' ')) {
    if (line && line.length + 1 + w.length > width) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines;
}

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** What exportAudio is given: the window's choices as values. */
export function exportOptions(app) {
  const s = app.ui.export;
  const channels = s.as === 2;
  return { loops: s.loops, end: ENDS[s.end], bits: bitsFor(s), sampleRate: RATES[s.rate], tracks: channels ? chosen(app) : null, each: channels && s.files === 0 };
}

export const exporter = {
  help: {
    about: 'EXPORTS THE WHOLE SONG, EVERY BLOCK FROM THE FIRST ROW TO THE LAST: AS A FILE, A WAV OF THE MIX OR OF CHOSEN CHANNELS.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A+LEFT/RIGHT', 'CHANGE'], ['A ON EXPORT', 'START'], ['LEFT/RIGHT', 'CHANNEL (ON CHANNELS)'], ['A ON CHANNELS', 'CHANNEL ON/OFF'],
      ['A+UP/DOWN', 'ALL / NO CHANNELS'], ['A ON EXPERT', 'OPEN / CLOSE'], ['B', 'BACK TO PROJECT']],
  },
  render(app) {
    const { project: p, ui } = app;
    const s = ui.export;
    const rows = exportRows(s);
    s.row = clamp(s.row, 0, rows.length - 1);
    const g = new Grid();
    title(g, 'PROJECT/EXPORT');
    who(g, app);
    g.oy = 1;
    const plan = renderPlan(p, { loops: 1, end: ENDS[s.end] });
    const blocks = plan.blocks?.length ?? 0;
    g.put(0, 1, plan.error ? plan.error : `${p.name.slice(0, 12)}: ${mmss(plan.seconds)}, ${blocks} BLOCK${blocks === 1 ? '' : 'S'}`, plan.error ? 'r' : 'd');
    const used = tracksInSong(p);
    const sel = s.as === 2 ? chosen(app) : [];
    let y = 3;
    rows.forEach((key, i) => {
      if (key === 'expert' || key === 'go') y++;
      const cur = i === s.row;
      const label = key === 'expert' ? `${s.expert ? '▾' : '▸'} EXPERT` : LABELS[key];
      g.put(0, y, label, cur && key !== 'tracks' ? 'h' : key === 'expert' ? 'a' : 'd');
      g.zone(0, y, 29, 1, label.trim(), `data-exrow="${key}"`);
      const val = (text, k = 'h') => g.put(VX, y, text, cur ? 'i c' : k);
      if (key === 'as') val(AS[s.as]);
      if (key === 'loops') {
        val(`${s.loops}×`);
        if (!plan.error) g.put(VX + String(s.loops).length + 3, y, `= ${mmss(plan.seconds * s.loops)}`, 'd');
      }
      if (key === 'tracks') {
        g.put(0, y, label, cur ? 'h b' : 'd');
        // (16 tracks: bank B on the line below, by the last digit)
        if (p.tracks.length > 8) y++;
        for (let t = 0; t < p.tracks.length; t++) {
          const x = VX + 2 * (t % 8), yy = p.tracks.length > 8 && t < 8 ? y - 1 : y, has = used.includes(t);
          const k = cur && t === s.tcol ? 'i c' : !has ? 'd' : s.tracks?.[t] ? 'a' : 'd';
          g.put(x, yy, has ? String(t + 1).slice(-1) : '·', k);
          g.zone(x, yy, 1, 1, `channel ${t + 1}`, `data-exch="${t}"`);
        }
      }
      if (key === 'files') val(FILES[s.files]);
      if (key === 'bits') val(BITS[s.bits] === 'auto' ? `AUTO (${bitsFor(s) === 32 ? '32 FLOAT' : '24 BIT'})` : bitsFor(s) === 32 ? '32 BIT FLOAT' : `${bitsFor(s)} BIT`);
      if (key === 'rate') val(RATES[s.rate] === 48000 ? '48 KHZ' : '44.1 KHZ');
      if (key === 'end') val(END_NAMES[s.end]);
      if (key === 'go') val(ui.rendering ? 'RENDERING…' : 'START');
      y++;
    });
    // below: what this export makes, and what to watch out for
    const notes = [];
    if (s.as === 0) notes.push('THE SONG AND ITS SAMPLES IN ONE FILE: IMPORT (PROJECT) OPENS IT AGAIN.');
    if (s.as === 1) {
      notes.push('THE WHOLE MIX THROUGH THE MASTER.');
      const heard = heardTracks(p), out = used.filter((t) => !heard.includes(t));
      if (out.length) notes.push(`MUTE/SOLO: ${out.map((t) => t + 1).join(' ')} NOT IN THE MIX.`);
    }
    if (s.as === 2) {
      notes.push(s.files === 0 ? 'ONE WAV PER CHANNEL, BEFORE THE MASTER: TOGETHER THEY MAKE THE MIX.' : 'THE CHOSEN CHANNELS IN ONE WAV, THROUGH THE MASTER.');
      if (!sel.length) notes.push('NO CHANNEL HOLDS CHAINS.');
    }
    if (s.as > 0 && s.end === 1) notes.push('SEAMLESS: CUT AT THE END, THE TAILS AT THE START.');
    y++;
    for (const n of notes) for (const line of wrapText(n, NOTE_W)) { if (y < 18) g.put(0, y++, line, n.startsWith('MUTE') || n.startsWith('NO ') ? 'r' : 'd'); }
    rightPanel(g, app, 'export');
    // the info line: how long and how big
    if (s.as > 0 && !plan.error) {
      const o = exportOptions(app);
      const full = renderPlan(p, { loops: s.loops, end: o.end });
      const files = s.as === 2 && s.files === 0 ? sel.length : 1;
      if (full.error) info(g, app, [[full.error, 'r']]);
      else {
        const sec = plan.seconds * s.loops;
        const mb = (sec * o.sampleRate * 2 * (o.bits / 8) * files) / 1048576;
        info(g, app, [[`${mmss(sec)}${o.end === 'ring' ? ' + TAIL' : ''}, ${files} FILE${files === 1 ? '' : 'S'}, ABOUT ${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`, 'd']]);
      }
    } else info(g, app, [[s.as === 0 ? 'EDIT ON START SAVES THE FILE' : '', 'd']]);
    const key = rows[s.row];
    hints(g, key === 'go' ? [['A', 'EXPORT']]
      : key === 'tracks' ? [['←→', 'CHANNEL'], ['A', 'ON/OFF'], ['A+↑↓', 'ALL/NONE']]
        : key === 'expert' ? [['A', s.expert ? 'CLOSE' : 'OPEN']]
          : key === 'loops' ? [['A+←→', '±1'], ['A+↑↓', '±4']]
            : [['A+←→', 'CHANGE'], ['A', 'NEXT']]);
    return g;
  },
  input(app, ev) {
    const { ui, project: p } = app;
    const s = ui.export;
    const rows = exportRows(s);
    const key = rows[s.row];
    const used = tracksInSong(p);
    const maxLoops = () => { const pl = renderPlan(p, { loops: 1, end: ENDS[s.end] }); return pl.error ? 1 : pl.maxLoops; };
    // change the value of a row by d (A+arrows, A, a tap)
    const change = (k, d) => {
      if (k === 'as') { s.as = wrap(s.as + Math.sign(d), AS.length); s.row = 0; }
      if (k === 'loops') s.loops = clamp(s.loops + d, 1, Math.max(1, Math.min(MAX_LOOPS, maxLoops())));
      if (k === 'files') s.files = wrap(s.files + Math.sign(d), FILES.length);
      if (k === 'bits') s.bits = wrap(s.bits + Math.sign(d), BITS.length);
      if (k === 'rate') s.rate = wrap(s.rate + Math.sign(d), RATES.length);
      if (k === 'end') { s.end = wrap(s.end + Math.sign(d), ENDS.length); s.loops = clamp(s.loops, 1, Math.max(1, maxLoops())); }
    };
    const toggle = (t) => {
      chosen(app);
      if (!used.includes(t)) { app.msg(`CHANNEL ${t + 1} HOLDS NO CHAINS`); return; }
      s.tracks[t] = !s.tracks[t];
    };
    const act = (k) => {
      if (k === 'go') {
        if (ui.rendering) { app.msg('STILL RENDERING, ONE MOMENT'); return; }
        if (s.as === 0) app.exportProject(); else app.exportAudio(exportOptions(app));
        return;
      }
      if (k === 'expert') { s.expert = !s.expert; return; }
      if (k === 'tracks') { toggle(s.tcol); return; }
      if (k === 'loops') { s.loops = s.loops >= maxLoops() ? 1 : s.loops + 1; return; } // A counts up, past the most back to 1
      change(k, 1);
    };
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { s.row = wrap(s.row + (ev.dir === 'up' ? -1 : 1), rows.length); return true; }
        if (key === 'tracks') s.tcol = wrap(s.tcol + (ev.dir === 'left' ? -1 : 1), p.tracks.length);
        return true;
      case 'edit': {
        if (key === 'tracks') {
          if (ev.dir === 'up' || ev.dir === 'down') { chosen(app); for (let t = 0; t < p.tracks.length; t++) s.tracks[t] = ev.dir === 'up' && used.includes(t); }
          else s.tcol = wrap(s.tcol + (ev.dir === 'left' ? -1 : 1), p.tracks.length);
          return true;
        }
        const d = { left: -1, right: 1, up: 4, down: -4 }[ev.dir];
        change(key, key === 'loops' ? d : Math.sign(d));
        return true;
      }
      case 'a': case 'aDouble': act(key); return true;
      case 'tapRow': {
        const i = rows.indexOf(ev.key);
        if (i < 0) return true;
        if (i === s.row) act(ev.key); else s.row = i;
        return true;
      }
      case 'tapCh': s.row = rows.indexOf('tracks'); s.tcol = ev.t; toggle(ev.t); return true;
      case 'b': app.go('project'); return true;
      default: return false;
    }
  },
};
