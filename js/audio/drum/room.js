// The room the kit stands in.
import { decayPerSample } from '../pm/dsp.js';

const TAU = 2 * Math.PI;
/** The room the kit stands in: eight walls' worth of echoes that lose their highs. Mono in, stereo out. */
export class Room {
  constructor(sr) {
    this.sr = sr; this.len = [0.0113, 0.0149, 0.0181, 0.0227, 0.0271, 0.0313, 0.0353, 0.0397].map((t) => Math.round(t * sr));
    this.d = this.len.map((n) => new Float64Array(n)); this.p = new Int32Array(8); this.lp = new Float64Array(8);
    this.g = this.len.map((n) => decayPerSample(0.42, sr) ** n); this.k = 1 - Math.exp(-TAU * 5200 / sr);
    this.first = new Float64Array(2048); this.fp = 0; this.taps = [0.0031, 0.0052, 0.0083, 0.0119, 0.0157, 0.0212].map((t) => Math.round(t * sr) & 2047);
    this.v = Array.from({ length: 8 }, () => new Float64Array(64)); this.sum = new Float64Array(64);
  }
  reset() { for (const a of [...this.d, this.lp, this.first]) a.fill(0); }
  /** n: at most 64 samples (every echo is longer than that, so each wall can be worked out on its own). */
  render(send, l, r, n, off) {
    const { d, p, lp, v, len, g, first, k, sum, fp } = this, [t0, t1, t2, t3, t4, t5] = this.taps;
    for (let i = 0; i < n; i++) first[(fp + i) & 2047] = send[i];
    sum.fill(0);
    for (let q = 0; q < 8; q++) {
      const D = d[q], N = len[q], o = v[q], G = g[q];
      let at = p[q], z = lp[q];
      for (let i = 0; i < n; i++) { z += k * (D[at] - z); const x = z * G; o[i] = x; sum[i] += x; at = at + 1 === N ? 0 : at + 1; }
      lp[q] = z;
    }
    const [a, b, c, e, f, h, m, w] = v;
    for (let i = 0; i < n; i++) {
      const j = fp + i;
      // the first echoes one by one, then the walls together. A small room does not carry the lowest tones as a drum does
      l[off + i] += 0.8 * (0.7 * first[(j - t0) & 2047] - 0.5 * first[(j - t2) & 2047] + 0.42 * first[(j - t4) & 2047] + a[i] - c[i] + f[i] - m[i]);
      r[off + i] += 0.8 * (0.66 * first[(j - t1) & 2047] + 0.5 * first[(j - t3) & 2047] - 0.4 * first[(j - t5) & 2047] + b[i] - e[i] + h[i] - w[i]);
    }
    for (let q = 0; q < 8; q++) {
      const D = d[q], N = len[q], o = v[q];
      let at = p[q];
      for (let i = 0; i < n; i++) { D[at] = send[i] * 0.5 + o[i] - sum[i] * 0.25; at = at + 1 === N ? 0 : at + 1; }
      p[q] = at;
    }
    this.fp = (fp + n) & 2047;
  }
}
