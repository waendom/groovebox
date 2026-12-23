// Ready-made bands: who plays, with which profile and sound, who listens to whom, and a chord progression.
// All tunes come from the players; there is no arrangement in here. Progressions are written for the tonic
// `key` and move with the song's key. Links: [listener hears, listener, how (listen.js HOWS), amount, window].
import { kitPreset, synthPreset, fmPreset, ACOUSTIC_PRESETS, CLASSIC_PRESETS, VOCAL_PRESETS, SAMPLER_PRESETS, KIT_PRESETS } from '../state/presets.js';

import { LEARNED } from './learned.js';

const WITH = 0, ROOM = 1, ANSWER = 2, LOUD = 3, AGAINST = 4;
const find = (list, name) => () => list.map((f) => f()).find((x) => x.name === name);
const ac = (name) => find(ACOUSTIC_PRESETS, name), fm = (name) => () => fmPreset(name), sy = (name) => () => synthPreset(name), cl = (name) => find(CLASSIC_PRESETS, name);
const vo = (name) => find(VOCAL_PRESETS, name), sm = (name) => find(SAMPLER_PRESETS, name), kit = (name) => () => kitPreset(name);

/** A kit put together from pads of the factory kits: [kit, pad name, new values]. */
const mixed = (name, tag, pads) => () => {
  const all = Object.fromEntries(KIT_PRESETS.map((f) => f()).map((k) => [k.name, k]));
  const list = pads.map(([from, pad, p]) => { const x = JSON.parse(JSON.stringify(all[from].pads.find((q) => q.name === pad))); Object.assign(x.p, p ?? {}); return x; });
  return { ...all[pads[0][0]], name, tag, pads: list };
};
const CLUB = mixed('CLUB KIT', 'CLUB', [
  ['BOOM BAP', 'KICK', { decay: 118, level: 190, drive: 0, noise: 20 }], ['BOOM BAP', 'KIK 2', { level: 170 }], ['BOOM BAP', 'SNARE', { level: 176, decay: 118 }], ['DNB', 'GHOST', { level: 150 }],
  ['909 KIT', 'RIM', { level: 150 }], ['HOUSE', 'CL HH', { level: 128 }], ['HOUSE', 'OP HH', { level: 112 }], ['909 KIT', 'RIDE', { level: 142, decay: 214 }],
  ['909 KIT', 'TOM H', { level: 160 }], ['909 KIT', 'TOM M', { level: 160 }], ['909 KIT', 'TOM L', { level: 166 }], ['909 KIT', 'CRASH', { level: 118 }],
  ['BOOM BAP', 'TAMB', { level: 120 }], ['808 KIT', 'COWBL', { level: 110 }], ['808 KIT', 'CONGA', { level: 150 }], ['808 KIT', 'LO CNG', { level: 150 }],
]);

