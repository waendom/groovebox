// Factory songs in the LOAD list, for everyone. Original pieces in three styles:
//   DUSTY CRATES  boom bap at 89 BPM: swung lo-fi drums, chopped minor-9 chords, warm bass, bell keys
//   VELVET HOUR   psychedelic funk at 108 BPM: syncopated kit, octave bass, wah plucks, phased chords,
//                 a gliding lead and a key arpeggio (A command)
//   ROLLING SOUL  jungle / DnB at 172 BPM: a chopped break (slices, retriggers), rolling sub, reese,
//                 a ducked soul pad and a bell melody
// A first visit (no autosave yet) and DEMO in PROJECT open one of the three at random.
import { ph, chain, emptyProject, createDemo } from './demo.js';
import { synthPreset, kitPreset, samplerPreset } from './presets.js';
import { defaultFx, fxSlot } from './fxdefs.js';

const songRows = (rows) => { const s = Array.from({ length: 64 }, () => Array(8).fill(null)); rows.forEach((r, i) => { s[i] = r; }); return s; };
const trackList = (names, vols = []) => names.map((name, i) => ({ name, vol: vols[i] ?? 0xc0, mute: false, solo: false }));
const effects = (list) => { const fx = defaultFx(); for (const [ch, slot, type, values] of list) fx[ch].slots[slot] = fxSlot(type, true, values); return fx; };
/** A chord chop: the factory Cm9 pad sample (F04) played short, so notes transpose the whole chord. */
const chordChop = (name) => ({ ...samplerPreset('BELL'), sample: 'F04', name });
/** Steps every `every` from `from`, built by f(step). */
const steps = (from, every, f) => { const o = {}; for (let s = from; s < 16; s += every) { const v = f(s); if (v) o[s] = v; } return o; };

function base(name, bpm, swing, key) {
  const b = emptyProject();
  return { ...b, name, bpm, swing, key, seed: 7, motion: {}, master: { ...b.master, verb: 24 } };
}

