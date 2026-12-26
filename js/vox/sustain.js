// Worker only. Reuse the measurements of VOCAL, never its audio. The cast order
// below follows profiles in vocal-data.js (VocalSet, CC BY 4.0, credits there).
import { AFFINITY } from './motion-data.js';
import { texture } from './texture.js';
import { profiles } from '../audio/pm/vocal-data.js';
import { BANDS, GRID } from './tract.js';
import { NEAR, REF } from './singers.js';

const LEADS = [6, 5, 3, 4, 11, 12]; // f1, f8, m1, m5, m6, m11
// Conservative range around neutral. The straight takes vary much more
// between singers, including pronounced vibrato in f1 and m11.
const EXPRESSION = [1.32, 0.69, 1, 0.91, 0.64, 1.26];
const FRAMES = 48;
const limit = (x, bound) => Math.max(-bound, Math.min(bound, x));

// Retain the movement about each harmonic's mean, not the recorded vowel itself.
// The learned mouth already supplies its colour, consonants, onset and release.
// Sample the middle 48 frames of the singer's low register (densest harmonics).
function contour(reg) {
  const { n, amp, trace, hz } = reg;
  const motion = new Float32Array(FRAMES * BANDS), level = new Float32Array(FRAMES);
  const mean = new Float64Array(BANDS);
  let average = 0;
  for (let t = 0; t < FRAMES; t++) {
    const row = t + 8;
    level[t] = trace[12 * row + 1] / 2.7;
    average += level[t] / FRAMES;
    for (let j = 0; j < BANDS; j++) {
      const h = Math.min(n - 1.001, Math.max(0, GRID[j] / hz - 1));
      const k = Math.floor(h), i = n * row + k;
      const a = amp[i] + (amp[i + 1] - amp[i]) * (h - k);
      const x = Math.log(a + 0.002);
      motion[t * BANDS + j] = x;
      mean[j] += x / FRAMES;
    }
  }
  for (let t = 0; t < FRAMES; t++) {
    const gain = limit(level[t] - average, 3) / 8.686;
    for (let j = 0; j < BANDS; j++) {
      const i = t * BANDS + j;
      const weight = Math.max(0, Math.min(1, (n * hz - GRID[j]) / 1100));
      motion[i] = gain + 0.64 * weight * limit(motion[i] - mean[j], 0.68);
    }
  }
  return motion;
}

export function sustains(pieces, syllables, voice) {
  const vowels = profiles[LEADS[voice]]?.vowels;
  if (!vowels) return;
  const bank = [], models = [];
  for (let i = 0; i < syllables.length; i++) {
    const v = NEAR[syllables[i].core];
    if (v === undefined) continue;
    const line = pieces[i];
    line.sustain = bank[v] ??= contour(vowels[v][0]);
    line.model = models[v] ??= {
      style: voice * 5 + v + 1, expression: EXPRESSION[voice],
      pitch: pitchTrace(vowels[v][0]),
      registers: vowels[v].map(r => texture(r)),
    };
    // A neighbouring vowel can borrow some colour, but keep its own formants.
    const phone = syllables[i].core;
    line.affinity = phone === REF[v] ? 0.64 : (AFFINITY[voice < 2 ? 0 : 1][phone] ?? 0.32);
  }
}

function pitchTrace({ trace }) {
  const pitch = new Float32Array(4 * (FRAMES - 1) + 1);
  let mean = 0;
  for (let i = 0; i < pitch.length; i++) mean += trace[96 + 3 * i] / pitch.length;
  for (let i = 0; i < pitch.length; i++) pitch[i] = limit((trace[96 + 3 * i] - mean) * 0.016, 0.30);
  return pitch;
}
