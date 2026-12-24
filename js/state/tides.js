// LONG TIDES: an example for long phrases, granular sound, groups and bank B. Eight bars of chords, bass and melody are
// written as phrases of 128 steps; the hands go round every 12 steps and the glass every 20, so they meet the bar line
// somewhere else each time. A GRAIN pad plays a sample's inside, another GRAIN instrument (track 8) takes up the end of
// what the vibraphone has just played.
import { emptyProject, chain, ph } from './demo.js';
import { parseNote } from './notes.js';
import { kitPreset, fmPreset, acousticPreset, GRAIN_PRESETS } from './presets.js';
import { defaultFx, fxSlot, chOf, GROUP_CH } from './fxdefs.js';
import { emptyStep } from './phrases.js';
import { setTracks } from './tracks.js';
import { setGroup, fillChannels } from './groups.js';

const grain = (name) => GRAIN_PRESETS.map((f) => f()).find((x) => x.name === name);
/** A phrase of n steps from { step: 'NOTE VOL LENGTH' } (LENGTH in steps; several notes joined by +). fx: { step: [c, a] } */
function long(n, inst, notes, fx = {}) {
  const out = Array.from({ length: n }, emptyStep);
  for (const [s, text] of Object.entries(notes)) {
    const [names, v, len] = text.split(' '), [first, ...more] = names.split('+').map(parseNote), st = out[s];
    Object.assign(st, { n: first, v: parseInt(v, 16), i: inst });
    if (len) st.len = len * 16;
    if (more.length) st.notes = more.map((x, i) => ({ n: x, v: Math.max(20, st.v - 5 * (i + 1)), len: st.len }));
  }
  for (const [s, [c, a]] of Object.entries(fx)) out[s].fx[0] = { c, a };
  out[0].i ??= inst;
  return out;
}

