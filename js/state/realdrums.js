// Ready-made simulated drums (js/audio/drum): sounds, kits, what a model starts with, and how an electric pad is
// turned into a real one. Units as on a drum: hz the lowest tone, ring seconds until it has died away (60 dB), the rest
// 0 to 1 (x: the model's own knob, WIRES, OPEN, CLICK ...). lvl is measured, so that every kind of drum sits where it does
// in a mix (tools: tests/drums-node.mjs checks it). Which numbers make which drum is an
// estimate from sizes and pitches common for such drums, not measured on instruments and not a copy of any.
import { DRUM_PARAMS, DRUM_MODELS, DRUM_REAL, DRUM_SAMPLE, defaults, drumRing } from './schema.js';

const b8 = (x) => Math.max(0, Math.min(255, Math.round(x))), lg2 = Math.log2;
/** Bytes of a simulated drum from musical units. */
export function rv(model, { hz = 200, ring = 0.5, spot = 0.3, hard = 0.5, body = 0.5, x = 0.5, room = 0, bend = 0, drive = 0, cut = 0, res = 0, atk = 0, pan = 0, lvl = 200, acc = 0.35, alive = 0.1 }) {
  return {
    tune: b8(32 * lg2(hz / 30)), decay: b8(32 * lg2((ring * 1000) / drumRing(model, 0) / 1000)), spot: b8(spot * 255), tone: b8(hard * 255), body: b8(body * 255), noise: b8(x * 255), room: b8(room * 255),
    pitch: b8(bend * 255), drive: b8(drive * 255), cutoff: cut ? b8(25.5 * lg2(cut / 20)) : 255, reso: b8(res * 255), envmod: 0, attack: atk ? b8(22 * lg2(atk / 0.5)) : 0, pan: b8(128 + pan * 127), level: b8(lvl), accent: b8(acc * 255), wander: b8(alive * 255),
  };
}
const M = (m) => DRUM_MODELS.indexOf(`REAL ${m}`);
const real = (name, m, units, choke = 0) => ({ name, model: M(m), route: 0, choke, p: { ...defaults(DRUM_PARAMS), ...rv(M(m), units) } });

