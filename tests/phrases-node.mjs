// Phrases of 1 to 128 steps without sound: node tests/phrases-node.mjs
import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { migrateProject } from '../js/state/migrate.js';
import { emptyProject, chain, ph } from '../js/state/demo.js';
import { chainBars, chainAt, rowBars, setSteps, doublePhrase, emptyPage, removePage, stepName, emptyStep } from '../js/state/phrases.js';
import { NOTE_OFF } from '../js/state/notes.js';
import { curveValues } from '../js/sequencer/locks.js';
import { instOn, ringSteps } from '../js/state/steps.js';
import { planTake, applyTake, heardBars } from '../js/ensemble/take.js';
import { planFreeze, applyFreeze, unfreeze } from '../js/state/freeze.js';
import { bandSong } from '../js/ensemble/setup.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b, text) => assert.equal(JSON.stringify(a), JSON.stringify(b), text);
/** What is heard in some bars: [step, track, note, instrument, volume]. each: called after every step. */
function play(p, bars, opts = { mode: 'song', row: 0 }, each = null) {
  const e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }), drum() {},
  };
  const pl = new Player(p, e, { clock: false }), heard = [], tell = pl.trigger.bind(pl);
  pl.startClock = () => {}; pl.lookahead = .001;
  pl.trigger = (tr, st, ...more) => { const r = tell(tr, st, ...more); if (st.n !== null && st.n !== NOTE_OFF && !pl.fired?.skip) heard.push([pl.stepIndex, tr, pl.fired?.n, st.i ?? pl.lastInst[tr], st.v]); return r; };
  assert.ok(pl.start(opts));
  while (pl.stepIndex < bars * 16) { e.now = Math.max(e.now, pl.next); pl.schedule(); each?.(pl); }
  return { heard: heard.filter((x) => x[0] < bars * 16), pl };
}
const song = () => { const p = migrateProject(emptyProject()); p.instruments[2] = copy(p.instruments[1]); return p; };
const at = (r, tr) => r.heard.filter((x) => x[1] === tr).map((x) => x[0]);

