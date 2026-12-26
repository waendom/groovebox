import { play, migrateProject, setup, NOTE_OFF, memory } from './h.mjs';
// how alike sections are, per player: same kind (A-A) against other kind (A-B), inside a round
const tot = {};
for (const s of setup.STYLES) for (const seed of [7, 21]) { const p = migrateProject(setup.bandSong(s.id)); p.band.mode = 'EVOLVE'; p.band.seed = seed; const letters = [];
  const outs = []; const r = play(p, 32, { before(pl, i) { const b = pl.band; if (b.story) { letters[b.bar >> 2] = b.story.letter; (outs[b.bar >> 2] ??= new Set()); for (const o of b.cue.out) outs[b.bar >> 2].add(p.band.players[o].role); if (b.front) outs[b.bar >> 2].add(p.band.players[b.front]?.role); } } });
  for (const role of ['BASS', 'KEYS', 'GUITAR', 'DRUMS']) { const sec = (n) => { const set = new Set(); for (const x of r.heard) if (x.role === role && x.st.n !== NOTE_OFF && x.at >> 6 === n && (x.at & 63) < 44) set.add(role === 'DRUMS' ? (x.at & 63) + ':' + x.n : x.at & 63); return set; };
    for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { if (outs[a].has(role) || outs[b].has(role)) continue; const A = sec(a), B = sec(b); if (!A.size || !B.size) continue; const both = [...A].filter((x) => B.has(x)).length, sim = both / (A.size + B.size - both); const k = role + (letters[a] === letters[b] ? ' same' : ' other'); (tot[k] ??= []).push(sim); } } }
for (const [k, l] of Object.entries(tot).sort()) console.log(k.padEnd(14), (l.reduce((a, b) => a + b, 0) / l.length).toFixed(2), l.length);
