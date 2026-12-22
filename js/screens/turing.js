// TURING (map: T below PHRASE): a Turing machine per track, laid out like the Music Thing module.
// The big knob: 7 o'clock locks a loop twice as long, noon is random, 5 o'clock locks the loop,
// in between it slips. LOCK turns it to 5 o'clock at once, so the notes you just heard repeat;
// again it goes back. Beside the knob the notes it played last as a piano roll (the loop dark, new ones in the
// accent colour); below them, in the columns of the settings, LOOP (the register as LEDs) and FLOW (what comes in).
// PITCH: the phrase keeps its rhythm and the register gives the notes; FREE: rhythm and notes.
// With REC armed the notes are written into the phrase; WRITE prints the next 16 steps at once.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, SCALES } from '../state/scale.js';
import {
  TM_MODES, TM_DIVS, TM_LENGTHS, turingNote, turingGate, previewTuring, defaultTuring,
  setKnob, knobOf, knobClock, knobState, phraseInst, phraseInsts, flipChance,
} from '../state/turing.js';
import { emptyStep } from '../state/demo.js';

const ROWS = ['KNOB', 'LENGTH', 'MODE', 'KEY', 'LOW NOTE', 'RANGE', 'CLOCK', 'PLAYS', 'WRITE'];
const ABOUT = [
  null, 'STEPS BEFORE THE LOOP REPEATS', 'OFF, PITCH (PHRASE RHYTHM) OR FREE',
  'QUANTIZER: EDIT+←→ ROOT, EDIT+↑↓ SCALE', 'LOWEST NOTE. EDIT+↑↓ OCTAVE', 'HOW MANY NOTES OF THE KEY, FROM 2 UP',
  'ONE NEW VALUE EVERY 1, 2 OR 4 STEPS', 'RECEIVER: EDIT+←→ AN INSTRUMENT OF ITS PHRASE', 'PRINT THE NEXT 16 STEPS INTO THE PHRASE',
];
// landmarks of the knob for EDIT+↑↓: 7, 9, 12, 3 and 5 o'clock
const MARKS = [-100, -60, 0, 60, 100];

/** The phrase the track's Turing machine plays now (or would play from the song cursor). */
export function trackPhrase(app, tr) {
  const { project: p, ui, player } = app;
  if (player?.playing && player.tmPhrase?.[tr] != null) return player.tmPhrase[tr];
  const cid = p.song?.[ui.song?.row]?.[tr] ?? null;
  const pid = cid !== null && cid !== undefined ? p.chains[cid]?.find((r) => r.p !== null)?.p : (tr === ui.track ? ui.phraseId : null);
  return pid ?? null;
}
/** The instrument the track's Turing machine sends to: its receiver, or the first one of its phrase. */
export function trackInst(app, tr) {
  const tm = app.project.turing?.[tr];
  if (tm?.recv !== null && tm?.recv !== undefined) return tm.recv;
  const pid = trackPhrase(app, tr);
  return pid === null ? null : phraseInst(app.project.phrases[pid]);
}
/** The receiver is not in the phrase the machine plays: it stays silent. */
export function tmMuted(app, tr) {
  const inst = trackInst(app, tr), pid = trackPhrase(app, tr);
  return inst === null || pid === null || !phraseInsts(app.project.phrases[pid]).includes(inst);
}
/** Another track whose Turing machine is on and sends to the same instrument (or null). */
export function tmConflict(app, tr, inst = trackInst(app, tr)) {
  if (inst === null) return null;
  for (let t = 0; t < 8; t++) if (t !== tr && app.project.turing[t]?.mode && trackInst(app, t) === inst) return t;
  return null;
}
/** EDIT+←→ on PLAYS: the next instrument of its phrase that no other Turing machine has. */
function nextReceiver(app, tm, s) {
  const tr = app.ui.track, pid = trackPhrase(app, tr);
  const free = phraseInsts(pid === null ? null : app.project.phrases[pid]).filter((i) => tmConflict(app, tr, i) === null);
  if (!free.length) { app.msg(pid === null ? 'NO PHRASE ON THIS TRACK' : `NO FREE INSTRUMENT IN PHRASE ${hex(pid)}`); return; }
  const at = free.indexOf(trackInst(app, tr));
  tm.recv = free[at < 0 ? (s > 0 ? 0 : free.length - 1) : (at + s + free.length) % free.length];
  app.msg(`T${tr + 1} TURING SENDS TO INST ${hex(tm.recv)}`);
}

