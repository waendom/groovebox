// Factory presets: synth patches, drum kits and single drum voices (taken from the kits).
// Values are bytes (see schema.js); helpers convert musical units into bytes.
import { REAL_KITS, REAL_LIST, realPad } from './realdrums.js';
import { MODULES, DRUM_PARAMS, DRUM_MODELS, SAMPLER_PARAMS, MACRY_PARAMS, FM_PARAMS, FM_ALGOS, FM_RATIOS, ACOUSTIC_PARAMS, VOCAL_MODEL, VOICES, VOWELS, defaults } from './schema.js';
import { VOICE_REGISTERS } from './acoustic.js';
import { modSlot } from './mods.js';

const b8 = (x) => Math.max(0, Math.min(255, Math.round(x)));
const lg2 = Math.log2;
export const units = {
  cutoff: (hz) => b8(25.5 * lg2(hz / 20)),
  time: (ms) => b8(22 * lg2(Math.max(ms, 0.5) / 0.5)),
  rate: (hz) => b8(24 * lg2(hz / 0.05)),
};
const U = units;

/* ---------------- synth building blocks ---------------- */
function mod(id, type, name, values = {}) {
  return { id, type, name, p: { ...defaults(MODULES[type].params), ...values }, off: false };
}
const cab = (from, to, amt = 0x7f) => ({ from, to, amt });
const route = (...pairs) => pairs.map((x) => (Array.isArray(x) ? cab(...x) : x));
const synth = (name, modules, cables) => ({ type: 'synth', name, modules, cables });
const env = (id, name, a, d, s, r) => mod(id, 'env', name, { a: U.time(a), d: U.time(d), s, r: U.time(r) });

/** A stereo-free basic voice path: note -> oscs -> mixer -> filter -> amp -> out */
const OUT = (bus, vol = 200) => mod('out', 'output', 'OUTPUT', { route: 0, vol }); // all presets go through the track FX

export const SYNTH_PRESETS = [
  () => synth('INIT', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(4500), reso: 40 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 1, 100, 200, 120), OUT(2),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.GATE', 'env1.GATE'], ['osc1.OUT', 'filt.IN'], ['filt.OUT', 'amp.IN'],
    ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('REESE', [
    mod('note', 'note', 'NOTE IN', { glide: 10 }),
    mod('osc1', 'osc', 'OSC 1', { wave: 2 }), mod('osc2', 'osc', 'OSC 2', { wave: 2, fine: 114 }),
    mod('noise', 'noise', 'NOISE', { level: 60 }), mod('mix', 'mixer', 'MIXER', { l3: 120 }),
    mod('filt', 'filter', 'FILTER', { cutoff: 120, reso: 110, drive: 60, keytrk: 80 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 0, rate: 50 }),
    mod('env1', 'env', 'ENV 1', { a: 16, d: 150, s: 220, r: 120 }), mod('env2', 'env', 'ENV 2', { a: 0, d: 160, s: 60, r: 120 }),
    mod('chor', 'chorus', 'CHORUS', { rate: 40, depth: 120, mix: 100 }), OUT(0),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['lfo1.OUT', 'osc2.FM', 0x06], ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['noise.OUT', 'mix.IN3'],
    ['mix.OUT', 'filt.IN'], ['env2.OUT', 'filt.CUT', 0x40], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'],
    ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'], ['note.VEL', 'filt.CUT', 0x10])),

  () => synth('SUB BASS', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 0, level: 230 }),
    mod('amp', 'amp', 'AMP'), mod('env1', 'env', 'ENV 1', { a: 4, d: 100, s: 230, r: 70 }), OUT(2),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.GATE', 'env1.GATE'], ['osc1.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'],
    ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('ACID BASS', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 15 }), mod('osc1', 'osc', 'OSC 1', { wave: 2 }),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(140), reso: 220, drive: 120, keytrk: 60 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 1, 180, 200, 40), env('env2', 'ENV 2', 0.5, 140, 0, 60), OUT(0),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'], ['osc1.OUT', 'filt.IN'],
    ['env2.OUT', 'filt.CUT', 0x50], ['note.VEL', 'filt.CUT', 0x20], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'],
    ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('FAT BASS', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 2 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 3, oct: 2, level: 170 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(220), reso: 70, keytrk: 100 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 1, 300, 180, 80), env('env2', 'ENV 2', 0.5, 120, 40, 80), OUT(2),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['env2.OUT', 'filt.CUT', 0x48],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('WOBBLE', [
    mod('note', 'note', 'NOTE IN', { glide: 8 }), mod('osc1', 'osc', 'OSC 1', { wave: 2 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 3, fine: 108 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(120), reso: 150, drive: 100 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 0, sync: 1, rate: 150 }), env('env1', 'ENV 1', 1, 100, 230, 60), OUT(0),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['lfo1.OUT', 'filt.CUT', 0x45],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('SUPERSAW', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, uni: 3, spread: 128 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, oct: 4, uni: 2, spread: 100, level: 150 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: U.cutoff(9000), reso: 30 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 10, 200, 210, 280), mod('chor', 'chorus', 'CHORUS', { mix: 120 }), OUT(1, 180),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'],
    ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('HOOVER', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 20 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, uni: 3, spread: 230 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, oct: 2, uni: 2, spread: 200, level: 170 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: U.cutoff(3500), reso: 40 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 4, 200, 220, 200), env('env2', 'ENV 2', 0.5, 300, 0, 100),
    mod('chor', 'chorus', 'CHORUS', { depth: 180, mix: 160 }), OUT(0, 180),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['env2.OUT', 'osc1.FM', 0x18], ['env2.OUT', 'osc2.FM', 0x18], ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'],
    ['mix.OUT', 'filt.IN'], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('STRINGS', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 10 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, uni: 2, spread: 90 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, fine: 106, level: 170 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: U.cutoff(3200), reso: 20 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 1, rate: U.rate(0.9) }), env('env1', 'ENV 1', 600, 400, 220, 900),
    mod('chor', 'chorus', 'CHORUS', { depth: 150, mix: 160 }), OUT(1, 170),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['lfo1.OUT', 'filt.CUT', 0x08],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('WARM PAD', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 30 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, level: 170 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, semi: 19, fine: 106, level: 150 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: 140, reso: 60, keytrk: 60 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 1, rate: 40 }), mod('env1', 'env', 'ENV 1', { a: 212, d: 200, s: 200, r: 236 }),
    mod('chor', 'chorus', 'CHORUS', { depth: 160, mix: 160 }), OUT(1, 170),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['lfo1.OUT', 'filt.CUT', 0x0c],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('PLUCK', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 2 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 3, fine: 106, level: 150 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(300), reso: 80, keytrk: 128 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 1, 320, 0, 200), env('env2', 'ENV 2', 0.5, 90, 0, 120),
    mod('chor', 'chorus', 'CHORUS', { mix: 70 }), OUT(1),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['env2.OUT', 'filt.CUT', 0x58],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('SQR LEAD', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 20 }), mod('osc1', 'osc', 'OSC 1', { wave: 3 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 3, fine: 110, level: 170 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(5000), reso: 60 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 0, rate: U.rate(5.5) }), env('env1', 'ENV 1', 10, 200, 220, 160), OUT(1),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['lfo1.OUT', 'osc1.FM', 0x03], ['lfo1.OUT', 'osc2.FM', 0x03], ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'],
    ['mix.OUT', 'filt.IN'], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('FM BELL', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 0, level: 220 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 0, oct: 4, semi: 22, fine: 69, level: 255 }),
    mod('amp2', 'amp', 'AMP 2'), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 1, 1000, 0, 800), env('env2', 'ENV 2', 0.5, 400, 0, 300), OUT(1, 180),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['osc2.OUT', 'amp2.IN'], ['env2.OUT', 'amp2.CV'], ['amp2.OUT', 'osc1.FM', 0x50],
    ['osc1.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('BRASS', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 8 }), mod('osc1', 'osc', 'OSC 1', { wave: 2 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, fine: 108 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { cutoff: U.cutoff(250), reso: 50, keytrk: 128 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 25, 200, 220, 180), env('env2', 'ENV 2', 70, 250, 120, 180), OUT(1, 190),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['env2.OUT', 'filt.CUT', 0x50],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'])),

  () => synth('ORGAN', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 0 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 0, oct: 4 }), mod('osc3', 'osc', 'OSC 3', { wave: 0, oct: 4, semi: 19, level: 150 }),
    mod('mix', 'mixer', 'MIXER', { l1: 220, l2: 180, l3: 140 }), mod('amp', 'amp', 'AMP'),
    env('env1', 'ENV 1', 2, 50, 255, 60), mod('chor', 'chorus', 'CHORUS', { rate: 150, depth: 150, mix: 150 }), OUT(1, 180),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.PITCH', 'osc3.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['osc3.OUT', 'mix.IN3'], ['mix.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'],
    ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R'])),

  () => synth('RISER', [
    mod('note', 'note', 'NOTE IN', { glide: 0 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, level: 120 }),
    mod('noise', 'noise', 'NOISE', { color: 220, level: 200 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 2, cutoff: 90, reso: 160, keytrk: 255 }), mod('amp', 'amp', 'AMP'),
    mod('env1', 'env', 'ENV 1', { a: 200, d: 200, s: 255, r: 160 }), OUT(1, 150),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.GATE', 'env1.GATE'], ['osc1.OUT', 'mix.IN1'], ['noise.OUT', 'mix.IN2'],
    ['mix.OUT', 'filt.IN'], ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R'],
    ['note.VEL', 'filt.CUT', 0x30])),
];