/* [name, model, units, choke group] */
export const REAL_LIST = [
  ['STUDIO KIK', 'KICK', { hz: 52, ring: .5, spot: .04, hard: .5, body: .4, x: .5, room: .08, bend: .4, lvl: 178 }],
  ['JAZZ KICK', 'KICK', { hz: 70, ring: .8, spot: .15, hard: .26, body: .5, x: .15, room: .2, bend: .2, lvl: 146 }],
  ['ROCK KICK', 'KICK', { hz: 47, ring: .45, spot: .03, hard: .72, body: .25, x: .66, room: .3, bend: .5, lvl: 162 }],
  ['FUNK KICK', 'KICK', { hz: 60, ring: .3, spot: .08, hard: .58, body: .55, x: .55, room: .05, bend: .45, lvl: 199 }],
  ['DEAD KICK', 'KICK', { hz: 55, ring: .2, spot: .06, hard: .45, body: .5, x: .5, room: 0, bend: .3, lvl: 223 }],
  ['BIG KICK', 'KICK', { hz: 40, ring: 1, spot: .1, hard: .4, body: .05, x: .3, room: .45, bend: .6, lvl: 155 }],
  ['BREAK KICK', 'KICK', { hz: 64, ring: .34, spot: .12, hard: .55, body: .6, x: .5, room: .22, bend: .5, drive: .1, lvl: 142 }],
  ['DNB KICK R', 'KICK', { hz: 66, ring: .26, spot: .02, hard: .85, body: .45, x: .85, room: 0, bend: .85, drive: .2, lvl: 129 }],
  ['FELT KICK', 'KICK', { hz: 50, ring: .55, spot: .2, hard: .12, body: .5, x: .02, room: 0, bend: .25, cut: 1800, lvl: 180 }],
  ['STUDIO SNR', 'SNARE', { hz: 190, ring: .5, spot: .16, hard: .65, body: .5, x: .62, room: .12, bend: .3, lvl: 199 }],
  ['JAZZ SNARE', 'SNARE', { hz: 240, ring: .75, spot: .32, hard: .5, body: .65, x: .4, room: .22, bend: .2, lvl: 174 }],
  ['FUNK SNARE', 'SNARE', { hz: 262, ring: .32, spot: .2, hard: .75, body: .7, x: .78, room: .06, bend: .35, lvl: 217 }],
  ['FAT SNARE', 'SNARE', { hz: 150, ring: .48, spot: .1, hard: .5, body: .12, x: .45, room: .18, bend: .4, lvl: 205 }],
  ['PICCOLO', 'SNARE', { hz: 318, ring: .5, spot: .25, hard: .82, body: .95, x: .8, room: .14, bend: .3, lvl: 192 }],
  ['BREAK SNR', 'SNARE', { hz: 225, ring: .42, spot: .42, hard: .7, body: .6, x: .6, room: .3, bend: .4, drive: .12, lvl: 140 }],
  ['DNB SNAR R', 'SNARE', { hz: 215, ring: .3, spot: .3, hard: .9, body: .55, x: .85, room: .15, bend: .6, drive: .22, lvl: 134 }],
  ['RIMSHOT', 'SNARE', { hz: 205, ring: .85, spot: .82, hard: .95, body: .5, x: .55, room: .15, bend: .5, lvl: 169 }],
  ['SNARE OFF', 'SNARE', { hz: 200, ring: .7, spot: .3, hard: .5, body: .45, x: 0, room: .15, bend: .3, lvl: 200 }],
  ['GHOST', 'SNARE', { hz: 200, ring: .4, spot: .5, hard: .4, body: .5, x: .55, room: .1, bend: .1, lvl: 130 }],
  ['SIDE STICK', 'WOOD', { hz: 480, ring: .19, spot: .35, hard: .75, body: .667, x: .04, room: .16, lvl: 208 }],
  ['FLOOR TOM', 'TOM', { hz: 82, ring: 1.5, spot: .22, hard: .45, body: .3, x: .3, room: .16, bend: .4, lvl: 201 }],
  ['LOW TOM', 'TOM', { hz: 105, ring: 1.3, spot: .25, hard: .48, body: .4, x: .32, room: .16, bend: .4, lvl: 208 }],
  ['MID TOM', 'TOM', { hz: 140, ring: 1.1, spot: .25, hard: .5, body: .45, x: .34, room: .16, bend: .4, lvl: 214 }],
  ['HIGH TOM', 'TOM', { hz: 186, ring: .95, spot: .28, hard: .52, body: .5, x: .36, room: .16, bend: .4, lvl: 255 }],
  ['CONCERT TM', 'TOM', { hz: 120, ring: 2.4, spot: .35, hard: .35, body: .1, x: .15, room: .3, bend: .6, lvl: 186 }],
  ['CLOSED HAT', 'HAT', { hz: 330, ring: .9, spot: .7, hard: .7, body: .1, x: 0, room: .06, lvl: 190 }, 1],
  ['TIP HAT', 'HAT', { hz: 420, ring: .7, spot: .35, hard: .85, body: 0, x: .04, room: .04, lvl: 217 }, 1],
  ['LOOSE HAT', 'HAT', { hz: 320, ring: 1.1, spot: .85, hard: .6, body: .7, x: .4, room: .08, lvl: 144 }, 1],
  ['PEDAL HAT', 'HAT', { hz: 260, ring: .5, spot: .5, hard: .34, body: .3, x: .16, room: .06, lvl: 255 }, 1],
  ['OPEN HAT', 'HAT', { hz: 320, ring: 1.7, spot: .8, hard: .65, body: .25, x: .9, room: .1, lvl: 118 }, 1],
  ['RIDE', 'CYMBAL', { hz: 270, ring: 4.2, spot: .34, hard: .72, body: 0, x: .14, room: .1, lvl: 184 }],
  ['RIDE BELL', 'CYMBAL', { hz: 300, ring: 3.6, spot: 0, hard: .85, body: 0, x: .05, room: .1, lvl: 178 }],
  ['SIZZLE', 'CYMBAL', { hz: 250, ring: 4, spot: .42, hard: .6, body: .75, x: .2, room: .16, lvl: 191 }],
  ['CRASH', 'CYMBAL', { hz: 330, ring: 3.4, spot: .95, hard: .6, body: 0, x: .8, room: .16, lvl: 176 }],
  ['SPLASH', 'CYMBAL', { hz: 620, ring: 1.2, spot: .9, hard: .65, body: 0, x: .9, room: .12, lvl: 216 }],
  ['DARK CRASH', 'CYMBAL', { hz: 200, ring: 5.5, spot: .85, hard: .3, body: .1, x: .6, room: .25, lvl: 153 }],
  ['MALLET SWL', 'CYMBAL', { hz: 180, ring: 7, spot: .7, hard: 0, body: 0, x: 1, room: .3, atk: 90, lvl: 174 }],
  ['CLAPS', 'CLAP', { hz: 1100, ring: .1, spot: .4, hard: .55, body: .42, x: .6, room: .35, lvl: 213 }],
  ['ONE CLAP', 'CLAP', { hz: 1250, ring: .08, spot: .55, hard: .6, body: .2, x: 0, room: .3, lvl: 240 }],
  ['CROWD CLAP', 'CLAP', { hz: 950, ring: .14, spot: .5, hard: .45, body: .95, x: 1, room: .6, lvl: 208 }],
  ['CONGA OPEN', 'SKIN', { hz: 196, ring: 1, spot: .66, hard: .3, body: .4, x: .05, room: .12, bend: .3, lvl: 222 }],
  ['CONGA SLAP', 'SKIN', { hz: 205, ring: .42, spot: .8, hard: .8, body: .4, x: .95, room: .14, bend: .5, lvl: 205 }],
  ['CONGA MUTE', 'SKIN', { hz: 200, ring: .22, spot: .55, hard: .3, body: .4, x: .1, room: .08, bend: .1, lvl: 224 }],
  ['TUMBA', 'SKIN', { hz: 138, ring: 1.2, spot: .62, hard: .26, body: .3, x: .03, room: .12, bend: .3, lvl: 204 }],
  ['BONGO HIGH', 'SKIN', { hz: 400, ring: .45, spot: .6, hard: .55, body: .75, x: .3, room: .1, bend: .3, lvl: 205 }],
  ['BONGO LOW', 'SKIN', { hz: 290, ring: .5, spot: .6, hard: .5, body: .7, x: .25, room: .1, bend: .3, lvl: 216 }],
  ['DJEMBE LOW', 'SKIN', { hz: 82, ring: .9, spot: .1, hard: .2, body: .1, x: .02, room: .15, bend: .5, lvl: 231 }],
  ['DJEMBE SLP', 'SKIN', { hz: 330, ring: .5, spot: .85, hard: .9, body: .3, x: 1, room: .16, bend: .5, lvl: 207 }],
  ['FRAME DRUM', 'SKIN', { hz: 96, ring: 1.6, spot: .5, hard: .25, body: .9, x: .1, room: .3, bend: .7, lvl: 255 }],
  ['TIMBALE HI', 'TOM', { hz: 330, ring: .9, spot: .5, hard: .95, body: .95, x: .85, room: .15, bend: .3, lvl: 197 }],
  ['TIMBALE LO', 'TOM', { hz: 245, ring: 1.1, spot: .45, hard: .95, body: .95, x: .8, room: .15, bend: .3, lvl: 178 }],
  ['SURDO', 'TOM', { hz: 62, ring: 2, spot: .12, hard: .15, body: .2, x: .02, room: .2, bend: .3, lvl: 194 }],
  ['CLAVES', 'WOOD', { hz: 2450, ring: .22, spot: .3, hard: .7, body: 0, x: 0, room: .25, lvl: 171 }],
  ['BLOCK HIGH', 'WOOD', { hz: 1050, ring: .2, spot: .4, hard: .65, body: .333, x: 0, room: .18, lvl: 176 }],
  ['BLOCK LOW', 'WOOD', { hz: 760, ring: .24, spot: .4, hard: .6, body: .333, x: 0, room: .18, lvl: 169 }],
  ['LOG DRUM', 'WOOD', { hz: 220, ring: .5, spot: .25, hard: .3, body: .8, x: 0, room: .2, lvl: 234 }],
  ['COWBELL', 'METAL', { hz: 545, ring: .5, spot: .7, hard: .75, body: 0, x: 0, room: .12, lvl: 197 }],
  ['AGOGO HIGH', 'METAL', { hz: 1020, ring: .75, spot: .5, hard: .75, body: .333, x: 0, room: .15, lvl: 176 }],
  ['AGOGO LOW', 'METAL', { hz: 765, ring: .8, spot: .5, hard: .72, body: .333, x: 0, room: .15, lvl: 176 }],
  ['HAND BELL', 'METAL', { hz: 880, ring: 2.4, spot: .4, hard: .6, body: .667, x: 0, room: .25, lvl: 162 }],
  ['TRIANGLE', 'METAL', { hz: 1050, ring: 1.6, spot: .3, hard: 1, body: 1, x: 0, room: .15, lvl: 164 }],
  ['SCRAP', 'METAL', { hz: 170, ring: 1.4, spot: .9, hard: .95, body: .16, x: .8, room: .4, lvl: 70 }],
  ['MARACAS', 'SHAKER', { hz: 3300, ring: .09, spot: 0, hard: .6, body: 0, x: .5, room: .08, lvl: 150 }],
  ['EGG SHAKER', 'SHAKER', { hz: 3000, ring: .16, spot: .5, hard: .4, body: .25, x: .5, room: .08, lvl: 114 }],
  ['CABASA', 'SHAKER', { hz: 2800, ring: .12, spot: .25, hard: .8, body: .5, x: .7, room: .08, lvl: 105 }],
  ['TAMBOURIN', 'SHAKER', { hz: 3000, ring: .32, spot: .3, hard: .75, body: .75, x: .5, room: .12, lvl: 149 }],
  ['SLEIGH BLS', 'SHAKER', { hz: 3000, ring: .5, spot: .35, hard: .5, body: 1, x: .6, room: .2, lvl: 123 }],
];
const byName = Object.fromEntries(REAL_LIST.map((r) => [r[0], r]));
/** One of the sounds as a pad: another name, more or less level (dB), other units. */
const from = (sound, name = sound, db = 0, units = {}) => {
  const [, m, u, choke] = byName[sound];
  return real(name, m, { ...u, lvl: u.lvl * 10 ** (db / 40), ...units }, choke ?? 0);
};
const SHORT = { 'STUDIO KIK': 'KICK', 'JAZZ KICK': 'KICK', 'ROCK KICK': 'KICK', 'FUNK KICK': 'KICK', 'DEAD KICK': 'KICK', 'BREAK KICK': 'KICK', 'DNB KICK R': 'KICK', 'FELT KICK': 'KICK', 'BIG KICK': 'KICK', 'STUDIO SNR': 'SNARE', 'JAZZ SNARE': 'SNARE', 'FUNK SNARE': 'SNARE', 'FAT SNARE': 'SNARE',
  PICCOLO: 'SNARE', 'BREAK SNR': 'SNARE', 'DNB SNAR R': 'SNARE', RIMSHOT: 'SNR RS', 'SNARE OFF': 'SNR OF', 'SIDE STICK': 'RIM', 'FLOOR TOM': 'TOM L', 'LOW TOM': 'TOM L', 'MID TOM': 'TOM M', 'HIGH TOM': 'TOM H', 'CONCERT TM': 'TOM', 'CLOSED HAT': 'CL HH', 'TIP HAT': 'CL HH', 'LOOSE HAT': 'HH LSE', 'PEDAL HAT': 'HH PED',
  'OPEN HAT': 'OP HH', 'RIDE BELL': 'RIDE B', SIZZLE: 'RIDE S', 'DARK CRASH': 'CRASH', 'MALLET SWL': 'SWELL', CLAPS: 'CLAP', 'ONE CLAP': 'CLAP', 'CROWD CLAP': 'CLAP', 'CONGA OPEN': 'CONGA', 'CONGA SLAP': 'CNG SL', 'CONGA MUTE': 'CNG M', TUMBA: 'CNG LO', 'BONGO HIGH': 'BONGO', 'BONGO LOW': 'BONG L', 'DJEMBE LOW': 'DJEM L',
  'DJEMBE SLP': 'DJEM S', 'FRAME DRUM': 'FRAME', 'TIMBALE HI': 'TIMBAL', 'TIMBALE LO': 'TIMB L', CLAVES: 'CLAVE', 'BLOCK HIGH': 'WOODBL', 'BLOCK LOW': 'WOODB2', 'LOG DRUM': 'LOG', COWBELL: 'COWBL', 'AGOGO HIGH': 'AGOGO', 'AGOGO LOW': 'AGO LO', 'HAND BELL': 'BELL', TRIANGLE: 'TRIANG', MARACAS: 'MARACA', 'EGG SHAKER': 'SHAKER', TAMBOURIN: 'TAMB', 'SLEIGH BLS': 'SLEIGH' };