const tmOf = (app) => {
  const p = app.project;
  p.turing ??= Array.from({ length: 8 }, (_, i) => defaultTuring(i));
  return p.turing[app.ui.track];
};

/** LOCK: to 5 o'clock (the notes just heard repeat); again: back to where the knob was. */
export function toggleLock(app) {
  const tm = tmOf(app);
  const k = knobOf(tm);
  if (k >= 97 && tm.prevKnob !== undefined) { setKnob(tm, tm.prevKnob); delete tm.prevKnob; return `UNLOCKED, KNOB AT ${knobClock(tm.knob)}`; }
  if (k >= 97) { setKnob(tm, 50); return 'UNLOCKED, KNOB AT 2:30'; }
  tm.prevKnob = k;
  setKnob(tm, 100);
  return `LOCKED: THE LAST ${tm.len} STEPS LOOP`;
}

/** WRITE: the next 16 steps of the loop into the track's phrase (one undo step). */
export function writeTuring(app) {
  const { project: p, ui } = app;
  const tm = tmOf(app);
  app.ensurePhrase?.(ui.phraseId);
  const ph = p.phrases[ui.phraseId];
  if (!ph) return 'NO PHRASE ON THIS TRACK';
  const out = previewTuring(tm, p.key, 16);
  const inst = tm.recv ?? phraseInst(ph) ?? ui.last.inst;
  let n = 0;
  out.forEach((o, i) => {
    const st = ph[i] ?? (ph[i] = emptyStep());
    if (tm.mode === 2 || tm.mode === 0) {
      if (!o.clock) return;
      if (o.gate) { st.n = o.n; st.v = o.v; st.i = inst; n++; } else { st.n = NOTE_OFF; st.v = null; st.i = null; }
    } else if (st.n !== null && st.n !== NOTE_OFF) { st.n = o.n; n++; }
  });
  return `${n} NOTES WRITTEN INTO PHRASE ${hex(ui.phraseId)}`;
}

const KNOB_W = 12, ROLL_X = 13, ROLL_Y = 3, ROLL_H = 4; // cells: the knob on the left, the roll (16 steps of one cell) beside it
const pix = (x, y, cls = 'px') => `<rect class="${cls}" x="${Math.round(x / 2) * 2}" y="${Math.round(y / 2) * 2}" width="2" height="2"/>`;
const bar = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

/** The big knob as pixel art: a ring, ticks at the marks, the pointer at the knob's angle. */
function knobSvg(k, w) {
  const cx = Math.round(w / 4) * 2, cy = 52, R = 36;
  let s = '';
  for (let a = 0; a < 360; a += 4) s += pix(cx + R * Math.sin((a * Math.PI) / 180), cy - R * Math.cos((a * Math.PI) / 180), 'px-d');
  for (let a = 0; a < 360; a += 6) s += pix(cx + (R - 4) * Math.sin((a * Math.PI) / 180), cy - (R - 4) * Math.cos((a * Math.PI) / 180));
  for (const m of MARKS) {
    const a = (m * 1.5 * Math.PI) / 180;
    for (let r = R + 4; r <= R + 8; r += 2) s += pix(cx + r * Math.sin(a), cy - r * Math.cos(a));
  }
  const a = (k * 1.5 * Math.PI) / 180;
  for (let r = 0; r <= R - 8; r += 2) { s += pix(cx + r * Math.sin(a), cy - r * Math.cos(a), 'px-a'); s += pix(cx + r * Math.sin(a) + 2, cy - r * Math.cos(a), 'px-a'); }
  return s;
}

/** The last 16 notes as a piano roll like the one on NOTE: a cell a step, high notes above. Without a gate the note is thin. */
function rollSvg(hist, len) {
  const h = ROLL_H * LH, n = hist.length;
  let s = '';
  for (let i = 0; i <= 16; i++) for (let y = 0; y < h; y += i % 4 ? 12 : 4) s += bar('px-e', i * CW, y, 2, 2);
  if (!n) return s;
  const hi = Math.max(...hist.map((o) => o.n)), lo = Math.min(...hist.map((o) => o.n)), span = Math.max(7, hi - lo);
  hist.forEach((o, i) => {
    const y = 2 + Math.round((((hi + lo + span) / 2 - o.n) / span) * (h - 12) / 2) * 2;
    // a note that just came in through the knob (a flipped bit) is a drop of its own colour; the loop's part is dark
    s += bar(o.fresh ? 'px-a' : i >= n - len ? 'px' : 'px-d', i * CW + 2, o.gate ? y : y + 2, CW - 2, o.gate ? 6 : 2);
  });
  return s;
}

