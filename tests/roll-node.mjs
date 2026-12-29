// The small piano roll of the right column (js/ui/roll.js): which notes stand where, and that it always fits.
import assert from 'node:assert/strict';
import { rollNotes, rollRange, rollSvg, ROLL_W, ROLL_H } from '../js/ui/roll.js';

const E = () => ({ n: null, v: null, i: null, fx: [null, null, null] }), phrase = (n, notes) => { const ph = Array.from({ length: n }, E); for (const [at, x] of notes) Object.assign(ph[at], x); return ph; };
const drum = (i) => i === 1, brief = (l) => l.map((x) => [x.n, x.from, x.to]);

// a length in sixteenths of a step, none: until the next note; OFF ends; a chord as many bars; a drum one step
assert.deepEqual(brief(rollNotes(phrase(16, [[0, { n: 41, i: 2, len: 32 }], [3, { n: 44, i: 2 }], [5, { n: -1 }], [8, { n: 48, i: 2, len: 8, notes: [{ n: 52, len: 64 }] }], [14, { n: 50, i: 2 }]]), 0, drum)),
  [[41, 0, 2], [44, 3, 5], [48, 8, 8.5], [52, 8, 12], [50, 14, 16]]);
assert.deepEqual(brief(rollNotes(phrase(16, [[0, { n: 60, i: 1 }], [4, { n: 62 }], [9, { n: 60, i: 2 }]]), 0, drum)), [[60, 0, 1], [62, 4, 5], [60, 9, 16]]);
// the second page of a long phrase, also where the instrument was named on the first, and a phrase that is shorter than a page
assert.deepEqual(brief(rollNotes(phrase(32, [[0, { n: 60, i: 1 }], [20, { n: 64 }]]), 16, drum)), [[64, 4, 5]]);
assert.deepEqual(brief(rollNotes(phrase(5, [[4, { n: 64, i: 2 }]]), 0, drum)), [[64, 4, 16]]);
// rows: thick while the notes lie close, finer when they do not, all of them inside
for (const [lo, hi, px] of [[60, 60, 3], [60, 73, 3], [60, 74, 2], [60, 80, 2], [40, 81, 1], [0, 127, 1]]) {
  const [low, rows, p] = rollRange([{ n: lo }, { n: hi }]);
  assert.equal(p, px, `${lo} to ${hi}`); assert.equal(rows * p, ROLL_H); if (hi - lo < rows) assert.ok(low <= lo && low + rows > hi);
}
// drawn: nothing outside its field, with and without notes, still and at every step; the step that plays is dark, its note bright
const app = { project: { phrases: { 7: phrase(16, [[0, { n: 41, i: 2, len: 64 }], [15, { n: 127, i: 2 }]]), 8: phrase(16, []) }, instruments: { 2: { type: 'synth' } } }, ui: { screen: 'phrase', phraseId: 7, track: 3, phrase: { row: 0, col: 0 }, play: null } };
const boxes = (svg) => [...svg.matchAll(/<path class="([\w-]+)" d="([^"]*)"/g)].flatMap(([, cls, d]) => [...d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h(-?[\d.]+)v(-?[\d.]+)/g)].map(([, x, y, w, h]) => ({ cls, x: +x, y: +y, w: +w, h: +h })));
const still = boxes(rollSvg(app));
assert.ok(still.length > 40 && !still.some((b) => b.h === ROLL_H || b.cls === 'px-a'));
for (const id of [7, 8]) for (let s = -1; s < 16; s++) {
  app.ui.phraseId = id; app.ui.play = s < 0 ? null : { step: s, steps: Array(8).fill(s), phrases: Array(8).fill(id) };
  const l = boxes(rollSvg(app));
  assert.ok(l.every((b) => b.x >= 0 && b.y >= 0 && b.w > 0 && b.h > 0 && b.x + b.w <= ROLL_W + 1 && b.y + b.h <= ROLL_H), `inside at ${s}`);
  if (s >= 0) { assert.equal(l.filter((b) => b.h === ROLL_H).length, 1); assert.equal(l.some((b) => b.cls === 'px-a'), id === 7 && (s < 4 || s === 15)); }
}
// PHRASE shows the phrase in hand though the track plays another one; elsewhere the one that plays
app.ui.phraseId = 8; app.ui.play = { step: 2, steps: Array(8).fill(2), phrases: Array(8).fill(7) };
assert.ok(!boxes(rollSvg(app)).some((b) => b.h === ROLL_H)); app.ui.screen = 'inst'; assert.ok(boxes(rollSvg(app)).some((b) => b.cls === 'px-a'));
console.log('Piano roll: lengths, chords, drums, long and short phrases, range, playhead, which phrase OK');
