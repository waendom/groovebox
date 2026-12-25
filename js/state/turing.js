// Turing machine per track (after Music Thing Modular's Turing Machine): a 16-bit shift register.
// Each clock the bit that falls off at LENGTH comes back in at bit 0; RANDOM is the chance that it
// flips on the way (100 % = half of the bits, pure noise). 0 % locks the loop; DOUBLE feeds the bit back inverted,
// which locks a loop twice as long. The low 8 bits give the pitch, bit 0 the gate.
//
// There are two kinds. p.machines[instrument] belongs to exactly one instrument and plays wherever that
// instrument does, each track with a run of its own (Player.machineStep); it also has a rhythm of its own
// (state/rhythm.js). p.turing[track] is the older kind, one per track; songs that use it keep it, note for
// note, until it can go over to an instrument without changing anything (bindMachines).
import { quantize, shiftDegrees, NOTE_NAMES } from './scale.js';
import { defaultRhythm, sanitizeRhythm, maskAt } from './rhythm.js';
import { roll } from '../ensemble/random.js';

export const TM_MODES = ['OFF', 'PITCH', 'FREE'];
export const TM_DIVS = [1, 2, 4];
/** The length switch (steps before the loop can repeat). */
export const TM_LENGTHS = [2, 3, 4, 5, 6, 8, 12, 16];

/**
 * The big knob, -100..100, like the hardware's: 7 o'clock (-100) locks a loop twice as long,
 * noon (0) is random, 5 o'clock (+100) locks the loop; in between the loop slips.
 */
export function setKnob(tm, k) {
  tm.knob = Math.max(-100, Math.min(100, Math.round(k)));
  tm.rnd = 100 - Math.abs(tm.knob);
  tm.dbl = tm.knob < 0 ? 1 : 0;
}
export const knobOf = (tm) => tm.knob ?? (tm.dbl ? -(100 - tm.rnd) : 100 - tm.rnd);
/** Clock position of the knob, like "4:30". */
export function knobClock(k) {
  const h = 12 + (k * 1.5) / 30; // 150 degrees each way
  const hh = Math.floor(h + 1e-9), half = h - hh >= 0.5;
  return `${((hh - 1) % 12) + 1}:${half ? '30' : '00'}`;
}
/** What the knob does there, in words. */
export function knobState(k) {
  const a = Math.abs(k);
  if (a >= 97) return k < 0 ? 'DOUBLE LOCK' : 'LOCKED';
  if (a >= 60) return 'SLIPS';
  if (a >= 20) return 'WANDERS';
  return 'RANDOM';
}

export function defaultTuring(seed = 0) {
  // a different start register per track, the same on every device
  let r = (0x9e37 * (seed + 1)) & 0xffff;
  if (!r) r = 0x5a5a;
  return { mode: 0, knob: 80, rnd: 20, len: 8, dbl: 0, key: null, low: 48, notes: 8, div: 1, reg: r, recv: null };
}

/** The machine of an instrument: the register, a rhythm, and whether it goes with the song's chords. */
export function defaultMachine(seed = 0) {
  const { recv, ...tm } = defaultTuring(seed);
  return { ...tm, ...defaultRhythm(), harm: 'FOLLOW' };
}
/** Stored machines: in range, and only for instruments that are there. */
export function sanitizeMachines(p) {
  if (!p.machines || typeof p.machines !== 'object') { delete p.machines; return; }
  for (const [id, m] of Object.entries(p.machines)) {
    if (!m || !p.instruments?.[id]) { delete p.machines[id]; continue; }
    const d = defaultMachine(Number(id));
    for (const k of Object.keys(d)) if (m[k] === undefined) m[k] = d[k];
    sanitizeRhythm(m);
    if (!['FOLLOW', 'OWN KEY', 'IGNORE'].includes(m.harm)) m.harm = 'FOLLOW';
    if (m.old) m.old = 1; else delete m.old;
  }
  if (!Object.keys(p.machines).length) delete p.machines;
}

/** The phrases of a track, in the whole song. */
function trackPhrases(p, tr) {
  const out = new Set();
  for (const row of p.song ?? []) for (const r of p.chains?.[row?.[tr]] ?? []) if (r.p !== null && r.p !== undefined) out.add(r.p);
  return out;
}
/**
 * Why the Turing machine of a track cannot belong to its instrument alone, or null when it can: { inst }
 * with the instrument, { why } in screen letters. FREE has gates of its own and stays as it is.
 */
