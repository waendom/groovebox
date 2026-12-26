// The working copy of a vowel must keep moving through ties, but never leak
// motion into another note, spoken text or an independent worklet instance.
import assert from 'node:assert/strict';
import { Voice, START, TIED, END } from '../js/vox/core.js';
import { prepareWords, buffersOf } from '../js/vox/words.js';
import { SINGERS } from '../js/vox/singers.js';
import { BANDS } from '../js/vox/tract.js';

const text = '[AA1] [IY1] [UW1] [EH1] [OW1] [AA1]';
for (const [voice, singer] of SINGERS.entries()) {
  const spoken = await prepareWords({ text, voice, sung: false });
  assert.ok(spoken.pieces.every(p => !p.sustain));
  const { pieces } = await prepareWords({ text, voice });
  const lines = structuredClone(pieces, { transfer: buffersOf(pieces) });
  assert.equal(lines[0].sustain, lines[5].sustain);
  assert.equal(lines.at(-1).sustain, undefined);
  for (const l of lines.slice(0, -1)) {
    assert.equal(l.sustain.length, 48 * BANDS);
    assert.ok(l.sustain.every(x => Number.isFinite(x) && Math.abs(x) < 0.8));
  }
  const v = new Voice(48000);
  v.words(lines);
  v.command(START, 1, 0, 0.1, 0.8);
  v.look(0.32);
  const a = v.shape.slice();
  v.command(TIED, 1, 0.34, 0.35, 0.8);
  assert.equal(v.sustainStart, 0.1);
  v.look(0.57);
  const delta = v.shape.map((x, i) => x - a[i]);
  assert.ok(Math.max(...delta) - Math.min(...delta) > 0.015, singer.name + ' timbre changes');
  for (let t = 0.58; t < 12; t += 0.011) {
    v.look(t);
    assert.ok(v.shape.every(Number.isFinite));
  }
  v.command(END, 1, 12, 12.1, 0);
  assert.equal(v.sustain, null);
}
const a = new Voice(44100), b = new Voice(44100), c = new Voice(96000);
assert.equal(a.tract.toCep, b.tract.toCep);
assert.notEqual(a.tract.toCep, c.tract.toCep);
assert.notEqual(a.tract.fft, b.tract.fft);
assert.notEqual(a.tract.la, b.tract.la);
console.log('Six casts, moving holds, ties, release, transfer and sample-rate isolation passed');
