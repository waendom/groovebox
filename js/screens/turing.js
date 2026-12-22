// TURING (map: T below PHRASE): a Turing machine per track, laid out like the Music Thing module.
// The big knob: 7 o'clock locks a loop twice as long, noon is random, 5 o'clock locks the loop,
// in between it slips. LOCK turns it to 5 o'clock at once, so the notes you just heard repeat;
// again it goes back. LEDs show the register, NOTES the last notes it played (the loop bright).
// PITCH: the phrase keeps its rhythm and the register gives the notes; FREE: rhythm and notes.
// With REC armed the notes are written into the phrase; WRITE prints the next 16 steps at once.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, SCALES } from '../state/scale.js';
import {
  TM_MODES, TM_DIVS, TM_LENGTHS, turingNote, turingGate, previewTuring, defaultTuring,
  setKnob, knobOf, knobClock, knobState, phraseInst, phraseInsts, flipChance,
} from '../state/turing.js';
import { emptyStep } from '../state/demo.js';

const ROWS = ['KNOB', 'LENGTH', 'MODE', 'KEY', 'LOW NOTE', 'RANGE', 'CLOCK', 'PLAYS', 'WRITE'];
const ABOUT = [
  'EDIT+←→ TURN, EDIT+↑↓ NEXT MARK, EDIT LOCK', 'STEPS BEFORE THE LOOP REPEATS', 'OFF, PITCH (PHRASE RHYTHM) OR FREE',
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

const pix = (x, y, cls = 'px') => `<rect class="${cls}" x="${Math.round(x / 2) * 2}" y="${Math.round(y / 2) * 2}" width="2" height="2"/>`;

/** The big knob as pixel art: a ring, ticks at the marks, the pointer at the knob's angle. */
function knobSvg(k, w) {
  const cx = Math.round(w / 4) * 2, cy = 58, R = 36;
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

/** The last notes as a tiny roll: one bar per step, height by pitch; the loop's part bright. */
function notesSvg(hist, len, w, h) {
  let s = '';
  const n = hist.length;
  const lo = Math.min(...hist.map((o) => o.n)), hi = Math.max(...hist.map((o) => o.n));
  const span = Math.max(1, hi - lo);
  hist.forEach((o, i) => {
    const x = Math.round((i * w) / 16 / 2) * 2;
    const y = Math.round(((1 - (o.n - lo) / span) * (h - 6)) / 2) * 2;
    // a note that just came in through the knob (a flipped bit) is a drop of its own colour
    const cls = o.fresh ? 'px-a' : i >= n - len ? 'px' : 'px-d';
    for (let xx = 0; xx < 6; xx += 2) s += `<rect class="${cls}" x="${x + xx}" y="${Math.max(0, Math.min(h - 4, y))}" width="2" height="${o.gate ? 4 : 2}"/>`;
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
    title(g, 'TURING', `T${ui.track + 1} ${p.tracks[ui.track].name}`);
    // the big knob (drag it to turn) with its marks
    g.gfx(0, 1, 13, 7, knobSvg(k, 13 * 8));
    g.put(0, 7, '7', 'd').put(5, 1, '12', 'd').put(12, 7, '5', 'd').put(0, 2, '×2', 'd').put(10, 2, 'LCK', 'd');
    // swipe over the knob to turn it (up or right opens toward 5 o'clock); it is drawn on every move
    g.enc(2, 2, 9, 5, { label: 'Big knob', get: () => knobOf(tm) + 100, set: (v) => { delete tm.prevKnob; setKnob(tm, v - 100); }, max: 200, fmt: () => knobClock(knobOf(tm)) });
    g.put(0, 8, `${knobClock(k)} ${knobState(k)}`.padEnd(17), c.row === 0 ? 'i c' : 'h');
    const locked = k >= 97;
    g.put(18, 8, locked ? '[UNLOCK]' : ' [LOCK] ', locked ? 'i a' : 'a');
    g.zone(18, 8, 8, 1, 'Lock the last notes', 'data-tmlock="1"');
    // the length switch
    g.put(15, 1, 'LENGTH', c.row === 1 ? 'h b' : 'd');
    TM_LENGTHS.forEach((L, i) => {
      const x = 15 + (i % 4) * 3, y = 3 + Math.floor(i / 4) * 2;
      const on = tm.len === L;
      g.put(x, y, String(L).padStart(2), on ? (c.row === 1 ? 'i c' : 'i a') : 'd');
      g.zone(x, y, 2, 1, `Length ${L}`, `data-tmlen="${L}"`);
    });
    // LEDs: the register, bit 0 left; inside the length they loop
    for (let b = 0; b < 16; b++) g.put(b, 9, (tm.reg >> b) & 1 ? '●' : '○', b < tm.len ? ((tm.reg >> b) & 1 ? 'a' : 'h') : 'd');
    // the last notes it played (or, when stopped, the next ones)
    const hist = app.player.playing ? app.player.tmHist?.[ui.track] ?? [] : [];
    const show = hist.length ? hist : previewTuring(tm, p.key, 16).filter((o) => o.clock);
    g.put(17, 9, hist.length ? 'LAST NOTES' : 'NEXT NOTES', 'd');
    g.gfx(0, 10, 16, 2, notesSvg(show.slice(-16), hist.length ? tm.len : 16, 16 * 8, 2 * 17));
    g.put(17, 10, noteName(turingNote(tm, p.key)), 'h').put(22, 10, turingGate(tm) ? 'GATE' : '', 'a');
    // FLOW: how many new notes come through the knob, like water from a tap (expected, and heard lately)
    const exp = flipChance(tm.rnd);
    const fresh = hist.filter((o) => o.fresh).length;
    const drops = Math.min(8, Math.ceil(exp * 2 * 8 - 1e-9)); // a tap opened at all shows a drop
    g.put(17, 11, 'FLOW', 'd').put(22, 11, '▮'.repeat(drops) + '·'.repeat(8 - drops), 'a');
    if (hist.length) g.put(17, 12, `${fresh} NEW OF ${hist.length}`, 'd');
    // the other settings
    const key = tm.key ?? p.key;
    const inst = trackInst(app, ui.track);
    const muted = tmMuted(app, ui.track);
    const other = muted ? null : app.player.playing ? app.player.tmBlocked?.[ui.track] : tm.mode ? tmConflict(app, ui.track) : null;
    const plays = inst === null ? 'NO INST IN PHRASE' : muted ? `INST ${hex(inst)} MUTE`
      : other !== null && other !== undefined ? `INST ${hex(inst)}: T${other + 1} HAS IT` : `INST ${hex(inst)}`;
    const vals = [null, null, TM_MODES[tm.mode], `${keyName(key)}${tm.key ? '' : ' (SONG)'}`, noteName(tm.low), `${tm.notes} NOTES`,
      `EVERY ${tm.div}`, plays, `16 STEPS → PHRASE ${hex(ui.phraseId)}`];
    for (let i = 2; i < ROWS.length; i++) {
      const y = 10 + i, cur = c.row === i;
      g.put(0, y, ROWS[i], cur ? 'h b' : 'd').put(9, y, vals[i], cur ? 'i c' : (i === 2 && tm.mode) || (i === 7 && (other != null || (muted && tm.mode))) ? 'a' : 'h');
    }
    rightPanel(g, app, 'turing');
    const pid = trackPhrase(app, ui.track);
    info(g, app, c.row === 7 && muted && inst !== null ? [[`INST ${hex(inst)} IS NOT IN PHRASE ${pid === null ? '--' : hex(pid)}: SILENT`, 'a']] : [[ABOUT[c.row], 'd']]);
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
