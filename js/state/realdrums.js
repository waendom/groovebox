// Ready-made simulated drums (js/audio/drum): sounds, kits, what a model starts with, and how a pad of the old electric
// models is turned into one. Every sound stands on a make (js/audio/drum/makes.js), a drum or a machine's voice as
// measured on recordings; what is written here is only what it is asked to do differently. Units as on a drum: hz the
// strongest low tone, ring seconds until it has died away (60 dB), the rest 0 to 1. In the middle hard, body and x (the model's own
// knob: CLICK, STICK ...) leave the make as it was measured; so do WIRES at 0.6 and a hi-hat's or a cymbal's body at 0.
import { DRUM_PARAMS, DRUM_MODELS, DRUM_REAL, DRUM_SAMPLE, defaults, drumRing } from './schema.js';
import { makeNames, makeInfo } from '../audio/drum/makes.js';

const b8 = (x) => Math.max(0, Math.min(255, Math.round(x))), lg2 = Math.log2;
/** Bytes of a simulated drum from musical units. */
export function rv(model, { make = 0, hz = 200, ring = 0.5, spot = 0.3, hard = 0.5, body = 0.5, x = 0.5, room = 0, bend = 0, drive = 0, cut = 0, res = 0, atk = 0, pan = 0, lvl = 200, acc = 0.35, alive = 0.1 }) {
  return {
    make, tune: b8(32 * lg2(hz / 30)), decay: b8(32 * lg2((ring * 1000) / drumRing(model, 0) / 1000)), spot: b8(spot * 255), tone: b8(hard * 255), body: b8(body * 255), noise: b8(x * 255), room: b8(room * 255),
    pitch: b8(bend * 255), drive: b8(drive * 255), cutoff: cut ? b8(25.5 * lg2(cut / 20)) : 255, reso: b8(res * 255), envmod: 0, attack: atk ? b8(22 * lg2(atk / 0.5)) : 0, pan: b8(128 + pan * 127), level: b8(lvl), accent: b8(acc * 255), wander: b8(alive * 255),
  };
}
const M = (m) => DRUM_MODELS.indexOf(`REAL ${m}`);
/** The place of a make in its list by name. */
export const makeAt = (m, name) => makeNames(M(m) - DRUM_REAL).indexOf(name);
const SELF = { SNARE: { x: 0.6 }, HAT: { x: 0, body: 0 }, CYMBAL: { body: 0 }, CLAP: { x: 0, body: 0.5 } };
/** A make as it was measured, in units; by: times its own pitch and ring. */
const measured = (m, make) => { const { hz, ring, spot, bend, mach } = makeInfo(M(m) - DRUM_REAL, makeAt(m, make)); return { make: Math.max(0, makeAt(m, make)), hz, ring, spot, bend, ...SELF[m], ...(mach ? { alive: 0, acc: 0.3 } : {}) }; };
const units = (m, make, { up = 1, long = 1, ...u }) => { const q = { ...measured(m, make), ...u }; return { ...q, hz: q.hz * up, ring: q.ring * long }; };
const real = (name, m, make, u, choke = 0) => ({ name, model: M(m), route: 0, choke, p: { ...defaults(DRUM_PARAMS), ...rv(M(m), units(m, make, u)) } });
/** Is a pad one of a drum machine's voices (or of the old electric models)? */
export const isMachine = (pad) => pad.model < DRUM_SAMPLE || (pad.model >= DRUM_REAL && !!makeInfo(pad.model - DRUM_REAL, pad.p?.make ?? 0).mach);

