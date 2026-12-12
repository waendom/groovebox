// Effect commands for the three FX columns of a phrase. Order = cycle order for A+up/down.
import { conv } from '../state/schema.js';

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
};
export const COMMAND_ORDER = Object.keys(COMMANDS);
