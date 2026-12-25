// The eight sliders of the JAM page without sound: node tests/jam-node.mjs
// The real Player and the real musicians; what each slider does is measured over several bands.
import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { migrateProject } from '../js/state/migrate.js';
import { bandSong } from '../js/ensemble/setup.js';
import { JAM, defaultJam, STILL, levels, Glide } from '../js/ensemble/jam.js';
import { kitParts } from '../js/ensemble/drums.js';
import { chordsAt, chordOn, mod12 } from '../js/ensemble/harmony.js';
import { NOTE_OFF } from '../js/state/notes.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));
function play(p, bars, { before = null } = {}) {
  const e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }),
    drum() {},
  };
  const pl = new Player(p, e, { clock: false });
  pl.startClock = () => {}; pl.lookahead = .001;
  const heard = [], tell = pl.band.heard.bind(pl.band);
  pl.band.heard = (q, tr, x) => { tell(q, tr, x); if (x.st && x.fired && !x.fired.skip && x.st.n !== null && x.st.n !== NOTE_OFF) heard.push({ at: pl.stepIndex, tr, inst: x.inst, st: x.st, n: x.fired.n, v: x.fired.vel }); };
  assert.ok(pl.start({ mode: 'song', row: 0 }));
  while (pl.stepIndex < bars * 16) { before?.(pl); e.now = Math.max(e.now, pl.next); pl.schedule(); }
  return { pl, heard: heard.filter((x) => x.at < bars * 16) };
}
const BANDS = ['TECHNO', 'FUNK', 'JAZZ', 'DNB', 'SOUL', 'HIP-HOP'];
const songs = Object.fromEntries(BANDS.map((id) => [id, migrateProject(bandSong(id))]));
const set = (id, jam, f = null) => { const p = copy(songs[id]); if (jam) p.band.jam = { ...defaultJam(), ...jam }; f?.(p); return p; };
const BARS = 16;
const cache = new Map();
const run = (id, jam = null) => { const k = id + JSON.stringify(jam); if (!cache.has(k)) cache.set(k, play(set(id, jam), BARS)); return cache.get(k); };
const roleOf = (id, x) => songs[id].band.players[x.inst].role;
const sum = (f, bands = BANDS) => bands.reduce((a, id) => a + f(id), 0);
const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
/** A slider at 0, 50 and 100 over all bands: measure(run, id) added up. */
const curve = (key, measure, bands = BANDS) => [0, 50, 100].map((v) => sum((id) => measure(run(id, { [key]: v }), id), bands));
const rises = (c, by, what) => { assert.ok(c[1] > c[0] * by && c[2] > c[1] * by, `${what}: ${c.map((x) => x.toFixed(2)).join(' < ')}`); return c.map((x) => (x < 10 ? x.toFixed(2) : Math.round(x))).join(' < '); };
const parts = Object.fromEntries(BANDS.map((id) => [id, Object.fromEntries(Object.entries(songs[id].instruments).filter(([, x]) => x.type === 'kit').map(([i, x]) => [i, kitParts(x)]))]));
/** Hits of a drum part. */
const drum = (r, id, part) => r.heard.reduce((a, x) => a + (parts[id][x.inst] ? [x.n, ...(x.st.notes ?? []).map((y) => y.n)].filter((n) => parts[id][x.inst][part]?.includes(n - 60)).length : 0), 0);
const lines = (r, id, ...roles) => r.heard.filter((x) => roles.includes(roleOf(id, x)));
const tune = ['BASS', 'KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP', 'LEAD', 'WINDS'];

/* ---------- in the middle ---------- */
{
  assert.equal(levels({ ...defaultJam() }), STILL);
  for (const id of BANDS) assert.deepEqual(run(id, {}).heard, run(id).heard, `${id}: with all sliders in the middle nothing changes`);
  // what is stored stays in its range, a row that is no row goes
  const p = migrateProject(set('SOUL', { energy: 900, space: 'x', glide: 3, rows: { 2: { tension: 80 }, 99: {} } }));
  assert.deepEqual([p.band.jam.energy, p.band.jam.space, p.band.jam.glide, Object.keys(p.band.jam.rows), p.band.jam.rows[2].tension, p.band.jam.rows[2].energy], [100, 50, 0, ['2'], 80, 50]);
  ok('All in the middle: every note as without the page, stored values in range');
}