/* [name, model, make, what is asked of it, choke group]. up and long: times the make's own pitch and ring */
export const REAL_LIST = [
  // ---- kicks
  ['STUDIO KIK', 'KICK', 'STUDIO', {}], ['ROCK KICK', 'KICK', 'ROCK 22', {}], ['BIG KICK', 'KICK', 'BIG 24', {}], ['OPEN KICK', 'KICK', 'OPEN 24', {}], ['JAZZ KICK', 'KICK', 'JAZZ', {}], ['FUNK KICK', 'KICK', 'FUNK 20', {}], ['DUSTY KICK', 'KICK', 'DUSTY', {}], ['BOOM KICK', 'KICK', 'BOOM', {}], ['GRAN CASSA', 'KICK', 'CONCERT', {}],
  ['MIX KICK', 'KICK', 'STUDIO', { hard: .6, x: .62, body: .42, room: .04, lvl: 188 }], ['TIGHT KICK', 'KICK', 'STUDIO', { up: 1.12, long: .62, x: .62, hard: .6, lvl: 203 }], ['METAL KICK', 'KICK', 'ROCK 22', { hard: .76, x: .76, long: .8, lvl: 186 }], ['BREAK KICK', 'KICK', 'DUSTY', { up: 1.08, hard: .58, x: .58, room: .12, lvl: 194 }],
  ['DNB KICK', 'KICK', 'ROCK 22', { up: 1.16, long: .7, hard: .68, x: .7, lvl: 188 }], ['FELT KICK', 'KICK', 'JAZZ', { hard: .14, x: .12, cut: 2400, lvl: 226 }], ['DUB KICK', 'KICK', 'OPEN 24', { up: .9, hard: .26, x: .2, cut: 3200, lvl: 247 }],
  // ---- snares
  ['STUDIO SNR', 'SNARE', 'STUDIO', {}], ['MAPLE SNR', 'SNARE', 'MAPLE', {}], ['MUTED SNR', 'SNARE', 'MUTED', {}], ['ALU SNARE', 'SNARE', 'ALU', {}], ['SLIM SNARE', 'SNARE', 'SLIM', {}], ['BIRCH SNR', 'SNARE', 'BIRCH', {}], ['OLD SNARE', 'SNARE', 'OLD', {}], ['THUMP SNR', 'SNARE', 'THUMP', {}], ['STEEL SNR', 'SNARE', 'STEEL12', {}], ['POPCORN', 'SNARE', 'POPCORN', {}],
  ['BIG SNARE', 'SNARE', 'BIG 14', {}], ['DUSTY SNR', 'SNARE', 'DUSTY', {}], ['JAZZ SNARE', 'SNARE', 'JAZZ', {}], ['RIMSHOT', 'SNARE', 'ALU RIM', {}], ['RIMSHOT 13', 'SNARE', 'RIM 13', {}], ['JAZZ RIM', 'SNARE', 'JAZZRIM', {}],
  ['FUNK SNARE', 'SNARE', 'SLIM', { up: 1.14, hard: .62, x: .66, lvl: 187 }], ['ROCK SNARE', 'SNARE', 'ALU RIM', { room: .3, x: .62, lvl: 215 }], ['BREAK SNR', 'SNARE', 'DUSTY', { up: 1.12, hard: .62, room: .2, lvl: 193 }], ['DNB SNAR R', 'SNARE', 'STEEL12', { up: .98, hard: .72, x: .68, room: .12, lvl: 185 }], ['SNARE OFF', 'SNARE', 'MAPLE', { x: 0, lvl: 196 }], ['GHOST', 'SNARE', 'STUDIO', { spot: .5, hard: .4, lvl: 128 }],
  // ---- toms
  ['HIGH TOM', 'TOM', 'STUD HI', {}], ['MID TOM', 'TOM', 'STUD MI', {}], ['FLOOR TOM', 'TOM', 'STUD LO', {}], ['ROCK TOM 1', 'TOM', 'ROCK 1', {}], ['ROCK TOM 2', 'TOM', 'ROCK 2', {}], ['ROCK TOM 3', 'TOM', 'ROCK 3', {}], ['ROCK TOM 4', 'TOM', 'ROCK 4', {}], ['JAZZ TOM H', 'TOM', 'JAZZ HI', {}], ['JAZZ TOM L', 'TOM', 'JAZZ LO', {}],
  ['BIG TOM 14', 'TOM', 'BIG 14', {}], ['BIG TOM 18', 'TOM', 'BIG 18', {}], ['BIG TOM 22', 'TOM', 'BIG 22', {}], ['DUST TOM H', 'TOM', 'DUST HI', {}], ['DUST TOM M', 'TOM', 'DUST MI', {}], ['DUST TOM L', 'TOM', 'DUST LO', {}], ['SOFT TOM', 'TOM', 'JAZZ LO', { hard: .1, x: .1, lvl: 223 }],
  // ---- hi-hats
  ['CLOSED HAT', 'HAT', 'STUDIO', { x: .08 }, 1], ['TIP HAT', 'HAT', 'STUDIO', { x: 0 }, 1], ['SEMI HAT', 'HAT', 'STUDIO', { x: .5 }, 1], ['OPEN HAT', 'HAT', 'STUDIO', { x: 1 }, 1], ['PEDAL HAT', 'HAT', 'PEDAL', {}, 1],
  ['BIG CL HAT', 'HAT', 'BIG 14', { x: .06 }, 1], ['BIG LOOSE', 'HAT', 'BIG 14', { x: .45 }, 1], ['BIG OP HAT', 'HAT', 'BIG 14', { x: 1 }, 1], ['JAZZ CL HH', 'HAT', 'JAZZ', { x: 0 }, 1], ['JAZZ HALF', 'HAT', 'JAZZ', { x: .4 }, 1], ['JAZZ OP HH', 'HAT', 'JAZZ', { x: 1 }, 1], ['DUST CL HH', 'HAT', 'DUSTY', { x: .06 }, 1], ['DUST HALF', 'HAT', 'DUSTY', { x: .5 }, 1], ['DUST OP HH', 'HAT', 'DUSTY', { x: 1 }, 1],
  // ---- cymbals
  ['RIDE', 'CYMBAL', 'RIDE', { lvl: 210 }], ['RIDE BELL', 'CYMBAL', 'RIDE', { spot: 0 }], ['RIDE EDGE', 'CYMBAL', 'RIDE', { spot: 1 }], ['RIDE 22', 'CYMBAL', 'RIDE 22', { lvl: 210 }], ['BELL 22', 'CYMBAL', 'RIDE 22', { spot: 0 }], ['JAZZ RIDE', 'CYMBAL', 'JAZZ', { lvl: 209 }], ['JAZZ BELL', 'CYMBAL', 'JAZZ', { spot: 0 }], ['FLAT RIDE', 'CYMBAL', 'FLAT', { lvl: 205 }], ['SIZZLE', 'CYMBAL', 'SIZZLE', {}],
  ['CRASH', 'CYMBAL', 'CRASH L', {}], ['CRASH 2', 'CYMBAL', 'CRASH R', {}], ['BIG CRASH', 'CYMBAL', 'CRASH17', {}], ['JAZZ CRASH', 'CYMBAL', 'JAZZ CR', {}], ['SIZZLE CR', 'CYMBAL', 'SIZZLE', { spot: 1, lvl: 193 }], ['CHINA', 'CYMBAL', 'CHINA', {}], ['SPLASH', 'CYMBAL', 'CRASH R', { up: 1.5, long: .3, lvl: 211 }], ['MALLET CYM', 'CYMBAL', 'MALLET', { lvl: 164 }], ['SWELL', 'CYMBAL', 'MALLET', { atk: 260, x: .62, lvl: 161 }],
  // ---- hands
  ['ONE CLAP', 'CLAP', 'SOLO', {}], ['CLAPS', 'CLAP', 'SOLO', { x: .5, body: .4, room: .2, lvl: 181 }], ['GROUP CLAP', 'CLAP', 'GROUP', {}], ['CROWD CLAP', 'CLAP', 'SOLO', { x: 1, body: .9, room: .5, lvl: 172 }],
  ['CONGA OPEN', 'SKIN', 'CONGA', {}], ['CONGA MUTE', 'SKIN', 'CNG MUT', {}], ['QUINTO', 'SKIN', 'QUINTO', {}], ['TUMBA', 'SKIN', 'TUMBA', {}], ['CONGA SLAP', 'SKIN', 'QUINTO', { x: .9, hard: .85, long: .5, lvl: 207 }], ['BONGO HIGH', 'SKIN', 'BONGO H', {}], ['BONGO LOW', 'SKIN', 'BONGO L', {}], ['BONGO MUTE', 'SKIN', 'BNG MUT', {}],
  ['DJEMBE', 'SKIN', 'DJEMBE', {}], ['DJEMBE LOW', 'SKIN', 'DJEMBE', { spot: .15, hard: .3, x: .3, body: .3, lvl: 255 }], ['DJEMBE SLP', 'SKIN', 'DJEMBE', { spot: .9, hard: .85, x: .85, long: .6, lvl: 151 }], ['DARBUKA', 'SKIN', 'DARBUKA', {}], ['DARBUKA RM', 'SKIN', 'DRB RIM', {}], ['CAJON', 'SKIN', 'CAJON', {}], ['CAJON SLAP', 'SKIN', 'CAJ SLP', {}], ['FRAME DRUM', 'SKIN', 'FRAME', {}],
  // ---- wood and metal
  ['SIDE STICK', 'WOOD', 'SIDE ST', {}], ['CLAVES', 'WOOD', 'CLAVES', {}], ['BLOCK', 'WOOD', 'BLOCK', {}], ['BLOCK 2', 'WOOD', 'BLOCK 2', {}], ['LOG DRUM', 'WOOD', 'LOG LOW', {}], ['MARIMBA', 'WOOD', 'MARIMBA', {}],
  ['COWBELL', 'METAL', 'COWBELL', {}], ['COWBELL 2', 'METAL', 'COWBL 2', {}], ['AGOGO HIGH', 'METAL', 'AGOGO H', {}], ['AGOGO LOW', 'METAL', 'AGOGO L', {}], ['TRIANGLE', 'METAL', 'TRIANGL', {}], ['TRI MUTE', 'METAL', 'TRI MUT', {}], ['ANVIL', 'METAL', 'ANVIL', {}], ['BRAKE DRUM', 'METAL', 'BRAKE', {}], ['HAND BELL', 'METAL', 'HAND BL', {}],
  // ---- shaken
  ['SHAKER', 'SHAKER', 'SHAKER', {}], ['EGG SHAKER', 'SHAKER', 'EGG', {}], ['BIG SHAKER', 'SHAKER', 'BIG SHK', {}], ['CABASA', 'SHAKER', 'CABASA', {}], ['TAMBOURIN', 'SHAKER', 'TAMB', {}], ['TAMB SHAKE', 'SHAKER', 'TAMBSHK', {}], ['SLEIGH BLS', 'SHAKER', 'SLEIGH', {}],
  // ---- drum machines
  ['808 KICK', 'KICK', '808', {}], ['808 KIK SH', 'KICK', '808', { long: .3, up: 1.08, lvl: 243 }], ['808 LONG', 'KICK', '808', { ring: 3.6, up: .94, drive: .06, lvl: 152 }], ['TRAP 808', 'KICK', '808', { ring: 3.2, up: .92, drive: .3, x: .62, lvl: 147 }], ['SUB', 'KICK', '808', { ring: 2.6, up: .84, x: 0, hard: .2, cut: 900, lvl: 169 }],
  ['909 KICK', 'KICK', '909', {}], ['909 KIK HD', 'KICK', '909 HRD', { drive: .16, x: .6, lvl: 183 }], ['HOUSE KICK', 'KICK', '909', { long: .7, x: .56, drive: .08, lvl: 187 }], ['TECHNO KIK', 'KICK', '909', { long: .8, up: .96, drive: .42, x: .6, lvl: 166 }], ['RUMBLE', 'KICK', '909', { long: 1.6, up: .92, drive: .5, cut: 420, res: .25, lvl: 111 }],
  ['707 KICK', 'KICK', '707', {}], ['606 KICK', 'KICK', '606', {}], ['CR-78 KICK', 'KICK', 'CR-78', {}], ['LINN KICK', 'KICK', 'LINN', {}], ['DMX KICK', 'KICK', 'DMX', {}], ['SIMMONS KK', 'KICK', 'SIMMONS', {}], ['DR-110 KIK', 'KICK', 'DR-110', {}], ['SP-12 KICK', 'KICK', 'SP-12', {}], ['ZAP', 'KICK', '909 HRD', { hz: 300, ring: .16, bend: .9, x: .2, lvl: 158 }], ['SUB DROP', 'KICK', 'SIMMONS', { hz: 32, ring: 2.4, bend: .8, x: 0, cut: 1600, lvl: 149 }],
  ['808 SNARE', 'SNARE', '808', {}], ['909 SNARE', 'SNARE', '909', {}], ['707 SNARE', 'SNARE', '707', {}], ['606 SNARE', 'SNARE', '606', {}], ['CR-78 SNR', 'SNARE', 'CR-78', {}], ['LINN SNARE', 'SNARE', 'LINN', {}], ['LM-1 SNARE', 'SNARE', 'LM-1', {}], ['DMX SNARE', 'SNARE', 'DMX', {}], ['SP-12 SNR', 'SNARE', 'SP-12', {}], ['SIMMONS SN', 'SNARE', 'SIMMONS', {}], ['DR-110 SNR', 'SNARE', 'DR-110', {}],
  ['GATED SNR', 'SNARE', 'LINN', { room: .85, x: .7, hard: .6, lvl: 191 }], ['DNB SNARE', 'SNARE', '909', { up: 1.08, x: .7, drive: .22, hard: .6, lvl: 128 }],
  ['808 TOM L', 'TOM', '808', { hz: 90, lvl: 209 }], ['808 TOM M', 'TOM', '808', {}], ['808 TOM H', 'TOM', '808', { hz: 185, lvl: 196 }], ['909 TOM L', 'TOM', '909', { up: .7, lvl: 206 }], ['909 TOM M', 'TOM', '909', {}], ['909 TOM H', 'TOM', '909', { up: 1.38, lvl: 191 }], ['707 TOM', 'TOM', '707', {}], ['606 TOM', 'TOM', '606', {}], ['LINN TOM', 'TOM', 'LINN', {}], ['DMX TOM', 'TOM', 'DMX', {}], ['SIMMONS TM', 'TOM', 'SIMMONS', {}], ['TIMBALE', 'TOM', 'TIMBALE', {}],
  ['808 CL HH', 'HAT', '808', { x: 0 }, 1], ['808 OP HH', 'HAT', '808', { x: 1 }, 1], ['606 CL HH', 'HAT', '606', { x: 0 }, 1], ['606 OP HH', 'HAT', '606', { x: 1 }, 1], ['909 CL HH', 'HAT', '909', { x: 0 }, 1], ['909 OP HH', 'HAT', '909', { x: 1 }, 1], ['707 CL HH', 'HAT', '707', { x: 0 }, 1], ['707 OP HH', 'HAT', '707', { x: 1 }, 1], ['CR78 CL HH', 'HAT', 'CR-78', { x: 0 }, 1], ['CR78 OP HH', 'HAT', 'CR-78', { x: 1 }, 1],
  ['LINN CL HH', 'HAT', 'LINN', { x: 0 }, 1], ['LINN OP HH', 'HAT', 'LINN', { x: 1 }, 1], ['DMX CL HH', 'HAT', 'DMX', { x: 0 }, 1], ['DMX OP HH', 'HAT', 'DMX', { x: 1 }, 1], ['DR110 CLHH', 'HAT', 'DR-110', { x: 0 }, 1], ['DR110 OPHH', 'HAT', 'DR-110', { x: 1 }, 1],
  ['808 CYMBAL', 'CYMBAL', '808', {}], ['606 CYMBAL', 'CYMBAL', '606', {}], ['909 CRASH', 'CYMBAL', '909 CR', {}], ['909 RIDE', 'CYMBAL', '909 RD', {}], ['707 CRASH', 'CYMBAL', '707 CR', {}], ['LINN CRASH', 'CYMBAL', 'LINN CR', {}], ['LINN RIDE', 'CYMBAL', 'LINN RD', {}], ['SWEEP', 'CYMBAL', '909 CR', { atk: 420, long: .8, lvl: 229 }],
  ['808 CLAP', 'CLAP', '808', {}], ['909 CLAP', 'CLAP', '909', {}], ['707 CLAP', 'CLAP', '707', {}], ['LINN CLAP', 'CLAP', 'LINN', {}], ['DR110 CLAP', 'CLAP', 'DR-110', {}], ['TRAP CLAP', 'CLAP', '808', { up: 1.12, hard: .62, room: .22, lvl: 199 }], ['SNAP', 'CLAP', 'SOLO', { up: 1.5, long: .6, hard: .7, acc: .3, lvl: 144 }],
  ['808 CONGA', 'SKIN', '808', {}], ['LINN CONGA', 'SKIN', 'LINN', {}], ['CR78 CONGA', 'SKIN', 'CR-78', {}], ['727 BONGO', 'SKIN', '727 BNG', {}], ['727 TIMBAL', 'SKIN', '727 TMB', {}],
  ['808 RIM', 'WOOD', '808 RIM', {}], ['808 CLAVE', 'WOOD', '808 CLV', {}], ['909 RIM', 'WOOD', '909 RIM', {}], ['LINN STICK', 'WOOD', 'LINN SS', {}], ['CR78 BLOCK', 'WOOD', 'CR78 WB', {}], ['707 RIM', 'WOOD', '707 RIM', {}],
  ['808 COWBL', 'METAL', '808 CB', {}], ['707 COWBL', 'METAL', '707 CB', {}], ['CR78 COWBL', 'METAL', 'CR78 CB', {}], ['LINN COWBL', 'METAL', 'LINN CB', {}], ['727 AGOGO', 'METAL', '727 AGO', {}], ['BLEEP', 'METAL', 'CR78 CB', { hz: 1900, long: .8, lvl: 170 }],
  ['808 MARACA', 'SHAKER', '808 MA', {}], ['LINN CABSA', 'SHAKER', 'LINN CB', {}], ['LINN TAMB', 'SHAKER', 'LINN TB', {}], ['707 TAMB', 'SHAKER', '707 TB', {}], ['CR78 TAMB', 'SHAKER', 'CR78 TB', {}], ['727 MARACA', 'SHAKER', '727 MA', {}], ['VINYL', 'SHAKER', 'EGG', { ring: 1.2, x: .02, hard: .2, up: .6, lvl: 87 }],
];
const byName = Object.fromEntries(REAL_LIST.map((r) => [r[0], r]));
/** One of the sounds as a pad: another name, more or less level (dB), other units. */
const from = (sound, name = sound, db = 0, more = {}) => {
  const [, m, make, u, choke] = byName[sound], q = { ...u, ...more };
  // (a pitch or ring given in units stands above one given as a factor)
  if (more.hz) delete q.up; if (more.ring) delete q.long; if (more.up && u.hz) { q.hz = u.hz * more.up; delete q.up; } if (more.long && u.ring) { q.ring = u.ring * more.long; delete q.long; }
  return real(name, m, make, { ...q, lvl: (q.lvl ?? 200) * 10 ** (db / 40) }, choke ?? 0);
};
/** Names for a pad: six characters. */
const SHORT = [[/KICK|KIK|CASSA|SIMMONS KK|808 LONG|TRAP 808/, 'KICK'], [/SIDE|RIM$|STICK/, 'RIM'], [/SNR|SNARE|SNAR R|SIMMONS SN/, 'SNARE'], [/FLOOR|TOM L/, 'TOM L'], [/TOM H/, 'TOM H'], [/TOM|TM$/, 'TOM'], [/BELL 22|RIDE BELL|JAZZ BELL/, 'RIDE B'], [/RIDE/, 'RIDE'], [/PEDAL/, 'HH PED'], [/OP HH|OPHH|OPEN HAT|OP HAT/, 'OP HH'], [/HALF|SEMI|LOOSE/, 'HH LSE'], [/HAT|HH/, 'CL HH'], [/CRASH|CYMBAL| CR$/, 'CRASH'], [/MALLET/, 'CYMB'],
  [/CLAP/, 'CLAP'], [/SLAP/, 'SLAP'], [/CONGA/, 'CONGA'], [/BONGO/, 'BONGO'], [/DJEMBE/, 'DJEMBE'], [/DARB/, 'DARBUK'], [/TIMB/, 'TIMBAL'], [/BLOCK/, 'WOODBL'], [/CLAVE/, 'CLAVE'], [/COWB/, 'COWBL'], [/AGOGO/, 'AGOGO'], [/TRI/, 'TRIANG'], [/TAMB/, 'TAMB'], [/MARACA/, 'MARACA'], [/SHAKER|CAB/, 'SHAKER'], [/SLEIGH/, 'SLEIGH'], [/SPLASH/, 'SPLASH']];
