import { W, B, U, C } from './texture-data.js';

// Worker only. Derive compact features from the current singer's measured
// vowel. Relative phase is circular, referenced to the fundamental.
const frames = 48;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clip = (x, a, b) => Math.min(b, Math.max(a, x));
export function analyseRegister({ n, hz, amp, phase }) {
  const level = new Float64Array(frames), power = new Float64Array(n);
  for (let t = 0; t < frames; t++) {
    for (let h = 0; h < n; h++) {
      const p = amp[(t + 8) * n + h] ** 2;
      power[h] += p;
      level[t] += p;
    }
  }
  const total = power.reduce((a,b) => a + b);
  const db = power.map(p => 10 * Math.log10(p / total));
  return Array.from(db, (mean, h) => {
    const gain = new Float64Array(frames), angle = new Float64Array(frames);
    let re = 0, im = 0, centre = 0;
    for (let t = 0; t < frames; t++) {
      const i = (8 + t) * n + h;
      gain[t] = 20 * Math.log10(amp[i] / Math.sqrt(level[t]));
      centre += gain[t] / frames;
      angle[t] = phase[i] * Math.PI / 32;
      re += Math.cos(angle[t]); im += Math.sin(angle[t]);
    }
    const base = Math.atan2(im, re);
    let sd = 0, flux = 0, turn = 0;
    for (let t = 0; t < frames; t++) {
      gain[t] -= centre;
      angle[t] = wrap(angle[t] - base);
      sd += gain[t] ** 2 / frames;
      if (t) {
        flux += Math.abs(gain[t] - gain[t - 1]) / (frames - 1);
        turn += Math.abs(wrap(angle[t] - angle[t - 1])) / (frames - 1);
      }
    }
    const spread = Math.sqrt(Math.max(0, 2 - 2 * Math.hypot(re, im) / frames));
    const contrast = mean - 0.5 * ((db[h-1] ?? mean) + (db[h+1] ?? mean));
    const features = [mean, contrast, Math.log2(hz), Math.log2(h + 1), Math.sqrt(sd), spread, flux, turn];
    return { features, gain, angle };
  });
}

// A small regression network, evaluated once per harmonic in the worker.
// The two auxiliary training heads are omitted at inference: measured
// fluctuations work better after the glottal renderer's own smoothing.
export function predict(features) {
  let out = C;
  for (let j = 0; j < B.length; j++) {
    let v = B[j];
    for (let k = 0; k < features.length; k++) v += features[k] * W[k][j];
    const y = Math.tanh(v);
    out += y * U[j];
  }
  return out;
}

// Estimate whether louder and higher moments tend to coincide in each
// reference vowel. Differences remove the absolute level and tuning.
function coupling({trace}) {
  if (!trace) return 0;
  let cov = 0, pitch = 0, level = 0;
  for (let i = 9*12; i < 56*12; i += 12) {
    const p = trace[i] - trace[i-12], a = trace[i+1] - trace[i-11];
    cov += p*a;
    pitch += p*p;
    level += a*a;
  }
  return clip(1.2 * cov / Math.sqrt(1 + pitch * level), -0.84, 0.84);
}

// Adjacent floats are a log-amplitude excursion and a phase offset, both
// relative to the register's own centre. No absolute phase changes on joins.
export function texture(reg, learned = true) {
  const n = reg.n;
  const data = new Float32Array(2 * frames * n), power = new Float32Array(n);
  const rows = analyseRegister(reg);
  for (let i = 0; i < n; i++) {
    const { features: x, gain, angle } = rows[i];
    const adjust = learned ? predict(x) : 0;
    power[i] = 10 ** ((x[0] + clip(adjust, -6, 6)) / 10);
    const scale = Math.min(x[4], 5) / Math.max(0.35, x[4]);
    const turn = Math.min(x[5], 1) / Math.max(0.08, x[5]);
    let energy = 0;
    for (let t = 0; t < frames; t++) {
      const j = 2 * (t * n + i);
      data[j] = clip(gain[t] * scale, -9, 9) / 8.686;
      energy += Math.exp(2 * data[j]) / frames;
      // Use a continuous projection at the +/- pi wrap on weak harmonics.
      data[j + 1] = i ? clip(Math.sin(angle[t]) * turn, -1.2, 1.2) : 0;
    }
    // A centred log excursion increases average power. Remove that bias
    // before playback so the strongest fluctuations do not add a bright edge.
    const bias = 0.5 * Math.log(energy);
    for (let t = 0; t < frames; t++) data[2 * (t * n + i)] -= bias;
  }
  const total = power.reduce((a,b) => a+b);
  for (let i = 0; i < n; i++) power[i] /= total;
  return { hz: reg.hz, power, data, coupling: coupling(reg) };
}
