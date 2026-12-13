// TURING (map: T below PHRASE): a Turing machine per track, played like a MIDI input into it.
// PITCH: the phrase keeps its rhythm and the register gives the notes. FREE: the register plays
// rhythm and notes. Both go through the quantizer (song key or a key of its own). With REC armed
// the notes are written into the phrase; WRITE prints the next 16 steps of the loop at once.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, SCALES } from '../state/scale.js';
import { TM_MODES, TM_DIVS, turingNote, turingGate, previewTuring, defaultTuring } from '../state/turing.js';
import { emptyStep } from '../state/demo.js';

const ROWS = ['MODE', 'RANDOM', 'LENGTH', 'LOOP', 'KEY', 'LOW NOTE', 'RANGE', 'CLOCK', 'INST', 'WRITE'];
const ABOUT = [
  'OFF, PITCH (PHRASE RHYTHM) OR FREE', 'CHANCE THAT A BIT FLIPS. 0 % LOCKS THE LOOP', 'STEPS BEFORE THE LOOP CAN REPEAT',
  'DOUBLE: LOCKED LOOP TWICE AS LONG', 'QUANTIZER: EDIT+←→ ROOT, EDIT+↑↓ SCALE', 'LOWEST NOTE. EDIT+↑↓ OCTAVE',
  'OCTAVES ABOVE THE LOW NOTE', 'ONE NEW VALUE EVERY 1, 2 OR 4 STEPS', 'FREE MODE PLAYS THIS INSTRUMENT',
  'PRINT THE NEXT 16 STEPS INTO THE PHRASE',
];

const tmOf = (app) => {
  const p = app.project;
  p.turing ??= Array.from({ length: 8 }, (_, i) => defaultTuring(i));
  return p.turing[app.ui.track];
};

/** WRITE: the next 16 steps of the loop into the track's phrase (one undo step). */
export function writeTuring(app) {
  const { project: p, ui } = app;
  const tm = tmOf(app);
  app.ensurePhrase?.(ui.phraseId);
  const ph = p.phrases[ui.phraseId];
  if (!ph) return 'NO PHRASE ON THIS TRACK';
  const out = previewTuring(tm, p.key, 16);
  let n = 0;
  out.forEach((o, i) => {
    const st = ph[i] ?? (ph[i] = emptyStep());
    if (tm.mode === 2 || tm.mode === 0) {
      if (!o.clock) return;
      if (o.gate) { st.n = o.n; st.v = o.v; st.i = tm.inst ?? ui.last.inst; n++; } else { st.n = NOTE_OFF; st.v = null; st.i = null; }
    } else if (st.n !== null && st.n !== NOTE_OFF) { st.n = o.n; n++; }
  });
  return `${n} NOTES WRITTEN INTO PHRASE ${hex(ui.phraseId)}`;
}

