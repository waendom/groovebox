// The three kits of the first electric models that the built-in loops are rendered with (js/audio/samples.js): songs have
// slice marks on them, so they stay as they were. No list shows them; the presets are in realdrums.js.
import { DRUM_PARAMS, DRUM_MODELS, defaults } from './schema.js';

const b8 = (x) => Math.max(0, Math.min(255, Math.round(x))), lg2 = Math.log2, U = { cutoff: (hz) => b8(25.5 * lg2(hz / 20)) };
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
const KITS = [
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
];
export const bakedKit = (name) => KITS.map((f) => f()).find((k) => k.name === name);