export function longTides() {
  const p = emptyProject();
  setTracks(p, 2 * 8);
  p.name = 'LONG TIDES';
  p.bpm = 86; p.swing = 54; p.seed = 31;
  p.key = { root: 9, scale: 2 }; // A minor
  const [drums, hands, bass, keys, vibes, glass, drift, echo, hats, ice] = Array.from({ length: 10 }, (_, i) => i + 1);
  p.instruments = { [drums]: kitPreset('STUDIO'), [hands]: kitPreset('HANDS'), [bass]: acousticPreset('UPRIGHT'), [keys]: fmPreset('E.PIANO'), [vibes]: acousticPreset('VIBES'),
    [glass]: fmPreset('PLUCK'), [drift]: grain('DRIFT'), [echo]: grain('ECHO OF'), [hats]: kitPreset('STUDIO'), [ice]: grain('GLACIER') };
  p.instruments[echo].p.src = 5; // it hears the vibraphone
  for (const k of [drums, hands, hats]) for (const x of p.instruments[k].pads) x.p.wander = 40;
  // Am9 Fmaj7 Cadd9 G6 | Dm9 Am7 Fmaj7 E7sus4, two chords a bar long each with a soft second stroke
  const chords = ['G-3+B-3+C-4+E-4', 'A-3+C-4+E-4', 'G-3+D-4+E-4', 'G-3+B-3+D-4+E-4', 'F-3+A-3+C-4+E-4', 'G-3+C-4+E-4', 'F-3+A-3+C-4+E-4', 'A-3+B-3+D-4'];
  const roots = ['A-1', 'F-1', 'C-2', 'G-1', 'D-2', 'A-1', 'F-1', 'E-1'], on = { 64: 'E-2', 96: 'C-2' };
  const comp = {}, walk = {};
  chords.forEach((c, b) => { comp[b * 16] = `${c} 4A 9`; comp[b * 16 + (b % 2 ? 11 : 10)] = `${c} 30 4`; });
  roots.forEach((n, b) => { walk[b * 16] = `${n} 64 7`; walk[b * 16 + 10] = `${n} 48 3`; if (on[b * 16]) walk[b * 16 + 14] = `${on[b * 16]} 40 2`; });
  p.phrases = {
    // drums: four bars, the last one with a turn; the hands: 12 steps
    0x10: [...ph({ 0: 'C-4 68 01', 4: 'D-4 58 01', 7: 'C-4 38 01', 10: 'C-4 5C 01', 12: 'D-4 5C 01' }), ...ph({ 0: 'C-4 66 01', 4: 'D-4 58 01', 9: 'D-4 18 01', 10: 'C-4 5A 01', 12: 'D-4 5C 01' }),
      ...ph({ 0: 'C-4 68 01', 4: 'D-4 58 01', 7: 'D-4 14 01', 8: 'C-4 3C 01', 11: 'C-4 58 01', 12: 'D-4 5C 01' }), ...ph({ 0: 'C-4 66 01', 4: 'D-4 58 01', 6: 'C-4 40 01', 10: 'C-4 5A 01', 12: 'D-4 5C 01', 14: 'D-4 28 01', 15: 'D-4 38 01' })],
    0x20: long(12, hands, { 0: 'D-4 3C', 3: 'C-4 2C', 5: 'C#4 34', 8: 'D-4 30', 10: 'C-4 26' }),
    0x30: long(128, bass, walk),
    0x40: long(128, keys, comp, { 112: ['FXO', 0x11], 126: ['FXO', 0x10] }), // GRAIN FREEZE (slot B) holds the last chord
    0x50: long(128, vibes, { 0: 'E-4 50 6', 6: 'G-4 44 2', 8: 'A-4 58 8', 18: 'C-5 58 7', 26: 'A-4 48 5', 32: 'G-4 54 10', 44: 'E-4 44 4', 48: 'D-4 50 12',
      68: 'F-4 44 2', 70: 'A-4 4C 2', 72: 'C-5 54 4', 76: 'E-5 60 10', 88: 'D-5 54 2', 90: 'C-5 4C 2', 92: 'A-4 54 7', 100: 'A-4 48 2', 102: 'G-4 48 2', 104: 'E-4 54 10', 116: 'B-3 40 4', 122: 'E-4 4C 6' }),
    0x60: long(20, glass, { 0: 'A-4 34 2', 3: 'E-5 2C 2', 6: 'D-5 28 2', 9: 'G-4 30 2', 13: 'C-5 2C 2', 17: 'E-4 28 2' }),
    0x70: long(128, drift, { 0: 'A-3+E-4 48 30', 32: 'G-3+E-4 48 30', 64: 'A-3+F-4 48 30', 96: 'A-3+E-4 44 30' }),
    // the echo answers where the melody waits
    0x80: long(128, echo, { 54: 'D-4+G-4 50 10', 112: 'B-3+E-4 50 14' }),
    0x90: ph({ 2: 'F-4 34 09', 6: 'F-4 3C 09', 9: 'F-4 1C --', 10: 'F-4 38 09', 14: 'F#4 30 09' }),
    0xa0: long(64, ice, { 0: 'E-4+B-4 30 28', 32: 'D-4+G-4 2C 28' }),
  };
  p.chains = {
    0x10: chain(0x10, 0x10), 0x20: chain(...Array(8).fill(0x20)), 0x30: chain(0x30), 0x40: chain(0x40), 0x50: chain(0x50), 0x60: chain(...Array(4).fill(0x60)),
    0x70: chain(0x70), 0x80: chain(0x80), 0x90: chain(0x90), 0xa0: chain(0xa0),
  };
  const row = (...on) => Array.from({ length: 16 }, (_, t) => (on.includes(t + 1) ? (t + 1) * 16 : null));
  p.song[0] = row(4, 6, 7);
  p.song[1] = row(1, 2, 3, 4, 6, 7, 9);
  p.song[2] = row(1, 2, 3, 4, 5, 7, 8, 9);
  p.song[3] = row(1, 2, 3, 4, 5, 6, 8, 9, 10);
  p.song[4] = row(2, 4, 5, 7, 8, 10);
  ['DRUMS', 'HANDS', 'BASS', 'KEYS', 'VIBES', 'GLASS', 'DRIFT', 'ECHO', 'HATS', 'ICE'].forEach((name, i) => { p.tracks[i].name = name; p.tracks[i].vol = [0xc4, 0x9c, 0xcc, 0xa0, 0xb8, 0x88, 0x80, 0x98, 0xa0, 0x68][i]; });
  p.fx = defaultFx();
  fillChannels(p);
  const put = (t, s, type, vals, on = true) => { p.fx[chOf(t - 1)].slots[s] = fxSlot(type, on, vals); };
  put(4, 1, 'grainhold', [150, 90, 200], false);
  put(5, 1, 'graindelay', [4, 19, 90]);
  put(6, 0, 'grainbeat', [1, 170, 90]);
  put(6, 1, 'graincloud', [130, 110, 90]);
  // two groups: the drums share a level, what floats shares one room
  for (const t of [1, 2, 9]) setGroup(p, t - 1, 0);
  for (const t of [6, 7, 8, 10]) setGroup(p, t - 1, 1);
  p.groups[0].name = 'DRUMS'; p.groups[1].name = 'AIR';
  p.fx[GROUP_CH + 1].slots[0] = fxSlot('reverb', true, [120, 170, 90]);
  p.master.verb = 30;
  return p;
}
