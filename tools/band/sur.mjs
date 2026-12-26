import { play, migrateProject, setup, NOTE_OFF } from './h.mjs';
const { defaultJam } = await import('../../js/ensemble/jam.js');
for (const mode of ['REPEAT', 'EVOLVE']) for (const id of ['TECHNO', 'FUNK', 'JAZZ', 'DNB', 'SOUL', 'HIP-HOP']) { const row = [];
  for (const u of [0, 50, 100]) { const p = migrateProject(setup.bandSong(id)); p.band.mode = mode; p.band.jam = { ...defaultJam(), surprise: u }; const r = play(p, 16); const out = {};
    for (const role of ['DRUMS', 'BASS', 'KEYS', 'GUITAR', 'PAD']) { const bar = (b) => new Set(r.heard.filter((x) => x.st.n !== NOTE_OFF && x.at >> 4 === b && x.role === role).map((x) => x.at & 15)); let a = 0, n = 0; for (let b = 4; b < 16; b++) { const x = bar(b), y = bar(b - 4); for (const s of x) { n++; if (!y.has(s)) a++; } for (const s of y) if (!x.has(s)) a++; } if (n) out[role] = (a / n).toFixed(2); }
    row.push(JSON.stringify(out)); }
  console.log(mode, id, row.join('  ')); }