/* ---------- each slider, over all bands ---------- */
{
  const loud = rises(curve('energy', (r) => mean(r.heard.map((x) => x.v))), 1.06, 'ENERGY loudness');
  const cuts = (r) => mean(r.heard.map((x) => x.st.fx.find((f) => f?.c === 'CUT')?.a).filter((x) => x !== undefined));
  assert.ok(cuts(run('TECHNO', { energy: 100 })) > cuts(run('TECHNO', { energy: 0 })) * 1.5, 'ENERGY opens the filters');
  assert.ok(!run('TECHNO').heard.some((x) => x.st.fx.some((f) => f?.c === 'CUT')));
  ok(`ENERGY: loudness ${loud}, filters open`);

  const hits = rises(curve('density', (r) => r.heard.reduce((a, x) => a + 1 + (x.st.notes?.length ?? 0), 0)), 1.12, 'DENSITY events');
  const hats = rises(curve('density', (r, id) => drum(r, id, 'h') + drum(r, id, 'o')), 1.03, 'DENSITY hats'), kick = curve('density', (r, id) => drum(r, id, 'k'));
  assert.ok(kick[0] > kick[1] * .7, `the kick stays: ${kick}`);
  const four = (r) => new Set(r.heard.filter((x) => x.at < 15 * 16 && x.at % 4 === 0 && parts.TECHNO[x.inst] && [x.n, ...(x.st.notes ?? []).map((y) => y.n)].some((n) => parts.TECHNO[x.inst].k.includes(n - 60))).map((x) => x.at)).size;
  assert.equal(four(run('TECHNO', { density: 0 })), 60, 'four on the floor stays four on the floor (but where it is taken away before a new round)');
  ok(`DENSITY: notes ${hits}, hats ${hats}, kick ${kick.join(' ')}`);

  // against the three notes of the chord the song has there
  const outside = (r, id) => {
    let out = 0, all = 0;
    for (const x of lines(r, id, ...tune)) {
      const c = chordsAt(songs[id], 0, x.at >> 4, x.at & 15).now, { root, third, fifth } = chordOn(c.r, c.n);
      for (const n of [x.n, ...(x.st.notes ?? []).map((y) => y.n)]) { all++; if (![root, third, fifth].includes(mod12(n))) out++; }
    }
    return out / all;
  };
  const pulls = rises(curve('tension', outside), 1.05, 'TENSION notes beside the chord');
  ok(`TENSION: notes beside the chord's three ${pulls}`);

  const holes = (r, id) => { const busy = new Set(lines(r, id, ...tune).map((x) => x.at >> 2)); let n = 0; for (let b = 0; b < BARS * 4; b++) if (!busy.has(b)) n++; return n; };
  const free = rises(curve('space', holes), 1.15, 'SPACE empty beats');
  const long = curve('space', (r, id) => mean(lines(r, id, 'BASS', 'KEYS', 'LEAD', 'WINDS').map((x) => x.st.len ?? 16)));
  assert.ok(long[0] > long[1] && long[1] > long[2], `SPACE shortens: ${long}`);
  ok(`SPACE: beats without a tune ${free}`);

  const off = rises(curve('complex', (r, id) => mean(r.heard.filter((x) => roleOf(id, x) !== 'ARP').map((x) => x.at & 1))), 1.12, 'COMPLEXITY offbeats');
  const wide = curve('complex', (r, id) => { const l = lines(r, id, 'BASS'); return mean(l.slice(1).map((x, i) => Math.abs(x.n - l[i].n))); });
  assert.ok(wide[2] > wide[0] * 1.1, `COMPLEXITY widens the bass: ${wide}`);
  ok(`COMPLEXITY: share of 16ths off the beat ${off}`);

  const off2 = (r) => mean(r.heard.map((x) => Math.abs(x.st.micro ?? 0)));
  const loose = rises(curve('human', off2, ['TECHNO', 'SOUL', 'DNB']), 1.5, 'HUMAN looseness');
  assert.ok(off2(run('TECHNO', { human: 0 })) < .01, 'at 0 nobody is off the grid');
  // the band drifts together: two players on the same step lie closer to each other than two random notes
  const by = new Map(), all = run('TECHNO', { human: 100 }).heard;
  for (const x of all) by.set(x.at, [...(by.get(x.at) ?? []), x.st.micro ?? 0]);
  const spread = mean([...by.values()].filter((l) => l.length > 1).map((l) => Math.max(...l) - Math.min(...l))), wild = mean(all.slice(1).map((x, i) => Math.abs((x.st.micro ?? 0) - (all[(i * 7) % all.length].st.micro ?? 0))));
  assert.ok(spread < wild * 1.4 && all.some((x) => (x.st.micro ?? 0) < -5) && all.some((x) => (x.st.micro ?? 0) > 5), `together: ${spread} ${wild}`);
  ok(`HUMAN: off the grid by ${loose} /96`);

  // a bar compared with the same place in the form two and four bars before: how much of it is new
  const fresh = (r, id) => { const bar = (b) => new Set(r.heard.filter((x) => x.at >> 4 === b && roleOf(id, x) !== 'LEAD').map((x) => `${x.inst}:${x.at & 15}`)); let a = 0, n = 0; for (let b = 4; b < BARS; b++) { const x = bar(b), y = bar(b - 4); for (const s of x) { n++; if (!y.has(s)) a++; } for (const s of y) if (!x.has(s)) a++; } return a / n; };
  // (beat by beat, LISTENING: SIMPLE; what it does to the breaks of a repetition is in story-node.mjs)
  const plain = (u) => sum((id) => fresh(play(set(id, { surprise: u }, (p) => { p.band.play = 1; }), BARS), id)), news = rises([0, 50, 100].map(plain), 1.1, 'SURPRISE new hits');
  ok(`SURPRISE: share of hits that are new ${news}`);

  // COHESION: the bass goes with the kick where it is asked to, the others leave the solo more room
  const withKick = (r, id) => { const k = new Set(r.heard.filter((x) => parts[id][x.inst] && [x.n, ...(x.st.notes ?? []).map((y) => y.n)].some((n) => parts[id][x.inst].k.includes(n - 60))).map((x) => x.at)); const b = lines(r, id, 'BASS'); return b.filter((x) => k.has(x.at)).length / b.length; };
  const bonds = rises(curve('cohere', withKick, ['FUNK', 'HIP-HOP', 'DNB', 'SOUL']), 1.03, 'COHESION bass with kick');
  const notes = (r) => r.heard.map((x) => [x.at, x.inst, x.n]), at0 = (f) => notes(play(set('FUNK', { cohere: 0 }, f), BARS));
  assert.deepEqual(at0((p) => { p.band.play = 1; }), notes(play(set('FUNK', null, (p) => { p.band.play = 0; }), BARS)), 'at 0 nobody hears anybody');
  assert.deepEqual(at0(), at0((p) => { p.band.links = []; }), 'DEEP: at 0 they know the piece, but no connection counts');
  ok(`COHESION: bass notes with the kick ${bonds}`);
}

