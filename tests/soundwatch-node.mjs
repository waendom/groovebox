// The watch over the device's sound (js/audio/soundwatch.js): it tells a clock that is broken from a device that has too much to do.
import assert from 'node:assert/strict';
import { SoundWatch } from '../js/audio/soundwatch.js';
const run = (rate, { ms = 20000, every = 500, id = () => 1, playing = () => true, jitter = 0, drops = () => null, says = 'gone' } = {}) => { const w = new SoundWatch(); let t = 0; for (let now = 0; now <= ms; now += every) { const x = w.look(now, t + jitter * ((now / every) % 2), id(now), playing(now), drops(now)); if (x) { assert.equal(x, says); return now; } t += rate(now) * every / 1000; } return null; };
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
// a device that is too slow: the clock falls behind as well, but the browser counts dropouts. A new context would only add to the work
assert.equal(run(() => 0.5, { drops: () => 7 }), 2000, 'a broken clock has no new dropouts');
assert.equal(run(() => 0.5, { drops: (now) => now / 50, says: 'busy' }), 2000);
assert.equal(run(() => 0.5, { drops: (now) => Math.min(20, now / 50), says: 'busy' }), 2000, 'dropouts in the first of the two seconds are enough');
// so many dropouts in four seconds that something has to give way; not while the voices are being built, not for a few
const held = (drops, { ms = 20000, id = () => 1, playing = () => true } = {}) => { const w = new SoundWatch(), at = []; for (let now = 0; now <= ms; now += 500) if (w.strained(now, drops(now), id(now), playing(now))) at.push(now); return at; };
assert.deepEqual(held((now) => now / 500), [], 'two a second');
assert.deepEqual(held((now) => Math.min(now, 2000)), [], 'only at the start');
assert.deepEqual(held(() => null), [], 'a browser that does not count them');
assert.deepEqual(held((now) => now / 50, { ms: 9000 }), [3500, 7000]);
assert.deepEqual(held((now) => now / 50, { playing: () => false }), []);
assert.deepEqual(held((now) => now / 50, { id: (now) => now >> 11 }), [], 'a new context or start begins anew');
const w = new SoundWatch(); assert.deepEqual([0, 1000, 2000, 59000, 61000, 62000].map((t) => w.mayHeal(t)), [true, true, false, false, true, true]);
console.log('clock, stumbles, sleep, a device that is too slow and how often it may start again passed');