export const realPad = (sound) => ({ ...from(sound), name: SHORT.find(([re]) => re.test(sound))?.[1] ?? sound.slice(0, 6), label: sound });

/** A kit always lies the same way on the pads, so one can be swapped for another under a finished pattern. */
const PLACES = ['KICK', 'KIK 2', 'SNARE', 'RIM', 'CLAP', 'CL HH', 'OP HH', 'RIDE', 'TOM L', 'TOM M', 'TOM H', 'CRASH', 'TAMB', 'COWBL', 'GHOST', 'SHAKE'];
const kit = (name, tag, list) => () => ({ type: 'kit', name, tag, p: { cutoff: 255, reso: 0 }, pads: list.map((s, i) => { const [sound, nm, db, u] = Array.isArray(s) ? s : [s]; return from(sound, nm ?? PLACES[i], db ?? 0, u); }) });
// where things stand, seen from the audience
const L = { pan: -0.35 }, l = { pan: -0.12 }, R = { pan: 0.3 }, HH = { pan: 0.18 }, RD = { pan: -0.28 };
export const REAL_KITS = [
  kit('STUDIO', 'STUD', ['MIX KICK', 'STUDIO KIK', 'STUDIO SNR', 'SIDE STICK', 'CLAPS', ['CLOSED HAT', , 0, HH], ['OPEN HAT', , -1, HH], ['RIDE', , 0, RD],
    ['FLOOR TOM', , 0, L], ['MID TOM', , 0, l], ['HIGH TOM', , 0, R], ['CRASH', , 0, R], 'TAMBOURIN', 'COWBELL', 'GHOST', 'SHAKER']),
  kit('ROCK', 'ROCK', ['ROCK KICK', 'METAL KICK', 'ROCK SNARE', 'SIDE STICK', 'CROWD CLAP', ['BIG CL HAT', , 0.5, HH], ['BIG OP HAT', , 0, HH], ['RIDE 22', , 0, RD],
    ['ROCK TOM 4', , 0, L], ['ROCK TOM 3', , 0, l], ['ROCK TOM 1', , 0, R], ['BIG CRASH', , 0, R], 'TAMBOURIN', 'COWBELL', 'GHOST', ['CHINA', 'CHINA', 0, L]]),
  kit('BIG KIT', 'BIG', ['BIG KICK', 'OPEN KICK', 'BIG SNARE', ['RIMSHOT 13', 'RIM', -1], 'GROUP CLAP', ['BIG CL HAT', , 0, HH], ['BIG OP HAT', , 0, HH], ['RIDE 22', , 0, RD],
    ['BIG TOM 22', , 0, L], ['BIG TOM 18', , 0, l], ['BIG TOM 14', , 0, R], ['BIG CRASH', , 0, R], 'TAMB SHAKE', 'BRAKE DRUM', ['BIG LOOSE', 'HH LSE', 0, HH], ['CHINA', 'CHINA', 0, L]]),
  kit('JAZZ', 'JAZZ', ['JAZZ KICK', ['FELT KICK', , -1], 'JAZZ SNARE', 'SIDE STICK', ['ONE CLAP', , -1], ['JAZZ CL HH', , 0, HH], ['JAZZ HALF', 'OP HH', 0, HH], ['JAZZ RIDE', , 1, RD],
    ['JAZZ TOM L', , 0, { ...L, up: 0.8 }], ['JAZZ TOM L', , 0, l], ['JAZZ TOM H', , 0, R], ['JAZZ CRASH', , -1, R], ['JAZZ BELL', 'RIDE B', 0, RD], ['FLAT RIDE', 'FLAT', 0, R], ['JAZZ SNARE', 'GHOST', -16, { hard: 0.36, spot: 0.5 }], ['PEDAL HAT', 'HH PED', 0, HH]]),
  kit('FUNK', 'FUNK', ['FUNK KICK', ['TIGHT KICK', , -0.5], 'FUNK SNARE', 'SIDE STICK', 'CLAPS', ['TIP HAT', , 1, HH], ['SEMI HAT', , 0, HH], ['RIDE BELL', 'RIDE', 0, RD],
    ['MID TOM', 'TOM L', 0, L], ['HIGH TOM', 'TOM M', 0, l], ['HIGH TOM', , 0, { ...R, up: 1.3 }], ['CRASH 2', , 0, R], 'TAMBOURIN', 'COWBELL', ['FUNK SNARE', 'GHOST', -11, { hard: 0.4, spot: 0.5 }], ['CONGA OPEN', 'CONGA', 0, L]]),
  // the order of JUNGLE, so breaks written for it play on this one
  kit('BREAKS', 'BRKS', ['BREAK KICK', 'DUSTY KICK', 'BREAK SNR', 'SIDE STICK', 'CLAPS', ['DUST CL HH', , 0, HH], ['DUST OP HH', , -1, HH], ['JAZZ RIDE', , 0, RD],
    ['DUST TOM L', , 0, L], ['DUST TOM H', 'TOM H', 0, R], ['EGG SHAKER', 'SHAKE'], ['CONGA OPEN', 'CONGA', 0, L], ['SNAP', 'SNAP'], ['TIMBALE', 'TIMBAL', 0, R], ['SWELL', 'SWELL'], ['CRASH', 'CRASH', 0, R]]),
  kit('DNB LIVE', 'DNBL', ['DNB KICK', 'BREAK KICK', 'DNB SNAR R', ['BREAK SNR', 'GHOST', -8, { hard: 0.5 }], 'SIDE STICK', ['TIP HAT', 'CL HH', 1, HH], ['OPEN HAT', 'OP HH', -1, { ...HH, long: 0.6 }], ['RIDE', 'RIDE', 0, RD],
    ['CLAPS', 'CLAP'], ['SHAKER', 'SHAKER'], ['HIGH TOM', 'TOM', 0, R], ['CRASH', 'CRASH', 0, R], ['RIMSHOT', 'SNR 2'], ['FLOOR TOM', 'TOM L', 0, L], ['SPLASH', 'SPLASH', 0, L], ['ANVIL', 'SCRAP', -3]]),
  kit('DUB', 'DUB', ['DUB KICK', 'FELT KICK', ['THUMP SNR', , 0, { room: 0.2 }], ['SIDE STICK', , 2, { room: 0.35 }], 'CLAPS', ['DUST CL HH', , 0, HH], ['DUST HALF', 'OP HH', 0, HH], ['RIDE', , 0, RD],
    ['TIMBALE', 'TIMB L', 0, { ...L, up: 0.8, room: 0.35 }], ['TIMBALE', 'TIMBAL', 0, { room: 0.35 }], ['HIGH TOM', , 0, R], ['JAZZ CRASH', , 0, R], 'TAMBOURIN', ['BLOCK', 'WOODBL'], ['FRAME DRUM', 'FRAME'], ['CABASA', 'SHAKE']]),
  kit('DUSTY', 'DUST', ['DUSTY KICK', 'FELT KICK', 'DUSTY SNR', 'SIDE STICK', ['ONE CLAP', , 1], ['DUST CL HH', , 0, HH], ['DUST OP HH', , 0, HH], ['JAZZ RIDE', , 0, { ...RD, cut: 7000 }],
    ['DUST TOM L', , 0, L], ['DUST TOM M', , 0, l], ['DUST TOM H', , 0, R], ['JAZZ CRASH', , 0, R], ['TAMBOURIN', , 0, { cut: 8000 }], ['BLOCK 2', 'WOODBL'], ['DUSTY SNR', 'GHOST', -8, { hard: 0.36 }], ['BIG SHAKER', 'SHAKE']]),
  kit('SOFT', 'SOFT', ['FELT KICK', 'JAZZ KICK', ['SNARE OFF', , 0, { x: 0.18, hard: 0.35 }], ['SIDE STICK', , 0, { hard: 0.36 }], ['ONE CLAP', , 0, { hard: 0.25 }], ['PEDAL HAT', , 0, HH], ['JAZZ HALF', 'OP HH', 0, { ...HH, hard: 0.2 }], ['FLAT RIDE', , 0, { ...RD, hard: 0.36 }],
    ['SOFT TOM', 'TOM L', 0, { ...L, up: 0.72 }], ['SOFT TOM', 'TOM M', 0, l], ['SOFT TOM', 'TOM H', 0, { ...R, up: 1.34 }], ['MALLET CYM', 'CRASH', 0, R], ['SLEIGH BLS', 'TAMB'], ['HAND BELL', 'BELL'], ['STUDIO SNR', 'GHOST', -8, { hard: 0.2, spot: 0.5 }], ['EGG SHAKER', 'SHAKE']]),
  // the order of PERC KIT
  kit('HANDS', 'HAND', [['BONGO HIGH', 'BONGO', 0, { pan: 0.25 }], ['BONGO LOW', 'BONG L', 0, { pan: 0.15 }], ['CONGA OPEN', 'CONGA', 0, { pan: -0.15 }], ['TUMBA', 'CNG LO', 0, { pan: -0.3 }], ['TIMBALE', 'TIMBAL', 0, R], ['TIMBALE', 'TIMB L', 0, { ...R, up: 0.78 }], ['AGOGO HIGH', 'AGOGO', 0, L], ['AGOGO LOW', 'AGO LO', 0, L],
    ['COWBELL', 'COWBL', 0, R], ['BLOCK', 'WOODBL', 0, L], ['CLAVES', 'CLAVE'], ['TRIANGLE', 'TRIANG', 0, R], ['TAMBOURIN', 'TAMB', 0, R], ['CABASA', 'SHAKER', 0, L], ['SHAKER', 'MARACA', 0, R], ['GRAN CASSA', 'SURDO', 0, { up: 1.15, hard: 0.36 }]]),
  kit('DJEMBE', 'DJEM', [['DJEMBE LOW', 'KICK'], ['CAJON', 'KIK 2'], ['DJEMBE SLP', 'SNARE'], ['CLAVES', 'CLAVE'], ['CLAPS', 'CLAP'], ['CABASA', 'CL HH'], ['TAMB SHAKE', 'OP HH'], ['CONGA MUTE', 'CNG M', 0, L], ['CONGA SLAP', 'CNG SL', 0, L], ['CONGA OPEN', 'CONGA', 0, L], ['TUMBA', 'CNG LO', 0, R],
    ['FRAME DRUM', 'TOM L'], ['DARBUKA', 'DARBUK', 0, R], ['DARBUKA RM', 'DARB R', 0, L], ['AGOGO HIGH', 'AGOGO', 0, R], ['AGOGO LOW', 'AGO LO', 0, R]]),
  // instruments nobody could build: measured drums at sizes that do not exist
  kit('IMPOSSIBLE', 'IMPO', [['OPEN KICK', 'KICK', -8, { up: 0.62, long: 3, bend: 0.8, body: 0.2 }], ['GRAN CASSA', 'KIK 2', 0, { up: 0.8, bend: 0.9, long: 1.4 }], ['POPCORN', 'SNARE', -6, { up: 1.8, long: 2.4, bend: 0.9 }], ['LOG DRUM', 'RIM', 0, { up: 0.6, long: 3 }], ['CROWD CLAP', 'CLAP', 0, { up: 2.2, body: 1 }], ['CLOSED HAT', , 0, { ...HH, up: 2 }], ['OPEN HAT', , 0, { ...HH, up: 0.4, long: 1.4, body: 0.9 }], ['SWELL', 'RIDE', 0, RD],
    ['FLOOR TOM', 'TOM L', -5, { ...L, up: 0.6, long: 3, bend: 1 }], ['FLOOR TOM', 'TOM M', -5, { long: 3, bend: 1 }], ['HIGH TOM', 'TOM H', -5, { ...R, up: 1.7, long: 3, bend: 1 }], ['BIG CRASH', , 0, { ...R, up: 0.4, x: 0.8 }], ['SLEIGH BLS', 'TAMB', 0, { up: 0.5, long: 2.4 }], ['ANVIL', 'COWBL', 0, { up: 0.3, long: 1.6 }], ['HAND BELL', 'BELL', 0, { up: 0.4, long: 1.6 }], ['BIG SHAKER', 'SHAKE', 0, { up: 0.4, long: 3 }]]),
];
/** Drum machines, and kits put together from them (their pads in the order earlier versions had, so old patterns play). */
export const MACHINE_KITS = [
  kit('808 KIT', '808', [['808 KICK', 'KICK'], ['808 KIK SH', 'KIK SH'], ['808 SNARE', 'SNARE'], ['808 RIM', 'RIM'], ['808 CLAP', 'CLAP'], ['808 CL HH', 'CL HH'], ['808 OP HH', 'OP HH'], ['808 CYMBAL', 'CYMB'], ['808 TOM L', 'TOM L'], ['808 TOM M', 'TOM M'], ['808 TOM H', 'TOM H'], ['808 COWBL', 'COWBL'], ['808 CONGA', 'CONGA', 0, { up: 1.3 }], ['808 MARACA', 'MARACA'], ['808 CLAVE', 'CLAVE'], ['808 CONGA', 'LO CNG', 0, { up: 0.8 }]]),
  kit('909 KIT', '909', [['909 KICK', 'KICK'], ['909 KIK HD', 'KIK 2'], ['909 SNARE', 'SNARE'], ['909 SNARE', 'SNR 2', 0, { up: 1.18, x: 0.68 }], ['909 CLAP', 'CLAP'], ['909 CL HH', 'CL HH'], ['909 OP HH', 'OP HH'], ['909 RIDE', 'RIDE'], ['909 CRASH', 'CRASH'], ['909 TOM L', 'TOM L'], ['909 TOM M', 'TOM M'], ['909 TOM H', 'TOM H'], ['909 RIM', 'RIM'], ['909 KIK HD', 'PUNCH', 0, { long: 0.6, up: 1.2, drive: 0.3 }], ['808 MARACA', 'SHAKER'], ['ZAP', 'ZAP']]),
  kit('707 KIT', '707', ['707 KICK', ['909 KICK', , -1], '707 SNARE', '707 RIM', '707 CLAP', '707 CL HH', '707 OP HH', ['909 RIDE', , 0], ['707 TOM', 'TOM L', 0, { up: 0.76 }], ['707 TOM', 'TOM M'], ['707 TOM', 'TOM H', 0, { up: 1.3 }], '707 CRASH', '707 TAMB', '707 COWBL', ['727 AGOGO', 'AGOGO'], ['727 MARACA', 'MARACA']]),
  kit('606 KIT', '606', ['606 KICK', ['DR-110 KIK', 'KIK 2'], '606 SNARE', ['808 RIM', 'RIM'], ['DR110 CLAP', 'CLAP'], '606 CL HH', '606 OP HH', ['606 CYMBAL', 'CYMB'], ['606 TOM', 'TOM L', 0, { up: 0.8 }], ['606 TOM', 'TOM M'], ['606 TOM', 'TOM H', 0, { up: 1.36 }], ['606 CYMBAL', 'CRASH', 1, { long: 1.5 }], ['DR110 CLHH', 'CL HH2'], ['808 COWBL', 'COWBL'], ['DR-110 SNR', 'SNR 2'], ['808 MARACA', 'SHAKE']]),
  kit('CR-78', 'CR78', ['CR-78 KICK', ['CR-78 KICK', , 0, { up: 0.86, long: 1.6 }], 'CR-78 SNR', ['CR78 BLOCK', 'RIM'], ['CR78 BLOCK', 'BLOCK2', 3, { up: 0.7 }], 'CR78 CL HH', 'CR78 OP HH', ['606 CYMBAL', 'CYMB'], ['CR78 CONGA', 'CNG LO', 0, { up: 0.6 }], ['CR78 CONGA', 'CONGA'], ['CR78 CONGA', 'BONGO', 0, { up: 1.5 }], ['808 CYMBAL', 'CRASH'], ['CR78 TAMB', 'TAMB'], ['CR78 COWBL', 'COWBL'], ['808 CLAVE', 'CLAVE'], ['808 MARACA', 'MARACA']]),
  kit('LINN KIT', 'LINN', ['LINN KICK', ['DMX KICK', 'KIK 2'], 'LINN SNARE', ['LINN STICK', 'RIM'], 'LINN CLAP', 'LINN CL HH', 'LINN OP HH', 'LINN RIDE', ['LINN TOM', 'TOM L', 0, { ...L, up: 0.62 }], ['LINN TOM', 'TOM M', 0, l], ['LINN TOM', 'TOM H', 0, { ...R, up: 1.4 }], ['LINN CRASH', 'CRASH'], ['LINN TAMB', 'TAMB'], ['LINN COWBL', 'COWBL'], ['LINN CONGA', 'CONGA'], ['LINN CABSA', 'SHAKE']]),
  kit('DMX KIT', 'DMX', ['DMX KICK', ['SP-12 KICK', 'KIK 2'], 'DMX SNARE', ['707 RIM', 'RIM'], ['LINN CLAP', 'CLAP'], 'DMX CL HH', 'DMX OP HH', ['LINN RIDE', 'RIDE'], ['DMX TOM', 'TOM L', 0, { ...L, up: 0.7 }], ['DMX TOM', 'TOM M', 0, l], ['DMX TOM', 'TOM H', 0, { ...R, up: 1.4 }], ['LINN CRASH', 'CRASH'], ['707 TAMB', 'TAMB'], ['TIMBALE', 'TIMBAL'], ['SP-12 SNR', 'SNR 2'], ['LINN CABSA', 'SHAKE']]),
  kit('SIMMONS', 'SIMM', ['SIMMONS KK', ['LINN KICK', 'KIK 2'], 'SIMMONS SN', ['LINN STICK', 'RIM'], ['DR110 CLAP', 'CLAP'], ['LINN CL HH', 'CL HH'], ['LINN OP HH', 'OP HH'], ['LINN RIDE', 'RIDE'], ['SIMMONS TM', 'TOM L', 0, { ...L, up: 0.62 }], ['SIMMONS TM', 'TOM M', 0, l], ['SIMMONS TM', 'TOM H', 0, { ...R, up: 1.5 }], ['LINN CRASH', 'CRASH'], ['LINN TAMB', 'TAMB'], ['LINN COWBL', 'COWBL'], ['GATED SNR', 'GATED'], ['ZAP', 'ZAP']]),
  kit('JUNGLE', 'JUNG', [['BREAK KICK', 'KICK'], ['DNB KICK', 'KIK 2'], ['BREAK SNR', 'SNARE'], ['808 RIM', 'RIM'], ['909 CLAP', 'CLAP'], ['DUST CL HH', 'CL HH'], ['DUST OP HH', 'OP HH', -1], ['909 RIDE', 'RIDE'], ['DUST TOM L', 'TOM L'], ['DUST TOM H', 'TOM H'], ['EGG SHAKER', 'SHAKE'], ['LINN CONGA', 'CONGA'], ['SNAP', 'SNAP'], ['ZAP', 'ZAP'], ['SWEEP', 'SWEEP'], ['909 CRASH', 'CRASH']]),
  kit('DNB', 'DNB', [['DNB KICK', 'KICK'], ['909 KIK HD', 'KIK 2', 0, { up: 1.1, long: 0.7 }], ['DNB SNARE', 'SNARE'], ['DNB SNARE', 'GHOST', -8, { hard: 0.4 }], ['909 RIM', 'RIM'], ['909 CL HH', 'CL HH'], ['909 OP HH', 'OP HH', 0, { long: 0.7 }], ['909 RIDE', 'RIDE'], ['909 CLAP', 'CLAP'], ['727 MARACA', 'SHAKER'], ['909 TOM M', 'TOM'], ['909 CRASH', 'CRASH'], ['STEEL SNR', 'SNR 2', -0.5], ['SUB', 'SUB'], ['ZAP', 'ZAP'], ['SWEEP', 'SWEEP']]),
  kit('HOUSE', 'HOUS', [['HOUSE KICK', 'KICK'], ['909 KICK', 'KIK 2'], ['909 SNARE', 'SNARE'], ['808 RIM', 'RIM'], ['909 CLAP', 'CLAP'], ['909 CL HH', 'CL HH'], ['909 OP HH', 'OP HH'], ['909 RIDE', 'RIDE'], ['BONGO HIGH', 'BONGO'], ['BONGO LOW', 'BONG L'], ['808 COWBL', 'COWBL'], ['SHAKER', 'SHAKER'], ['TAMBOURIN', 'TAMB'], ['TIMBALE', 'TIMBAL'], ['CONGA OPEN', 'CONGA'], ['909 CRASH', 'CRASH']]),
  kit('TECHNO', 'TECH', [['RUMBLE', 'RUMBLE'], ['TECHNO KIK', 'KICK'], ['909 SNARE', 'SNARE'], ['909 RIM', 'RIM'], ['909 CLAP', 'CLAP'], ['909 CL HH', 'CL HH'], ['909 OP HH', 'OP HH'], ['909 RIDE', 'RIDE'], ['BLEEP', 'BLEEP'], ['ANVIL', 'METAL', -2, { up: 0.6 }], ['808 COWBL', 'COWBL'], ['727 MARACA', 'SHAKER'], ['909 TOM L', 'TOM'], ['ZAP', 'ZAP'], ['909 CRASH', 'CRASH'], ['SUB DROP', 'SUBDRP']]),
  kit('TRAP', 'TRAP', [['TRAP 808', '808'], ['808 KIK SH', 'KIK SH'], ['808 SNARE', 'SNARE'], ['808 RIM', 'RIM'], ['TRAP CLAP', 'CLAP'], ['808 CL HH', 'CL HH'], ['808 OP HH', 'OP HH'], ['SNAP', 'SNAP'], ['808 TOM L', 'TOM L'], ['808 TOM H', 'TOM H'], ['808 COWBL', 'COWBL'], ['808 MARACA', 'MARACA'], ['SUB DROP', 'SUBDRP'], ['ZAP', 'ZAP'], ['808 CYMBAL', 'CYMB'], ['HAND BELL', 'BELL']]),
  kit('LOFI KIT', 'LOFI', [['DUSTY KICK', 'KICK', 0, { cut: 2600 }], ['SP-12 KICK', 'KIK 2', 0, { cut: 3000 }], ['DUSTY SNR', 'SNARE', 0, { cut: 6000 }], ['SIDE STICK', 'RIM', 0, { cut: 5000 }], ['LINN CLAP', 'CLAP', 0, { cut: 5000 }], ['DUST CL HH', 'CL HH', 0, { cut: 7500 }], ['DUST HALF', 'OP HH', 0, { cut: 7000 }], ['BIG SHAKER', 'SHAKER', 0, { cut: 7000 }], ['DUST TOM L', 'TOM L'], ['DUST TOM H', 'TOM H'], ['LINN CONGA', 'CONGA'], ['SNAP', 'SNAP', 0, { cut: 5200 }], ['VINYL', 'VINYL'], ['HAND BELL', 'BELL', 0, { cut: 4200 }], ['808 LONG', 'SUB808', -3, { cut: 1200, drive: 0.2 }], ['SWEEP', 'SWEEP', -2, { cut: 5000 }]]),
  kit('80S KIT', '80S', [['LINN KICK', 'KICK'], ['DMX KICK', 'KICK 2'], ['GATED SNR', 'SNARE'], ['LINN STICK', 'RIM'], ['LINN CLAP', 'CLAP'], ['LINN CL HH', 'CL HH'], ['LINN OP HH', 'OP HH'], ['LINN CRASH', 'CYMB'], ['SIMMONS TM', 'SYNTOM'], ['TIMBALE', 'TIMBAL'], ['727 AGOGO', 'AGOGO'], ['CR78 BLOCK', 'WOODBL'], ['TRIANGLE', 'TRIANG'], ['LINN TAMB', 'TAMB'], ['727 BONGO', 'BONGO'], ['HAND BELL', 'BELL']]),
  kit('BOOM BAP', 'BOOM', [['SP-12 KICK', 'KICK', -2, { drive: 0.08 }], ['DUSTY KICK', 'KIK 2'], ['SP-12 SNR', 'SNARE'], ['DUSTY SNR', 'SNR 2'], ['SIDE STICK', 'RIM'], ['DUST CL HH', 'CL HH'], ['DUST OP HH', 'OP HH'], ['SNAP', 'SNAP'], ['BIG SHAKER', 'SHAKER'], ['DUST TOM L', 'TOM L'], ['DUST TOM H', 'TOM H'], ['CONGA OPEN', 'CONGA'], ['TAMBOURIN', 'TAMB'], ['VINYL', 'VINYL'], ['SUB', 'SUB'], ['HAND BELL', 'BELL', 0, { cut: 5000 }]]),
  kit('ELECTRO', 'ELEC', [['808 KICK', 'KICK', -4, { drive: 0.16 }], ['909 KIK HD', 'KIK 2'], ['808 SNARE', 'SNARE', 0, { x: 0.68 }], ['DR110 CLAP', 'CLAP'], ['808 RIM', 'RIM'], ['606 CL HH', 'CL HH'], ['606 OP HH', 'OP HH'], ['808 COWBL', 'COWBL'], ['SIMMONS TM', 'TOM L', 0, { up: 0.6 }], ['SIMMONS TM', 'TOM H', 0, { up: 1.1 }], ['ZAP', 'ZAP'], ['ZAP', 'LASER', 0, { hz: 520, ring: 0.3 }], ['BLEEP', 'BLIP'], ['SUB DROP', 'DROP'], ['808 CLAVE', 'CLAVE'], ['808 CYMBAL', 'CRASH']]),
  kit('PERC KIT', 'PERC', [['727 BONGO', 'BONGO'], ['727 BONGO', 'BONG L', 2, { up: 0.72 }], ['LINN CONGA', 'CONGA'], ['LINN CONGA', 'CNG LO', 0, { up: 0.7 }], ['727 TIMBAL', 'TIMBAL'], ['727 TIMBAL', 'TIMB L', 0, { up: 0.76 }], ['727 AGOGO', 'AGOGO'], ['727 AGOGO', 'AGO LO', 0, { up: 0.75 }], ['808 COWBL', 'COWBL'], ['CR78 BLOCK', 'WOODBL'], ['808 CLAVE', 'CLAVE'], ['TRIANGLE', 'TRIANG'], ['707 TAMB', 'TAMB'], ['LINN CABSA', 'SHAKER'], ['808 MARACA', 'MARACA'], ['808 TOM L', 'SURDO', 0, { hz: 70, long: 1.4 }]]),
];

