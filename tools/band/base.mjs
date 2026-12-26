import { createHash } from 'node:crypto';
import { play, migrateProject, setup, firstCall, copy, demo } from './h.mjs';
const h = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12);
const out = {};
const run = (name, p, o = {}, bars = 40) => { if (p.band.play) p.band.play = 1; const r = play(p, bars, { salt: 5, ...o }); out[name] = h([r.log.map((x) => [x.tr, x.id, x.n ?? x.pad ?? 'off', Math.round(x.t * 1e6), x.v ?? 0]), r.heard.map((x) => [x.at, x.inst, x.st, x.n])]); };
const { ph, chain } = demo;
for (const s of setup.STYLES) for (const mode of ['REPEAT', 'EVOLVE', 'FREE JAM']) for (const listen of [0, 1]) {
  const p = migrateProject(setup.bandSong(s.id)); p.band.mode = mode; p.band.play = listen;
  if (s.cond) Object.assign(p.band.cond, { on: 1 }, s.cond);
  run(`${s.id} ${mode} ${listen}`, p);
  if (listen) { const q = migrateProject(setup.bandSong(s.id)); q.band.mode = mode; q.band.jam = { energy: 80, density: 65, tension: 90, space: 70, complex: 80, human: 60, surprise: 90, cohere: 75, glide: 2, rows: {} }; q.band.cond.on = 1; q.band.cond.change = 80; q.song[1] = [...q.song[0]]; q.band.form = { 0: { brk: 4, int: 80 } }; run(`${s.id} ${mode} jam`, q); }
}
for (const l of [true, false]) run(`FIRST CALL ${l}`, migrateProject(firstCall({ listening: l })), {}, 48);
console.log(JSON.stringify(out, null, 0));
