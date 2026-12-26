// core-cost.mjs: microseconds the folds and the mouth take for one block of 128 samples (2667 of real time), best of eight; without
// the browser around it. Another state: at.sh
import { Voice } from '../../js/vox/core.js'; import { controlsOf } from '../../js/vox/express.js'; import { prepareWords } from '../../js/vox/words.js';
const song = await prepareWords({ text: 'Take me home tonight.', voice: 0 }), v = new Voice(48000, { seed: 3 }), out = new Float32Array(128), n = 20 * 375; Object.assign(v.c, controlsOf(0)); v.words(song.pieces); let best = 1e9;
for (let r = 0; r < 8; r++) { const t0 = performance.now(); for (let i = 0; i < n; i++) { const at = (i + r * n) * 128 / 48000; if (i % 188 === 0) v.command(i === 0 && r === 0 ? 1 : 2, ((i / 188 | 0) % 5 + 4) % 5, at, at + 0.1, 0.8); v.process(out, 128, at, 64 + (i / 188 | 0) % 7); } best = Math.min(best, 1000 * (performance.now() - t0) / n); }
console.log(best.toFixed(1), 'µs a block');
