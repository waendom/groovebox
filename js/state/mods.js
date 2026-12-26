import { ARTICULATORS } from '../audio/pm/articulators.js';
// Instrument modulation, after the M8's MODS view: four modulators per instrument, each with a
// type, a destination and a signed amount. Times are in milliseconds, LFO periods in steps.
import { conv } from './schema.js';

const ms = (v) => (v < 1000 ? `${Math.round(v)}MS` : `${(v / 1000).toFixed(2)}S`);
const pct = (b) => `${Math.round((b / 255) * 100)}%`;
const p = (k, label, def, fmt, max = 255) => ({ k, label, def, fmt, max });
const e = (k, label, labels, def = 0) => ({ k, label, def, fmt: (v) => labels[v], max: labels.length - 1, enumLabels: labels });
const time = (k, label, def) => p(k, label, def, (b) => ms(conv.time(b)));

export const LFO_SHAPES = ['TRI', 'SIN', 'RAMP UP', 'RAMP DN', 'SQUARE', 'EXP DN', 'RANDOM', 'DRUNK'];
export const LFO_TRIGS = ['FREE', 'RETRIG', 'ONCE', 'HOLD'];
export const MOD_RATES = [0.125, 0.25, 0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 32, 64, 128];
export const MOD_RATE_LABELS = ['1/128', '1/64', '1/32', '1/16', '1/8', '3/16', '1/4', '3/8', '1/2', '3/4', '1 BAR', '1.5BAR', '2 BAR', '4 BAR', '8 BAR'];
export const TRIG_SOURCES = ['SELF', ...Array.from({ length: 16 }, (_, i) => `T${i + 1}`)];

export const MOD_TYPES = {
  off: { name: '---', params: [] },
  ahd: { name: 'AHD ENV', params: [time('a', 'ATK', 10), time('h', 'HOLD', 60), time('d', 'DEC', 150)] },
  adsr: { name: 'ADSR ENV', params: [time('a', 'ATK', 10), time('d', 'DEC', 150), p('s', 'SUS', 160, pct), time('r', 'REL', 140)] },
  drum: { name: 'DRUM ENV', params: [p('peak', 'PEAK', 120, pct), time('body', 'BODY', 90), time('d', 'DEC', 160)] },
  lfo: { name: 'LFO', params: [e('shape', 'SHAPE', LFO_SHAPES), e('trig', 'TRIG', LFO_TRIGS), e('rate', 'RATE', MOD_RATE_LABELS, 6)] },
  trig: { name: 'TRIG ENV', params: [e('src', 'SRC', TRIG_SOURCES, 1), time('a', 'ATK', 4), time('h', 'HOLD', 40), time('d', 'DEC', 140)] },
  track: { name: 'TRACKING', params: [e('tsrc', 'SRC', ['NOTE', 'VEL']), p('lo', 'LOW', 0, (b) => b.toString(16).toUpperCase().padStart(2, '0')), p('hi', 'HIGH', 127, (b) => b.toString(16).toUpperCase().padStart(2, '0'))] },
};
export const MOD_TYPE_ORDER = Object.keys(MOD_TYPES);

/** Destinations and how far 100% reaches. MOD AMT scales the next modulator (1 > 2 > 3 > 4 > 1). */
export const MOD_DESTS = ['volume', 'pitch', 'cutoff', 'reso', 'pan', 'modamt'];
export const MOD_DEST_NAMES = { ...Object.fromEntries(ARTICULATORS.map(([k,label])=>[k,label])), pos: 'POSITION', size: 'SIZE', dens: 'DENSITY', spray: 'SPRAY', tension: 'TENSION', breath: 'BREATH', bright: 'BRIGHT', rough: 'ROUGH', vib: 'VIBRATO', volume: 'VOLUME', pitch: 'PITCH', cutoff: 'CUTOFF', reso: 'RESO', pan: 'PAN', modamt: 'MOD AMT', pressure: 'PRESS', body: 'BODY' };
export const MOD_SCALE = { ...Object.fromEntries(ARTICULATORS.map(([k])=>[k,1])), volume: 1, pitch: 2400, cutoff: 6000, reso: 16, pan: 1, modamt: 1, pressure: 1, body: 1, pos: 1, size: 1, dens: 1, spray: 1, tension: 1, breath: 1, bright: 1, rough: 1, vib: 1 };
/** LFOs swing both ways on pitch and pan, and only upwards elsewhere (as on the M8). */
export const BIPOLAR_DESTS = new Set(['pitch', 'pan']);

export const amtOf = (b) => Math.max(-1, Math.min(1, (b - 128) / 127));
export const amtFmt = (b) => { const v = Math.round(amtOf(b) * 100); return `${v > 0 ? '+' : ''}${v}%`; };

/** One modulator slot. Parameters of every type are kept, so switching types loses nothing. */
export function modSlot(type = 'off', dest = 'cutoff', amt = 128, values = {}) {
  const v = {};
  for (const t of Object.values(MOD_TYPES)) for (const x of t.params) v[x.k] ??= x.def;
  return { type, dest, amt, p: { ...v, ...values } };
}
export const defaultMods = () => [modSlot('ahd', 'volume'), modSlot('lfo', 'cutoff'), modSlot('off', 'pitch'), modSlot('off', 'pan')];
