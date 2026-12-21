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
for (let k = 1; k <= 4; k++) modCmds[`MA${k}`] = { g: 'mods', name: `MOD ${k} AMOUNT`, help: (a) => `MOD ${k} AMOUNT ${pct(a)} UNTIL NEXT NOTE` };
for (let k = 1; k <= 4; k++) modCmds[`MR${k}`] = { g: 'mods', name: `MOD ${k} RESTART`, help: () => `RESTART MOD ${k} (ENVELOPE OR LFO)` };

export const COMMANDS = {
  // sequencer: which notes play, when and how often
  ARP: { g: 'seq', name: 'ARPEGGIO', help: (a) => (a & 15 ? `ARP ${ARP_NAMES[(a >> 4) & 7]}${a >> 4 >= 8 ? ' UP/DN' : ''} EVERY ${a & 15}/6 STEP` : 'ARPEGGIO OFF') },
  CHA: { g: 'seq', name: 'CHANCE', help: (a) => `PLAY THIS STEP WITH ${Math.round((a / 255) * 100)}% CHANCE` },
  CHD: { g: 'seq', name: 'CHORD', help: (a) => `PLAY ${ARP_NAMES[(a >> 4) & 7]} CHORD${a & 3 ? `, INVERSION ${a & 3}` : ''}` },
  DEL: { g: 'seq', name: 'DELAY', help: (a) => `DELAY NOTE ${a & 15}/16 STEP` },
  STR: { g: 'seq', name: 'STRING STRUM', help: a => (a & 127) ? `CHD ${a & 128 ? 'UP' : 'DOWN'} ${a & 127}/32 STEP PER STRING` : 'STRUM OFF' },
  HOP: { g: 'seq', name: 'HOP', help: (a) => `GO ON AT STEP ${hx(a & 15)}${a >> 4 ? `, ${a >> 4} TIME${a >> 4 > 1 ? 'S' : ''}` : ''}` },
  KIL: { g: 'seq', name: 'KILL', help: (a) => `CUT NOTE AFTER ${a & 15}/16 STEP` },
  NTH: { g: 'seq', name: 'NTH PASS', help: (a) => (a >> 4 && a & 15 ? `PLAY ON PASS ${a & 15} OF EVERY ${a >> 4}` : 'HIGH DIGIT: EVERY N, LOW: WHICH PASS') },
  RET: { g: 'seq', name: 'RETRIG', help: (a) => `RETRIGGER ${(a & 15) || 1}X IN THIS STEP` },
  RND: { g: 'seq', name: 'RANDOM', help: (a) => `RANDOM NOTE ±${a >> 4} KEY STEPS, VEL ±${(a & 15) * 8}` },
  TIC: { g: 'seq', name: 'TABLE TICK', help: (a) => (a === 0 ? 'TABLE: ONE ROW PER NOTE, UNTIL NEXT NOTE' : `TABLE: A ROW EVERY ${Math.min(a, 0xfe)} TICK${a > 1 ? 'S' : ''}, UNTIL NEXT NOTE`) },
  TPO: { g: 'seq', name: 'TEMPO', help: (a) => (a >= 60 && a <= 240 ? `SET TEMPO TO ${a} BPM` : 'TEMPO: 3C TO F0 (60 TO 240 BPM)') },
  // the instrument that plays on the track
  VOL: { g: 'inst', name: 'VOLUME', help: (a) => `NOTE VOLUME ${hx(Math.min(a, 0x7f))}` },
  PIT: { g: 'inst', name: 'PITCH', help: (a) => `PITCH ${sgn(Math.max(-48, Math.min(48, signed(a))))} ST UNTIL THE NEXT NOTE` },
  FIN: { g: 'inst', name: 'FINE TUNE', help: (a) => `FINE ${sgn(signed(a))} CENTS UNTIL THE NEXT NOTE` },
  DMP: { g: 'inst', name: 'STRING DAMPING', help: a => `DAMPING ${Math.round(100*a/255)}% UNTIL NEXT NOTE` },
  BRH: { g: 'inst', name: 'REED BREATH', help: a => `WIND PRESSURE ${Math.round(100*a/255)}% UNTIL NEXT NOTE` },
  CUT: { g: 'inst', name: 'CUTOFF', help: (a) => `FILTER CUTOFF ${hz(conv.cutoff(a))}` },
  RES: { g: 'inst', name: 'RESONANCE', help: (a) => `FILTER RESONANCE ${Math.round((a / 255) * 100)}%` },
  PAN: { g: 'inst', name: 'PAN', help: (a) => (a === 0x80 ? 'PAN CENTRE' : `PAN ${a < 0x80 ? 'LEFT' : 'RIGHT'} ${Math.abs(a - 0x80)}`) },
  GLD: { g: 'inst', name: 'GLIDE', help: (a) => `GLIDE NOW OR NEXT NOTE ${a * 4}MS` },
  VIB: { g: 'inst', name: 'VIBRATO', help: (a) => `VIBRATO DEPTH ${a * 2} CENTS` },
  PUP: { g: 'inst', name: 'PITCH UP', help: (a) => `SLIDE UP ${a} SEMITONES IN STEP` },
  PDN: { g: 'inst', name: 'PITCH DOWN', help: (a) => `SLIDE DOWN ${a} SEMITONES IN STEP` },
  VSL: { g: 'inst', name: 'VOLUME SLIDE', help: (a) => `SLIDE VOLUME TO ${hx(Math.min(a, 0x7f))} IN STEP` },
  OFS: { g: 'inst', name: 'OFFSET', help: (a) => `START THE SAMPLE AT ${Math.round((a / 256) * 100)}%` },
  // the instrument's modulators (MODS page)
  ...modCmds,
  // the track's effects
  FXO: { g: 'mix', name: 'FX ON/OFF', help: (a) => `TRACK FX ${(a >> 4) & 1 ? 'B' : 'A'} ${['OFF', 'ON', 'RESTART'][Math.min(2, a & 15)]}` },
  FXA: { g: 'mix', name: 'FX A CTRL 1', help: (a) => `SET CONTROL 1 OF FX A TO ${hx(a)}` },
  FXB: { g: 'mix', name: 'FX B CTRL 1', help: (a) => `SET CONTROL 1 OF FX B TO ${hx(a)}` },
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
export const PHRASE_ONLY = new Set(['STR', 'ARP', 'CHD', 'NTH', 'RND', 'GLD', 'OFS']);