/* what a model starts with when it is chosen on a pad */
const START = { KICK: 'STUDIO KIK', SNARE: 'STUDIO SNR', TOM: 'HIGH TOM', HAT: 'CLOSED HAT', CYMBAL: 'RIDE', CLAP: 'CLAPS', SKIN: 'CONGA OPEN', WOOD: 'BLOCK', METAL: 'COWBELL', SHAKER: 'SHAKER' };
export const realStart = (model) => { const m = DRUM_MODELS[model]?.replace('REAL ', ''); return START[m] ? from(START[m]).p : null; };
/** Another make on a pad: its own pitch, ring, spot and bend come with it; what was turned on the pad otherwise stays. */
export function takeMake(pad, make) {
  const model = pad.model - DRUM_REAL, was = makeInfo(model, pad.p.make ?? 0), now = makeInfo(model, make), p = { ...pad.p, make };
  const of = (q) => rv(pad.model, { hz: q.hz, ring: q.ring, spot: q.spot, bend: q.bend }), a = of(was), z = of(now);
  for (const k of ['tune', 'decay', 'spot', 'pitch']) p[k] = b8(z[k] + pad.p[k] - a[k]);
  return p;
}

/* ---------- a pad of the old electric models as a real drum ---------- */
// by its name first (a kit's CONGA is made of an electric PERC), then by its model
const NAMED = [
  [/^(CL HH|HAT|CH$|HH)/, 'CLOSED HAT'], [/^(OP HH|OH$)/, 'OPEN HAT'], [/RIDE/, 'RIDE'], [/^(CRASH|CYMB)/, 'CRASH'], [/^(SHAKE|CABASA)/, 'SHAKER'], [/^MARACA/, 'EGG SHAKER'], [/^TAMB/, 'TAMBOURIN'], [/^(COWBL|COWBELL)/, 'COWBELL'],
  [/^AGO/, 'AGOGO HIGH'], [/^TRIANG/, 'TRIANGLE'], [/^(CLAVE)/, 'CLAVES'], [/^(WOODBL|BLOCK)/, 'BLOCK'], [/^(RIM|STICK)/, 'SIDE STICK'], [/^(CONGA|CNG|LO CNG)/, 'CONGA OPEN'], [/^BONG/, 'BONGO HIGH'], [/^TIMB/, 'TIMBALE'],
  [/^SURDO/, 'GRAN CASSA'], [/^SNAP/, 'SNAP'], [/^GHOST/, 'GHOST'], [/^BELL/, 'HAND BELL'],
];
const BY_MODEL = ['MIX KICK', 'STUDIO SNR', 'CLOSED HAT', 'CLAPS', 'MID TOM', 'BLOCK', 'HAND BELL', 'SHAKER'];
/** The same place in the kit as a simulated drum: its name, pitch, length, level, pan, way out and choke stay. */
export function toReal(pad) {
  if (pad.model >= DRUM_SAMPLE) return pad;
  const named = NAMED.find(([re]) => re.test(String(pad.name).trim()))?.[1], sound = named ?? BY_MODEL[pad.model] ?? 'STUDIO KIK', q = from(sound), was = pad.p, own = q.p.tune;
  // a pitch means the same on both where the pad had one, as far as such a drum can go; noises keep the drum's own
  const pitched = ['KICK', 'SNARE', 'TOM', 'PERC'].includes(DRUM_MODELS[pad.model]) && !/HAT|RIDE|CRASH|SHAKER|TAMB|TRIANG|SIDE|CLAP|SNAP|CASSA/.test(sound);
  if (pitched) q.p.tune = Math.max(own - 24, Math.min(own + 24, was.tune));
  if (/OPEN HAT|RIDE|CRASH|TOM|CONGA|BONGO|TIMB|KIK|KICK|SNR/.test(sound)) q.p.decay = b8(q.p.decay + Math.max(-40, Math.min(40, (was.decay - (/KI/.test(sound) ? 176 : /SNR/.test(sound) ? 136 : /RIDE|CRASH/.test(sound) ? 232 : /OPEN/.test(sound) ? 168 : 150)) * 0.6)));
  return { ...pad, model: q.model, p: { ...q.p, level: b8(q.p.level * Math.max(0.5, Math.min(1.2, was.level / 200))), pan: was.pan ?? 128, accent: was.accent || q.p.accent } };
}
export const DRUM_IS_REAL = (pad) => pad.model >= DRUM_REAL;

