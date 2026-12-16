// Test fixture: the first demo song (a short DnB loop at 174 BPM, 4 song rows, 8 bars), loaded by ?test and
// ?demo pages. The factory songs of the LOAD list are in demos.js (their NIGHT BUS is a new song).
import { parseNote } from './notes.js';
import { MASTER_PARAMS, LFO_DIVS, defaults } from './schema.js';
import { synthPreset, kitPreset, samplerPreset } from './presets.js';
import { defaultFx, fxSlot, MASTER_CH } from './fxdefs.js';
import { VERSION } from './migrate.js';
import { LEGACY } from '../sequencer/commands.js';

/* ---------- helpers ---------- */
export function emptyStep() { return { n: null, v: null, i: null, fx: [null, null, null] }; }
export function emptyPhrase() { return Array.from({ length: 16 }, emptyStep); }
export function emptyChain() { return Array.from({ length: 16 }, () => ({ p: null, t: 0 })); }

/** Phrase from { step: 'NOTE VOL INS FX1 FX2 FX3' } with -- / --- for empty fields. */
export function ph(steps) {
  const out = emptyPhrase();
  for (const [s, str] of Object.entries(steps)) {
    const [n, v, i, ...fx] = str.split(/\s+/);
    const st = out[+s];
    if (n && n !== '---') st.n = parseNote(n);
    if (v && v !== '--') st.v = parseInt(v, 16);
    if (i && i !== '--') st.i = parseInt(i, 16);
    fx.forEach((f, k) => { if (f && f !== '---' && f !== '-----') st.fx[k] = f.length === 3 ? { c: LEGACY[f[0]], a: parseInt(f.slice(1), 16) } : { c: f.slice(0, 3), a: parseInt(f.slice(3), 16) }; });
  }
  return out;
}

export function chain(...phrases) {
  const c = emptyChain();
  phrases.forEach((p, i) => { c[i].p = p; });
  return c;
}

/* ---------- project ---------- */
export function createDemo() {
  const hats = {};
  for (let s = 0; s < 16; s += 2) hats[s] = s === 14 ? 'F#4 50 01' : `F-4 ${s % 4 ? '34' : '60'} 01`;

  const phrases = {
    0x00: ph({ 0: 'C-4 -- 01', 10: 'C-4 60 01' }),
    0x01: ph({ 0: 'C-4 -- 01', 10: 'C-4 60 01', 11: 'C#4 50 01' }),
    0x02: ph({ 4: 'D-4 -- 01', 12: 'D-4 -- 01', 15: 'D-4 28 01 D08' }),
    0x03: ph(hats),
    0x04: ph({ 0: 'F-2 -- 02 F50', 6: 'OFF', 7: 'G#2 -- 02 G10', 10: 'F-2 70 02', 13: 'OFF', 14: 'D#2 -- 02 G10 F70' }),
    0x05: ph({ 0: 'F-2 -- 02 F50', 8: 'C-3 -- 02 G10', 12: 'A#2 -- 02 G10', 14: 'G#2 -- 02 G10 F70' }),
    0x06: ph({ 0: 'F-1 70 03', 6: 'OFF', 7: 'G#1 -- 03', 10: 'F-1 -- 03', 13: 'OFF', 14: 'D#1 -- 03' }),
    0x07: ph({ 0: 'F-1 70 03', 8: 'C-2 -- 03', 12: 'A#1 -- 03', 14: 'G#1 -- 03' }),
    0x08: ph({ 0: 'F-3 40 04' }),
    0x09: ph({ 0: 'C#3 40 04' }),
    0x0a: ph({ 0: 'C-4 48 06', 3: 'E-4 38 06', 6: 'D-4 40 06', 8: 'C-4 48 06', 10: 'G#4 38 06', 12: 'E-4 48 06', 14: 'D#5 30 06' }),
    0x0b: ph({ 0: 'C-3 20 05', 4: 'D-3 30 05 G20', 8: 'F-3 40 05 G20', 12: 'A-3 58 05 G20' }),
    0x0c: ph({ 4: 'D-4 -- 01', 8: 'D-4 40 01', 10: 'D-4 50 01', 12: 'D-4 -- 01 R02', 13: 'D-4 60 01', 14: 'D-4 -- 01 R03', 15: 'D-4 70 01 R04' }),
    0x0d: ph({ 0: 'F-4 40 01', 4: 'F-4 40 01', 8: 'F-4 40 01', 12: 'F-4 40 01', 14: 'F#4 30 01' }),
    0x0e: ph({}),
  };

  const chains = {
    0x00: chain(0x00, 0x01), 0x01: chain(0x02, 0x02), 0x02: chain(0x03, 0x03), 0x03: chain(0x04, 0x05),
    0x04: chain(0x06, 0x07), 0x05: chain(0x08, 0x09), 0x06: chain(0x0a, 0x0a), 0x07: chain(0x0e, 0x0b),
    0x08: chain(0x0d, 0x0d), 0x09: chain(0x02, 0x0c),
  };

  const song = Array.from({ length: 64 }, () => Array(8).fill(null));
  song[0] = [null, null, 0x08, null, null, 0x05, null, null];
  song[1] = [null, null, 0x08, null, 0x04, 0x05, null, 0x07];
  song[2] = [0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, null];
  song[3] = [0x00, 0x09, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07];

  const base = emptyProject();

  return {
    name: 'NIGHT BUS',
    bpm: 174,
    swing: 54,
    skin: 'lcd',
    song,
    chains,
    phrases,
    tracks: ['KICK', 'SNARE', 'HATS', 'REESE', 'SUB', 'PAD', 'CHOPS', 'RISER'].map((name) => ({ name, vol: 0xc0, mute: false, solo: false })),
    instruments: {
      0x01: kitPreset('JUNGLE'), 0x02: synthPreset('REESE'), 0x03: synthPreset('SUB BASS'), 0x04: synthPreset('WARM PAD'),
      0x05: synthPreset('RISER'), 0x06: samplerPreset('CHOPS'),
    },
    fx: demoFx(),
    // recorded knob move: the pad's cloud delay opens up over phrase 08
    motion: { 0x08: { B2: [40, null, 50, null, 60, null, 70, null, 80, null, 90, null, 100, null, 110, null] } },
    rec: base.rec,
    input: { monitor: 1 },
    // a drier mix than the defaults: the demo should show the effects, not drown in them
    master: { ...base.master, verb: 28 },
    v: VERSION,
  };
}