export const STYLES = [
  { id: 'JAZZ', about: 'SWING, WALKING BASS, ROOM FOR THE SOLO', bpm: 138, key: { root: 0, scale: 0 }, tonic: 0,
    chords: { len: 8, list: ['2 MIN7', '7 DOM7', '0 MAJ7', '0 MAJ7', '4 M7B5', '9 DOM7', '2 MIN7', '7 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'swing', sound: CLUB, vol: 0xea }, { role: 'BASS', prof: 'walker', sound: ac('WALKING'), vol: 0xb9 }, { role: 'KEYS', prof: 'comp', sound: ac('PIANO'), vol: 0xbc },
      { role: 'LEAD', prof: 'motif', sound: ac('TP SOFT'), vol: 0xf9 }, { role: 'WINDS', prof: 'reply', sound: ac('SAX'), vol: 0xb4 },
    ],
    links: [['LEAD', 'KEYS', ROOM, 80, 0], ['LEAD', 'DRUMS', ROOM, 55, 0], ['LEAD', 'DRUMS', ANSWER, 60, 1], ['BASS', 'DRUMS', ANSWER, 45, 1], ['LEAD', 'WINDS', ANSWER, 90, 1], ['LEAD', 'WINDS', ROOM, 90, 0],
      ['WINDS', 'LEAD', ROOM, 70, 0], ['WINDS', 'KEYS', ROOM, 60, 0], ['LEAD', 'DRUMS', LOUD, 50, 1], ['DRUMS', 'KEYS', WITH, 30, 0], ['KEYS', 'LEAD', ANSWER, 25, 1]] },
  { id: 'FUNK', about: 'THE ONE, AND SIXTEENTHS THAT INTERLOCK', bpm: 104, key: { root: 4, scale: 3 }, tonic: 4,
    chords: { len: 4, list: ['4 MIN7', '4 MIN7', '9 DOM7', '9 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'one', sound: kit('JUNGLE'), vol: 0xb8 }, { role: 'BASS', prof: 'theone', sound: cl('FINGER'), vol: 0xd8 }, { role: 'KEYS', prof: 'clav', sound: fm('PLUCK'), vol: 0x87 },
      { role: 'GUITAR', prof: 'scratch', sound: ac('STEEL BR'), vol: 0xb5 }, { role: 'WINDS', prof: 'section', sound: fm('BRASS'), vol: 0xaa }, { role: 'LEAD', prof: 'riff', sound: ac('SAX LEAD'), vol: 0xbe },
    ],
    links: [['DRUMS', 'BASS', WITH, 85, 0], ['BASS', 'DRUMS', ANSWER, 65, 1], ['BASS', 'KEYS', AGAINST, 55, 0], ['DRUMS', 'GUITAR', WITH, 40, 0], ['LEAD', 'KEYS', ROOM, 70, 0], ['LEAD', 'GUITAR', ROOM, 35, 0],
      ['LEAD', 'WINDS', ANSWER, 80, 1], ['LEAD', 'WINDS', ROOM, 90, 0], ['WINDS', 'LEAD', ROOM, 80, 0], ['LEAD', 'DRUMS', ROOM, 40, 0], ['DRUMS', 'WINDS', WITH, 50, 0]] },
  { id: 'HIP-HOP', about: 'A LAZY LOOP THAT NEVER SITS QUITE STRAIGHT', bpm: 88, key: { root: 5, scale: 2 }, tonic: 5,
    chords: { len: 4, list: ['5 MIN9', '1 MAJ9', '10 MIN7', '3 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'dusty', sound: kit('BOOM BAP'), vol: 0xc0 }, { role: 'BASS', prof: 'lowslow', sound: ac('BASS RUB'), vol: 0xd8 }, { role: 'KEYS', prof: 'dust', sound: fm('E.PIANO'), vol: 0xa8 },
      { role: 'LEAD', prof: 'few', sound: ac('VIBES'), vol: 0xd5 }, { role: 'PAD', prof: 'breathe', sound: sy('WARM PAD'), vol: 0x7e },
    ],
    links: [['DRUMS', 'BASS', WITH, 60, 0], ['LEAD', 'KEYS', ROOM, 60, 0], ['BASS', 'DRUMS', ANSWER, 35, 2], ['KEYS', 'LEAD', ANSWER, 45, 1], ['KEYS', 'LEAD', ROOM, 40, 0], ['LEAD', 'PAD', ROOM, 40, 1]] },
  { id: 'TECHNO', about: 'LAYERS OVER A KICK THAT NEVER MOVES', bpm: 132, key: { root: 9, scale: 2 }, tonic: 9,
    chords: { len: 4, list: ['9 MIN9', '9 MIN9', '9 MIN9', '0 MIN9'] },
    players: [
      { role: 'DRUMS', prof: 'four', sound: kit('909 KIT'), vol: 0xc4 }, { role: 'BASS', prof: 'offbeat', sound: sy('FAT BASS'), vol: 0xce }, { role: 'KEYS', prof: 'stab', sound: sy('PLUCK'), vol: 0x98 },
      { role: 'ARP', prof: 'three', sound: fm('GLASS'), vol: 0xae }, { role: 'LEAD', prof: 'signal', sound: sy('SQR LEAD'), vol: 0xb5 }, { role: 'PAD', prof: 'wash', sound: sy('STRINGS'), vol: 0x77 },
    ],
    links: [['DRUMS', 'BASS', ROOM, 85, 0], ['KEYS', 'LEAD', ROOM, 60, 0], ['LEAD', 'KEYS', ROOM, 50, 0], ['LEAD', 'ARP', ROOM, 60, 1], ['KEYS', 'DRUMS', ANSWER, 45, 1], ['DRUMS', 'KEYS', AGAINST, 60, 0]],
    cond: { on: 1, change: 45 } },
  { id: 'DNB', about: 'FAST DRUMS, SLOW HARMONY, BASS IN BETWEEN', bpm: 172, key: { root: 5, scale: 2 }, tonic: 5,
    chords: { len: 8, list: ['5 MIN9', '', '1 MAJ7', '', '8 MAJ9', '', '3 SUS4', '3 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'break', sound: kit('DNB'), vol: 0xc4 }, { role: 'BASS', prof: 'roller', sound: sy('REESE'), vol: 0xb4 }, { role: 'PAD', prof: 'wash', sound: sy('WARM PAD'), vol: 0x88 },
      { role: 'LEAD', prof: 'signal', sound: fm('FM BELL'), vol: 0xab }, { role: 'KEYS', prof: 'stab', sound: sm('STAB'), vol: 0x8d, knobs: { energy: 35 } },
    ],
    links: [['DRUMS', 'BASS', WITH, 45, 0], ['BASS', 'DRUMS', ANSWER, 60, 1], ['LEAD', 'KEYS', ROOM, 80, 1], ['LEAD', 'PAD', ROOM, 35, 1], ['KEYS', 'LEAD', ANSWER, 50, 1], ['LEAD', 'DRUMS', ROOM, 25, 0]] },
  { id: 'SOUL', about: 'A MOVING BASS UNDER A SINGING LINE', bpm: 112, key: { root: 0, scale: 1 }, tonic: 0,
    chords: { len: 4, list: ['0 MAJ', '9 MIN7', '5 MAJ7', '7 SUS4'] },
    players: [
      { role: 'DRUMS', prof: 'pocket', sound: CLUB, vol: 0xf2 }, { role: 'BASS', prof: 'melodic', sound: cl('FINGER'), vol: 0xb2 }, { role: 'KEYS', prof: 'soul', sound: ac('PIANO'), vol: 0x9c },
      { role: 'GUITAR', prof: 'backbeat', sound: ac('STEEL'), vol: 0x8c }, { role: 'LEAD', prof: 'singer', sound: vo('SOLO F A'), vol: 0xff }, { role: 'STRINGS', prof: 'answers', sound: cl('ENSEMBLE'), vol: 0x80 },
    ],
    links: [['LEAD', 'KEYS', ROOM, 60, 0], ['LEAD', 'BASS', ROOM, 20, 0], ['DRUMS', 'BASS', WITH, 40, 0], ['LEAD', 'STRINGS', ROOM, 90, 0], ['LEAD', 'DRUMS', ROOM, 60, 0], ['DRUMS', 'GUITAR', WITH, 70, 0], ['LEAD', 'KEYS', LOUD, 40, 1]] },
  { id: 'GOSPEL', about: 'A SHUFFLE THAT LIFTS WHEN THE VOICE DOES', bpm: 92, key: { root: 5, scale: 1 }, tonic: 5,
    chords: { len: 8, list: ['5 MAJ', '5 DOM7', '10 MAJ', '10 6TH', '5 MAJ', '2 MIN7', '7 DOM7', '0 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'church', sound: CLUB, vol: 0xce }, { role: 'BASS', prof: 'walker', sound: cl('FINGER'), vol: 0xb6 }, { role: 'KEYS', prof: 'testify', sound: fm('ORGAN'), vol: 0x88 },
      { role: 'LEAD', prof: 'singer', sound: vo('SOLO F A'), vol: 0xf8 }, { role: 'WINDS', prof: 'reply', sound: vo('CHOR F A'), vol: 0xc0 },
    ],
    links: [['LEAD', 'KEYS', ROOM, 55, 0], ['LEAD', 'KEYS', ANSWER, 70, 1], ['LEAD', 'WINDS', ANSWER, 95, 1], ['LEAD', 'WINDS', ROOM, 95, 0], ['LEAD', 'DRUMS', LOUD, 80, 1], ['LEAD', 'KEYS', LOUD, 80, 1], ['LEAD', 'DRUMS', ROOM, 50, 0], ['WINDS', 'LEAD', ROOM, 50, 0]] },
  { id: 'DUB', about: 'THE ONE STAYS EMPTY, THE BASS HAS THE TUNE', bpm: 142, key: { root: 9, scale: 2 }, tonic: 9,
    chords: { len: 4, list: ['9 MIN', '9 MIN', '2 MIN', '7 MAJ'] },
    players: [
      { role: 'DRUMS', prof: 'drop', sound: kit('LOFI KIT'), vol: 0xc0 }, { role: 'BASS', prof: 'dubspace', sound: sy('SUB BASS'), vol: 0xd8 }, { role: 'KEYS', prof: 'skank', sound: fm('ORGAN'), vol: 0x88 },
      { role: 'LEAD', prof: 'few', sound: ac('BLUES HP'), vol: 0xb5 },
    ],
    links: [['BASS', 'KEYS', ROOM, 25, 0], ['BASS', 'DRUMS', ANSWER, 60, 2], ['LEAD', 'KEYS', ROOM, 40, 0], ['BASS', 'LEAD', ROOM, 50, 1], ['DRUMS', 'BASS', AGAINST, 45, 0]], cond: { on: 1, change: 60 } },
  { id: 'AFRO', about: 'INTERLOCKED CYCLES, EVERYBODY LEAVES HOLES', bpm: 112, key: { root: 9, scale: 3 }, tonic: 9,
    chords: { len: 4, list: ['9 MIN7', '9 MIN7', '2 DOM7', '2 DOM7'] },
    players: [
      { role: 'DRUMS', prof: 'cycle', sound: CLUB, vol: 0xf5 }, { role: 'BASS', prof: 'tresillo', sound: cl('FINGER'), vol: 0xb9 }, { role: 'GUITAR', prof: 'tenor', sound: cl('MUTE GTR'), vol: 0x94 },
      { role: 'KEYS', prof: 'clav', sound: fm('ORGAN'), vol: 0x8b, knobs: { energy: 42 } }, { role: 'WINDS', prof: 'section', sound: fm('BRASS'), vol: 0x94 }, { role: 'PERC', prof: 'tumble', sound: kit('PERC KIT'), vol: 0xbf },
    ],
    links: [['DRUMS', 'BASS', ROOM, 45, 0], ['BASS', 'DRUMS', ANSWER, 40, 1], ['DRUMS', 'PERC', AGAINST, 60, 0], ['WINDS', 'KEYS', ROOM, 80, 0], ['BASS', 'KEYS', AGAINST, 45, 0], ['WINDS', 'DRUMS', LOUD, 40, 1], ['WINDS', 'GUITAR', ROOM, 25, 0]] },
  { id: 'SON', about: 'THE KEY RHYTHM RULES, THE BASS COMES EARLY', bpm: 94, key: { root: 2, scale: 2 }, tonic: 2,
    chords: { len: 4, list: ['2 MIN', '7 MIN', '9 DOM7', '9 DOM7'] },
    players: [
      { role: 'PERC', prof: 'clave', sound: kit('PERC KIT'), vol: 0xbc }, { role: 'BASS', prof: 'tresillo', sound: ac('UPRIGHT'), vol: 0xb6 }, { role: 'KEYS', prof: 'montuno', sound: ac('PIANO'), vol: 0xaf },
      { role: 'LEAD', prof: 'motif', sound: ac('TRUMPET'), vol: 0xd3 }, { role: 'WINDS', prof: 'reply', sound: ac('FLUTE'), vol: 0xaa },
    ],
    links: [['PERC', 'KEYS', WITH, 30, 0], ['PERC', 'BASS', WITH, 25, 0], ['LEAD', 'WINDS', ANSWER, 90, 1], ['LEAD', 'WINDS', ROOM, 90, 0], ['WINDS', 'LEAD', ROOM, 60, 0], ['LEAD', 'PERC', ANSWER, 50, 1], ['LEAD', 'KEYS', LOUD, 30, 1]] },
];
// learned bands: the sounds and chords of a built-in one, its players' measured profiles, and who was found
// to react to whom in the recordings
for (const b of LEARNED.bands) {
  const base = STYLES.find((s) => s.id === b.base) ?? STYLES[0], players = base.players.filter((x) => b.players[x.role]).map((x) => ({ ...x, prof: b.players[x.role] }));
  STYLES.push({ ...base, id: b.id, about: b.about, bpm: b.bpm, players, links: b.links.filter((l) => players.some((x) => x.role === l[0]) && players.some((x) => x.role === l[1])), learned: true });
}
export const styleOf = (id) => STYLES.find((s) => s.id === id) ?? null;