/* ---------------- DUSTY CRATES (boom bap, C minor) ---------------- */
function dustyCrates() {
  const hats = (open) => steps(0, 1, (s) => (s % 2 === 0 ? (open && s === 14 ? 'F#4 38 01' : `F-4 ${s % 4 ? '2C' : '44'} 01`) : s === 7 || s === 15 ? 'F-4 16 01 C80' : null));
  const phrases = {
    0x00: ph({ 0: 'C-4 70 01', 7: 'C-4 30 01', 10: 'C-4 60 01', 13: 'C#4 28 01 C80' }),
    0x01: ph({ 0: 'C-4 70 01', 3: 'C-4 38 01', 10: 'C-4 60 01', 11: 'C-4 40 01 C80', 15: 'C#4 30 01' }),
    0x02: ph({ 4: 'D-4 70 01', 12: 'D-4 70 01', 15: 'D-4 18 01 C60' }),
    0x03: ph({ 4: 'D-4 70 01', 9: 'D#4 20 01', 12: 'D-4 70 01', 14: 'D#4 18 01 C80' }),
    0x04: ph(hats(false)),
    0x05: ph(hats(true)),
    // chopped minor-9 chords: Cm9, a Bbm9 pickup; then Fm9, Abm9 and a Gm9 back home
    0x06: ph({ 0: 'C-3 60 02', 3: 'C-3 40 02 K08', 6: 'C-3 50 02 K06', 10: 'C-3 58 02', 14: 'A#2 40 02 K08' }),
    0x07: ph({ 0: 'F-3 58 02', 3: 'F-3 38 02 K08', 6: 'F-3 48 02 K06', 10: 'G#2 58 02', 14: 'G-2 40 02 K08' }),
    0x08: ph({ 0: 'C-2 70 03', 6: 'C-2 40 03 K08', 7: 'D#2 50 03 G10', 10: 'C-2 60 03', 13: 'A#1 50 03', 15: 'OFF' }),
    0x09: ph({ 0: 'F-1 70 03', 6: 'F-1 40 03 K08', 7: 'G#1 50 03 G10', 10: 'G#1 60 03', 13: 'G-1 55 03 G10' }),
    0x0a: ph({ 2: 'G-4 40 04', 5: 'D#4 30 04', 8: 'D-4 38 04', 11: 'C-4 30 04 V20' }),
    0x0b: ph({ 2: 'G#4 40 04', 5: 'F-4 30 04', 8: 'D#4 38 04', 12: 'D-4 34 04 V20' }),
    0x0c: ph(steps(0, 2, (s) => `${['C-4', 'C#4', 'D-4', 'D#4', 'E-4', 'F-4', 'F#4', 'G-4'][s / 2]} ${s % 4 ? '20' : '2A'} 05`)),
    0x0d: ph({ 0: 'C-4 2A 05', 2: 'C#4 20 05', 4: 'D-4 2A 05', 6: 'C#4 20 05', 8: 'E-4 2A 05', 10: 'F-4 20 05', 12: 'D-4 2A 05 R02', 14: 'G-4 20 05' }),
    0x0e: ph({ ...steps(1, 2, () => 'G-4 14 01 C90'), 6: 'A#4 30 01', 14: 'A#4 26 01 Z04' }),
  };
  const chains = {
    0x00: chain(0x00, 0x00), 0x01: chain(0x00, 0x01), 0x02: chain(0x02, 0x02), 0x03: chain(0x02, 0x03), 0x04: chain(0x04, 0x05),
    0x05: chain(0x06, 0x07), 0x06: chain(0x08, 0x09), 0x07: chain(0x0a, 0x0b), 0x08: chain(0x0c, 0x0d), 0x09: chain(0x0e, 0x0e),
  };
  return {
    ...base('DUSTY CRATES', 89, 62, { root: 0, scale: 2 }),
    song: songRows([
      [null, null, 0x04, 0x05, null, null, null, 0x09],
      [0x00, 0x02, 0x04, 0x05, 0x06, null, null, 0x09],
      [0x01, 0x03, 0x04, 0x05, 0x06, 0x07, null, 0x09],
      [0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
      [null, 0x02, null, 0x05, null, 0x07, null, null],
      [0x00, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
    ]),
    chains,
    phrases,
    tracks: trackList(['KICK', 'SNARE', 'HATS', 'CHOP', 'BASS', 'KEYS', 'BREAK', 'PERC'], [0xc8, 0xc0, 0xa8, 0xb8, 0xc0, 0xa8, 0x90, 0x98]),
    instruments: { 0x01: kitPreset('LOFI KIT'), 0x02: chordChop('CHOP CM9'), 0x03: synthPreset('FAT BASS'), 0x04: synthPreset('FM BELL'), 0x05: samplerPreset('BOOMBAP') },
    fx: effects([
      [1, 1, 'reverb', [70, 120, 50]],
      [3, 0, 'lofi', [130, 110, 220]], [3, 1, 'cassette', [140, 20, 110]],
      [4, 0, 'saturator', [110, 160, 200]],
      [5, 1, 'tapeecho', [140, 100, 90]],
      [6, 0, 'lofi', [110, 100, 255]],
    ]),
  };
}

/* ---------------- VELVET HOUR (psychedelic funk, E dorian) ---------------- */
function velvetHour() {
  const hats = (alt) => steps(0, 1, (s) => ((s === 6 || s === 14) && !alt ? 'F#4 34 01' : (alt && s === 10 ? 'F#4 34 01' : `F-4 ${s % 2 ? '1E' : s % 4 ? '34' : '44'} 01`)));
  const phrases = {
    // kick and snare share a track (they never fall on the same step)
    0x00: ph({ 0: 'C-4 70 01', 3: 'C-4 40 01', 4: 'D-4 68 01', 6: 'C-4 50 01', 7: 'D-4 18 01 C70', 10: 'C-4 60 01', 12: 'D-4 68 01', 15: 'D-4 20 01 C70' }),
    0x01: ph({ 0: 'C-4 70 01', 2: 'C-4 34 01', 4: 'D-4 68 01', 6: 'C-4 50 01', 9: 'C-4 44 01', 10: 'C-4 60 01', 12: 'D-4 68 01', 14: 'D-4 30 01 R02' }),
    0x02: ph(hats(false)),
    0x03: ph(hats(true)),
    0x04: ph({ 3: 'D-5 30 01 Z04', 4: 'C#5 30 01', 7: 'D-5 26 01 Z04', 11: 'D-5 30 01 Z04', 12: 'C#5 30 01', 14: 'D-5 24 01 Z04' }),
    // octave bass: Em9 bar, Am9 bar
    0x05: ph({ 0: 'E-2 70 02', 2: 'E-3 40 02 K06', 3: 'E-2 50 02', 5: 'G-2 50 02', 6: 'A-2 60 02 G08', 8: 'E-2 70 02', 10: 'E-3 40 02 K06', 11: 'D-3 45 02 K08', 12: 'B-2 55 02', 14: 'G-2 50 02 G08', 15: 'F#2 45 02' }),
    0x06: ph({ 0: 'A-2 70 02', 2: 'A-3 40 02 K06', 3: 'A-2 50 02', 5: 'C-3 50 02', 6: 'D-3 60 02 G08', 8: 'A-2 70 02', 10: 'G-3 40 02 K06', 11: 'E-3 45 02', 12: 'D-3 55 02', 14: 'C-3 50 02 G08', 15: 'B-2 45 02' }),
    0x07: ph({ 2: 'B-4 50 03 K04', 6: 'D-5 45 03 K04', 7: 'B-4 30 03 K03', 10: 'E-5 50 03 K04', 14: 'D-5 45 03 K04', 15: 'B-4 30 03 K03' }),
    0x08: ph({ 2: 'C-5 50 03 K04', 6: 'E-5 45 03 K04', 7: 'C-5 30 03 K03', 10: 'G-5 50 03 K04', 14: 'E-5 45 03 K04', 15: 'C-5 30 03 K03' }),
    0x09: ph({ 0: 'E-3 50 04', 8: 'E-3 30 04 K08', 11: 'E-3 40 04' }),
    0x0a: ph({ 0: 'A-2 50 04', 8: 'A-2 30 04 K08', 11: 'A-2 40 04' }),
    0x0b: ph({ 0: 'B-4 50 05', 3: 'D-5 45 05 G10', 6: 'E-5 55 05 V30', 10: 'D-5 40 05', 12: 'B-4 45 05 G10', 14: 'A-4 40 05' }),
    0x0c: ph({ 0: 'G-4 50 05', 2: 'A-4 40 05 G08', 4: 'B-4 55 05 V40', 10: 'OFF', 12: 'E-4 40 05', 14: 'F#4 45 05 G10' }),
    // the arpeggio walks the key's triads (A7x: shape KEY 1-3-5)
    0x0d: ph({ 0: 'E-4 40 06 A73', 8: 'G-4 34 06 A73' }),
    0x0e: ph({ 0: 'A-4 40 06 A73', 8: 'F#4 34 06 AF3' }),
  };
  const chains = {
    0x00: chain(0x00, 0x00), 0x01: chain(0x00, 0x01), 0x02: chain(0x02, 0x02), 0x03: chain(0x02, 0x03), 0x04: chain(0x04, 0x04),
    0x05: chain(0x05, 0x06), 0x06: chain(0x07, 0x08), 0x07: chain(0x09, 0x0a), 0x08: chain(0x0b, 0x0c), 0x09: chain(0x0d, 0x0e),
  };
  const arp = synthPreset('PLUCK');
  arp.name = 'ARP PLUCK';
  return {
    ...base('VELVET HOUR', 108, 56, { root: 4, scale: 3 }),
    song: songRows([
      [null, 0x02, null, null, null, 0x07, null, 0x09],
      [0x00, 0x02, 0x04, 0x05, 0x06, 0x07, null, 0x09],
      [0x00, 0x02, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
      [0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, null],
      [null, null, 0x04, 0x05, null, 0x07, null, 0x09],
      [0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
    ]),
    chains,
    phrases,
    tracks: trackList(['KIT', 'HATS', 'PERC', 'BASS', 'GTR', 'KEYS', 'LEAD', 'ARP'], [0xc8, 0xa0, 0x98, 0xc8, 0xa8, 0xa8, 0xb0, 0x98]),
    instruments: { 0x01: kitPreset('80S KIT'), 0x02: synthPreset('FAT BASS'), 0x03: synthPreset('PLUCK'), 0x04: chordChop('KEYS EM9'), 0x05: synthPreset('SQR LEAD'), 0x06: arp },
    fx: effects([
      [0, 0, 'compressor', [120, 80, 200]],
      [3, 0, 'saturator', [100, 180, 220]],
      [4, 0, 'touchwah', [170, 80, 170]], [4, 1, 'syncdelay', [2, 70, 60]],
      [5, 0, 'phaser', [40, 210, 120]], [5, 1, 'chorus', [50, 120, 120]],
      [6, 0, 'chorus', [70, 110, 120]], [6, 1, 'tapeecho', [130, 100, 90]],
      [7, 0, 'phaser', [90, 200, 140]], [7, 1, 'pingpong', [4, 70, 70]],
    ]),
  };
}

/* ---------------- ROLLING SOUL (jungle / DnB, F minor) ---------------- */
function rollingSoul() {
  // slices of the factory break (F01, 16 slices of 2 steps): C-4 = slice 0 ... D#5 = slice 15
  const phrases = {
    0x00: ph({ 0: 'C-4 70 01', 2: 'C#4 50 01', 4: 'D-4 70 01', 6: 'D#4 50 01', 8: 'E-4 60 01', 10: 'F-4 60 01', 12: 'F#4 70 01', 14: 'G-4 55 01' }),
    0x01: ph({ 0: 'C-4 70 01', 2: 'A#4 50 01', 4: 'D-4 70 01', 6: 'D#4 40 01 R02', 7: 'D#4 30 01', 8: 'C-4 60 01', 10: 'F-4 60 01', 11: 'C#5 50 01', 12: 'D-5 70 01', 14: 'D#5 50 01 R03' }),
    0x02: ph({ 0: 'C-4 70 01', 2: 'C#4 45 01', 4: 'D-4 70 01', 6: 'B-4 50 01', 8: 'G#4 60 01', 9: 'C-4 40 01', 10: 'A-4 50 01', 12: 'F#4 70 01', 14: 'D#5 45 01 C90' }),
    0x03: ph({ 0: 'C-4 70 01', 4: 'D-4 70 01', 8: 'D-5 60 01 R02', 10: 'D-5 50 01 R03', 12: 'D-4 65 01 R04', 14: 'D-4 70 01 R06' }),
    0x04: ph({ 0: 'C-4 60 02', 10: 'C-4 55 02' }),
    0x05: ph({ 0: 'C-4 60 02', 10: 'C-4 50 02', 11: 'C-4 35 02' }),
    0x06: ph({ 4: 'D-4 40 02', 12: 'D-4 40 02' }),
    0x07: ph(steps(0, 1, (s) => (s % 2 ? 'A#4 18 02 C90' : `A#4 ${s % 4 ? '24' : '30'} 02`))),
    // rolling sub: Fm9, Fm9, Bbm9, Cm9
    0x08: ph({ 0: 'F-1 70 03', 6: 'F-1 45 03', 8: 'G#1 60 03 G10', 10: 'F-1 50 03', 14: 'D#1 55 03 G10' }),
    0x09: ph({ 0: 'F-1 70 03', 7: 'C-2 50 03 G10', 10: 'D#1 50 03', 12: 'F-1 60 03' }),
    0x0a: ph({ 0: 'A#0 70 03', 6: 'A#0 45 03', 8: 'C#1 60 03 G10', 12: 'F-1 55 03 G10' }),
    0x0b: ph({ 0: 'C-1 70 03', 6: 'C-1 45 03', 8: 'D#1 60 03 G10', 12: 'G-1 55 03 G10', 14: 'E-1 45 03 G10' }),
    0x0c: ph({ 0: 'F-2 50 04 F30', 8: 'F-2 40 04 F70', 12: 'G#2 45 04 G10 F90' }),
    0x0d: ph({ 0: 'A#1 50 04 F30', 8: 'C#2 45 04 G10 F80' }),
    0x0e: ph({ 0: 'C-2 50 04 F40', 8: 'D#2 45 04 G10 F90' }),
    0x0f: ph({ 0: 'F-3 40 05' }),
    0x10: ph({ 0: 'A#2 40 05' }),
    0x11: ph({ 0: 'C-3 40 05' }),
    0x12: ph({ 0: 'C-5 45 06', 3: 'G#4 35 06', 6: 'G-4 40 06', 10: 'F-4 45 06 V20', 14: 'D#4 30 06' }),
    0x13: ph({ 2: 'F-4 40 06', 4: 'G-4 35 06', 6: 'G#4 45 06', 10: 'C-5 40 06 V20', 13: 'A#4 30 06' }),
    0x14: ph({ 0: 'C#5 45 06', 3: 'C-5 35 06', 6: 'A#4 40 06', 10: 'F-4 40 06 V20' }),
    0x15: ph({ 0: 'C-5 40 06', 4: 'A#4 35 06', 8: 'G-4 45 06', 12: 'E-4 35 06 V30' }),
    0x16: ph({ 0: 'C-4 50 07' }),
  };
  const chains = {
    0x00: chain(0x00, 0x00, 0x00, 0x01), 0x01: chain(0x00, 0x01, 0x02, 0x03), 0x02: chain(0x04, 0x04, 0x04, 0x05), 0x03: chain(0x06, 0x06, 0x06, 0x06),
    0x04: chain(0x07, 0x07, 0x07, 0x07), 0x05: chain(0x08, 0x09, 0x0a, 0x0b), 0x06: chain(0x0c, 0x0c, 0x0d, 0x0e), 0x07: chain(0x0f, 0x0f, 0x10, 0x11),
    0x08: chain(0x12, 0x13, 0x14, 0x15), 0x09: chain(0x12, 0x13, 0x14, 0x16),
  };
  return {
    ...base('ROLLING SOUL', 172, 52, { root: 5, scale: 2 }),
    song: songRows([
      [null, null, null, 0x04, null, null, 0x07, 0x09],
      [0x01, 0x02, 0x03, 0x04, 0x05, null, 0x07, 0x08],
      [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, null],
      [0x00, null, null, 0x04, null, null, 0x07, 0x08],
      [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08],
    ]),
    chains,
    phrases,
    tracks: trackList(['BREAK', 'KICK', 'SNARE', 'SHAKER', 'SUB', 'REESE', 'PAD', 'BELL'], [0xc8, 0xb0, 0x98, 0x90, 0xc8, 0xa0, 0xa8, 0xa8]),
    instruments: {
      0x01: samplerPreset('CHOPS'), 0x02: kitPreset('JUNGLE'), 0x03: synthPreset('SUB BASS'), 0x04: synthPreset('REESE'),
      0x05: samplerPreset('PAD'), 0x06: synthPreset('FM BELL'), 0x07: synthPreset('RISER'),
    },
    fx: effects([
      [0, 0, 'saturator', [110, 190, 200]], [0, 1, 'compressor', [150, 70, 220]],
      [5, 0, 'filterdrive', [120, 90, 120]],
      [6, 0, 'sidechain', [1, 200, 90]], [6, 1, 'reverb', [160, 150, 110]],
      [7, 0, 'pingpong', [4, 70, 80]], [7, 1, 'reverb', [130, 160, 90]],
    ]),
  };
}

/** The factory songs of the LOAD list; NIGHT BUS (the first demo) stays at the end. */
export const DEMOS = [
  { name: 'DUSTY CRATES', make: dustyCrates },
  { name: 'VELVET HOUR', make: velvetHour },
  { name: 'ROLLING SOUL', make: rollingSoul },
  { name: 'NIGHT BUS', make: createDemo },
];

/** One of the three new demos, at random. */
export function randomDemo() {
  return DEMOS[Math.floor(Math.random() * 3)].make();
}