/* ---------------- drums ---------------- */
/** Drum voice values from musical units (filter and accent are the 303-like section). */
function dv({ hz = 100, ms = 200, st = 0, pms = 30, tone = 4000, noise = 0, drive = 0, lvl = 200, pan = 128,
  wave = null, cut = null, res = 0, env = 0, fdec = 150, acc = 0 }) {
  const v = {
    tune: b8(32 * lg2(hz / 30)), decay: b8(32 * lg2(ms / 10)), pitch: b8((st / 48) * 255), ptime: b8((pms - 1) / 0.8),
    tone: b8(32 * lg2(tone / 200)), noise: b8(noise * 255), drive: b8(drive * 255), level: lvl, pan,
    cutoff: cut === null ? 255 : U.cutoff(cut), reso: b8(res * 255), envmod: b8(env * 255), fdecay: b8(32 * lg2(fdec / 10)), accent: b8(acc * 255),
  };
  if (wave !== null) v.wave = ['SIN', 'TRI', 'SAW', 'SQR'].indexOf(wave);
  return v;
}
const M = (name) => DRUM_MODELS.indexOf(name);
const WAVE_OF = { SNARE: 1, PERC: 1 };
const pad = (name, model, values, bus = 0, choke = 0) => ({
  name, model: M(model), route: 0, choke, p: { ...defaults(DRUM_PARAMS), wave: WAVE_OF[model] ?? 0, ...values },
});
const P = (name, model, units, bus, choke) => pad(name, model, dv(units), bus, choke);
const kit = (name, tag, pads) => ({ type: 'kit', name, tag, pads, p: { cutoff: 255, reso: 0 } });


/* ---------------- well-known drum sounds, synthesised (no samples) ---------------- */
// Approximations made with this app's drum models; the names say which sound they aim at.
const CLASSIC_LIST = [
  ['808 KICK', 'KICK', { hz: 49, ms: 1100, st: 10, pms: 40, tone: 1200, noise: 0.03, lvl: 225 }],
  ['808 KIK SH', 'KICK', { hz: 55, ms: 330, st: 12, pms: 30, tone: 1500, noise: 0.06, lvl: 215 }],
  ['808 SNARE', 'SNARE', { hz: 185, ms: 200, st: 4, pms: 15, tone: 7000, noise: 0.6, lvl: 200 }],
  ['808 CLAP', 'CLAP', { hz: 1100, ms: 260, tone: 6000, noise: 1, lvl: 190 }],
  ['808 RIM', 'PERC', { hz: 1650, ms: 18, st: 2, pms: 4, tone: 7000, noise: 0.15, lvl: 170 }],
  ['808 COWBL', 'PERC', { hz: 560, ms: 280, wave: 'SQR', cut: 2600, res: 0.35, noise: 0, lvl: 165 }],
  ['808 CLAVE', 'PERC', { hz: 2500, ms: 28, st: 1, pms: 3, tone: 9000, lvl: 165 }],
  ['808 CL HH', 'HAT', { hz: 400, ms: 45, tone: 12000, noise: 0.3, lvl: 150 }, 1],
  ['808 OP HH', 'HAT', { hz: 400, ms: 480, tone: 11000, noise: 0.3, lvl: 140 }, 1],
  ['808 CYMBAL', 'HAT', { hz: 330, ms: 1500, tone: 9000, noise: 0.5, lvl: 120 }],
  ['808 TOM L', 'TOM', { hz: 90, ms: 420, st: 5, pms: 90, lvl: 200 }],
  ['808 TOM H', 'TOM', { hz: 185, ms: 300, st: 5, pms: 70, lvl: 200 }],
  ['808 CONGA', 'PERC', { hz: 320, ms: 160, st: 3, pms: 10, tone: 3000, lvl: 190 }],
  ['808 MARACA', 'NOISE', { ms: 45, tone: 9000, noise: 1, lvl: 150 }],
  ['909 KICK', 'KICK', { hz: 55, ms: 460, st: 24, pms: 25, tone: 3000, noise: 0.35, drive: 0.35, lvl: 225 }],
  ['909 KIK HD', 'KICK', { hz: 60, ms: 320, st: 30, pms: 18, tone: 3500, noise: 0.5, drive: 0.65, lvl: 215 }],
  ['909 SNARE', 'SNARE', { hz: 200, ms: 180, st: 5, pms: 10, tone: 10000, noise: 0.75, drive: 0.1, lvl: 205 }],
  ['909 CLAP', 'CLAP', { hz: 1300, ms: 230, tone: 8000, noise: 1, lvl: 195 }],
  ['909 RIM', 'PERC', { hz: 900, ms: 25, st: 2, pms: 4, tone: 8000, noise: 0.3, lvl: 170 }],
  ['909 CL HH', 'HAT', { hz: 450, ms: 50, tone: 14000, noise: 0.5, lvl: 150 }, 1],
  ['909 OP HH', 'HAT', { hz: 450, ms: 380, tone: 13000, noise: 0.5, lvl: 140 }, 1],
  ['909 RIDE', 'HAT', { hz: 520, ms: 1300, tone: 11000, noise: 0.2, lvl: 120 }],
  ['909 CRASH', 'HAT', { hz: 380, ms: 1900, tone: 10000, noise: 0.7, lvl: 120 }],
  ['909 TOM', 'TOM', { hz: 140, ms: 280, st: 8, pms: 55, noise: 0.1, lvl: 200 }],
  ['TRAP 808', 'KICK', { hz: 45, ms: 1800, st: 3, pms: 40, tone: 800, drive: 0.35, lvl: 215 }],
  ['HOUSE KICK', 'KICK', { hz: 58, ms: 380, st: 22, pms: 22, tone: 3000, noise: 0.2, drive: 0.2, lvl: 220 }],
  ['TECHNO RMB', 'KICK', { hz: 50, ms: 900, st: 20, pms: 25, drive: 0.75, cut: 320, res: 0.35, env: 0.25, fdec: 250, lvl: 215 }],
  ['DNB KICK', 'KICK', { hz: 60, ms: 220, st: 30, pms: 15, tone: 4000, noise: 0.5, drive: 0.4, lvl: 220 }],
  ['LOFI KICK', 'KICK', { hz: 52, ms: 360, st: 14, pms: 35, noise: 0.1, drive: 0.25, cut: 900, lvl: 220 }],
  ['DNB SNARE', 'SNARE', { hz: 210, ms: 150, st: 8, pms: 10, tone: 11000, noise: 0.8, drive: 0.3, lvl: 205 }],
  ['BOOMBAP SN', 'SNARE', { hz: 170, ms: 230, st: 3, pms: 12, tone: 5000, noise: 0.55, drive: 0.2, cut: 5000, lvl: 200 }],
  ['80S SNARE', 'SNARE', { hz: 190, ms: 420, st: 6, pms: 12, tone: 9000, noise: 0.85, lvl: 200 }],
  ['TRAP CLAP', 'CLAP', { hz: 1200, ms: 300, tone: 7000, noise: 1, lvl: 195 }],
  ['SNAP', 'CLAP', { hz: 1800, ms: 90, tone: 8000, noise: 1, lvl: 170 }],
  ['80S SYNTOM', 'TOM', { hz: 120, ms: 650, st: 24, pms: 300, noise: 0.2, tone: 3000, wave: 'TRI', lvl: 200 }],
  ['TIMBALE', 'PERC', { hz: 480, ms: 220, st: 3, pms: 6, tone: 5000, noise: 0.12, lvl: 180 }],
  ['AGOGO', 'PERC', { hz: 900, ms: 220, wave: 'SQR', cut: 3200, res: 0.3, lvl: 160 }],
  ['WOODBLOCK', 'PERC', { hz: 1000, ms: 55, st: 1, pms: 3, wave: 'TRI', lvl: 170 }],
  ['TRIANGLE', 'FM', { hz: 2400, ms: 1200, st: 2, pms: 30, lvl: 130 }],
  ['TAMBOURINE', 'HAT', { hz: 600, ms: 180, tone: 11000, noise: 0.9, lvl: 140 }],
  ['SHAKER', 'NOISE', { ms: 60, tone: 9000, noise: 1, lvl: 150 }],
  ['BONGO HI', 'PERC', { hz: 420, ms: 120, st: 4, pms: 8, tone: 4000, lvl: 180 }],
  ['BONGO LO', 'PERC', { hz: 300, ms: 140, st: 4, pms: 8, tone: 3500, lvl: 185 }],
  ['ACID PLUCK', 'PERC', { hz: 110, ms: 260, wave: 'SAW', cut: 280, res: 0.8, env: 0.7, fdec: 140, acc: 0.6, noise: 0, lvl: 190 }],
  ['ACID STAB', 'PERC', { hz: 55, ms: 400, wave: 'SQR', cut: 220, res: 0.85, env: 0.8, fdec: 220, acc: 0.8, noise: 0, lvl: 185 }],
  ['SUB DROP', 'KICK', { hz: 35, ms: 1500, st: 24, pms: 600, lvl: 210 }],
  ['LASER ZAP', 'FM', { hz: 900, ms: 160, st: 40, pms: 60, lvl: 160 }],
  ['FM BELL', 'FM', { hz: 700, ms: 500, st: 8, pms: 20, lvl: 140 }],
  ['VINYL', 'NOISE', { ms: 1500, tone: 3000, noise: 1, lvl: 60 }],
];
const SHORT = {
  'TRAP 808': '808', 'HOUSE KICK': 'KICK', 'TECHNO RMB': 'RUMBLE', 'DNB KICK': 'KICK', 'LOFI KICK': 'KICK 2', 'DNB SNARE': 'SNARE',
  'BOOMBAP SN': 'SNARE', '80S SNARE': 'SNARE', 'TRAP CLAP': 'CLAP', '80S SYNTOM': 'SYNTOM', 'TIMBALE': 'TIMBAL', 'WOODBLOCK': 'WOODBL',
  'TRIANGLE': 'TRIANG', 'TAMBOURINE': 'TAMB', 'BONGO HI': 'BONGO', 'BONGO LO': 'BONG L', 'ACID PLUCK': 'ACID', 'ACID STAB': 'STAB',
  'SUB DROP': 'SUBDRP', 'LASER ZAP': 'ZAP', 'FM BELL': 'BELL', '909 KIK HD': 'KIK HD', '909 KICK': 'KICK', '808 KICK': 'KICK',
};
const classic = (name) => {
  const x = CLASSIC_LIST.find((c) => c[0] === name);
  return P(SHORT[name] ?? x[0].replace(/^(808|909) /, ''), x[1], x[2], 0, x[3] ?? 0);
};
const fromClassics = (name, tag, names) => () => ({ type: 'kit', name, tag, pads: names.map(classic) });

