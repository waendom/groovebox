// How the mouth moves: a small network (one per speaker: voice-f.js, voice-m.js) that has learned from fluent and careful
// speech which shape follows which. It is asked for every 5 ms of every sound: which sounds stand around it, how far
// in it we are, how long it is, whether it is stressed or closes a syllable. So every sound already bends towards its
// neighbours, inside words and across them, and there are no pieces that would have to fit together. Not for the audio
// thread: pieces.js asks it beforehand.
import { BANDS } from './tract.js';
import { PHONES, isVowel } from './phones.js';
export const FRAME = 0.005, HISS_BANDS = 5;

/** out = bias + leaky(in) × weights (rows = inputs, their number a multiple of four). */
function layer(x, w, bias, out, rows, cols) {
  out.set(bias);
  for (let k = 0; k < rows; k += 4) {
    const l = (v) => (v > 0 ? v : 0.1 * v), a = l(x[k]), b = l(x[k + 1]), c = l(x[k + 2]), d = l(x[k + 3]), p = k * cols, q = p + cols, r = q + cols, s = r + cols;
    for (let m = 0; m < cols; m++) out[m] += a * w[p + m] + b * w[q + m] + c * w[r + m] + d * w[s + m];
  }
}
const SHARP = 0.2, WIDE = 4;   // a network draws the resonances a little too flat: that much is given back (measured against the speech it learned from)
const REACH = [1, 3, 8, 20], LIKE = { DX: 'D', Q: '_' };
export class Mouth {
  constructor(v) {
    const s = atob(v.data), raw = new Int8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
    this.v = v; this.w = {}; let at = 0;
    for (const [k, rows, cols, scale] of v.parts) { const m = new Float32Array(rows * cols); for (let i = 0; i < m.length; i++) m[i] = raw[at + i] * scale[scale.length > 1 ? i % cols : 0]; this.w[k] = m; at += rows * cols; }
    this.no = new Map(v.labels.map((l, i) => [l, i])); this.mids = {};
    this.a0 = new Float32Array(v.H1); this.a = new Float32Array(v.H1); this.b = new Float32Array(v.H2); this.o = new Float32Array(v.C + HISS_BANDS + 1);
  }
  /**
   * units: [{ id, ms, shut (ms of closure of a stop), stress 0-2, coda, word (first sound of a word) }]; care 0 (fluent) to 1 (careful).
   * → { n, S: n × BANDS log amplitudes, A: n × 5 share of hiss, V: n voiced, who: unit of each frame }. from, to: only these units.
   */
  frames(units, care = 0.6, from = 0, to = units.length - 1) {
    const seg = []; // stops in two parts, the closure and the burst
    units.forEach((u, i) => { const id = LIKE[u.id] ?? u.id, n = (ms) => Math.max(1, Math.round(ms / 5)); if (this.no.has(id + 'c')) { seg.push({ l: id + 'c', n: n(u.shut), u, i, word: u.word }); seg.push({ l: id, n: n(u.ms - u.shut), u, i, word: 0 }); } else seg.push({ l: this.no.has(id) ? id : id === 'ZH' ? 'SH' : '_', n: n(u.ms), u, i, word: u.word }); });
    const want = (x) => x.i >= from && x.i <= to; let n = 0; for (const x of seg) if (want(x)) n += x.n;
    const S = new Float32Array(n * BANDS), A = new Float32Array(n * HISS_BANDS), V = new Float32Array(n), who = new Int16Array(n);
    const { H1, H2, C, EM, SC } = this.v, { em, w1, b1, w2, b2, w3, b3, base, mean } = this.w, L = this.v.labels.length, NO = C + HISS_BANDS + 1, F0 = 5 * EM, { a0, a, b, o } = this;
    const add = (acc, row, v) => { if (!v) return; const p = row * H1; for (let k = 0; k < H1; k++) acc[k] += v * w1[p + k]; }, off = { l: '_', n: 8, u: { stress: 0 }, word: 0 };
    let f = 0; seg.forEach((x, j) => {
      if (!want(x)) return;
      const near = [-2, -1, 0, 1, 2].map((d) => seg[j + d] ?? off), [, p, , q] = near, u = x.u; a0.set(b1);
      near.forEach((y, k) => { const r = (k * L + this.no.get(y.l)) * EM; for (let e = 0; e < EM; e++) add(a0, k * EM + e, em[r + e]); });
      // (the order of trainm.py, feats)
      [Math.log1p(x.n) / 4, Math.log1p(Math.min(60, p.n)) / 4, Math.log1p(Math.min(60, q.n)) / 4, u.stress === 1, u.stress === 2, p.u.stress === 1, q.u.stress === 1, u.coda, p.u.coda, q.u.coda, x.word, q.word, care].forEach((v, k) => add(a0, F0 + 9 + k, +v || 0));
      // long sounds are asked for every 10 ms and drawn out in between, stops every 5 ms
      const step = x.n > 6 && !u.shut ? 2 : 1, start = f;
      for (let t = 0; t < x.n; t += step === 2 && t + 2 >= x.n && t < x.n - 1 ? x.n - 1 - t : step) {
        f = start + t; a.set(a0); const e = x.n - 1 - t; for (let k = 0; k < 4; k++) { add(a, F0 + k, Math.exp(-t / REACH[k])); add(a, F0 + 4 + k, Math.exp(-e / REACH[k])); } add(a, F0 + 8, (t + 0.5) / x.n);
        layer(a, w2, b2, b, H1, H2); layer(b, w3, b3, o, H2, NO);
        for (let c = 0; c < BANDS; c++) S[f * BANDS + c] = mean[c]; for (let k = 0; k < C; k++) { const v = o[k] * SC, r = k * BANDS; for (let c = 0; c < BANDS; c++) S[f * BANDS + c] += v * base[r + c]; }
        for (let k = 0; k < HISS_BANDS; k++) A[f * HISS_BANDS + k] = Math.min(1, Math.max(0, o[C + k] / 1.5)) ** 2; V[f] = Math.min(1, Math.max(0, (o[NO - 1] / 1.2 - 0.3) / 0.4));
        if (t > 1 && step === 2 && !(x.n - 1 - t === 0 && x.n % 2 === 0)) { const g = f - 1; for (let c = 0; c < BANDS; c++) S[g * BANDS + c] = (S[(g - 1) * BANDS + c] + S[(g + 1) * BANDS + c]) / 2; for (let k = 0; k < HISS_BANDS; k++) A[g * HISS_BANDS + k] = (A[(g - 1) * HISS_BANDS + k] + A[(g + 1) * HISS_BANDS + k]) / 2; V[g] = (V[g - 1] + V[g + 1]) / 2; }
      }
      f = start + x.n; who.fill(x.i, start, f);
    });
    const row = this.row ??= new Float32Array(BANDS);
    for (let g = 0; g < n; g++) {
      if (V[g] < 0.3) continue; const at = g * BANDS, k = SHARP * Math.min(1, V[g] * 1.4); for (let c = 0; c < BANDS; c++) row[c] = S[at + c];
      let sum = row[0] * (WIDE + 1); for (let c = 0; c < WIDE; c++) sum += row[c]; for (let c = 0; c < BANDS; c++) { sum += row[Math.min(BANDS - 1, c + WIDE)] - (c ? row[Math.max(0, c - WIDE - 1)] : row[0]); if (c > 1) S[at + c] = row[c] + k * (row[c] - sum / (2 * WIDE + 1)); }
    }
    return { n, S, A, V, who };
  }
  /** The shape of a sound in its middle, between open neighbours. */
  mid(id) {
    if (this.mids[id]) return this.mids[id]; if (!PHONES[id]) return null; const h = { id: 'HH', ms: 70, stress: 0 }, r = this.frames([h, { id, ms: id === 'AX' ? 110 : isVowel(id) ? 200 : 90, shut: 60, stress: id === 'AX' ? 0 : 1 }, h], 1); let a = 0, b = 0; for (let f = 0; f < r.n; f++) if (r.who[f] === 1) { b = f; a ||= f; }
    const f = Math.round(a + (b - a) * (PHONES[id].type === 'diph' ? 0.3 : 0.5)); return (this.mids[id] = r.S.slice(f * BANDS, (f + 1) * BANDS));
  }
}
