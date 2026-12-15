// Effect commands for the three FX columns of a phrase. Order = cycle order for A+up/down.
import { conv } from '../state/schema.js';
import { ARP_NAMES } from './player.js';

const hx = (v) => v.toString(16).toUpperCase().padStart(2, '0');
const hz = (v) => (v < 1000 ? `${Math.round(v)} HZ` : `${(v / 1000).toFixed(1)} KHZ`);

export const COMMANDS = {
  F: { name: 'FILTER', help: (a) => `SET SYNTH CUTOFF ${hz(conv.cutoff(a))}` },
  G: { name: 'GLIDE', help: (a) => `GLIDE INTO NOTE, ${a * 4} MS` },
  R: { name: 'RETRIG', help: (a) => `RETRIGGER ${(a & 15) || 1}X IN THIS STEP` },
  D: { name: 'DELAY', help: (a) => `DELAY NOTE ${a & 15}/16 STEP` },
  K: { name: 'KILL', help: (a) => `CUT NOTE AFTER ${a & 15}/16 STEP` },
  U: { name: 'PITCH UP', help: (a) => `SLIDE UP ${a} SEMITONES IN STEP` },
  V: { name: 'VIBRATO', help: (a) => `VIBRATO DEPTH ${a * 2} CENTS` },
  P: { name: 'PAN', help: (a) => (a === 0x80 ? 'PAN CENTRE' : `PAN ${a < 0x80 ? 'LEFT' : 'RIGHT'} ${Math.abs(a - 0x80)}`) },
  E: { name: 'FX ON/OFF', help: (a) => `TRACK FX ${(a >> 4) & 1 ? 'B' : 'A'} ${['OFF', 'ON', 'RESTART'][Math.min(2, a & 15)]}` },
  X: { name: 'FX A CTRL 1', help: (a) => `SET CONTROL 1 OF FX A TO ${a.toString(16).toUpperCase().padStart(2, '0')}` },
  Y: { name: 'FX B CTRL 1', help: (a) => `SET CONTROL 1 OF FX B TO ${a.toString(16).toUpperCase().padStart(2, '0')}` },
  C: { name: 'CHANCE', help: (a) => `PLAY THIS STEP WITH ${Math.round((a / 255) * 100)}% CHANCE` },
  N: { name: 'NTH PASS', help: (a) => (a >> 4 && a & 15 ? `PLAY ON PASS ${a & 15} OF EVERY ${a >> 4}` : 'HIGH DIGIT: EVERY N, LOW: WHICH PASS') },
  Z: { name: 'RANDOM', help: (a) => `RANDOM NOTE ±${a >> 4} KEY STEPS, VEL ±${(a & 15) * 8}` },
  A: { name: 'ARPEGGIO', help: (a) => (a & 15 ? `ARP ${ARP_NAMES[(a >> 4) & 7]}${a >> 4 >= 8 ? ' UP/DN' : ''} EVERY ${a & 15}/6 STEP` : 'ARPEGGIO OFF') },
  H: { name: 'HOP', help: (a) => `GO ON AT STEP ${hx(a & 15)}${a >> 4 ? `, ${a >> 4} TIME${a >> 4 > 1 ? 'S' : ''} PER PHRASE` : ''}` },
  T: { name: 'TEMPO', help: (a) => (a >= 60 && a <= 240 ? `SET TEMPO TO ${a} BPM` : 'TEMPO: 3C TO F0 (60 TO 240 BPM)') },
  B: { name: 'PITCH DOWN', help: (a) => `SLIDE DOWN ${a} SEMITONES IN STEP` },
  L: { name: 'LEVEL SLIDE', help: (a) => `SLIDE VOLUME TO ${hx(Math.min(a, 0x7f))} IN STEP` },
  O: { name: 'OFFSET', help: (a) => `START THE SAMPLE AT ${Math.round((a / 256) * 100)}%` },
  Q: { name: 'CHORD', help: (a) => `PLAY ${ARP_NAMES[(a >> 4) & 7]} CHORD${a & 3 ? `, INVERSION ${a & 3}` : ''}` },
};
export const COMMAND_ORDER = Object.keys(COMMANDS);