/* ---------- on the way, per row, the same again ---------- */
{
  const g = new Glide(), a = levels({ ...defaultJam(), energy: 50 }), b = levels({ ...defaultJam(), energy: 100 });
  assert.equal(g.next(a, 0, 2).e, 0);
  const way = Array.from({ length: 10 }, (_, i) => g.next(b, i + 1, 2).e);
  assert.ok(way.every((x, i) => i === 0 || x >= way[i - 1]) && Math.abs(way[3] - .5) < 1e-9 && way[7] === 1, `two bars to get there: ${way}`);
  // moved while it plays: heard from the next beat on, and slowly with GLIDE
  const loud = (r, from, to) => mean(r.heard.filter((x) => x.at >= from * 16 && x.at < to * 16).map((x) => x.v));
  const move = (glide, to = 100) => { const p = set('TECHNO', { energy: 20, glide }); return play(p, 12, { before: (pl) => { if (pl.stepIndex === 64) p.band.jam.energy = to; } }); };
  const now = move(0), slow = move(8), stay = move(0, 20);
  assert.ok(loud(now, 4, 5) > loud(stay, 4, 5) * 1.2, 'at once');
  assert.ok(loud(slow, 4, 5) < loud(now, 4, 5) * .92 && loud(slow, 11, 12) > loud(stay, 11, 12) * 1.15, 'over eight bars');
  // a row with its own sliders
  const p = set('TECHNO', { rows: { 1: { ...defaultJam(), density: 0, energy: 0 } } }); delete p.band.jam.rows[1].rows; delete p.band.jam.rows[1].glide;
  const same = set('TECHNO', {});
  for (const x of [p, same]) { x.song[1] = [...x.song[0]]; x.song[2] = [...x.song[0]]; }
  const own = play(p, 12), all3 = play(same, 12), n = (r, from) => r.heard.filter((x) => x.at >= from * 16 && x.at < from * 16 + 64).length;
  assert.deepEqual(own.heard.filter((x) => x.at < 64), all3.heard.filter((x) => x.at < 64));
  assert.ok(n(own, 4) < n(all3, 4) * .8 && n(own, 8) > n(all3, 8) * .8, `row 1 is thinner: ${n(own, 4)} for ${n(all3, 4)}, row 2 is not: ${n(own, 8)} for ${n(all3, 8)}`);
  for (const id of ['TECHNO', 'JAZZ']) { const j = { energy: 70, tension: 90, surprise: 80, human: 90, space: 70 }; assert.deepEqual(play(set(id, j), 16).heard, play(set(id, j), 16).heard, 'the same song twice, the same notes'); }
  ok('GLIDE, a row of its own, and the same notes every time');
}

