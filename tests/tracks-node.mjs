// Sixteen tracks without sound: node tests/tracks-node.mjs
import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { migrateProject } from '../js/state/migrate.js';
import { createDemo, emptyProject } from '../js/state/demo.js';
import { DEMOS } from '../js/state/demos.js';
import { setTracks, swapTracks, bankUsed } from '../js/state/tracks.js';
import { setGroup } from '../js/state/groups.js';
import { chOf, trackOf, fxSlot } from '../js/state/fxdefs.js';
import { bandSong, planBand, applyBand, roster } from '../js/ensemble/setup.js';
import { targets } from '../js/state/steps.js';
import { NOTE_OFF } from '../js/state/notes.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));
/** What every track plays in some bars: [step, track, note], and which channel its effects commands go to. */
function play(p, bars) {
  const fx = [], e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand(tr) { fx.push(tr); }, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }), drum() {},
  };
  const pl = new Player(p, e, { clock: false }), heard = [], tell = pl.trigger.bind(pl);
  pl.startClock = () => {}; pl.lookahead = .001;
  pl.trigger = (tr, st, tsp, ...more) => { const r = tell(tr, st, tsp, ...more); if (st.n !== null && st.n !== NOTE_OFF && !pl.fired?.skip) heard.push([pl.stepIndex, tr, pl.fired?.n, st.i ?? pl.lastInst[tr]]); return r; };
  assert.ok(pl.start({ mode: 'song', row: 0 }));
  while (pl.stepIndex < bars * 16) { e.now = Math.max(e.now, pl.next); pl.schedule(); }
  return { heard: heard.filter((x) => x[0] < bars * 16), fx, pl };
}
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));

{
  for (let t = 0; t < 16; t++) assert.equal(trackOf(chOf(t)), t);
  assert.deepEqual([8, 9, 10, 13].map(trackOf), [null, null, null, null]);
  for (const d of DEMOS.slice(0, 3)) {
    const p = migrateProject(d.make()), was = JSON.stringify(p), notes = play(copy(p), 8).heard;
    assert.ok(setTracks(p, 16) && p.tracks.length === 16 && p.song.every((r) => r.length === 16) && p.turing.length === 16 && p.fx.length === chOf(15) + 1);
    same(migrateProject(copy(p)), p);
    same(play(copy(p), 8).heard, notes); // bank B empty: nothing else is heard
    assert.ok(!bankUsed(p) && setTracks(p, 8));
    const back = migrateProject(p); if (back.morphs && !JSON.parse(was).morphs) delete back.morphs;
    assert.equal(JSON.stringify(back), was, `${d.name}: back to 8 tracks as before`);
  }
  ok('8 to 16 and back: older songs unchanged, every list as long as the tracks');
}
{
  const p = migrateProject(createDemo());
  setTracks(p, 16);
  for (const row of p.song) for (let t = 0; t < 8; t++) row[8 + t] = row[t];
  assert.equal(setTracks(p, 8), false, 'a used bank stays');
  const r = play(p, 8), of = (tr) => r.heard.filter((x) => x[1] === tr).map(([a, , n, i]) => [a, n, i]);
  for (const t of [0, 3, 4]) { assert.ok(of(t).length > 4); same(of(t), of(t + 8)); }
  // a knob of track 12 finds the effects of track 12
  p.fx[chOf(11)].slots[0] = fxSlot('crusher', true, [7, 8, 9]);
  assert.equal(targets(p, 11, null).find((d) => d.key === 'fx.0.crusher.1').base, 8);
  ok('Bank B plays what bank A plays, with effects of its own');
}
{
  // a track moves with everything: the band plays the same notes, only on other tracks
  const p = migrateProject(bandSong('TECHNO')); setTracks(p, 16); setGroup(p, 1, 2);
  p.fx[0].slots[1] = fxSlot('sidechain', true, [1, 200, 70]);
  const before = play(copy(p), 8).heard, q = copy(p);
  swapTracks(q, 1, 12);
  assert.equal(q.tracks[12].group, 2); assert.equal(q.fx[0].slots[1].params.sidechain[0], 12); assert.equal(q.band.home[12], p.band.home[1]);
  const to = (t) => (t === 1 ? 12 : t === 12 ? 1 : t), key = (l) => l.map(([a, t, n, i]) => [a, t, n, i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  same(key(play(q, 8).heard), key(before.map(([a, t, n, i]) => [a, to(t), n, i])));
  swapTracks(q, 1, 12); same(q, p);
  ok('A track changes places with all that is its own, the band plays on');
}
{
  // two bands need more than eight tracks; with too few the important ones come first
  const p = migrateProject(bandSong('SOUL')), more = planBand(p, 'AFRO', 0);
  const e = migrateProject(emptyProject()); e.song[0] = [null, null, null, null, 0, 0, 0, 0]; e.chains[0] = Array.from({ length: 16 }, (_, i) => ({ p: i ? null : 0, t: 0 })); e.phrases[0] ??= Array.from({ length: 16 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] }));
  const few = planBand(e, 'TECHNO', 0);
  assert.deepEqual(few.add.map((x) => x.player.role), ['DRUMS', 'BASS', 'KEYS', 'LEAD']); assert.deepEqual(few.left.map((x) => x.role), ['PAD', 'ARP']);
  setTracks(e, 16);
  const all = planBand(e, 'TECHNO', 0); assert.equal(all.left.length, 0); applyBand(e, all); assert.equal(roster(e).length, 6);
  assert.ok(play(migrateProject(e), 4).heard.some((x) => x[1] > 7), 'somebody plays on bank B'); assert.ok(more.use.length);
  ok('A band takes the tracks by importance, and bank B when there is one');
}