/** Drum machines and electric drums; the simulated ones (realdrums.js) come first in every list. */
const ELECTRIC_KITS = [
  () => kit('JUNGLE', 'JUNG', [
    pad('KICK', 'KICK', { tune: 0x16, decay: 0xac, pitch: 0x80, ptime: 0x2e, tone: 0x80, noise: 0x30, drive: 0x30, level: 0xd8 }),
    pad('KIK 2', 'KICK', { tune: 0x1c, decay: 0x90, pitch: 0x70, ptime: 0x20, noise: 0x50, drive: 0x60, level: 0xb8 }),
    pad('SNARE', 'SNARE', { tune: 0x53, decay: 0x85, pitch: 0x18, ptime: 0x10, tone: 0xd0, noise: 0xb0, drive: 0x20, level: 0xc8 }),
    pad('RIM', 'PERC', { tune: 0x90, decay: 0x30, pitch: 0x10, ptime: 0x08, tone: 0xe0, noise: 0x40, level: 0xa0 }),
    pad('CLAP', 'CLAP', { tune: 0xaa, decay: 0x80, tone: 0xc0, noise: 0xff, level: 0xb0 }, 1),
    pad('CL HH', 'HAT', { tune: 0x70, decay: 0x48, tone: 0xf0, noise: 0x60, level: 0x90 }, 2, 1),
    pad('OP HH', 'HAT', { tune: 0x70, decay: 0xa8, tone: 0xe8, noise: 0x60, level: 0x80 }, 2, 1),
    pad('RIDE', 'HAT', { tune: 0x80, decay: 0xd0, tone: 0xd0, noise: 0x30, level: 0x70 }, 1),
    pad('TOM L', 'TOM', { tune: 0x33, decay: 0x98, pitch: 0x30, ptime: 0x40, level: 0xb0 }),
    pad('TOM H', 'TOM', { tune: 0x47, decay: 0x90, pitch: 0x30, ptime: 0x40, level: 0xb0 }),
    pad('SHAKE', 'NOISE', { tune: 0xc0, decay: 0x50, tone: 0xe0, noise: 0xff, level: 0x80 }, 2),
    pad('CONGA', 'PERC', { tune: 0x67, decay: 0x60, pitch: 0x18, ptime: 0x10, tone: 0xb0, noise: 0x10, level: 0xb0 }, 1),
    pad('SNAP', 'CLAP', { tune: 0xb8, decay: 0x50, tone: 0xd8, noise: 0xff, level: 0x90 }, 1),
    pad('ZAP', 'FM', { tune: 0x90, decay: 0x70, pitch: 0xc0, ptime: 0x50, level: 0x90 }, 1),
    pad('SWEEP', 'NOISE', { tune: 0xa0, decay: 0xc0, pitch: 0x80, tone: 0xf0, noise: 0xff, level: 0x70 }, 1),
    pad('CRASH', 'HAT', { tune: 0x88, decay: 0xe8, tone: 0xd8, noise: 0x80, level: 0x70 }, 1),
  ]),
  () => kit('808 KIT', '808', [
    P('KICK', 'KICK', { hz: 49, ms: 900, st: 9, pms: 45, tone: 1500, noise: 0.04, lvl: 225 }),
    P('KIK SH', 'KICK', { hz: 55, ms: 320, st: 12, pms: 30, tone: 1500, noise: 0.06, lvl: 210 }),
    P('SNARE', 'SNARE', { hz: 185, ms: 190, st: 4, pms: 15, tone: 7000, noise: 0.6, lvl: 200 }),
    P('RIM', 'PERC', { hz: 1650, ms: 18, st: 2, pms: 4, tone: 7000, noise: 0.15, lvl: 170 }),
    P('CLAP', 'CLAP', { hz: 1100, ms: 260, tone: 6000, noise: 1, lvl: 190 }, 1),
    P('CL HH', 'HAT', { hz: 400, ms: 45, tone: 12000, noise: 0.3, lvl: 150 }, 2, 1),
    P('OP HH', 'HAT', { hz: 400, ms: 480, tone: 11000, noise: 0.3, lvl: 140 }, 2, 1),
    P('CYMB', 'HAT', { hz: 330, ms: 1500, tone: 9000, noise: 0.5, lvl: 120 }, 1),
    P('TOM L', 'TOM', { hz: 90, ms: 420, st: 5, pms: 90, lvl: 200 }),
    P('TOM M', 'TOM', { hz: 130, ms: 360, st: 5, pms: 80, lvl: 200 }),
    P('TOM H', 'TOM', { hz: 185, ms: 300, st: 5, pms: 70, lvl: 200 }),
    P('COWBL', 'FM', { hz: 560, ms: 260, st: 6, pms: 12, lvl: 160 }, 1),
    P('CONGA', 'PERC', { hz: 320, ms: 160, st: 3, pms: 10, tone: 3000, lvl: 190 }),
    P('MARACA', 'NOISE', { ms: 45, tone: 9000, noise: 1, lvl: 150 }, 2),
    P('CLAVE', 'PERC', { hz: 2500, ms: 30, st: 1, pms: 3, tone: 9000, lvl: 160 }),
    P('LO CNG', 'PERC', { hz: 220, ms: 190, st: 3, pms: 12, tone: 2500, lvl: 190 }),
  ]),
  () => kit('909 KIT', '909', [
    P('KICK', 'KICK', { hz: 55, ms: 460, st: 24, pms: 25, tone: 3000, noise: 0.35, drive: 0.35, lvl: 225 }),
    P('KIK 2', 'KICK', { hz: 62, ms: 300, st: 30, pms: 20, tone: 3500, noise: 0.5, drive: 0.6, lvl: 210 }),
    P('SNARE', 'SNARE', { hz: 200, ms: 180, st: 5, pms: 10, tone: 10000, noise: 0.75, drive: 0.1, lvl: 205 }),
    P('SNR 2', 'SNARE', { hz: 235, ms: 150, st: 4, pms: 8, tone: 12000, noise: 0.85, lvl: 195 }),
    P('CLAP', 'CLAP', { hz: 1300, ms: 230, tone: 8000, noise: 1, lvl: 195 }, 1),
    P('CL HH', 'HAT', { hz: 450, ms: 50, tone: 14000, noise: 0.5, lvl: 150 }, 2, 1),
    P('OP HH', 'HAT', { hz: 450, ms: 380, tone: 13000, noise: 0.5, lvl: 140 }, 2, 1),
    P('RIDE', 'HAT', { hz: 520, ms: 1300, tone: 11000, noise: 0.2, lvl: 120 }, 1),
    P('CRASH', 'HAT', { hz: 380, ms: 1900, tone: 10000, noise: 0.7, lvl: 120 }, 1),
    P('TOM L', 'TOM', { hz: 100, ms: 300, st: 8, pms: 60, noise: 0.1, lvl: 200 }),
    P('TOM M', 'TOM', { hz: 140, ms: 280, st: 8, pms: 55, noise: 0.1, lvl: 200 }),
    P('TOM H', 'TOM', { hz: 190, ms: 260, st: 8, pms: 50, noise: 0.1, lvl: 200 }),
    P('RIM', 'PERC', { hz: 900, ms: 25, st: 2, pms: 4, tone: 8000, noise: 0.3, lvl: 170 }),
    P('PUNCH', 'KICK', { hz: 70, ms: 180, st: 36, pms: 15, tone: 4000, noise: 0.4, drive: 0.5, lvl: 210 }),
    P('SHAKER', 'NOISE', { ms: 60, tone: 9000, noise: 1, lvl: 140 }, 2),
    P('ZAP', 'FM', { hz: 900, ms: 160, st: 40, pms: 60, lvl: 160 }, 1),
  ]),
  () => kit('LOFI KIT', 'LOFI', [
    P('KICK', 'KICK', { hz: 52, ms: 360, st: 14, pms: 35, tone: 900, noise: 0.1, drive: 0.25, lvl: 220 }),
    P('KIK 2', 'KICK', { hz: 58, ms: 260, st: 16, pms: 30, tone: 900, noise: 0.15, drive: 0.3, lvl: 205 }),
    P('SNARE', 'SNARE', { hz: 170, ms: 230, st: 3, pms: 12, tone: 3500, noise: 0.55, drive: 0.2, lvl: 200 }),
    P('RIM', 'PERC', { hz: 700, ms: 25, st: 2, pms: 4, tone: 3000, noise: 0.2, lvl: 170 }),
    P('CLAP', 'CLAP', { hz: 900, ms: 210, tone: 3500, noise: 1, lvl: 185 }, 1),
    P('CL HH', 'HAT', { hz: 350, ms: 45, tone: 6000, noise: 0.4, lvl: 140 }, 2, 1),
    P('OP HH', 'HAT', { hz: 350, ms: 300, tone: 5500, noise: 0.4, lvl: 130 }, 2, 1),
    P('SHAKER', 'NOISE', { ms: 70, tone: 5000, noise: 1, lvl: 130 }, 2),
    P('TOM L', 'TOM', { hz: 95, ms: 320, st: 4, pms: 80, lvl: 190 }),
    P('TOM H', 'TOM', { hz: 150, ms: 280, st: 4, pms: 70, lvl: 190 }),
    P('CONGA', 'PERC', { hz: 300, ms: 150, st: 3, pms: 10, tone: 2500, lvl: 185 }),
    P('SNAP', 'CLAP', { hz: 1500, ms: 90, tone: 4000, noise: 1, lvl: 160 }, 1),
    P('VINYL', 'NOISE', { ms: 1500, tone: 3000, noise: 1, lvl: 60 }, 2),
    P('BELL', 'FM', { hz: 700, ms: 500, st: 8, pms: 20, lvl: 140 }, 1),
    P('SUB808', 'KICK', { hz: 45, ms: 1300, st: 2, pms: 40, tone: 800, drive: 0.3, lvl: 210 }),
    P('SWEEP', 'NOISE', { ms: 800, st: 30, tone: 4000, noise: 1, lvl: 100 }, 1),
  ]),
  fromClassics('TECHNO', 'TECH', ['TECHNO RMB', '909 KICK', '909 SNARE', '909 RIM', '909 CLAP', '909 CL HH', '909 OP HH', '909 RIDE',
    'ACID PLUCK', 'ACID STAB', '808 COWBL', 'SHAKER', '909 TOM', 'LASER ZAP', '909 CRASH', 'SUB DROP']),
  fromClassics('HOUSE', 'HOUS', ['HOUSE KICK', '909 KICK', '909 SNARE', '808 RIM', '909 CLAP', '909 CL HH', '909 OP HH', '909 RIDE',
    'BONGO HI', 'BONGO LO', '808 COWBL', 'SHAKER', 'TAMBOURINE', 'TIMBALE', '808 CONGA', '909 CRASH']),
  fromClassics('TRAP', 'TRAP', ['TRAP 808', '808 KIK SH', '808 SNARE', '808 RIM', 'TRAP CLAP', '808 CL HH', '808 OP HH', 'SNAP',
    '808 TOM L', '808 TOM H', '808 COWBL', '808 MARACA', 'SUB DROP', 'LASER ZAP', '808 CYMBAL', 'FM BELL']),
  fromClassics('80S KIT', '80S', ['909 KICK', 'LOFI KICK', '80S SNARE', '808 RIM', '808 CLAP', '808 CL HH', '808 OP HH', '808 CYMBAL',
    '80S SYNTOM', 'TIMBALE', 'AGOGO', 'WOODBLOCK', 'TRIANGLE', 'TAMBOURINE', 'BONGO HI', 'FM BELL']),
  () => kit('BOOM BAP', 'BOOM', [
    P('KICK', 'KICK', { hz: 50, ms: 420, st: 12, pms: 38, tone: 1100, noise: 0.08, drive: 0.3, cut: 1400, lvl: 222 }),
    P('KIK 2', 'KICK', { hz: 56, ms: 300, st: 14, pms: 30, tone: 1200, noise: 0.12, drive: 0.35, cut: 1200, lvl: 208 }),
    P('SNARE', 'SNARE', { hz: 175, ms: 240, st: 3, pms: 12, tone: 4500, noise: 0.6, drive: 0.25, cut: 4800, lvl: 202 }),
    P('SNR 2', 'SNARE', { hz: 160, ms: 300, st: 2, pms: 14, tone: 3800, noise: 0.7, drive: 0.3, cut: 4000, lvl: 190 }),
    P('RIM', 'PERC', { hz: 780, ms: 28, st: 2, pms: 4, tone: 3500, noise: 0.25, lvl: 168 }),
    P('CL HH', 'HAT', { hz: 360, ms: 55, tone: 6500, noise: 0.45, lvl: 138 }, 2, 1),
    P('OP HH', 'HAT', { hz: 360, ms: 320, tone: 6000, noise: 0.45, lvl: 126 }, 2, 1),
    P('SNAP', 'CLAP', { hz: 1500, ms: 95, tone: 4500, noise: 1, lvl: 165 }, 1),
    P('SHAKER', 'NOISE', { ms: 70, tone: 5500, noise: 1, lvl: 128 }, 2),
    P('TOM L', 'TOM', { hz: 92, ms: 330, st: 4, pms: 80, lvl: 188 }),
    P('TOM H', 'TOM', { hz: 145, ms: 290, st: 4, pms: 70, lvl: 188 }),
    P('CONGA', 'PERC', { hz: 290, ms: 160, st: 3, pms: 10, tone: 2400, lvl: 182 }),
    P('TAMB', 'HAT', { hz: 600, ms: 170, tone: 8000, noise: 0.9, lvl: 128 }, 1),
    P('VINYL', 'NOISE', { ms: 1500, tone: 2800, noise: 1, lvl: 55 }, 2),
    P('SUB', 'KICK', { hz: 44, ms: 1200, st: 2, pms: 40, tone: 700, drive: 0.25, lvl: 205 }),
    P('BELL', 'FM', { hz: 660, ms: 520, st: 6, pms: 20, lvl: 130 }, 1),
  ]),
  () => kit('DNB', 'DNB', [
    P('KICK', 'KICK', { hz: 60, ms: 220, st: 30, pms: 15, tone: 4000, noise: 0.5, drive: 0.4, lvl: 222 }),
    P('KIK 2', 'KICK', { hz: 66, ms: 170, st: 34, pms: 12, tone: 4500, noise: 0.55, drive: 0.5, lvl: 210 }),
    P('SNARE', 'SNARE', { hz: 210, ms: 150, st: 8, pms: 10, tone: 11000, noise: 0.8, drive: 0.3, lvl: 206 }),
    P('GHOST', 'SNARE', { hz: 230, ms: 90, st: 6, pms: 8, tone: 9000, noise: 0.7, lvl: 150 }),
    P('RIM', 'PERC', { hz: 950, ms: 24, st: 2, pms: 4, tone: 8000, noise: 0.3, lvl: 168 }),
    P('CL HH', 'HAT', { hz: 470, ms: 40, tone: 14000, noise: 0.5, lvl: 145 }, 2, 1),
    P('OP HH', 'HAT', { hz: 470, ms: 260, tone: 13000, noise: 0.5, lvl: 134 }, 2, 1),
    P('RIDE', 'HAT', { hz: 540, ms: 1200, tone: 11500, noise: 0.25, lvl: 118 }, 1),
    P('CLAP', 'CLAP', { hz: 1300, ms: 200, tone: 8500, noise: 1, lvl: 188 }, 1),
    P('SHAKER', 'NOISE', { ms: 55, tone: 9500, noise: 1, lvl: 138 }, 2),
    P('TOM', 'TOM', { hz: 150, ms: 240, st: 8, pms: 50, noise: 0.1, lvl: 196 }),
    P('CRASH', 'HAT', { hz: 390, ms: 1800, tone: 10000, noise: 0.7, lvl: 116 }, 1),
    P('REESE', 'PERC', { hz: 55, ms: 500, wave: 'SAW', cut: 300, res: 0.5, env: 0.4, fdec: 300, noise: 0, lvl: 186 }),
    P('SUB', 'KICK', { hz: 41, ms: 1500, st: 24, pms: 500, lvl: 206 }),
    P('ZAP', 'FM', { hz: 950, ms: 150, st: 40, pms: 55, lvl: 156 }, 1),
    P('NOISE', 'NOISE', { ms: 700, st: 30, tone: 6000, noise: 1, lvl: 96 }, 1),
  ]),
  () => kit('ELECTRO', 'ELEC', [
    P('KICK', 'KICK', { hz: 47, ms: 700, st: 16, pms: 30, tone: 1500, noise: 0.05, drive: 0.55, lvl: 222 }),
    P('KIK 2', 'KICK', { hz: 52, ms: 380, st: 26, pms: 20, tone: 2500, noise: 0.2, drive: 0.7, lvl: 210 }),
    P('SNARE', 'SNARE', { hz: 220, ms: 170, st: 10, pms: 12, tone: 9000, noise: 0.7, drive: 0.35, lvl: 202 }),
    P('CLAP', 'CLAP', { hz: 1200, ms: 240, tone: 7000, noise: 1, lvl: 192 }, 1),
    P('RIM', 'PERC', { hz: 1650, ms: 18, st: 2, pms: 4, tone: 7000, noise: 0.15, lvl: 168 }),
    P('CL HH', 'HAT', { hz: 420, ms: 38, tone: 13000, noise: 0.35, lvl: 146 }, 2, 1),
    P('OP HH', 'HAT', { hz: 420, ms: 420, tone: 12000, noise: 0.35, lvl: 134 }, 2, 1),
    P('COWBL', 'PERC', { hz: 560, ms: 260, wave: 'SQR', cut: 2600, res: 0.35, noise: 0, lvl: 160 }, 1),
    P('TOM L', 'TOM', { hz: 85, ms: 500, st: 18, pms: 200, noise: 0.1, wave: 'TRI', lvl: 196 }),
    P('TOM H', 'TOM', { hz: 140, ms: 420, st: 18, pms: 180, noise: 0.1, wave: 'TRI', lvl: 196 }),
    P('ZAP', 'FM', { hz: 1100, ms: 140, st: 44, pms: 50, lvl: 158 }, 1),
    P('LASER', 'FM', { hz: 800, ms: 260, st: 48, pms: 120, lvl: 150 }, 1),
    P('BLIP', 'PERC', { hz: 1800, ms: 40, wave: 'SQR', cut: 6000, res: 0.2, lvl: 150 }, 1),
    P('STAB', 'PERC', { hz: 110, ms: 300, wave: 'SQR', cut: 400, res: 0.7, env: 0.7, fdec: 160, acc: 0.6, noise: 0, lvl: 182 }),
    P('CLAVE', 'PERC', { hz: 2500, ms: 28, st: 1, pms: 3, tone: 9000, lvl: 160 }),
    P('CRASH', 'HAT', { hz: 360, ms: 1600, tone: 9000, noise: 0.6, lvl: 116 }, 1),
  ]),
  () => kit('PERC KIT', 'PERC', [
    P('BONGO', 'PERC', { hz: 420, ms: 120, st: 4, pms: 8, tone: 4000, lvl: 182 }),
    P('BONG L', 'PERC', { hz: 300, ms: 140, st: 4, pms: 8, tone: 3500, lvl: 186 }),
    P('CONGA', 'PERC', { hz: 330, ms: 170, st: 3, pms: 10, tone: 3000, lvl: 188 }),
    P('CNG LO', 'PERC', { hz: 220, ms: 200, st: 3, pms: 12, tone: 2500, lvl: 190 }),
    P('TIMBAL', 'PERC', { hz: 480, ms: 220, st: 3, pms: 6, tone: 5000, noise: 0.12, lvl: 178 }),
    P('TIMB L', 'PERC', { hz: 360, ms: 260, st: 3, pms: 6, tone: 4500, noise: 0.12, lvl: 180 }),
    P('AGOGO', 'PERC', { hz: 900, ms: 220, wave: 'SQR', cut: 3200, res: 0.3, lvl: 158 }),
    P('AGO LO', 'PERC', { hz: 680, ms: 240, wave: 'SQR', cut: 2800, res: 0.3, lvl: 160 }),
    P('COWBL', 'PERC', { hz: 560, ms: 280, wave: 'SQR', cut: 2600, res: 0.35, noise: 0, lvl: 160 }),
    P('WOODBL', 'PERC', { hz: 1000, ms: 55, st: 1, pms: 3, wave: 'TRI', lvl: 168 }),
    P('CLAVE', 'PERC', { hz: 2500, ms: 28, st: 1, pms: 3, tone: 9000, lvl: 162 }),
    P('TRIANG', 'FM', { hz: 2400, ms: 1200, st: 2, pms: 30, lvl: 126 }, 1),
    P('TAMB', 'HAT', { hz: 600, ms: 180, tone: 11000, noise: 0.9, lvl: 136 }, 1),
    P('SHAKER', 'NOISE', { ms: 60, tone: 9000, noise: 1, lvl: 144 }, 2),
    P('MARACA', 'NOISE', { ms: 45, tone: 9000, noise: 1, lvl: 146 }, 2),
    P('SURDO', 'TOM', { hz: 70, ms: 600, st: 3, pms: 60, noise: 0.05, lvl: 204 }),
  ]),
];