/** MODE: switching on is refused while another Turing machine plays the same instrument. */
function setMode(app, tm, mode) {
  const tr = app.ui.track;
  if (mode && !tm.mode) {
    const other = tmConflict(app, tr);
    if (other !== null) { app.msg(`INST ${hex(trackInst(app, tr))} HAS A TURING MACHINE ON T${other + 1}`); return; }
    tm.recv = trackInst(app, tr); // switched on: the instrument it meets now becomes its receiver
  }
  tm.mode = mode;
  app.msg(`T${tr + 1} TURING ${TM_MODES[mode]}`);
}

export const turing = {
  help: {
    about: 'TURING MACHINE OF THE TRACK. TURN THE BIG KNOB; LOCK WHAT YOU LIKE.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A ON KNOB', 'LOCK THE LAST NOTES / BACK'], ['A+LEFT/RIGHT', 'TURN, CHANGE VALUE'], ['A+UP/DOWN', 'KNOB: NEXT MARK'],
      ['A ON MODE', 'OFF / PITCH / FREE'], ['A ON WRITE', 'PRINT INTO PHRASE'], ['REC', 'RECORDS IT LIKE A KEYBOARD'],
      ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['A+B ON KEY', 'BACK TO THE SONG KEY']],
  },
  render(app) {
    const { project: p, ui } = app;
    const tm = tmOf(app);
    const c = ui.turing ??= { row: 0 };
    c.row = clamp(c.row, 0, ROWS.length - 1);
    const g = new Grid();
    const k = knobOf(tm);
    title(g, 'TURING');
    who(g, app);
    // the big knob (drag it to turn) with its marks, beside it the notes that come out
    g.gfx(0, 2, KNOB_W, 6, knobSvg(k, KNOB_W * CW));
    g.put(3, 2, '12', 'd').put(1, 7, '7', 'd').put(10, 7, '5', 'd');
    // swipe over the knob to turn it (up or right opens toward 5 o'clock); it is drawn on every move
    g.enc(0, 2, KNOB_W, 6, { label: 'Big knob', get: () => knobOf(tm) + 100, set: (v) => { delete tm.prevKnob; setKnob(tm, v - 100); }, max: 200, fmt: () => knobClock(knobOf(tm)) });
    // the last notes it played (or, when stopped, the next ones)
    const hist = app.player.playing ? app.player.tmHist?.[ui.track] ?? [] : [];
    const show = (hist.length ? hist : previewTuring(tm, p.key, 16).filter((o) => o.clock)).slice(-16);
    g.put(ROLL_X, 2, hist.length ? 'LAST NOTES' : 'NEXT NOTES', 'd').put(ROLL_X + 13, 2, noteName(turingNote(tm, p.key)), turingGate(tm) ? 'a' : 'h');
    g.gfx(ROLL_X, ROLL_Y, 16, ROLL_H, rollSvg(show, hist.length ? tm.len : 16));
    for (let i = 0; i < 16; i += 4) g.put(ROLL_X + i, ROLL_Y + ROLL_H, i.toString(16).toUpperCase(), 'd');
    const locked = k >= 97, state = ` ${knobClock(k)} ${knobState(k)} `;
    g.put(0, 8, state, c.row === 0 ? 'i c' : 'h');
    g.put(29 - (locked ? 8 : 6), 8, locked ? '[UNLOCK]' : '[LOCK]', locked ? 'i a' : 'a').zone(20, 8, 9, 1, 'Lock the last notes', 'data-tmlock="1"');
    // LOOP: the register, bit 0 left; inside the length the bits go round
    g.put(0, 9, 'LOOP', 'd');
    for (let b = 0; b < 16; b++) g.put(9 + b, 9, (tm.reg >> b) & 1 ? '●' : '○', b < tm.len ? ((tm.reg >> b) & 1 ? 'a' : 'h') : 'd');
    // FLOW: how many new notes come through the knob, like water from a tap (expected, and heard lately)
    const drops = Math.min(16, Math.ceil(flipChance(tm.rnd) * 2 * 16 - 1e-9)); // a tap opened at all shows a drop
    g.put(0, 10, 'FLOW', 'd').put(9, 10, '▮'.repeat(drops), 'a').put(9 + drops, 10, '·'.repeat(16 - drops), 'd');
    if (hist.length) g.put(26, 10, `+${hist.filter((o) => o.fresh).length}`, 'a');
    // the other settings
    const key = tm.key ?? p.key;
    const inst = trackInst(app, ui.track);
    const muted = tmMuted(app, ui.track);
    const other = muted ? null : app.player.playing ? app.player.tmBlocked?.[ui.track] : tm.mode ? tmConflict(app, ui.track) : null;
    const plays = inst === null ? 'NO INST IN PHRASE' : muted ? `INST ${hex(inst)} MUTE`
      : other !== null && other !== undefined ? `INST ${hex(inst)}: T${other + 1} HAS IT` : `INST ${hex(inst)}`;
    const vals = [null, `${tm.len} STEPS`, TM_MODES[tm.mode], `${keyName(key)}${tm.key ? '' : ' (SONG)'}`, noteName(tm.low), `${tm.notes} NOTES`,
      `EVERY ${tm.div}`, plays, `16 STEPS → PHRASE ${hex(ui.phraseId)}`];
    for (let i = 1; i < ROWS.length; i++) {
      const y = 10 + i, cur = c.row === i;
      g.put(0, y, ROWS[i], cur ? 'h b' : 'd').put(9, y, vals[i], cur ? 'i c' : (i === 2 && tm.mode) || (i === 7 && (other != null || (muted && tm.mode))) ? 'a' : 'h');
    }
    rightPanel(g, app, 'turing');
    const pid = trackPhrase(app, ui.track);
    // the knob: what its place means for the notes
    const says = k <= -97 ? `THE LOOP REPEATS EVERY ${2 * tm.len} STEPS` : locked ? `THE LAST ${tm.len} STEPS REPEAT`
      : `CHANCE OF SOMETHING NEW EACH STEP: ${Math.max(1, Math.round(flipChance(tm.rnd) * 100))}%`;
    info(g, app, c.row === 7 && muted && inst !== null ? [[`INST ${hex(inst)} IS NOT IN PHRASE ${pid === null ? '--' : hex(pid)}: SILENT`, 'a']] : [[c.row === 0 ? says : ABOUT[c.row], 'd']]);
    hints(g, c.row === 0 ? [['A', locked ? 'UNLOCK' : 'LOCK'], ['A+←→', 'TURN'], ['A+↑↓', 'MARK']]
      : c.row === 8 ? [['A', 'WRITE'], ['REC', 'RECORD LIVE']] : c.row === 7 ? [['A+←→', 'RECEIVER'], ['B+←→', 'TRACK']] : c.row === 2 ? [['A', 'MODE'], ['B+←→', 'TRACK']] : [['A+←→', 'CHANGE'], ['B+←→', 'TRACK']]);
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
        const lr = ev.dir === 'left' || ev.dir === 'right';
        const s = ev.dir === 'left' || ev.dir === 'down' ? -1 : 1;
        if (c.row === 0) {
          delete tm.prevKnob;
          const k = knobOf(tm);
          if (lr) setKnob(tm, k + s * 5);
          else setKnob(tm, s > 0 ? MARKS.find((m) => m > k) ?? 100 : [...MARKS].reverse().find((m) => m < k) ?? -100);
        }
        if (c.row === 1) tm.len = TM_LENGTHS[clamp(TM_LENGTHS.indexOf(tm.len) + s, 0, TM_LENGTHS.length - 1)] ?? 8;
        if (c.row === 2) setMode(app, tm, clamp(tm.mode + s, 0, 2));
        if (c.row === 3) {
          tm.key ??= { ...(p.key ?? { root: 0, scale: 0 }) };
          if (lr) tm.key.root = (tm.key.root + s + 12) % 12;
          else tm.key.scale = (tm.key.scale + s + SCALES.length) % SCALES.length;
        }
        if (c.row === 4) tm.low = clamp(tm.low + (lr ? s : s * 12), 12, 96);
        if (c.row === 5) tm.notes = clamp((tm.notes ?? 8) + (lr ? s : s * 4), 2, 36);
        if (c.row === 6) tm.div = TM_DIVS[clamp(TM_DIVS.indexOf(tm.div) + s, 0, TM_DIVS.length - 1)];
        if (c.row === 7) nextReceiver(app, tm, s);
        return true;
      }
      case 'a':
      case 'aDouble':
        if (c.row === 0) { app.msg(toggleLock(app)); return true; }
        if (c.row === 2) { setMode(app, tm, (tm.mode + 1) % 3); return true; }
        if (c.row === 8) { app.msg(writeTuring(app)); return true; }
        return true;
      case 'del':
        if (c.row === 3) { tm.key = null; app.msg('TURING FOLLOWS THE SONG KEY'); return true; }
        if (c.row === 2) { tm.mode = 0; return true; }
        return true;
      default: return false;
    }
  },
};