export function bindable(p, tr) {
  const tm = p.turing?.[tr];
  if (!tm?.mode) return { why: 'THE TURING MACHINE IS OFF' };
  if (tm.mode === 2) return { why: 'IT RUNS FREE, WITH ITS OWN RHYTHM' };
  const list = [...trackPhrases(p, tr)].map((id) => p.phrases[id]).filter((ph) => phraseInst(ph) !== null);
  const all = new Set(list.flatMap((ph) => phraseInsts(ph)));
  const inst = tm.recv ?? (all.size === 1 ? [...all][0] : null);
  if (inst === null) return { why: all.size ? 'IT PLAYS SEVERAL INSTRUMENTS' : 'NO INSTRUMENT ON THIS TRACK YET' };
  if (list.some((ph) => phraseInsts(ph).includes(inst) && phraseInsts(ph).length > 1)) return { inst, why: 'ITS PHRASE USES TWO INSTRUMENTS' };
  if (p.machines?.[inst]) return { inst, why: 'THE INSTRUMENT ALREADY HAS A MACHINE' };
  for (let t = 0; t < p.tracks.length; t++) {
    if (t === tr) continue;
    if (p.turing[t]?.mode && (p.turing[t].recv ?? null) === inst) return { inst, why: `TRACK ${t + 1} PLAYS THIS INSTRUMENT TOO` };
    for (const id of trackPhrases(p, t)) if (phraseInsts(p.phrases[id]).includes(inst)) return { inst, why: `TRACK ${t + 1} PLAYS THIS INSTRUMENT TOO` };
  }
  return { inst, why: null };
}
/** Give a track's machine to its instrument: the same register, the same random numbers, the same notes. */
export function bindMachine(p, tr) {
  const { inst, why } = bindable(p, tr);
  if (why) return null;
  const { recv, ...tm } = p.turing[tr];
  (p.machines ??= {})[inst] = { ...defaultRhythm(), harm: 'FOLLOW', ...tm, old: 1 };
  p.turing[tr] = defaultTuring(tr);
  return inst;
}
/** Older songs: every machine whose instrument is beyond doubt. Doing it again changes nothing. */
export function bindMachines(p) { for (let tr = 0; tr < (p.tracks?.length ?? 8); tr++) if (p.turing?.[tr]?.mode) bindMachine(p, tr); }

/**
 * Chance that a bit flips, from how far the knob is open (RANDOM 0..100). Like a tap: just off the
 * lock only a drop now and then, wide open (noon) a coin toss for every bit, pure noise.
 */
export const flipChance = (rnd) => 0.5 * (rnd / 100) ** 2;

/** One clock: shift left, the bit at LENGTH comes back at bit 0 (maybe flipped). True: a new bit came in. */
export function clockTuring(tm, rand) {
  const len = Math.max(2, Math.min(16, tm.len));
  const out = (tm.reg >> (len - 1)) & 1;
  let bit = tm.dbl ? out ^ 1 : out;
  const fresh = rand() < flipChance(tm.rnd);
  if (fresh) bit ^= 1;
  tm.reg = ((tm.reg << 1) | bit) & 0xffff;
  return fresh;
}

/** The note of the register now: the low 8 bits pick one of RANGE notes of the key, from LOW upwards. */
export function turingNote(tm, songKey) {
  const key = tm.key ?? songKey;
  const count = Math.max(2, tm.notes ?? 8);
  const step = Math.floor(((tm.reg & 0xff) / 256) * count);
  return key?.scale ? shiftDegrees(quantize(tm.low, key), step, key) : tm.low + step;
}
/** The instrument a Turing machine plays: the one written in its phrase (first instrument column). */
export function phraseInst(ph) {
  for (const st of ph ?? []) if (st.i !== null && st.i !== undefined) return st.i;
  return null;
}
/** Every instrument a phrase plays (its instrument column), in order of first appearance. */
export function phraseInsts(ph) {
  const out = [];
  for (const st of ph ?? []) if (st.i !== null && st.i !== undefined && !out.includes(st.i)) out.push(st.i);
  return out;
}
export const turingGate = (tm) => tm.reg & 1;
export const turingVel = (tm) => 0x50 + ((tm.reg >> 4) & 15) * 2;

/** The next `steps` outputs without randomness and without changing the register (for WRITE). */
export function previewTuring(tm, songKey, steps = 16) {
  const t = { ...tm, rnd: 0 };
  const out = [];
  for (let s = 0; s < steps; s++) {
    if (s % t.div === 0) clockTuring(t, () => 1);
    out.push({ n: turingNote(t, songKey), gate: turingGate(t), v: turingVel(t), clock: s % t.div === 0 });
  }
  return out;
}

export const lowName = (n) => `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;

/** A run of an instrument's machine from its stored register on. */
export const freshRun = (m) => ({ reg: m.reg, clocks: 0, hits: 0 });
/** One clock of a run; its random numbers belong to the instrument (seed: the song's). True: a new bit came in. */
export function clockRun(m, run, seed, inst) {
  Object.assign(run, { len: m.len, dbl: m.dbl, rnd: m.rnd });
  run.clocks++;
  return clockTuring(run, () => roll(seed, inst, 'tm', run.clocks));
}
/**
 * What the mask of a machine plays at step abs (counted from the start), its register moved on: null for
 * nothing, else { n, v, len (1/16 step, null on a kit), micro, fresh }. A melody note is used up by a hit,
 * never by a rest (count STEPS: by every step). pitch: the last word on the note (the chord).
 */
export function maskHit(m, run, abs, { seed = 1, inst = 0, kit = false, key = null, pitch = (n) => n } = {}) {
  const div = m.div || 1, cell = maskAt(m, abs);
  let fresh = false;
  if (m.count === 'STEPS' && abs % div === 0) fresh = clockRun(m, run, seed, inst);
  if (!cell?.on || (cell.cha < 100 && roll(seed, inst, 'cha', abs) * 100 >= cell.cha)) return null;
  if (m.count !== 'STEPS' && run.hits++ % div === 0) fresh = clockRun(m, run, seed, inst);
  const len = kit ? null : Math.max(1, Math.round((cell.legato ? Math.min(4, cell.len) * 0.85 : cell.len) * 16));
  return { n: pitch(turingNote({ ...m, reg: run.reg }, key)), v: cell.acc ? 0x74 : 0x5a, len, micro: cell.mic, fresh };
}
