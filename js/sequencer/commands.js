// Effect commands for the three FX columns of a phrase and of an instrument table. Three-letter
// codes as on the M8, in four groups (the COMMANDS list shows them by group). Order = the order of
// the list and the cycle order for EDIT+LEFT/RIGHT.
import { conv } from '../state/schema.js';
import { ARP_NAMES } from './player.js';

const hx = (v) => v.toString(16).toUpperCase().padStart(2, '0');
const hz = (v) => (v < 1000 ? `${Math.round(v)} HZ` : `${(v / 1000).toFixed(1)} KHZ`);
/** Signed byte, two's complement as on the M8: 00 = 0, 0C = +12, F4 = -12. */
export const signed = (a) => (a > 127 ? a - 256 : a);
const sgn = (v) => (v > 0 ? `+${v}` : `${v}`);
const pct = (a) => { const v = Math.round(((a - 128) / 127) * 100); return `${v > 0 ? '+' : ''}${Math.max(-100, Math.min(100, v))}%`; };

export const GROUPS = [
  { id: 'seq', name: 'SEQUENCER' },
  { id: 'inst', name: 'CURRENT INSTRUMENT' },
  { id: 'mods', name: 'INSTRUMENT MODS' },
  { id: 'mix', name: 'MIXER/EFFECTS' },
];

const modCmds = {};
for (let k = 1; k <= 4; k++) modCmds[`MA${k}`] = { g: 'mods', name: `MOD ${k} AMOUNT`, help: (a) => `STRENGTH OF MOD ${k}: ${pct(a)}` };
for (let k = 1; k <= 4; k++) modCmds[`MR${k}`] = { g: 'mods', name: `MOD ${k} RESTART`, help: () => `STARTS MOD ${k} AGAIN (PAGE M)` };

