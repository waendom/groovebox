import assert from 'node:assert/strict';
import { prepareWords, buffersOf } from '../js/vox/words.js';
import { profiles } from '../js/audio/pm/vocal-data.js';
import { texture } from '../js/vox/texture.js';
import { START, JOIN, TIED, Voice } from '../js/vox/core.js';

const sr = 48000;
for (let voice = 0; voice < 6; voice++) {
  for (const id of ['AX', 'OY', 'OW']) {
    const { pieces } = await prepareWords({ text: '[' + id + '1]', voice });
    assert.ok(pieces[0].start.V.at(-1) > 0.95, id + ' voiced at sustain');
  }
  const { pieces } = await prepareWords({ text: '[AA1] [IY1] [AA1]', voice });
  const lines = structuredClone(pieces, { transfer: buffersOf(pieces) });
  assert.equal(lines[0].model, lines[2].model);
  for (const r of lines[0].model.registers) {
    assert.equal(r.data.length, 96 * r.power.length);
    assert.ok(r.data.every(Number.isFinite));
    assert.ok(Math.abs(r.power.reduce((a,b) => a+b)-1) < 1e-5);
    for (let h = 0; h < r.power.length; h++) {
      let sum = 0;
      for (let t = 0; t < 48; t++) {
        const j = 2 * (t * r.power.length + h);
        sum += Math.exp(2 * r.data[j]) / 48;
        if (h === 0) assert.equal(r.data[j+1], 0);
      }
      assert.ok(Math.abs(sum - 1) < 1e-5);
    }
  }
  const v = new Voice(sr), out = new Float32Array(4800);
  v.words(lines);
  v.command(START, 0, 0, 0.05, 0.8);
  for (let k = 0; k < 18; k++) {
    const now = k / 10;
    if (k === 5) v.command(TIED, 0, now, now, 0.8);
    if (k === 11) v.command(JOIN, 0, now, now + 0.1, 0.8);
    out.fill(0);
    v.process(out, out.length, now, 39 + k * 2);
    assert.ok(out.every(Number.isFinite));
    assert.ok(Math.max(...out) > 0.0001);
    if (k === 4) assert.ok(v.tract.turns.some(x => Math.abs(x) > 0.001));
  }
}
const reg = profiles[6].vowels[0][0];
const a = texture(reg, false), b = texture(reg);
assert.deepEqual(a.data, b.data);
assert.notDeepEqual(a.power, b.power);
console.log('Sung voicing, model transfer, pitch motion, ties and neural ablation passed');
