// The dry voices of a checkout: node tools/voice/g/listen.mjs ROOT DIR. The same texts, notes, times, knobs and seeds for every
// state of the engine; F is commit c1094f6. listen.py puts them side by side at one loudness. No effects of any kind.
import { mkdirSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const [, , root, dir, only] = process.argv, at = (f) => import(`${resolve(root)}/js/vox/${f}.js`), vox = {}; for (const f of ['core', 'express', 'perform', 'words', 'singers', 'speech']) Object.assign(vox, await at(f)); mkdirSync(dir, { recursive: true });
const HUMAN = (s) => (s < 2 ? [60, 72, 77] : [48, 60, 65]), V = { a: 'AA1', e: 'EH1', i: 'IY1', o: 'OW1', u: 'UW1' }; // the three heights the six singers held in VocalSet
// new lines for this test: heaps of consonants, diphthongs, nasals, at three speeds. [name, text, tune, seconds a syllable, own lengths]
export const LINES = [
  ['sentence', 'Take me somewhere I have never been.', [0, 4, 7, 5, 4, 2, 4, 2, 0], 0.45],
  ['clusters', 'Cold streets twist through the frost, and strangers drift past.', [0, 0, 3, 5, 3, 2, 0, 2, 3, 7, 5, 3, 0], 0.5],
  ['diphthongs', 'My mind is open wide, no doubt, no noise outside.', [7, 5, 4, 5, 4, 0, 2, 4, 5, 7, 4, 0], 0.55],
  ['nasals', 'Moonlight is humming along in an empty morning.', [0, 2, 4, 7, 5, 4, 2, 4, 5, 4, 2, 0], 0.6],
  ['fast', 'Quick as a spark I am running and jumping and catching the beat.', [0, 0, 0, 3, 3, 5, 3, 5, 3, 0, 0, 3, 0, 3, 5, 7], 0.21],
];
const save = (n, x) => writeFileSync(`${dir}/${n}.f32`, Buffer.from(x.buffer, x.byteOffset, x.length * 4)), want = (k) => !only || only.split(',').includes(k);
async function sing(s, text, tune, step, { home = vox.SINGERS[s].note, mood = 0, seed = 11, own = {}, last = 1 } = {}) {
  const w = await vox.prepareWords({ text, voice: s, sung: true }), v = new vox.Voice(48000, { seed, singer: s }); Object.assign(v.c, vox.controlsOf(s, { mood }), own); let t = 0.5; const notes = [], n = w.syl.length;
  w.syl.forEach((x, i) => { if (i) t += step * (w.syl[i - 1].punct ? 2 : 1); notes.push({ t, note: home + tune[i % tune.length], syl: i, vel: 0.8, ...(x.punct || i === n - 1 ? { off: t + step * (i === n - 1 ? last : 1.1) } : {}) }); }); const end = notes.at(-1).off + 0.5; return vox.renderLine(v, w.pieces, notes, { sr: 48000, end });
}
for (let s = 0; s < 6; s++) {
  if (want('vowel')) for (const [v, id] of Object.entries(V)) for (const note of HUMAN(s)) save(`${s}_vowel_${v}_${note}`, await sing(s, `[${id}]`, [0], 3, { home: note }));
  if (want('held')) for (const [v, id] of [['a', 'AA1'], ['o', 'OW1'], ['i', 'IY1']]) save(`${s}_held_${v}`, await sing(s, `[${id}]`, [0], 9, { home: vox.SINGERS[s].note + 5 }));
  if (want('lines')) for (const [n, text, tune, step] of LINES) save(`${s}_line_${n}`, await sing(s, text, tune, step, { mood: n === 'sentence' ? 0 : 1, last: 2 }));
  if (want('said')) for (const [i, text] of ['The world keeps moving, even when I stand still.', 'Quick as a spark I am running and jumping and catching the beat.'].entries()) { const w = await vox.prepareWords({ text, voice: s, sung: false }), x = vox.speak(w.syl), v = new vox.Voice(48000, { seed: 5, singer: s }); Object.assign(v.c, vox.controlsOf(s)); save(`${s}_said_${i}`, vox.renderLine(v, w.pieces, x.beats.map((b) => ({ ...b, note: vox.SINGERS[s].note - 5 })), { sr: 48000, end: x.end + 0.3, melody: x.melody })); }
}
