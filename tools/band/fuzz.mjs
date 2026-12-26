import { play, migrateProject, setup, NOTE_OFF, copy } from './h.mjs';
import { song } from './user.mjs';
const { defaultJam } = await import('../../js/ensemble/jam.js');
const { movingParts } = await import('../../js/ensemble/moving.js');
let r = 1; const rnd = () => (r = Math.imul(r ^ (r >>> 15), 0x2c1b3c6d) + 0x297a2d39 | 0, (r >>> 0) / 4294967296), pick = (l) => l[Math.floor(rnd() * l.length)];
let n = 0, notes = 0;
for (let i = 0; i < 400; i++) { r = i + 1;
  let p = i % 5 === 0 ? song() : i % 17 === 1 ? migrateProject(movingParts()) : migrateProject(setup.bandSong(pick(setup.STYLES).id));
  const b = p.band; b.play = 2; b.on = 1; b.mode = pick(['REPEAT', 'EVOLVE', 'FREE JAM']); b.seed = Math.floor(rnd() * 9999);
  if (rnd() < .4) { b.jam = { ...defaultJam(), glide: pick([0, 2]) }; for (const k of Object.keys(b.jam)) if (typeof b.jam[k] === 'number' && k !== 'glide') b.jam[k] = pick([0, 25, 50, 75, 100]); }
  if (rnd() < .3) { b.cond.on = 1; b.cond.change = Math.floor(rnd() * 101); }
  for (const k of Object.keys(b.players)) { if (rnd() < .15) delete b.players[k]; else { const x = b.players[k]; if (rnd() < .2) x.auto = pick([0, 20, 50, 100]); if (rnd() < .2) x.skill = pick([0, 100]); if (rnd() < .2) x.vari = pick([0, 100]); if (rnd() < .1) x.open = 1; } }
  if (rnd() < .3) p.song[1] = [...p.song[0]]; if (rnd() < .2) { p.song[1] = [...p.song[0]]; p.song[1][pick([0, 1, 2])] = null; }
  if (rnd() < .3) b.form[0] = { brk: pick([0, 4, 8, 16]), int: pick([0, 60, 100]), ...(rnd() < .5 ? { fill: -1 } : {}), ...(rnd() < .4 ? { lead: Number(pick(Object.keys(b.players)) ?? 1) } : {}) };
  if (rnd() < .2) p.tracks[pick([0, 1, 2, 3])].mute = true;
  p = migrateProject(p);
  const opts = pick([{ mode: 'song', row: 0 }, { mode: 'song', row: 0 }, { mode: 'song', row: 0 }, { mode: 'chain', track: 0, chainId: p.song[0].find((c) => c !== null), row: 0 }, { mode: 'phrase', track: 1, phraseId: Number(Object.keys(p.phrases)[0]), row: 0 }]);
  const once = () => play(copy(p), 20, { opts, salt: 5, before(pl, s) { const q = pl.p.band; if (i % 7 === 0 && s === 100) q.play = 1; if (i % 7 === 0 && s === 170) q.play = 2; if (i % 11 === 0 && s === 90) { const k = Object.keys(q.players)[0]; delete q.players[k]; q.links = q.links.filter((l) => l.a != k && l.b != k); } if (i % 6 === 0 && s % 16 === 4 && !pl.d?.has(s)) { (pl.d ??= new Set()).add(s); pl.band.live(pl, 99, 60 + s % 12, .7, pl.next); } if (i % 13 === 0 && s === 130) pl.band.stopAll(1); } });
  try { const a = once(); n++; for (const x of a.heard) { notes++; if (x.st.n === NOTE_OFF) continue; if (!(Number.isFinite(x.n) && x.v > 0 && x.v <= 1 && Math.abs(x.st.micro ?? 0) <= 46 && (x.st.len === undefined || x.st.len >= 1) && Number.isInteger(x.st.n))) throw new Error('bad ' + JSON.stringify(x)); }
    if (i % 4 === 0) { const c = once(); if (JSON.stringify(c.heard) !== JSON.stringify(a.heard)) throw new Error('not the same twice'); }
    const B = a.pl.band; if (B.states.size > 24 || B.book.list.length > 12 || B.said.length > 40) throw new Error('grows');
  } catch (e) { console.log(i, opts.mode, b.mode, e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log(n, 'songs', notes, 'notes');