export const turing = {
  help: {
    about: 'TURING MACHINE OF THE TRACK: A LOOPING RANDOM SEQUENCE, STEERED BY RANDOM AND LENGTH.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A+ARROWS', 'CHANGE VALUE'], ['A ON MODE', 'OFF / PITCH / FREE'], ['A ON WRITE', 'PRINT INTO PHRASE'],
      ['REC', 'RECORDS IT LIKE A KEYBOARD'], ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['A+B ON KEY', 'BACK TO THE SONG KEY']],
  },
  render(app) {
    const { project: p, ui } = app;
    const tm = tmOf(app);
    const c = ui.turing ??= { row: 0 };
    const g = new Grid();
    title(g, 'TURING', `T${ui.track + 1} ${p.tracks[ui.track].name}`);
    const key = tm.key ?? p.key;
    const vals = [TM_MODES[tm.mode], `${tm.rnd}%`, `${tm.len} STEPS`, tm.dbl ? 'DOUBLE' : 'NORMAL',
      `${keyName(key)}${tm.key ? '' : ' (SONG)'}`, noteName(tm.low), `${tm.range} OCT`, `EVERY ${tm.div}`,
      tm.inst === null ? 'TRACK' : hex(tm.inst), `16 STEPS → PHRASE ${hex(ui.phraseId)}`];
    ROWS.forEach((label, i) => {
      const y = 1 + i, cur = c.row === i;
      g.put(0, y, label, cur ? 'h' : 'd').put(9, y, vals[i], cur ? 'i' : i === 0 && tm.mode ? 'a' : 'h');
    });
    // the register: bit 0 left; the bits inside LENGTH loop, the others only delay
    g.put(0, 12, 'REGISTER', 'd');
    for (let b = 0; b < 16; b++) g.put(9 + b, 12, (tm.reg >> b) & 1 ? '■' : '·', b < tm.len ? (b === 0 ? 'a' : 'h') : 'd');
    const n = turingNote(tm, p.key);
    g.put(0, 13, 'NOW', 'd').put(9, 13, noteName(n), 'h').put(14, 13, turingGate(tm) ? 'GATE ON' : 'GATE OFF', turingGate(tm) ? 'a' : 'd');
    // what WRITE would print: notes on clocks with a gate
    g.put(0, 15, 'NEXT 16', 'd');
    previewTuring(tm, p.key, 16).forEach((o, i) => g.put(9 + i, 15, !o.clock ? ' ' : (tm.mode === 1 || o.gate) ? '■' : '·', o.gate || tm.mode === 1 ? 'h' : 'd'));
    rightPanel(g, app, 'turing');
    info(g, app, [[ABOUT[c.row], 'd']]);
    hints(g, c.row === 0 ? [['A', 'MODE'], ['B+←→', 'TRACK'], ['SHIFT+↑', 'PHRASE']]
      : c.row === 9 ? [['A', 'WRITE'], ['REC', 'RECORD LIVE']] : [['A+←→', 'CHANGE'], ['A+↑↓', '×10'], ['B+←→', 'TRACK']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const tm = tmOf(app);
    const c = ui.turing ??= { row: 0 };
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') c.row = (c.row + (ev.dir === 'up' ? ROWS.length - 1 : 1)) % ROWS.length;
        return true;
      case 'opt':
        if (ev.dir === 'left' || ev.dir === 'right') { app.setTrack((ui.track + (ev.dir === 'left' ? 7 : 1)) % 8); return true; }
        return false;
      case 'edit': {
        const d = { left: -1, right: 1, up: 10, down: -10 }[ev.dir];
        const s = Math.sign(d);
        if (c.row === 0) tm.mode = clamp(tm.mode + s, 0, 2);
        if (c.row === 1) tm.rnd = clamp(tm.rnd + d, 0, 100);
        if (c.row === 2) tm.len = clamp(tm.len + s, 2, 16);
        if (c.row === 3) tm.dbl = tm.dbl ? 0 : 1;
        if (c.row === 4) {
          tm.key ??= { ...(p.key ?? { root: 0, scale: 0 }) };
          if (ev.dir === 'left' || ev.dir === 'right') tm.key.root = (tm.key.root + s + 12) % 12;
          else tm.key.scale = (tm.key.scale + s + SCALES.length) % SCALES.length;
        }
        if (c.row === 5) tm.low = clamp(tm.low + (Math.abs(d) > 1 ? s * 12 : s), 12, 96);
        if (c.row === 6) tm.range = clamp(tm.range + s, 1, 4);
        if (c.row === 7) tm.div = TM_DIVS[clamp(TM_DIVS.indexOf(tm.div) + s, 0, TM_DIVS.length - 1)];
        if (c.row === 8) {
          const ids = Object.keys(p.instruments).map(Number).sort((a, b) => a - b);
          const i = tm.inst === null ? -1 : ids.indexOf(tm.inst);
          const j = i + s;
          tm.inst = j < 0 ? null : ids[Math.min(ids.length - 1, j)];
        }
        return true;
      }
      case 'a':
      case 'aDouble':
        if (c.row === 0) { tm.mode = (tm.mode + 1) % 3; app.msg(`T${ui.track + 1} TURING ${TM_MODES[tm.mode]}`); return true; }
        if (c.row === 9) { app.msg(writeTuring(app)); return true; }
        return true;
      case 'del':
        if (c.row === 4) { tm.key = null; app.msg('TURING FOLLOWS THE SONG KEY'); return true; }
        if (c.row === 0) { tm.mode = 0; return true; }
        if (c.row === 8) { tm.inst = null; return true; }
        return true;
      default: return false;
    }
  },
};