export const KIT_PRESETS = [...REAL_KITS, ...ELECTRIC_KITS];

/** The simulated drums, the well-known electric sounds, then every pad of the electric kits ("JUNG KICK"). */
export const VOICE_PRESETS = [
  ...REAL_LIST.map(([name]) => () => realPad(name)),
  ...CLASSIC_LIST.map((c) => () => ({ ...classic(c[0]), label: c[0] })),
  ...ELECTRIC_KITS.flatMap((mk) => {
  const k = mk();
  return k.pads.map((p) => () => ({ ...JSON.parse(JSON.stringify(p)), name: p.name, label: `${k.tag} ${p.name}` }));
  }),
];

/* ---------------- sampler (factory samples are rendered at start, see audio/samples.js) ---------------- */
const smp = (name, sample, values = {}) => ({ type: 'sampler', name, sample, p: { ...defaults(SAMPLER_PARAMS), ...values } });
export const SAMPLER_PRESETS = [
  () => smp('CHOPS', 'F01', { slice: 3, d: 255 }),
  () => smp('BOOMBAP', 'F02', { slice: 2, cutoff: 205, d: 255 }),
  () => smp('REESE SH', 'F03', { play: 2, loopst: 70, r: U.time(120) }),
  () => smp('PAD', 'F04', { play: 2, loopst: 110, a: U.time(250), r: U.time(700) }),
  () => smp('STAB', 'F05', { d: 255 }),
  () => smp('BELL', 'F06', { d: 255, r: U.time(500) }),
  () => smp('808 BOOM', 'F07', { d: 255, drive: 40 }),
  () => smp('RISER', 'F08', { d: 255 }),
  () => smp('ACID LP', 'F09', { play: 2, d: 255 }),
];