/* ---------- BREAK ---------- */
{
  for (const [bars, from, back] of [[1, 68, 80], [2, 64, 96], [0, 72, 80], [-1, 64, 112]]) {
    const p = set('TECHNO', {}), r = play(p, 10, { before: (pl) => { if (pl.stepIndex === from) pl.band.stopAll(bars); if (bars < 0 && pl.stepIndex === 100) pl.band.stopAll(bars); } });
    const inBreak = r.heard.filter((x) => x.at >= from && x.at < back - 8), roles = new Set(r.heard.filter((x) => x.at === back).map((x) => roleOf('TECHNO', x)));
    assert.equal(inBreak.length, 0, `BREAK ${bars}: silence`);
    assert.ok(r.heard.filter((x) => x.at >= back - 8 && x.at < back).every((x) => roleOf('TECHNO', x) === 'DRUMS'), 'only the drums lead back in');
    assert.ok(roles.size >= 4, `BREAK ${bars}: back together on the one (${[...roles]})`);
    assert.ok(r.heard.some((x) => x.at >= from - 4 && x.at < from));
  }
  ok('BREAK: all stop on the beat, the drums lead in, everybody is back on the one');
}
/* ---------- all corners at once ---------- */
{
  let n = 0;
  for (let i = 0; i < 24; i++) {
    const jam = Object.fromEntries(JAM.map(({ key }, k) => [key, (i * 37 + k * 53) % 3 * 50]));
    const id = BANDS[i % BANDS.length], r = play(set(id, jam), 8);
    for (const x of r.heard) { n++; assert.ok(Number.isFinite(x.n) && x.v > 0 && x.v <= 1 && Math.abs(x.st.micro ?? 0) <= 46 && x.st.fx.every((f) => !f || (f.a >= 0 && f.a <= 255)), JSON.stringify(x)); }
  }
  ok(`24 mixes of the sliders, ${n} notes in range`);
}