export const COMMANDS = {
  // sequencer: which notes play, when and how often
  ARP: { g: 'seq', name: 'ARPEGGIO', help: (a) => (a & 15 ? `${ARP_NAMES[(a >> 4) & 7]} ARPEGGIO${a >> 4 >= 8 ? ' UP/DOWN' : ''}, EVERY ${a & 15}/6 STEP` : 'ARPEGGIO OFF') },
  CHA: { g: 'seq', name: 'CHANCE', help: (a) => `PLAYS THIS STEP WITH ${Math.round((a / 255) * 100)}% CHANCE` },
  CHD: { g: 'seq', name: 'CHORD', help: (a) => `PLAYS A ${ARP_NAMES[(a >> 4) & 7]} CHORD${a & 3 ? `, INVERSION ${a & 3}` : ''}` },
  DEL: { g: 'seq', name: 'DELAY', help: (a) => `PLAYS THE NOTE ${a & 15}/16 STEP LATER` },
  STR: { g: 'seq', name: 'STRING STRUM', help: a => (a & 127) ? `STRUMS CHD ${a & 128 ? 'UP' : 'DOWN'}, ${a & 127}/32 STEP A STRING` : 'STRUM OFF' },
  HOP: { g: 'seq', name: 'HOP', help: (a) => `JUMPS TO STEP ${hx(a & 15)}${a >> 4 ? `, ${a >> 4} TIME${a >> 4 > 1 ? 'S' : ''}` : ''}` },
  KIL: { g: 'seq', name: 'KILL', help: (a) => `STOPS THE NOTE AFTER ${a & 15}/16 STEP` },
  NTH: { g: 'seq', name: 'NTH PASS', help: (a) => (a >> 4 && a & 15 ? `PLAYS IN PASS ${a & 15} OF EVERY ${a >> 4}` : 'NTH42: IN PASS 2 OF EVERY 4') },
  RET: { g: 'seq', name: 'RETRIG', help: (a) => `HITS ${(a & 15) || 1}X IN THIS STEP` },
  RND: { g: 'seq', name: 'RANDOM', help: (a) => `RANDOM NOTE ±${a >> 4} KEY STEPS, VOL ±${(a & 15) * 8}` },
  TIC: { g: 'seq', name: 'TABLE TICK', help: (a) => (a === 0 ? 'TABLE: ONE ROW PER NOTE' : `TABLE: A ROW EVERY ${Math.min(a, 0xfe)} TICK${a > 1 ? 'S' : ''}`) },
  TPO: { g: 'seq', name: 'TEMPO', help: (a) => (a >= 60 && a <= 240 ? `SET TEMPO TO ${a} BPM` : 'TEMPO: 3C TO F0 (60 TO 240 BPM)') },
  // the instrument that plays on the track
  VOL: { g: 'inst', name: 'VOLUME', help: (a) => `NOTE VOLUME ${hx(Math.min(a, 0x7f))}` },
  PIT: { g: 'inst', name: 'PITCH', help: (a) => `PITCH ${sgn(Math.max(-48, Math.min(48, signed(a))))} SEMITONES UNTIL NEXT NOTE` },
  FIN: { g: 'inst', name: 'FINE TUNE', help: (a) => `FINE ${sgn(signed(a))} CENTS UNTIL THE NEXT NOTE` },
  DMP: { g: 'inst', name: 'STRING DAMPING', help: a => `STRINGS MUTED ${Math.round(100*a/255)}% UNTIL NEXT NOTE` },
  BRH: { g: 'inst', name: 'BREATH', help: a => `BREATH ${Math.round(100*a/255)}% UNTIL THE NEXT NOTE` },
  SYL: { g: 'inst', name: 'SYLLABLE', help: (a) => (a === 0 ? 'SINGER: KEEPS THE SYLLABLE BEFORE' : a < 128 ? `SINGER: SYLLABLE ${a} OF THE TEXT` : `SINGER: LINE ${a - 127} OF THE TEXT`) },
  CUT: { g: 'inst', name: 'CUTOFF', help: (a) => `FILTER CUTOFF ${hz(conv.cutoff(a))}` },
  RES: { g: 'inst', name: 'RESONANCE', help: (a) => `FILTER RESONANCE ${Math.round((a / 255) * 100)}%` },
  PAN: { g: 'inst', name: 'PAN', help: (a) => (a === 0x80 ? 'PAN CENTRE' : `PAN ${a < 0x80 ? 'LEFT' : 'RIGHT'} ${Math.abs(a - 0x80)}`) },
  GLD: { g: 'inst', name: 'GLIDE', help: (a) => `GLIDES TO THE NOTE IN ${a * 4} MS` },
  VIB: { g: 'inst', name: 'VIBRATO', help: (a) => `VIBRATO DEPTH ${a * 2} CENTS` },
  PUP: { g: 'inst', name: 'PITCH UP', help: (a) => `SLIDES UP ${a} SEMITONES IN THIS STEP` },
  PDN: { g: 'inst', name: 'PITCH DOWN', help: (a) => `SLIDES DOWN ${a} SEMITONES IN THIS STEP` },
  VSL: { g: 'inst', name: 'VOLUME SLIDE', help: (a) => `SLIDES VOLUME TO ${hx(Math.min(a, 0x7f))} IN THIS STEP` },
  OFS: { g: 'inst', name: 'OFFSET', help: (a) => `STARTS THE SAMPLE AT ${Math.round((a / 256) * 100)}%` },
  // the instrument's modulators (MODS page)
  ...modCmds,
  // the track's effects
  FXO: { g: 'mix', name: 'FX ON/OFF', help: (a) => `EFFECT ${(a >> 4) & 1 ? 'B' : 'A'} ${['OFF', 'ON', 'RESTART'][Math.min(2, a & 15)]}` },
  FXA: { g: 'mix', name: 'FX A CTRL 1', help: (a) => `SETS THE FIRST KNOB OF EFFECT A TO ${hx(a)}` },
  FXB: { g: 'mix', name: 'FX B CTRL 1', help: (a) => `SETS THE FIRST KNOB OF EFFECT B TO ${hx(a)}` },
};
export const COMMAND_ORDER = GROUPS.flatMap((g) => Object.keys(COMMANDS).filter((k) => COMMANDS[k].g === g.id));

/** The one-letter codes of older songs (until version 5) and their three-letter names. */
export const LEGACY = {
  A: 'ARP', C: 'CHA', Q: 'CHD', D: 'DEL', H: 'HOP', K: 'KIL', N: 'NTH', R: 'RET', Z: 'RND', T: 'TPO',
  F: 'CUT', P: 'PAN', G: 'GLD', V: 'VIB', U: 'PUP', B: 'PDN', L: 'VSL', O: 'OFS',
  E: 'FXO', X: 'FXA', Y: 'FXB',
};

/** Commands that act on the sounding voice (on a note, on a step without one, in a table row). */
export const VOICE_COMMANDS = new Set(['DMP', 'BRH', 'VOL', 'PIT', 'FIN', 'CUT', 'RES', 'PAN', 'VIB', 'PUP', 'PDN', 'VSL', 'KIL', ...Object.keys(modCmds)]);
/** Commands that do nothing in a table row (they are about notes of the phrase). */
export const PHRASE_ONLY = new Set(['STR', 'ARP', 'CHD', 'NTH', 'RND', 'GLD', 'OFS', 'SYL']);