/* ---------------- MacrySyn and FM SYNTH (parameter lists, no modules) ---------------- */
const mcr = (name, values = {}) => ({ type: 'macry', name, p: { ...defaults(MACRY_PARAMS), ...values } });
export const MACRY_PRESETS = [() => mcr('INIT')];
const R = (x) => FM_RATIOS.indexOf(x);
// ratio and level per operator: [r1, l1, r2, l2, r3, l3, r4, l4]
const fm = (name, algo, ops, env = {}) => {
  const [r1, l1, r2, l2, r3, l3, r4, l4] = ops;
  return { type: 'fm', name, p: { ...defaults(FM_PARAMS), algo: FM_ALGOS.indexOf(algo), r1: R(r1), l1, r2: R(r2), l2, r3: R(r3), l3, r4: R(r4), l4, ...env } };
};
export const FM_PRESETS = [
  () => fm('INIT', 'STACK', [1, 220, 1, 120, 2, 60, 1, 0]),
  // two pairs, a tine on top of each carrier: the classic electric piano
  () => fm('E.PIANO', 'PAIRS', [1, 215, 1, 105, 4, 70, 14, 60], { mdec: 130, msus: 25, a: 0, d: 200, s: 90, r: 120 }),
  () => fm('FM BELL', 'PAIRS', [1, 200, 3.5, 150, 1, 150, 1.41, 140], { mdec: 210, msus: 40, a: 0, d: 220, s: 0, r: 200 }),
  () => fm('FM BASS', 'STACK', [0.5, 235, 0.5, 170, 1, 90, 1, 0], { mdec: 110, msus: 40, a: 0, d: 160, s: 150, r: 60, glide: 6 }),
  // operator 2 under modulators at even ratios only (4 and 2): none of its partials falls on 0 Hz
  () => fm('BRASS', 'Y', [1, 220, 1, 150, 4, 90, 2, 70], { mdec: 170, msus: 150, a: 70, d: 170, s: 200, r: 110 }),
  () => fm('MARIMBA', '3 TO 1', [1, 225, 4, 110, 10, 60, 1, 40], { mdec: 90, msus: 0, a: 0, d: 150, s: 0, r: 100 }),
  () => fm('ORGAN', 'ORGAN', [0.5, 190, 1, 200, 2, 150, 3, 110], { a: 8, d: 150, s: 255, r: 70 }),
  () => fm('PLUCK', 'STACK', [1, 220, 2, 160, 3, 80, 1, 0], { mdec: 100, msus: 0, a: 0, d: 140, s: 0, r: 80 }),
  () => fm('GLASS', '1 TO 3', [1, 160, 2, 150, 3, 120, 7, 60], { mdec: 230, msus: 120, a: 150, d: 210, s: 190, r: 170 }),
];
/* ---------------- ACOUSTIC: sample-free physical models ---------------- */
const ac = (name, model, values, note) => ({ type: 'acoustic', name, note, p: { ...defaults(ACOUSTIC_PARAMS), range: 1, model, ...values } });
export const ACOUSTIC_PRESETS = [
  () => ac('NYLON', 1, { hard: 90, decay: 190, damp: 125, position: 100, body: 160 }, 52),
  () => ac('STEEL', 2, { hard: 182, decay: 206, damp: 132, position: 65, body: 127 }, 52),
  () => ac('PIANO', 3, { hard: 155, decay: 230, damp: 98, position: 54, body: 145 }, 60),
  () => ac('MARIMBA', 4, { hard: 122, decay: 162, position: 205, body: 135 }, 60),
  () => ac('VIOLIN', 5, { hard: 154, damp: 150, position: 47, body: 165, pressure: 148, attack: 93, air: 68 }, 72),
  () => ac('CLARINET', 6, { hard: 110, damp: 101, body: 75, pressure: 164, attack: 71, air: 35, cutoff: 218 }, 62),
  () => ac('TRUMPET', 7, { hard: 180, damp: 95, body: 105, pressure: 177, attack: 76, air: 28, cutoff: 212 }, 72),
  () => ac('VIBES', 8, { hard: 151, decay: 232, damp: 90, position: 156, body: 190, pressure: 120, attack: 104 }, 65),
  () => ac('CELLO', 9, { hard: 118, damp: 155, position: 85, body: 180, pressure: 163, attack: 114, air: 56 }, 48),
  () => ac('FLUTE', 10, { hard: 114, damp: 112, body: 152, pressure: 183, attack: 80, air: 69 }, 72),
];
// Preserve the original bank order. Variants follow the ten base sounds.
const variants = [
  ['NYL SOFT', { hard: 24, position: 190, body: 191, decay: 206 }], ['NYL MUTE', { hard: 128, decay: 128, damp: 50, position: 45 }],
  ['STEEL BR', { hard: 220, position: 19, body: 65 }], ['FINGER', { hard: 72, position: 160, decay: 221 }],
  ['FELT', { hard: 40, body: 184, position: 155, cutoff: 215 }], ['GRAND', { hard: 192, decay: 247, pedal: 1, body: 125 }],
  ['MAR SOFT', { hard: 30, decay: 178, position: 147 }], ['MAR HARD', { hard: 219, decay: 145, position: 70 }],
  ['VL LEG', { glide: 13, air: 108, attack: 126, position: 124 }], ['VL SHORT', { hard: 183, attack: 44, damp: 85, air: 0 }],
  ['CL DARK', { hard: 76, body: 135, cutoff: 182, air: 12 }], ['CL AIR', { air: 185, attack: 107, cutoff: 232 }],
  ['TP SOFT', { hard: 78, pressure: 135, attack: 115, cutoff: 188 }], ['TP LEAD', { hard: 210, pressure: 203, attack: 38, cutoff: 245 }],
  ['VIB SLOW', { pressure: 224, attack: 41, pedal: 1, decay: 248 }], ['VIB DRY', { pressure: 0, body: 85, hard: 212, decay: 189 }],
  ['VC LEG', { air: 94, attack: 142, glide: 15, position: 123 }], ['VC SHORT', { hard: 185, attack: 57, damp: 69, air: 0 }],
  ['FL AIR', { air: 198, attack: 115, body: 94 }], ['FL CLEAR', { hard: 152, pressure: 213, air: 18, attack: 55 }],
];
variants.forEach(([name, values], i) => {
  const base = ACOUSTIC_PRESETS[Math.floor(i / 2)];
  ACOUSTIC_PRESETS.push(() => {
    const x = base();
    return ac(name, x.p.model, { ...x.p, ...values }, x.note);
  });
});
// Append to preserve the factory slots of the existing variations.
ACOUSTIC_PRESETS.push(
  () => ac('KALIMBA', 12, { hard: 153, decay: 204, damp: 156, position: 87, body: 162 }, 64),
  () => ac('GONG',    13, { hard: 137, decay: 249, damp: 211, position: 95, body: 184 }, 48),
  () => ac('THUMB',   12, { hard:  64, decay: 188, damp: 119, position: 50, body: 214 }, 64),
  () => ac('TINES',   12, { hard: 217, decay: 215, damp: 190, position: 174, body: 83 }, 64),
  () => ac('TEMPLE',  13, { hard:  67, decay: 254, damp: 237, position: 38, body: 112 }, 48),
  () => ac('RIM GONG',13, { hard: 207, decay: 235, damp: 166, position: 213, body: 225 }, 48),
);
// Three variations per new model. The first is also its knob reset point.
const strings = (name, model, note, hard, decay, damp, position, body, pressure=170) =>
  () => ac(name, model, { hard, decay, damp, position, body, pressure }, note);