/* ---------- pads from before the kicks were measured again (songs up to version 6) ---------- */
// How far a make's own pitch and ring have moved since, in bytes (a pad keeps its distance from them), and its own bend then and now
const MOVED = {
  KICK: { STUDIO: [-12, 17, 18, 134], 'ROCK 22': [-6, 6, 100, 97], 'BIG 24': [-5, 2, 114, 190], 'OPEN 24': [-10, -11, 26, 190], JAZZ: [0, 15, 37, 32], 'FUNK 20': [-7, -1, 28, 68], DUSTY: [-22, 7, 88, 89], BOOM: [3, 10, 28, 0] },
  TOM: { 'STUD LO': [1, 24, 101, 82], 'BIG 14': [2, -5, 51, 50], 'BIG 18': [-39, 4, 61, 57], 'BIG 22': [-33, 1, 46, 48] },
};
// Sounds that had DRIVE and a hard click, which scratched: what they were, and which sound (level, more) stands there now
const ROUGH = [
  [{ hard: .74, x: .78, body: .38, room: .06, drive: .06, lvl: 175 }, 'MIX KICK'], [{ hard: .9, x: .92, drive: .08, lvl: 157 }, 'METAL KICK'], [{ hard: .62, x: .64, drive: .16, room: .16, lvl: 148 }, 'BREAK KICK'], [{ hard: .78, x: .8, drive: .2, lvl: 149 }, 'DNB KICK'],
  [{ hard: .14, x: .12, cut: 2400, drive: .14, lvl: 178 }, 'FELT KICK'], [{ cut: 2600, drive: .12, lvl: 158.9 }, 'DUSTY KICK', 0, { cut: 2600 }],
  [{ hard: .62, drive: .14, room: .2, lvl: 140 }, 'BREAK SNR'], [{ hard: .5, drive: .14, room: .2, lvl: 88.3 }, 'BREAK SNR', -8, { hard: .5 }], [{ hard: .72, x: .68, drive: .2, room: .12, lvl: 129 }, 'DNB SNAR R'],
  [{ cut: 6000, drive: .1, lvl: 150 }, 'DUSTY SNR', 0, { cut: 6000 }], [{ drive: .1, lvl: 150 }, 'DUSTY SNR'], [{ drive: .16, lvl: 141.6 }, 'STEEL SNR', -0.5],
];
const COLOR = ['tone', 'noise', 'body', 'room', 'drive', 'cutoff', 'level'];
/** Such a pad on today's makes. Where nobody had turned it, it gets the clean sound that has its name now. */
export function cleaned(pad) {
  const m = DRUM_MODELS[pad.model]?.replace('REAL ', ''); if (!(pad.model >= DRUM_REAL) || !pad.p) return pad;
  const make = makeNames(pad.model - DRUM_REAL)[pad.p.make ?? 0], by = MOVED[m]?.[make];
  if (by) { pad.p.tune = b8(pad.p.tune + by[0]); pad.p.decay = b8(pad.p.decay + by[1]); if (pad.p.pitch === by[2]) pad.p.pitch = by[3]; }
  const now = ROUGH.find(([u, name]) => { const [, q, of] = byName[name]; if (q !== m || of !== make) return false; const was = rv(pad.model, { ...SELF[m], ...u }); return COLOR.every((k) => was[k] === pad.p[k]); });
  if (now) { const to = from(now[1], '', now[2] ?? 0, now[3]).p; for (const k of COLOR) pad.p[k] = to[k]; }
  return pad;
}