const four = [ph({ 0: 'C-3 70 01', 6: 'E-3 50 01', 12: 'G-3 -- --' }), ph({ 3: 'C-4 40 --' }), ph({ 0: 'D-3 -- 02', 8: 'D-3 60 --' }), ph({ 2: 'A-3 -- --', 14: 'B-3 11 01' })];
{
  // 64 steps are what four phrases of 16 are, in a song, a chain and a phrase loop, beside a chain of three bars
  const p = song(), q = song();
  four.forEach((x, i) => { p.phrases[i] = copy(x); }); p.chains[0] = chain(0, 1, 2, 3);
  q.phrases[0] = four.flatMap(copy); q.chains[0] = chain(0);
  for (const x of [p, q]) { x.phrases[9] = ph({ 0: 'C-2 7F 01' }); x.phrases[10] = ph({ 5: 'C-2 7F 01' }); x.chains[1] = chain(9, 10, 10); x.song[0] = [0, 1, ...Array(6).fill(null)]; x.song[1] = [1, 0, ...Array(6).fill(null)]; }
  same(play(q, 12).heard, play(p, 12).heard);
  same(play(q, 6, { mode: 'chain', track: 0, chainId: 0 }).heard, play(p, 6, { mode: 'chain', track: 0, chainId: 0 }).heard);
  same(play(q, 6, { mode: 'phrase', track: 0, phraseId: 0 }).heard, play(p, 6, { mode: 'chain', track: 0, chainId: 0 }).heard);
  assert.equal(rowBars(q, 0), 4); assert.equal(chainBars(q, q.chains[0]), 4); same(chainAt(q, q.chains[0], 6), { row: 0, page: 2 });
  same(migrateProject(copy(q)), q);
  // started in the second song row and after a stall it stays with the bars
  const r = play(q, 8, { mode: 'song', row: 0 }, (pl) => { if (pl.stepIndex === 37 && !pl.missedSteps) { pl.e.now += 11.4 * pl.e.stepDur(); } });
  assert.ok(r.pl.missedSteps > 5); same(r.heard.filter((x) => x[0] > 64), play(p, 8).heard.filter((x) => x[0] > 64));
  // different lengths in one chain
  q.chains[0] = chain(0, 9); assert.equal(chainBars(q, q.chains[0]), 5); assert.deepEqual([0, 3, 4, 5].map((b) => chainAt(q, q.chains[0], b).row), [0, 0, 1, 0]);
  ok('64 steps play what four phrases of 16 do: song, chain, loop, after a stall');
}
{
  // 12 steps run on over the bars, against a bass drum of 16; at the top of the song's loop everything begins again
  const p = song();
  p.phrases[0] = ph({ 0: 'C-3 70 01', 7: 'E-3 50 01' }); p.phrases[0].length = 12;
  p.phrases[1] = ph({ 0: 'C-2 70 02' }); p.chains[0] = chain(0, 0, 0); p.chains[1] = chain(1); p.song[0] = [0, 1, ...Array(6).fill(null)]; p.song[1] = [0, 1, ...Array(6).fill(null)];
  const r = play(p, 9);
  same(at(r, 0).filter((x) => x < 96), Array.from({ length: 8 }, (_, i) => [i * 12, i * 12 + 7]).flat());
  same(at(r, 0).filter((x) => x >= 96 && x < 112), [96, 103, 108]);
  same(at(r, 1).slice(0, 9), [0, 16, 32, 48, 64, 80, 96, 112, 128]);
  // a loop of the phrase alone never comes back to the bar
  same(at(play(p, 4, { mode: 'phrase', track: 0, phraseId: 0 }), 0), [0, 7, 12, 19, 24, 31, 36, 43, 48, 55, 60]);
  // 20 steps take two bars, and another phrase or an empty row starts it again
  setSteps(p.phrases[0], 20); p.chains[0] = chain(0, 0, 1, 0); assert.equal(chainBars(p, p.chains[0]), 7);
  p.song[1] = Array(8).fill(null);
  same(at(play(p, 7), 0), [0, 7, 20, 27, 40, 47, 60, 64, 80, 87, 100, 107]);
  // N counts every time it starts, HOP stays in it
  p.phrases[0] = ph({ 0: 'C-3 70 01 NTH21', 3: 'E-3 50 01' }); p.phrases[0].length = 8; p.chains[0] = chain(0);
  same(at(play(p, 4, { mode: 'phrase', track: 0, phraseId: 0 }), 0), [0, 3, 11, 16, 19, 27, 32, 35, 43, 48, 51, 59]);
  p.phrases[0] = ph({ 0: 'C-3 70 01', 4: '--- -- -- HOP00' });
  const hop = at(play(p, 2, { mode: 'phrase', track: 0, phraseId: 0 }), 0); same(hop, [0, 5, 10, 15, 16, 21, 26, 31]); // (as ever: a bar starts it again)
  p.phrases[0].length = 11; same(at(play(p, 2, { mode: 'phrase', track: 0, phraseId: 0 }), 0), [0, 5, 10, 15, 20, 25, 30]);
  p.phrases[0] = [...ph({ 0: 'C-3 70 01' }), ...ph({ 0: 'D-3 70 01', 4: '--- -- -- HOP00' })];
  same(play(p, 2, { mode: 'phrase', track: 0, phraseId: 0 }).heard.map((x) => [x[0], x[2]]), [[0, 48], [16, 50], [21, 50], [26, 50], [31, 50]]);
  ok('12, 20, 8 and 11 steps run on over the bars; NTH counts, HOP stays on its page');
}
{
  // what a step takes from the ones before it goes round the whole phrase
  const x = [...ph({ 2: 'C-3 70 01' }), ...ph({ 9: 'E-3 50 --' })];
  assert.equal(instOn(x, 25), 1); assert.equal(instOn(x, 0), 1); assert.equal(ringSteps(x, 2), 23); assert.equal(ringSteps(x, 25), 9);
  x[0].locks = [{ key: 'cutoff', value: 0, mode: 'SLIDE' }]; x[30].locks = [{ key: 'cutoff', value: 240, mode: 'HOLD' }];
  assert.equal(curveValues(x, 15).get('1:cutoff').value, 120); assert.equal(curveValues(x, 31).get('1:cutoff').value, 240);
  assert.equal(stepName(x, 25), '2.9'); assert.equal(stepName(x.slice(0, 16), 9), '9');
  // shorter and longer again brings the notes back; twice as long with them
  const y = copy(x), spare = setSteps(y, 5); assert.equal(y.length, 5); assert.equal(spare.length, 27);
  same(setSteps(y, 32, spare), []); same(y, x); setSteps(y, 40); same(y[39], emptyStep());
  assert.ok(doublePhrase(x)); assert.equal(x.length, 64); same(x[2], x[34]); assert.ok(doublePhrase(x)); assert.ok(!doublePhrase(x)); assert.equal(setSteps(x, 500) && x.length, 128);
  ok('Instruments, gates and curves go round the whole phrase; LENGTH and DOUBLE');
  // a page goes out of the middle, what was after it moves up, with old recorded knob moves
  const q = { phrases: { 3: Array.from({ length: 40 }, (_, i) => ({ ...emptyStep(), n: i < 16 || i > 31 ? i : null })) }, motion: { 3: { cutoff: Array.from({ length: 40 }, (_, i) => i) } } }, z = q.phrases[3];
  assert.deepEqual([0, 1, 2].map((k) => emptyPage(z, k)), [false, true, false]); assert.ok(removePage(q, 3, 1)); assert.equal(z.length, 24); assert.equal(z[16].n, 32); assert.equal(q.motion[3].cutoff[16], 32);
  assert.ok(removePage(q, 3, 1)); assert.equal(z.length, 16); assert.ok(!removePage(q, 3, 0)); assert.equal(z.length, 16); assert.ok(!emptyPage([...Array(16)].map(emptyStep), 0), 'the only page stays');
  z.push(...Array.from({ length: 16 }, emptyStep)); z[20].locks = [{ key: 'cutoff', value: 9, mode: 'HOLD' }]; assert.ok(!emptyPage(z, 1), 'a curve is something, too');
  ok('PAGE: one page is taken out, never the last one');
}
{
  // TAKE: bars of a long phrase go into one copy of it; one of 12 becomes what was heard
  const p = song();
  p.phrases[0] = four.flatMap(copy); p.phrases[0][20] = { ...emptyStep(), n: 50, i: 1, fx: [{ c: 'CHA', a: 0x80 }, null, null] };
  p.phrases[1] = ph({ 0: 'C-2 70 02' }); p.phrases[1].length = 12; p.chains[0] = chain(0); p.chains[1] = chain(1); p.song[0] = [0, 1, ...Array(6).fill(null)];
  p.machines = { 2: { ...p.turing[0], mode: 2, src: 'EUCLID', hits: 3, cycle: 7, rot: 0, count: 'HITS', knob: 100, rnd: 0 } };
  const live = play(migrateProject(p), 3), bars = heardBars(live.pl.band).reverse(); // (the first two bars)
  assert.equal(bars.length, 2);
  const plan = planTake(p, bars, [0, 1], {}); assert.ok(!plan.error, plan.error);
  const q = copy(p); q.machines = {}; applyTake(q, plan);
  const mine = plan.phrases.find((x) => x.ph.length === 64); assert.ok(mine); same(mine.ph.slice(32), p.phrases[0].slice(32));
  same(rowBars(q, 0), 4);
  same(play(q, 2).heard, live.heard.filter((x) => x[0] < 32));
  ok('TAKE of a page of a long phrase and of one that runs on');
}
{
  // FREEZE: 24 bars out of long phrases, back again; a phrase that runs on is taken row by row
  const p = song();
  p.phrases[0] = Array.from({ length: 128 }, emptyStep); Object.assign(p.phrases[0][0], { n: 60, v: 90, i: 1 }); p.chains[0] = chain(0, 0, 0); p.song[0] = [0, ...Array(7).fill(null)];
  const plan = planFreeze(p, [0]); assert.equal(plan.parts[0].bars, 24);
  const q = copy(p); assert.equal(applyFreeze(q, plan, [{ id: 'X', cuts: Array.from({ length: 24 }, (_, i) => i / 24), secs: 48 }]), null);
  same(play(q, 24).heard.map((x) => [x[0], x[2]]), Array.from({ length: 24 }, (_, i) => [i * 16, 60 + i]));
  assert.ok(unfreeze(q, 0)); same(q, p);
  p.phrases[0].length = 12; p.song[1] = [...p.song[0]]; assert.equal(planFreeze(p, [0]).parts.length, 2);
  ok('FREEZE with parts of more than 16 bars, and with a phrase that runs on');
}
{
  // musicians: a long phrase and one that runs on, the same notes on every play; what is written stays
  const p = migrateProject(bandSong('TECHNO')), tr = p.tracks.findIndex((_, t) => p.band.home[t] != null && p.band.players[p.band.home[t]].role === 'BASS'), inst = p.band.home[tr];
  p.phrases[200] = Array.from({ length: 48 }, emptyStep); for (const k of [0, 19, 40]) Object.assign(p.phrases[200][k], { n: 36 + k % 5, v: 100, i: inst });
  p.phrases[201] = Array.from({ length: 13 }, emptyStep); Object.assign(p.phrases[201][0], { n: 40, v: 90, i: inst });
  p.chains[200] = chain(200, 201, 201); p.song[0][tr] = 200;
  const a = play(copy(p), 16).heard, b = play(copy(p), 16).heard, n = rowBars(p, 0); same(a, b);
  assert.ok(a.some((x) => x[1] === tr && ![0, 19, 40].includes(x[0]) && x[0] < 48), 'the musician adds something');
  for (const k of [0, 19, 40, 48, 61, 74]) if (k < n * 16) assert.ok(a.some((x) => x[1] === tr && x[0] === k), 'written note at ' + k);
  ok('Musicians round long and uneven phrases');
}
