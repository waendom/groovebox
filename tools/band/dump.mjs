import { play, migrateProject, setup, NOTE_OFF } from './h.mjs';
import { writeFileSync } from 'node:fs';
const [id, mode = 'EVOLVE', bars = '32', deep = '2', out = 'roll.json', seed = '7'] = process.argv.slice(2);
const p = migrateProject(setup.bandSong(id)); p.band.mode = mode; p.band.play = Number(deep); p.band.seed = Number(seed);
const st = [], said = [];
const r = play(p, Number(bars), { salt: 5, before(pl, i) { const b = pl.band; if (b.story && st.length <= b.bar && b.bar >= 0) { st[b.bar] = { letter: b.story.letter, nth: b.story.nth, round: b.story.round, t: b.story.t, bound: b.story.bound, front: p.band.players[b.front]?.role ?? null, fill: b.cue.fill ? [p.band.players[b.cue.fill.by]?.role, b.cue.fill.from] : null, turns: [...(b.cue.turns ?? [])].map(([k, x]) => [p.band.players[k].role, x.kind, x.from]), push: b.cue.push?.at ?? null, out: b.cue.out.map((k) => p.band.players[k]?.role), brk: b.cue.brk }; }
  for (const x of b.said) if (!x.seen) { x.seen = 1; said.push([x.bar + 1, x.beat + 1, x.role, x.text]); } } });
const kits = {};
const notes = r.heard.filter((x) => x.st.n !== NOTE_OFF).flatMap((x) => [{ n: x.n, v: x.v, len: x.st.len }, ...(x.st.notes ?? []).map((y) => ({ n: y.n, v: y.v / 127, len: y.len }))].map((y) => { const kit = p.instruments[x.inst].type === 'kit'; return [x.at, x.role, kit ? (r.pl.band.parts ? Object.entries(p.band.players[x.inst].kit ?? 0).length : 0) : 0, y.n, y.v, (y.len ?? 32) / 16, kit ? 1 : 0, kit ? p.instruments[x.inst].pads[y.n - 60]?.name ?? '' : '', x.st.why ?? '']; }));
writeFileSync(out, JSON.stringify({ id, bars: Number(bars), notes, st, said, roles: [...new Set(r.heard.map((x) => x.role))] }));
if (process.env.SAY) for (const s of said) console.log(...s);
if (process.env.ST) st.forEach((s, i) => console.log(i + 1, s.letter + s.nth, 'r' + s.round, s.t.toFixed(2), 'b' + s.bound, s.front, s.fill ? 'FILL ' + s.fill : '', s.turns.map((x) => x.join(':')).join(' '), s.push ?? '', s.out.join(',')));
