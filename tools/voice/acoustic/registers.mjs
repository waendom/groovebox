// Offline experiment, not imported by the app. At each measured register of a
// vowel, ask how close the voiced impulse can get to the measured harmonics.
// Fit only the 44 mouth bands, leaving glottal controls, phase and timing alone.
// Targets: derived VocalSet measurements in vocal-data.js (CC BY 4.0).
// node tools/voice/acoustic/registers.mjs OUT
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { profiles } from '../../../js/audio/pm/vocal-data.js';
import { NEAR, SINGERS } from '../../../js/vox/singers.js';
import { BANDS, GRID } from '../../../js/vox/tract.js';
import { Voice, START } from '../../../js/vox/core.js';
import { prepareWords } from '../../../js/vox/words.js';
import { controlsOf } from '../../../js/vox/express.js';
import { load } from '../stages.mjs';
import { ITEMS, item } from '../refset.mjs';

const sr = 48000, root = fileURLToPath(new URL('../../../', import.meta.url));
const dir = process.argv[2];
if (!dir) throw Error('give an output directory');
mkdirSync(dir, { recursive: true });
const ids = [6, 5, 3, 4, 11, 12], vowels = ['AA', 'EH', 'IY', 'OW', 'UW'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const energy = (x) => Math.sqrt(x.reduce((a, b) => a + b * b, 0));
const unit = (x) => { const norm = energy(x); return x.map(a => a / norm); };

// Evaluate the actual windowed pulse at exact multiples of f0, not FFT bins.
function partials(v, shape, count) {
  const { f0, sr, rd, h, tract } = v;
  const n = tract.voiced(shape, f0, rd, Math.min(0.42 * tract.N, 0.8 * sr / f0 + 40), h);
  return unit(Float64Array.from({ length: count }, (_, i) => {
    const w = 2 * Math.PI * f0 * (i + 1) / sr;
    let a = 0, b = 0;
    for (let j = 0; j < n; j++) { a += h[j] * Math.cos(w * j); b -= h[j] * Math.sin(w * j); }
    return Math.hypot(a, b);
  }));
}

function fit(voice, pieces, reg) {
  const v = new Voice(sr), f = reg.hz, note = 69 + 12 * Math.log2(f / 440);
  v.words(pieces);
  Object.assign(v.c, controlsOf(voice), { vib: 0, drift: 0, scoop: 0 });
  v.command(START, 0, 0, 0.1, 0.8);
  v.sustain = null;
  for (let i = 0; i < 300; i++) v.tick(i * 64 / sr, note, 0, 1);
  const target = unit(Float64Array.from({ length: Math.min(reg.n, Math.floor(4800 / f)) }, (_, h) => {
    let a = 0;
    for (let t = 8; t < 56; t++) a += reg.amp[t * reg.n + h] ** 2;
    return Math.sqrt(a / 48);
  }));
  const correction = new Float64Array(BANDS);
  const score = () => {
    const actual = partials(v, v.vs.map((x, j) => x + correction[j]), target.length);
    return actual.map((x, h) => 20 * Math.log10((target[h] + 0.01) / (x + 0.01)));
  };
  const error = x => energy(x) / Math.sqrt(x.length);
  const before = error(score());
  for (let round = 0; round < 4; round++) {
    const residual = score();
    for (let j = 0; j < BANDS; j++) {
      if (GRID[j] > 5100) continue;
      const pos = clamp(GRID[j] / f - 1, 0, residual.length - 1.001), k = pos | 0;
      const db = residual[k] + (pos - k) * (residual[k + 1] - residual[k]);
      correction[j] = clamp(correction[j] + 0.70 * db / 8.686, -1.15, 1.15);
    }
  }
  return { f, correction, before, after: error(score()) };
}

// Crossfade the corrections of two adjoining registers and relax them as
// articulation resumes. Keep consonants and automated breath on their own path.
const vox = await load(root);
// C was built over B. Keep that frozen comparison free of the later
// register model, pitch contour and nasal adjustment, even on a D checkout.
const prepareB = async options => {
  const words = await prepareWords(options);
  for (const l of words.pieces) delete l.model;
  return words;
};
for (const [voice, singer] of SINGERS.entries()) {
  const bank = [];
  for (const [index, id] of vowels.entries()) {
    const { pieces } = await prepareB({ text: '[' + id + '1]', voice });
    bank.push(profiles[ids[voice]].vowels[index].map(reg => fit(voice, pieces, reg)));
  }
  const scores = bank.flat(), mean = key => (scores.reduce((a, x) => a + x[key], 0) / scores.length).toFixed(2);
  console.log(singer.name, 'partial error dB, in sample:', mean('before'), '->', mean('after'));
  class Trial extends Voice {
    correction = new Float64Array(BANDS);
    tick(...args) {
      super.tick(...args);
      const p = this.piece;
      if (!p) return;
      const f = this.f0, regs = bank[NEAR[p.ids?.[p.who[this.pos]]]];
      const lo = regs && f > regs[1].f ? 1 : 0, a = regs?.[lo], b = regs?.[lo + 1];
      const u = regs ? clamp((f - a.f) / (b.f - a.f), 0, 1) : 0;
      for (let j = 0; j < BANDS; j++) {
        const target = regs ? a.correction[j] + (b.correction[j] - a.correction[j]) * u : 0;
        this.correction[j] += (target - this.correction[j]) * (regs ? 0.055 : 0.18);
        this.vs[j] += 0.8 * this.correction[j] * this.voiced;
      }
    }
  }
  for (const it of ITEMS.filter(([id]) => ['vowels', 'melody', 'low', 'high'].includes(id))) {
    const x = await item({ ...vox, prepareWords: prepareB, Voice: Trial }, voice, it);
    if (!x.every(Number.isFinite)) throw Error('non-finite sample');
    writeFileSync(dir + '/' + voice + '_' + it[0] + '.f32', Buffer.from(x.buffer));
  }
}