export const realPad = (sound) => ({ ...from(sound), name: SHORT[sound] ?? sound.slice(0, 6), label: sound });

/** A kit always lies the same way on the pads, so one can be swapped for another under a finished pattern. */
const PLACES = ['KICK', 'KIK 2', 'SNARE', 'RIM', 'CLAP', 'CL HH', 'OP HH', 'RIDE', 'TOM L', 'TOM M', 'TOM H', 'CRASH', 'TAMB', 'COWBL', 'GHOST', 'SHAKE'];
const kit = (name, tag, list) => () => ({ type: 'kit', name, tag, p: { cutoff: 255, reso: 0 }, pads: list.map((s, i) => { const [sound, nm, db, units] = Array.isArray(s) ? s : [s]; return from(sound, nm ?? PLACES[i], db ?? 0, units); }) });
// where things stand, seen from the audience
const L = { pan: -0.35 }, R = { pan: 0.3 }, HH = { pan: 0.18 }, RD = { pan: -0.28 };
export const REAL_KITS = [
  kit('STUDIO', 'STUD', ['STUDIO KIK', 'DEAD KICK', 'STUDIO SNR', 'SIDE STICK', 'CLAPS', ['CLOSED HAT', , 0, HH], ['OPEN HAT', , 0, HH], ['RIDE', , 0, RD],
    ['FLOOR TOM', , 0, L], ['LOW TOM', , 0, { pan: -0.1 }], ['HIGH TOM', , 0, R], ['CRASH', , 0, R], 'TAMBOURIN', 'COWBELL', 'GHOST', 'EGG SHAKER']),
  kit('JAZZ', 'JAZZ', ['JAZZ KICK', ['FELT KICK', , -2], 'JAZZ SNARE', 'SIDE STICK', ['ONE CLAP', , -1], ['PEDAL HAT', , 0, HH], ['LOOSE HAT', 'OP HH', 0, HH], ['RIDE', , 1.5, RD],
    ['FLOOR TOM', , -1, { ...L, hz: 98, ring: 1.7, body: 0.55 }], ['LOW TOM', , -1, { hz: 134, ring: 1.5, body: 0.6 }], ['HIGH TOM', , -1, { ...R, hz: 214, ring: 1.3 }], ['DARK CRASH', , -1, R],
    ['RIDE BELL', 'RIDE B', 0, RD], ['SIZZLE', 'RIDE S', 0, R], ['GHOST', , 0, { hz: 240, hard: 0.3 }], ['BLOCK HIGH', 'WOODBL']]),
  kit('ROCK', 'ROCK', ['ROCK KICK', 'BIG KICK', ['FAT SNARE', , 0, { hz: 172, x: 0.6, hard: 0.75, room: 0.38 }], 'SIDE STICK', 'CROWD CLAP', ['CLOSED HAT', , 0.5, { ...HH, room: 0.2 }], ['OPEN HAT', , 1, { ...HH, room: 0.2 }], ['RIDE BELL', 'RIDE', 0, RD],
    ['FLOOR TOM', , 1, { ...L, hz: 72, room: 0.42, hard: 0.6 }], ['LOW TOM', , 1, { hz: 98, room: 0.42, hard: 0.6 }], ['HIGH TOM', , 0, { ...R, hz: 158, room: 0.42, hard: 0.6 }], ['CRASH', , 1, R], 'TAMBOURIN', ['COWBELL', , 0, { hz: 480 }], 'GHOST', ['CRASH', 'CRASH2', 0, { ...L, hz: 250, ring: 4.4 }]]),
  kit('FUNK', 'FUNK', ['FUNK KICK', ['STUDIO KIK', , -1], 'FUNK SNARE', 'SIDE STICK', 'CLAPS', ['TIP HAT', , 1, HH], ['OPEN HAT', , 0, { ...HH, ring: 0.9 }], ['RIDE', , 0, RD],
    ['LOW TOM', 'TOM L', 0, L], ['MID TOM', , 0, {}], ['HIGH TOM', , 0, { ...R, hz: 226 }], ['SPLASH', 'CRASH', 0, R], 'TAMBOURIN', 'COWBELL', ['GHOST', , 0, { hz: 262, ring: 0.28 }], ['CONGA OPEN', 'CONGA', 0, L]]),
  // the order of JUNGLE, so breaks written for it play on this one
  kit('BREAKS', 'BRKS', ['BREAK KICK', 'DNB KICK R', 'BREAK SNR', 'SIDE STICK', 'CLAPS', ['CLOSED HAT', , 0.5, { ...HH, hz: 380 }], ['OPEN HAT', , 0, { ...HH, ring: 1 }], ['RIDE', , 0, RD],
    ['FLOOR TOM', , 0, L], ['MID TOM', 'TOM H', 0, R], ['EGG SHAKER', 'SHAKE'], ['CONGA OPEN', 'CONGA', 0, L], ['ONE CLAP', 'SNAP', 0, { hz: 1900 }], ['TIMBALE HI', 'TIMBAL', 0, R], ['MALLET SWL', 'SWELL'], ['CRASH', 'CRASH', 0, R]]),
  kit('DNB LIVE', 'DNBL', ['DNB KICK R', 'BREAK KICK', 'DNB SNAR R', ['GHOST', 'GHOST', 0, { hz: 225, hard: 0.6 }], 'SIDE STICK', ['TIP HAT', 'CL HH', 1, HH], ['OPEN HAT', 'OP HH', 0, { ...HH, ring: 0.8 }], ['RIDE', 'RIDE', 0, RD],
    ['CLAPS', 'CLAP'], ['EGG SHAKER', 'SHAKER'], ['HIGH TOM', 'TOM', 0, R], ['CRASH', 'CRASH', 0, R], ['PICCOLO', 'SNR 2'], ['FLOOR TOM', 'TOM L', 0, L], ['SPLASH', 'SPLASH', 0, L], ['SCRAP', 'SCRAP', -3]]),
  kit('DUB', 'DUB', [['DEAD KICK', , 1.5, { hz: 50, hard: 0.3, x: 0.2 }], 'FELT KICK', ['FAT SNARE', , 0, { ring: 0.35 }], ['SIDE STICK', , 3, { room: 0.35 }], 'CLAPS', ['CLOSED HAT', , 0, HH], ['LOOSE HAT', 'OP HH', 0, HH], ['RIDE', , 0, RD],
    ['TIMBALE LO', 'TIMB L', 0, { ...L, room: 0.35 }], ['TIMBALE HI', 'TIMBAL', 0, { room: 0.35 }], ['HIGH TOM', , 0, R], ['DARK CRASH', , 0, R], 'TAMBOURIN', ['BLOCK LOW', 'WOODBL'], ['FRAME DRUM', 'FRAME'], ['CABASA', 'SHAKE']]),
  kit('DUSTY', 'DUST', [['BREAK KICK', , 0, { hz: 54, hard: 0.35, cut: 2600, drive: 0.16 }], ['FELT KICK', , 0, { drive: 0.2 }], ['BREAK SNR', , 0, { hz: 176, ring: 0.36, cut: 5200, drive: 0.2 }], ['SIDE STICK', , 0, { cut: 4200 }], ['ONE CLAP', , 1, { cut: 5200 }], ['CLOSED HAT', , 1.5, { ...HH, hz: 260, hard: 0.45, cut: 7500 }], ['LOOSE HAT', 'OP HH', 0.5, { ...HH, cut: 7000 }], ['RIDE', , 0, { ...RD, hard: 0.5, cut: 6500 }],
    ['FLOOR TOM', , 0, { ...L, cut: 2600 }], ['MID TOM', , 0, { cut: 3000 }], ['HIGH TOM', , 0, { ...R, cut: 3200 }], ['DARK CRASH', , 0, R], ['TAMBOURIN', , 0, { cut: 8000 }], ['BLOCK LOW', 'WOODBL'], ['GHOST', , 0, { hz: 176, cut: 4200 }], ['MARACAS', 'SHAKE', 0, { cut: 8000 }]]),
  kit('SOFT', 'SOFT', ['FELT KICK', 'JAZZ KICK', ['SNARE OFF', , 0, { x: 0.18, hard: 0.35 }], ['SIDE STICK', , 0, { hard: 0.4 }], ['ONE CLAP', , 0, { hard: 0.25 }], ['PEDAL HAT', , 0, HH], ['LOOSE HAT', 'OP HH', 0, { ...HH, hard: 0.2 }], ['RIDE', , 0, { ...RD, hard: 0.35 }],
    ['CONCERT TM', 'TOM L', 0, { ...L, hz: 78 }], ['CONCERT TM', 'TOM M', 0, { hz: 112 }], ['CONCERT TM', 'TOM H', 0, { ...R, hz: 150 }], ['MALLET SWL', 'CRASH', 0, R], ['SLEIGH BLS', 'TAMB'], ['HAND BELL', 'BELL'], ['GHOST', , 0, { hard: 0.2 }], ['MARACAS', 'SHAKE']]),
  // the order of PERC KIT
  kit('HANDS', 'HAND', [['BONGO HIGH', 'BONGO', 0, { pan: 0.25 }], ['BONGO LOW', 'BONG L', 0, { pan: 0.15 }], ['CONGA OPEN', 'CONGA', 0, { pan: -0.15 }], ['TUMBA', 'CNG LO', 0, { pan: -0.3 }], ['TIMBALE HI', 'TIMBAL', 0, R], ['TIMBALE LO', 'TIMB L', 0, R], ['AGOGO HIGH', 'AGOGO', 0, L], ['AGOGO LOW', 'AGO LO', 0, L],
    ['COWBELL', 'COWBL', 0, R], ['BLOCK HIGH', 'WOODBL', 0, L], ['CLAVES', 'CLAVE'], ['TRIANGLE', 'TRIANG', 0, R], ['TAMBOURIN', 'TAMB', 0, R], ['CABASA', 'SHAKER', 0, L], ['MARACAS', 'MARACA', 0, R], ['SURDO', 'SURDO']]),
  kit('DJEMBE', 'DJEM', [['DJEMBE LOW', 'KICK'], ['SURDO', 'KIK 2'], ['DJEMBE SLP', 'SNARE'], ['CLAVES', 'CLAVE'], ['CLAPS', 'CLAP'], ['CABASA', 'CL HH'], ['TAMBOURIN', 'OP HH'], ['CONGA MUTE', 'CNG M', 0, L], ['CONGA SLAP', 'CNG SL', 0, L], ['CONGA OPEN', 'CONGA', 0, L], ['TUMBA', 'CNG LO', 0, R],
    ['FRAME DRUM', 'TOM L'], ['LOG DRUM', 'TOM M', 0, R], ['LOG DRUM', 'TOM H', 0, { ...L, hz: 330 }], ['AGOGO HIGH', 'AGOGO', 0, R], ['AGOGO LOW', 'AGO LO', 0, R]]),
  // instruments nobody could build: the same physics with numbers from elsewhere
  kit('IMPOSSIBLE', 'IMPO', [['BIG KICK', 'KICK', 0, { hz: 34, ring: 1.6, bend: 1, body: 0 }], ['SURDO', 'KIK 2', 0, { hz: 44, bend: 0.9, ring: 2.4 }], ['PICCOLO', 'SNARE', 0, { hz: 420, ring: 0.9, bend: 0.9 }], ['LOG DRUM', 'RIM', 0, { hz: 130, body: 0.5, x: 0.3 }], ['CROWD CLAP', 'CLAP', 0, { hz: 2400, body: 1 }], ['CLOSED HAT', , 0, { ...HH, hz: 900 }], ['OPEN HAT', , 0, { ...HH, hz: 90, ring: 2.8, body: 0.9 }], ['MALLET SWL', 'RIDE', 0, RD],
    ['CONCERT TM', 'TOM L', 0, { ...L, hz: 46, ring: 4, bend: 1 }], ['CONCERT TM', 'TOM M', 0, { hz: 92, ring: 3.4, bend: 1 }], ['CONCERT TM', 'TOM H', 0, { ...R, hz: 231, ring: 3, bend: 1 }], ['DARK CRASH', , 0, { ...R, hz: 90, ring: 8, x: 1 }], ['SLEIGH BLS', 'TAMB', 0, { hz: 1400, ring: 1.2 }], ['SCRAP', 'COWBL', 0, { hz: 96, ring: 2.6 }], ['HAND BELL', 'BELL', 0, { hz: 210, ring: 6, x: 0.4 }], ['EGG SHAKER', 'SHAKE', 0, { hz: 900, ring: 0.6 }]]),
];

