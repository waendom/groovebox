// Regression for the old 5.5 Hz pitch lock and 94-frame spectral loop.
// Test the control trajectories here. tools/voice/holds/metrics.py measures PCM.
import assert from 'node:assert/strict';
import { START, TIED, Voice } from '../js/vox/core.js';
import { prepareWords } from '../js/vox/words.js';
import { controlsOf } from '../js/vox/express.js';
import { SINGERS } from '../js/vox/singers.js';

const sr = 48000, ticks = sr / 64;
function trace(pieces, voice, seed) {
  const v = new Voice(sr, { seed });
  v.words(pieces);
  Object.assign(v.c, controlsOf(voice));
  v.command(START, 0, 0, 0.1, 0.8);
  const pitch = [], frames = [], motion = [];
  for (let i = 0; i < ticks * 8; i++) {
    if (i === ticks / 2 || i === 4*ticks) {
      const onset = v.onT;
      const current = v.phonation.position, rng = v.phonation.seed;
      v.command(TIED, 0, i/ticks, i/ticks, 0.8);
      assert.equal(v.phonation.position, current);
      assert.equal(v.onT, onset);
      assert.equal(v.phonation.seed, rng);
    }
    v.tick(i/ticks, 69, 0, 1);
    assert.ok(v.bodyFrame >= 0 && v.bodyFrame <= 47);
    if (i >= 2*ticks) {
      pitch.push(1200 * Math.log2(v.f0/440));
      frames.push(v.bodyFrame);
      motion.push(v.phonation.pitch);
    }
  }
  return { pitch, frames, motion };
}

const signals = new Set();
for (const [voice, {name}] of SINGERS.entries()) {
  const { pieces } = await prepareWords({text:'[AA1]', voice});
  for (const r of pieces[0].model.registers) assert.ok(Math.abs(r.coupling) <= 0.84);
  for (const seed of [13, 89]) {
    const { pitch, frames, motion } = trace(pieces, voice, seed);
    if (seed === 13) assert.deepEqual(trace(pieces, voice, seed).pitch, pitch);
    signals.add(motion.slice(0, 8).join(','));
    const lag = Math.round(ticks * 94 / 22);
    const diff = frames.slice(lag).map((v,i) => Math.abs(v - frames[i]));
    assert.ok(Math.max(...diff) > 2, name + ' repeats the same spectral loop');
    let re = 0, im = 0, energy = 0;
    for (const [i,p] of pitch.entries()) {
      const a = i * 2 * Math.PI * 5.5 / ticks;
      re += p * Math.cos(a); im += p * Math.sin(a); energy += p*p;
    }
    const rms = Math.sqrt(energy / pitch.length);
    assert.ok(rms > 2 && rms < 21, name + ' neutral pitch ' + rms);
    assert.ok(2 * (re*re + im*im) / (pitch.length * energy) < 0.42, name + ' fixed vibrato');
  }
}
assert.equal(signals.size, 12, 'same movement on different performers or seeds');
console.log('Long holds, tied clocks, independent performers and repeatable vibrato passed');
