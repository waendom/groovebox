// The watch over the device's sound (js/audio/soundwatch.js): it sees a clock that stands or runs at half speed, and nothing else.
import assert from 'node:assert/strict';
import { SoundWatch } from '../js/audio/soundwatch.js';
const run = (rate, { ms = 20000, every = 500, id = () => 1, playing = () => true, jitter = 0 } = {}) => { const w = new SoundWatch(); let t = 0; for (let now = 0; now <= ms; now += every) { if (w.look(now, t + jitter * ((now / every) % 2), id(now), playing(now))) return now; t += rate(now) * every / 1000; } return null; };
assert.equal(run(() => 1), null);
assert.equal(run(() => 0.85), null, 'a busy phone loses a little: not a broken clock');
assert.equal(run(() => 1, { jitter: 0.08 }), null, 'the clock moves in blocks');
assert.equal(run(() => 0.5), 2000);
assert.equal(run(() => 0), 2000);
assert.equal(run((now) => (now < 5000 ? 1 : 0.5)), 7000);
assert.equal(run((now) => (now % 4000 < 1000 ? 0 : 1)), null, 'one stumble is no reason');
assert.equal(run(() => 0, { playing: () => false }), null, 'nothing plays');
assert.equal(run(() => 0, { id: (now) => now >> 10 }), null, 'a new context or start begins anew');
assert.equal(run(() => 0, { every: 5000 }), null, 'the page was asleep');
const w = new SoundWatch(); assert.deepEqual([0, 1000, 2000, 59000, 61000, 62000].map((t) => w.mayHeal(t)), [true, true, false, false, true, true]);
console.log('clock, stumbles, sleep and how often it may start again passed');