/* what a model starts with when it is chosen on a pad */
const START = { KICK: 'STUDIO KIK', SNARE: 'STUDIO SNR', TOM: 'LOW TOM', HAT: 'CLOSED HAT', CYMBAL: 'RIDE', CLAP: 'CLAPS', SKIN: 'CONGA OPEN', WOOD: 'BLOCK HIGH', METAL: 'COWBELL', SHAKER: 'EGG SHAKER' };
export const realStart = (model) => { const m = DRUM_MODELS[model]?.replace('REAL ', ''); return START[m] ? from(START[m]).p : null; };

/* ---------- an electric pad as a real drum ---------- */
// by its name first (a kit's CONGA is made of an electric PERC), then by its model
const NAMED = [
  [/^(CL HH|HAT|CH$|HH)/, 'CLOSED HAT'], [/^(OP HH|OH$)/, 'OPEN HAT'], [/RIDE/, 'RIDE'], [/^(CRASH|CYMB)/, 'CRASH'], [/^(SHAKE|CABASA)/, 'EGG SHAKER'], [/^MARACA/, 'MARACAS'], [/^TAMB/, 'TAMBOURIN'], [/^(COWBL|COWBELL)/, 'COWBELL'],
  [/^AGO/, 'AGOGO HIGH'], [/^TRIANG/, 'TRIANGLE'], [/^(CLAVE)/, 'CLAVES'], [/^(WOODBL|BLOCK)/, 'BLOCK HIGH'], [/^(RIM|STICK)/, 'SIDE STICK'], [/^(CONGA|CNG|LO CNG)/, 'CONGA OPEN'], [/^BONG/, 'BONGO HIGH'], [/^TIMB/, 'TIMBALE HI'],
  [/^SURDO/, 'SURDO'], [/^SNAP/, 'ONE CLAP'], [/^GHOST/, 'GHOST'], [/^BELL/, 'HAND BELL'],
];
const BY_MODEL = ['STUDIO KIK', 'STUDIO SNR', 'CLOSED HAT', 'CLAPS', 'LOW TOM', 'BLOCK HIGH', 'HAND BELL', 'EGG SHAKER'];
/** The same place in the kit as a simulated drum: its name, pitch, length, level, pan, way out and choke stay. */
export function toReal(pad) {
  if (pad.model >= DRUM_SAMPLE) return pad;
  const named = NAMED.find(([re]) => re.test(String(pad.name).trim()))?.[1], sound = named ?? BY_MODEL[pad.model] ?? 'STUDIO KIK', q = from(sound), was = pad.p;
  // a pitch means the same on both where the pad had one; noises keep the drum's own
  const pitched = ['KICK', 'SNARE', 'TOM', 'PERC'].includes(DRUM_MODELS[pad.model]) && !/HAT|RIDE|CRASH|SHAKER|MARAC|TAMB|TRIANG|SIDE|CLAP/.test(sound);
  if (pitched) q.p.tune = Math.max(DRUM_MODELS[pad.model] === 'KICK' ? 14 : 30, was.tune);
  if (/OPEN HAT|RIDE|CRASH|TOM|CONGA|BONGO|TIMB|SURDO|KIK|SNR/.test(sound)) q.p.decay = b8(q.p.decay + Math.max(-40, Math.min(40, (was.decay - (/KIK/.test(sound) ? 176 : /SNR/.test(sound) ? 136 : /RIDE|CRASH/.test(sound) ? 232 : /OPEN/.test(sound) ? 168 : 150)) * 0.6)));
  return { ...pad, model: q.model, p: { ...q.p, level: b8(q.p.level * Math.max(0.5, Math.min(1.2, was.level / 200))), pan: was.pan ?? 128, accent: was.accent || q.p.accent } };
}
export const DRUM_IS_REAL = (pad) => pad.model >= DRUM_REAL;
