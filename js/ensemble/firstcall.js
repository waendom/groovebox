// FIRST CALL: sixteen bars written for this band, to hear and to test what listening does. By hand are only
// the kick, a short melody and the chords; drums, bass, keys and the answering horn are played by musicians.
// `listening` false is version A (every connection silent), true is version B; nothing else differs.
//   bars 1-4    kick and bass: the bass goes with the kick, wherever it is moved to
//   bars 5-8    melody and room: the keys make room, the horn takes up the call in the gaps
//   bars 9-12   Dm7, G7, Cmaj7: target notes, and the drummer picks up how the bass ends
//   bars 13-16  break, one fill, everybody in together, the call comes back
import { emptyProject, ph, chain } from '../state/demo.js';
import { kitPreset, fmPreset, acousticPreset, CLASSIC_PRESETS } from '../state/presets.js';
import { defaultBand, defaultPlayer } from '../state/band.js';

export const PARTS = { drums: 1, bass: 2, keys: 3, melody: 4, horn: 5 };

export function firstCall({ listening = true } = {}) {
  const p = emptyProject(), { drums, bass, keys, melody, horn } = PARTS;
  p.name = 'FIRST CALL';
  p.bpm = 100;
  p.seed = 11;
  p.key = { root: 0, scale: 1 };
  p.instruments = {
    [drums]: kitPreset('STUDIO'), [bass]: CLASSIC_PRESETS.map((f) => f()).find((x) => x.name === 'FINGER'), [keys]: fmPreset('E.PIANO'),
    [melody]: acousticPreset('TRUMPET'), [horn]: acousticPreset('SAX'),
  };
  p.phrases = {
    // the kick is the user's; snare, hats and fills are the drummer's
    0x00: ph({ 0: 'C-4 74 01', 7: 'C-4 5C 01', 10: 'C-4 68 01' }),
    0x01: ph({ 0: 'C-4 74 01', 6: 'C-4 5C 01', 8: 'C-4 6C 01' }),
    // empty: whoever has the track plays there
    0x10: ph({}), 0x20: ph({}), 0x40: ph({}),
    // a full line, then a call and room to answer it, twice
    0x30: ph({ 0: 'A-4 60 04', 2: 'C-5 58 04', 3: 'D-5 5C 04', 4: 'E-5 6C 04', 6: 'D-5 58 04', 8: 'C-5 60 04', 10: 'D-5 58 04', 11: 'E-5 60 04', 12: 'G-5 70 04', 14: 'E-5 58 04' }),
    0x31: ph({ 0: 'D-5 68 04', 3: 'F-5 70 04', 4: 'E-5 64 04', 6: 'C-5 60 04', 8: 'OFF' }),
    0x32: ph({ 0: 'B-4 60 04', 2: 'D-5 58 04', 4: 'F-5 6C 04', 5: 'E-5 58 04', 6: 'D-5 58 04', 8: 'B-4 60 04', 10: 'D-5 5C 04', 12: 'G-5 70 04', 13: 'F-5 5C 04', 14: 'D-5 5C 04' }),
    0x33: ph({ 0: 'E-5 68 04', 3: 'G-5 70 04', 4: 'E-5 64 04', 6: 'C-5 60 04', 8: 'OFF' }),
    0x34: ph({ 0: 'E-5 68 04', 3: 'D-5 60 04', 4: 'C-5 70 04', 10: 'OFF' }),
    0x35: ph({}),
  };
  p.chains = {
    0x00: chain(0x00, 0x00, 0x00, 0x01), 0x01: chain(0x01, 0x01, 0x01, 0x01), 0x02: chain(0x00, 0x01),
    0x10: chain(0x10, 0x10, 0x10, 0x10), 0x20: chain(0x20, 0x20, 0x20, 0x20), 0x40: chain(0x40, 0x40, 0x40, 0x40),
    0x12: chain(0x10, 0x10), 0x22: chain(0x20, 0x20), 0x42: chain(0x40, 0x40),
    0x30: chain(0x35, 0x35, 0x35, 0x35), 0x31: chain(0x30, 0x31, 0x32, 0x33), 0x32: chain(0x35, 0x35), 0x33: chain(0x31, 0x34),
  };
  const e = [null, null, null];
  p.song[0] = [0x00, 0x10, 0x20, 0x30, 0x40, ...e];
  p.song[1] = [0x01, 0x10, 0x20, 0x31, 0x40, ...e];
  p.song[2] = [0x00, 0x10, 0x20, 0x30, 0x40, ...e];
  p.song[3] = [0x02, 0x12, 0x22, 0x32, 0x42, ...e];
  p.song[4] = [0x02, 0x12, 0x22, 0x33, 0x42, ...e];
  ['DRUMS', 'BASS', 'KEYS', 'MELODY', 'HORN'].forEach((name, i) => { p.tracks[i].name = name; });
  [0xb8, 0xd0, 0x98, 0xc5, 0xb8].forEach((v, i) => { p.tracks[i].vol = v; });
  const b = p.band = defaultBand(11);
  b.on = 1;
  b.mode = 'REPEAT';
  b.play = Number(listening); // (true: beat by beat; 2: DEEP)
  b.style = null;
  b.home = [drums, bass, keys, melody, horn, null, null, null];
  const player = (role, uid, prof, more) => ({ ...defaultPlayer(role, uid, prof), ...more });
  b.players = {
    [drums]: player('DRUMS', 1, 'pocket', { auto: 72, energy: 58 }), [bass]: player('BASS', 2, 'melodic', { auto: 75 }), [keys]: player('KEYS', 3, 'soul', { auto: 72, energy: 60 }),
    [melody]: player('LEAD', 4, 'singer', { auto: 0 }), [horn]: player('WINDS', 5, 'reply', { auto: 80 }),
  };
  const link = (from, to, how, amt, win) => ({ a: from, b: to, how, amt, win, on: 1 });
  b.links = [
    link(drums, bass, 0, 85, 0), link(melody, keys, 1, 85, 0), link(melody, horn, 2, 95, 1), link(melody, horn, 1, 90, 0), link(horn, drums, 2, 70, 1), link(bass, drums, 2, 70, 1),
    link(melody, drums, 1, 45, 0), link(melody, drums, 3, 40, 1), link(horn, keys, 1, 50, 0),
  ];
  const at = (len, ...list) => ({ len, list: list.map(([bar, r, n]) => ({ at: bar * 16, r, n })) });
  b.chords = {
    0: at(4, [0, 9, 'MIN7'], [2, 2, 'MIN7'], [3, 4, 'DOM7']), 1: at(4, [0, 9, 'MIN7'], [1, 2, 'MIN7'], [2, 7, 'DOM7'], [3, 0, 'MAJ7']),
    2: at(4, [0, 2, 'MIN7'], [1, 7, 'DOM7'], [2, 0, 'MAJ7']), 3: at(2, [0, 5, 'MAJ7'], [1, 4, 'DOM7']), 4: at(2, [0, 2, 'MIN7'], [1, 0, 'MAJ7']),
  };
  b.form = { 3: { brk: 8, fill: drums }, 0: { int: 50 }, 4: { int: 75 } };
  p.master = { ...p.master, verb: 22 };
  return p;
}
