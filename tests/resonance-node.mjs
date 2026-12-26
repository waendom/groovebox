// Look at the output, not the targets used to shape it. Compare each singer
// with the same voice, seed, notes and vowel motion without register balancing.
import assert from 'node:assert/strict';
import { Voice, START } from '../js/vox/core.js';
import { controlsOf } from '../js/vox/express.js';
import { prepareWords, buffersOf } from '../js/vox/words.js';
import { SINGERS } from '../js/vox/singers.js';

function measure(line, voice, note, sr) {
  const v = new Voice(sr, { seed: 33 });
  Object.assign(v.c, controlsOf(voice), { vib: 0, drift: 0, scoop: 0 });
  v.words([line]);
  v.command(START, 0, 0, 0.08, 0.8);
  const x = new Float32Array(Math.round(0.55 * sr / 64) * 64);
  v.process(x, x.length, 0, note);
  assert.ok(x.every(Number.isFinite));
  const f0 = 440 * 2 ** ((note - 69) / 12);
  assert.ok(Math.abs(v.f0 - f0) < 0.1);
  // Project a whole number of periods onto harmonics below 950 Hz.
  const n = Math.round(Math.floor(f0 * 0.20) * sr / f0);
  let energy = 0, peak = 0;
  for (let i = 0; i < n; i++) energy += x[x.length - n + i] ** 2;
  for (let h = 1; h * f0 <= 950; h++) {
    const w = 2 * Math.PI * h * f0 / sr;
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const y = x[x.length - n + i];
      a += y * Math.cos(w * i);
      b += y * Math.sin(w * i);
    }
    peak = Math.max(peak, 2 * (a * a + b * b) / n);
  }
  return { share: peak / energy, energy };
}

for (const [voice, { name, note }] of SINGERS.entries()) {
  const text = '[AA1] [IY1] [EH1] [UW1] [IH1]';
  const { pieces } = await prepareWords({ text, voice });
  const lines = structuredClone(pieces, { transfer: buffersOf(pieces) });
  assert.equal(lines[1].model, lines[4].model);
  assert.ok(lines[1].affinity > lines[4].affinity);
  assert.equal(lines.at(-1).model, undefined);
  assert.ok((await prepareWords({ text, voice, sung: false })).pieces.every(l => !l.model));
  let sum = 0, ref = 0;
  for (const [i, line] of lines.slice(0, -1).entries()) {
    const rate = [44100, 48000, 96000][voice % 3], pitch = note + [-3, 3, 5, 0, 2][i];
    const b = measure({ ...line, model: null }, voice, pitch, rate);
    const d = measure(line, voice, pitch, rate);
    assert.ok(Math.abs(10 * Math.log10(d.energy / b.energy)) < 4, name + ' level');
    sum += d.share;
    ref += b.share;
  }
  console.log(name, 'mean strongest low partial', (ref / 5).toFixed(3), '->', (sum / 5).toFixed(3));
  assert.ok(sum < 0.94 * ref, name + ' excessive low partial');
}