const reed = (name, model, note, hard, damp, position, body, pressure, attack, air) =>
  () => ac(name, model, { hard, damp, position, body, pressure, attack, air }, note);
ACOUSTIC_PRESETS.push(
  strings('UPRIGHT',  14, 43, 116, 204, 129, 126, 181),
  strings('WALKING',  14, 43, 163, 187, 105,  86, 148),
  strings('BASS RUB', 14, 43,  72, 216, 162, 163, 206),
  strings('HANDPAN',  15, 62, 153, 225, 184, 104, 173),
  strings('DING',     15, 62,  82, 233, 202,  44, 197),
  strings('SLAP PAN', 15, 62, 231, 206, 145, 216, 146),
  strings('HARP',     16, 60, 125, 225, 212, 151, 158),
  strings('HARP AIR', 16, 60,  86, 239, 230, 120, 214),
  strings('HARPNAIL', 16, 60, 197, 213, 147,  74, 128),
  reed('SAX',         17, 60, 159, 131, 118, 175, 186,  93,  47),
  reed('SUBTONE',     17, 60,  82, 148,  71, 194, 167, 127, 105),
  reed('SAX LEAD',    17, 60, 204, 116, 179, 197, 207,  70,  23),
  reed('BLUES HP',    18, 67, 166, 112, 121, 186, 177,  82,  50),
  reed('CUPPED',      18, 67, 111, 130,  40, 211, 160, 113,  67),
  reed('OPEN HP',     18, 67, 188, 130, 207, 193, 205,  73,  40),
  strings('CELESTA',  19, 76, 146, 225, 124, 101, 175),
  strings('CEL FELT', 19, 76,  64, 210, 115,  58, 187),
  strings('STAR BOX', 19, 76, 219, 232, 153, 182, 152),
  strings('SITAR',    20, 55, 169, 225, 176,  82, 182, 165),
  strings('TARAF',    20, 55, 115, 242, 219, 132, 237,  74),
  strings('JAWARI',   20, 55, 208, 222, 181,  69, 144, 231),
  reed('DUDUK',       21, 62, 121, 155, 110, 178, 181, 128,  73),
  reed('DUD SOFT',    21, 62,  79, 163,  74, 145, 152, 148, 106),
  reed('DUD CALL',    21, 62, 201, 140, 157, 211, 205,  85,  42),
);
const modelDefaults = new Map();
for (const make of ACOUSTIC_PRESETS) {
  const id = make().p.model;
  if (!modelDefaults.has(id)) modelDefaults.set(id, make);
}
export const ACOUSTIC_DEFAULTS = [...modelDefaults.values()];
export const acousticDefault = model => modelDefaults.get(model);