/**
 * Demo effects: snare room, panning hats, pad ducked by the kick into a cloud, dusty chops, ping-pong riser.
 * Kept moderate (12/2026): no vinyl crackle (it runs all the time and its random pops sounded like
 * glitches at the loop), and the feedback of cloud, delay and ping-pong well below self-oscillation.
 */
function demoFx() {
  const fx = defaultFx();
  const set = (ch, i, type, on, values) => { fx[ch].slots[i] = fxSlot(type, on, values); };
  set(1, 1, 'reverb', true, [90, 170, 40]);
  set(2, 0, 'tremolo', true, [1, LFO_DIVS.indexOf('1/2'), 150]);
  set(5, 0, 'sidechain', true, [0, 170, 80]);
  set(5, 1, 'cloud', true, [150, 95, 80]);
  set(6, 0, 'vinyl', true, [150, 0, 60]);
  set(6, 1, 'syncdelay', true, [3, 60, 55]);
  set(7, 1, 'pingpong', true, [4, 75, 70]);
  set(MASTER_CH, 0, 'isolator', false);
  set(MASTER_CH, 1, 'tapestop', false);
  return fx;
}

/** A new, empty project: one kit (01) and one init synth (02). */
export function emptyProject() {
  return {
    name: 'NEW SONG',
    bpm: 120,
    swing: 50,
    skin: 'lcd',
    song: Array.from({ length: 64 }, () => Array(8).fill(null)),
    chains: {},
    phrases: { 0x00: emptyPhrase() },
    tracks: Array.from({ length: 8 }, (_, i) => ({ name: `TRACK${i + 1}`, vol: 0xc0, mute: false, solo: false })),
    instruments: { 0x01: kitPreset('808 KIT'), 0x02: synthPreset('INIT') },
    fx: defaultFx(),
    motion: {},
    rec: { click: 1, countIn: 1, quant: 0, motion: 1, launch: 0 },
    input: { monitor: 1 },
    master: defaults(MASTER_PARAMS),
    v: VERSION,
  };
}
