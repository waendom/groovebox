import { play, migrateProject, setup, NOTE_OFF } from './h.mjs';
const rows = [];
for (const s of setup.STYLES) { const cell = {};
  for (const deep of [1, 2]) { const p = migrateProject(setup.bandSong(s.id)); p.band.mode = 'EVOLVE'; p.band.play = deep; const bars = 64, out = {}; const seen = new Set();
    const r = play(p, bars, { before(pl) { const b = pl.band; if (deep === 2 && b.cue && !seen.has(b.bar)) { seen.add(b.bar); for (const i of b.cue.out) out[p.band.players[i].role] = (out[p.band.players[i].role] ?? 0) + 1; } } });
    const c = {}, v = {}; for (const x of r.heard) if (x.st.n !== NOTE_OFF) { c[x.role] = (c[x.role] ?? 0) + 1; v[x.role] = (v[x.role] ?? 0) + x.v; }
    for (const k of Object.keys(c)) (cell[k] ??= [])[deep - 1] = `${(c[k] / (bars - (out[k] ?? 0))).toFixed(1)}/${(v[k] / c[k]).toFixed(2)}${out[k] ? '(' + out[k] + ')' : ''}`; }
  console.log(s.id.padEnd(12), Object.entries(cell).map(([k, [a, b]]) => `${k} ${a} -> ${b}`).join('  ')); }