// Short identifiers fit the eight-character name field. LOAD shows full names.
export const VOCAL_PRESETS = [];
VOICES.forEach((voiceName, voice) => {
  const choir = voice >= 2;
  VOWELS.forEach((letter, vowel) => {
    const name = ['SOLO M','SOLO F','CHOR M','CHOR F','MIXED'][voice] + ' ' + letter;
    VOCAL_PRESETS.push(() => ({
      ...ac(name, VOCAL_MODEL, {
        voice, vowel, hard: choir ? 124 : 148, decay: choir ? 187 : 198, damp: choir ? 156 : 144,
        position: choir ? 89 : 112, body: 128, pressure: 179, attack: choir ? 122 : 92,
        air: choir ? 88 : 142, cutoff: 243,
      }, VOICE_REGISTERS[voice][2]),
      label: voiceName + '  ' + letter,
    }));
  });
});
export function acousticPreset(name) { return clone(ACOUSTIC_PRESETS.concat(VOCAL_PRESETS).map(f => f()).find(x => x.name === name)); }

/* ---------------- CLASSIC: acoustic instruments, each on the engine that suits it ---------------- */
// Shown in the preset browser's CLASSIC category (synth, FM SYNTH and MACRYSYN instruments); loading one
// sets the instrument's type. group: the heading it stands under; note: the key it is heard at in the list.
// Names fit the 8 characters of an instrument's name.
// Approximations by synthesis (there is no physical modelling here): FM for plucked and blown sounds,
// the modular SYNTH for the string section and the flute. The FM SYNTH modulates frequency (not phase):
// a modulator that is itself modulated must not put a partial on 0 Hz (its ratio a whole multiple of
// its modulator's, as 1 under 1), or that DC detunes the carrier and every partial goes off the
// harmonic series. So: modulators of modulators at ratios 2 or 3 under 1, or algorithms whose
// modulators are plain sines (PAIRS, 3 TO 1). Two modulators on one operator add up: 3 and 2 under 1
// give 1 + 3 - 2·2 = 0, so there both even (BRASS: 4 and 2). The suite (newInstTest) checks every FM preset.
const pctAmt = (pct) => Math.max(1, Math.min(255, Math.round(128 + (pct / 100) * 127)));
const OFF = () => modSlot('off', 'pan');
// a vibrato that fades in: an envelope falling from 1 to SUS (MOD AMT at -100%) opens the LFO in the next
// slot from nothing to its depth. The LFO moves the pitch in steps of 2400 / 127 = 19 cents; the
// envelope's sustain trims that to the cents asked for. Rate 1/8: 4 Hz at 120 BPM, 5 Hz at 150.
const VIB_STEP = 2400 / 127;
const vibrato = (cents, delayMs) => {
  const steps = Math.max(1, Math.ceil(cents / VIB_STEP));
  const keep = cents / (steps * VIB_STEP);
  return [
    modSlot('adsr', 'modamt', 1, { a: 0, d: U.time(delayMs), s: Math.round(255 * (1 - keep)), r: U.time(100) }),
    modSlot('lfo', 'pitch', 128 + steps, { shape: 1, trig: 1, rate: 4 }),
  ];
};
// brass: the filter opens with the attack and settles (an FM SYNTH's modulator envelope can only fall)
const blare = (pct, a, d, s) => modSlot('adsr', 'cutoff', pctAmt(pct), { a: U.time(a), d: U.time(d), s, r: U.time(150) });
const slots = (...xs) => [...xs, OFF(), OFF(), OFF(), OFF()].slice(0, 4);
const orch = (group, note, make, mods = null) => () => ({ ...make(), group, note, ...(mods ? { mods: mods() } : {}) });
const B = (ms) => U.time(ms); // envelope times in ms

export const CLASSIC_GROUPS = ['GUITAR', 'STRINGS', 'BASS', 'WOODWIND', 'BRASS'];
export const CLASSIC_PRESETS = [
  // plucked strings: a quickly decaying modulator over a long amp decay; a second pair adds the attack
  orch('GUITAR', 55, () => fm('NYLON', 'PAIRS', [1, 215, 1, 110, 1, 120, 3, 70],
    { mdec: 185, msus: 60, a: 0, d: 250, s: 0, r: B(100), cutoff: 196 })),
  orch('GUITAR', 55, () => fm('ACOUSTIC', 'PAIRS', [1, 210, 1, 160, 1, 115, 5, 110],
    { mdec: 182, msus: 55, a: 0, d: 252, s: 0, r: B(90), cutoff: 235 })),
  orch('GUITAR', 55, () => fm('JAZZ GTR', 'STACK', [1, 220, 1, 95, 2, 45, 1, 0],
    { mdec: 200, msus: 100, a: 0, d: 248, s: 30, r: B(110), cutoff: 172 })),
  orch('GUITAR', 52, () => fm('MUTE GTR', 'PAIRS', [1, 220, 1, 120, 1, 80, 3, 60],
    { mdec: 150, msus: 0, a: 0, d: 185, s: 0, r: B(60), cutoff: 168, vol: 235 })),

  // bowed strings: operator 4 with feedback is a saw-like carrier, 3 > 2 > 1 adds the bow's edge
  orch('STRINGS', 69, () => fm('VIOLIN', 'BRANCH', [1, 175, 1, 95, 3, 35, 1, 150],
    { fb: 210, mdec: 210, msus: 200, a: B(75), d: 200, s: 230, r: B(180), cutoff: 205, reso: 20 }), () => slots(...vibrato(14, 500))),
  orch('STRINGS', 48, () => fm('CELLO', 'BRANCH', [1, 185, 1, 105, 2, 40, 1, 140],
    { fb: 190, mdec: 210, msus: 210, a: B(90), d: 200, s: 235, r: B(230), cutoff: 190 }), () => slots(...vibrato(12, 600))),
  orch('STRINGS', 67, () => fm('PIZZ', 'STACK', [1, 220, 1, 110, 2, 40, 1, 0],
    { mdec: 165, msus: 0, a: 0, d: 212, s: 0, r: B(70), cutoff: 200, vol: 225 })),
  orch('STRINGS', 60, () => synth('ENSEMBLE', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 4 }), mod('osc1', 'osc', 'OSC 1', { wave: 2, uni: 1, spread: 70 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 2, fine: 104, level: 150 }), mod('mix', 'mixer', 'MIXER'),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: U.cutoff(3000), reso: 10, keytrk: 90 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 1, rate: U.rate(0.3) }), env('env1', 'ENV 1', 280, 400, 235, 550),
    mod('chor', 'chorus', 'CHORUS', { depth: 120, mix: 120 }), OUT(0, 125),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'],
    ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'], ['mix.OUT', 'filt.IN'], ['lfo1.OUT', 'filt.CUT', 0x06],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'chor.IN'], ['chor.L', 'out.L'], ['chor.R', 'out.R']))),

  // basses: a thump from the modulator, the body from a long amp decay
  orch('BASS', 40, () => fm('UPRIGHT', 'PAIRS', [1, 230, 1, 110, 1, 70, 2, 50],
    { mdec: 172, msus: 45, a: 0, d: 238, s: 0, r: B(90), cutoff: 160, vol: 215 })),
  orch('BASS', 40, () => fm('FINGER', 'STACK', [1, 230, 1, 130, 2, 50, 1, 0],
    { mdec: 185, msus: 100, a: 0, d: 244, s: 70, r: B(70), cutoff: 172 })),
  orch('BASS', 40, () => fm('PICKED', 'Y', [1, 225, 1, 155, 3, 80, 1, 0],
    { mdec: 170, msus: 90, a: 0, d: 240, s: 60, r: B(70), cutoff: 195 })),
  orch('BASS', 40, () => fm('FRETLESS', 'STACK', [1, 230, 1, 105, 2, 40, 1, 0],
    { mdec: 210, msus: 150, a: B(30), d: 244, s: 120, r: B(110), cutoff: 165, glide: 15 }), () => slots(...vibrato(10, 400))),

  // woodwinds
  orch('WOODWIND', 72, () => synth('FLUTE', [
    mod('note', 'note', 'NOTE IN', { mode: 1, glide: 5 }), mod('osc1', 'osc', 'OSC 1', { wave: 0, level: 220 }),
    mod('osc2', 'osc', 'OSC 2', { wave: 1, level: 90 }), mod('noise', 'noise', 'BREATH', { color: U.cutoff(5000), level: 70 }),
    mod('mix', 'mixer', 'MIXER', { l3: 90 }),
    mod('filt', 'filter', 'FILTER', { mode: 1, cutoff: U.cutoff(3000), reso: 0, keytrk: 128 }), mod('amp', 'amp', 'AMP'),
    mod('lfo1', 'lfo', 'LFO 1', { wave: 0, rate: U.rate(5), depth: 200 }),
    env('env1', 'ENV 1', 70, 300, 225, 120), env('env2', 'ENV 2', 1, 60, 0, 60), OUT(0, 145),
  ], route(['note.PITCH', 'osc1.PITCH'], ['note.PITCH', 'osc2.PITCH'], ['note.GATE', 'env1.GATE'], ['note.GATE', 'env2.GATE'],
    ['lfo1.OUT', 'osc1.FM', 0x02], ['lfo1.OUT', 'osc2.FM', 0x02], ['osc1.OUT', 'mix.IN1'], ['osc2.OUT', 'mix.IN2'],
    ['noise.OUT', 'mix.IN3'], ['mix.OUT', 'filt.IN'], ['env2.OUT', 'filt.CUT', 0x18],
    ['filt.OUT', 'amp.IN'], ['env1.OUT', 'amp.CV'], ['amp.OUT', 'out.L'], ['amp.OUT', 'out.R']))),
  // a modulator at twice the carrier's frequency gives odd harmonics only: the clarinet's hollow tone
  orch('WOODWIND', 62, () => fm('CLARINET', 'STACK', [1, 220, 2, 105, 3, 30, 1, 0],
    { mdec: 190, msus: 220, a: B(40), d: 200, s: 235, r: B(100), cutoff: 190 })),
  orch('WOODWIND', 69, () => fm('OBOE', '3 TO 1', [1, 210, 1, 110, 3, 70, 5, 45],
    { mdec: 185, msus: 225, a: B(35), d: 200, s: 235, r: B(90), cutoff: 210, reso: 30 }), () => slots(...vibrato(12, 450))),
  orch('WOODWIND', 60, () => fm('SAX', '3 TO 1', [1, 220, 1, 150, 3, 60, 1, 70],
    { fb: 150, mdec: 190, msus: 210, a: B(30), d: 200, s: 230, r: B(80), cutoff: 205, reso: 40 }), () => slots(...vibrato(14, 500))),

  // brass
  orch('BRASS', 67, () => fm('TRUMPET', '3 TO 1', [1, 220, 1, 185, 2, 80, 3, 50],
    { fb: 60, mdec: 220, msus: 220, a: B(26), d: 200, s: 230, r: B(90), cutoff: 165, reso: 15 }),
  () => slots(blare(45, 40, 350, 120), ...vibrato(12, 600))),
  orch('BRASS', 53, () => fm('TROMBONE', '3 TO 1', [1, 225, 1, 165, 2, 60, 3, 30],
    { fb: 40, mdec: 220, msus: 210, a: B(40), d: 200, s: 230, r: B(110), cutoff: 150, glide: 25 }),
  () => slots(blare(40, 60, 400, 130), ...vibrato(10, 700))),
  orch('BRASS', 57, () => fm('FR.HORN', 'STACK', [1, 225, 1, 120, 2, 40, 1, 0],
    { mdec: 220, msus: 200, a: B(57), d: 210, s: 235, r: B(200), cutoff: 140 }), () => slots(blare(30, 80, 400, 140))),
  orch('BRASS', 36, () => fm('TUBA', 'STACK', [1, 230, 1, 115, 2, 30, 1, 0],
    { mdec: 220, msus: 200, a: B(40), d: 200, s: 235, r: B(110), cutoff: 125, vol: 215 }), () => slots(blare(35, 50, 400, 140))),
];

export function macryPreset(name) { return clone(MACRY_PRESETS.map((f) => f()).find((x) => x.name === name)); }
export function fmPreset(name) { return clone(FM_PRESETS.map((f) => f()).find((x) => x.name === name)); }

export const clone = (x) => JSON.parse(JSON.stringify(x));
export function samplerPreset(name) { return clone(SAMPLER_PRESETS.map((f) => f()).find((x) => x.name === name)); }
export function synthPreset(name) { return clone(SYNTH_PRESETS.map((f) => f()).find((x) => x.name === name)); }
export function kitPreset(name) { return clone(KIT_PRESETS.map((f) => f()).find((x) => x.name === name)); }
