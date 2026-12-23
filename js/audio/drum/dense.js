// What cannot be told apart: snare wires against a skin, the hundreds of high shapes of a bronze plate, the scrape of
// a stick. So many small things ring at once that only their energy counts (statistical energy analysis, as
// in room acoustics): recordings of snares, hats and cymbals show the same bell-shaped statistics as noise.
// Fourteen half octaves each hold energy: a blow gives some at once (the stick) and some that has to spread
// first (wires starting to move, a crash that blooms); both leak away, every band at its own pace.
import { decayPerSample } from '../pm/dsp.js';

export const NB = 14;
/** Middle of band b in Hz. */
export const bandAt = (b) => 180 * 2 ** (b / 2);
const TAU = 2 * Math.PI, STEP = 16, L60 = 2 * 6.907755;

/** Half an octave wide, four poles: two sections [a1, a2] and the gain that lets noise of loudness 1 out at loudness 1. */
export function halfOctave(f, sr, out) {
  const lo = Math.tan(Math.PI * Math.min(f * 2 ** -0.25, sr * 0.44) / sr), hi = Math.tan(Math.PI * Math.min(f * 2 ** 0.25, sr * 0.482) / sr), w2 = lo * hi, bw = hi - lo;
  // Butterworth pole at 135 degrees, stretched to a band: s = p bw/2 +- sqrt((p bw/2)^2 - w0^2)
  const pr = -Math.SQRT1_2 * bw / 2, pi = Math.SQRT1_2 * bw / 2, dr = pr * pr - pi * pi - w2, di = 2 * pr * pi, m = Math.hypot(dr, di), qr = Math.sqrt((m + dr) / 2), qi = Math.sqrt((m - dr) / 2) * (di < 0 ? -1 : 1);
  let g = 1;
  for (let k = 0; k < 2; k++) {
    const sr1 = pr + (k ? -qr : qr), si = pi + (k ? -qi : qi), den = (1 - sr1) ** 2 + si * si; // bilinear
    const zr = ((1 + sr1) * (1 - sr1) - si * si) / den, zi = 2 * si / den;
    out[k * 2] = 2 * zr; out[k * 2 + 1] = zr * zr + zi * zi;
    g *= bw / den;
  }
  out[4] = g * Math.sqrt(sr / 2 / ((hi - lo) / (1 + w2) * sr / Math.PI)); // (white noise through half an octave has that share of the energy)
  return out;
}

export class Dense {
  constructor(sr, wide) {
    const v = (n) => new Float64Array(n);
    Object.assign(this, { sr, wide, fast: v(NB), wait: v(NB), slow: v(NB), now: v(NB), nowS: v(NB), kF: v(NB), kW: v(NB), kS: v(NB), a: v(NB * 4), g: v(NB), z: v(NB * 8), n: Array.from({ length: 8 }, () => v(64)), x: v(64), f: v(NB), tmp: v(5), white: v(NB).fill(1), step: v(6), phase: v(6), osc: null });
    this.r1 = 1; this.r2 = 77; this.grain = 1; this.on = false; this.extra = 1; this.side = 0; this.mid = 1;
  }
  /** Middle frequencies (times by), and how fast each band loses: t1, t2 seconds to -60 dB, ta seconds to spread. */
  set(by, t1, ta, t2) {
    const { sr, a, g, f, tmp } = this;
    for (let b = 0; b < NB; b++) {
      const at = bandAt(b) * by;
      if (f[b] !== at) { f[b] = at; halfOctave(at, sr, tmp); for (let k = 0; k < 4; k++) a[b * 4 + k] = tmp[k]; g[b] = tmp[4] * Math.sqrt(3); }
      this.kF[b] = Math.exp(-L60 / t1[b] / sr * STEP); this.kW[b] = Math.exp(-1 / ta[b] / sr * STEP); this.kS[b] = Math.exp(-L60 / t2[b] / sr * STEP);
    }
  }
  /** Width 0 (both sides the same) to 1, and how many grains a second (0: so many that it is noise). */
  sort(width, grains) { this.side = this.wide ? Math.min(1, width) : 0; this.mid = Math.sqrt(1 - this.side * this.side); this.grain = grains > 0 ? Math.min(1, grains / this.sr) : 1; }
  /**
   * A drum machine without samples makes its metal from six square waves that fit together badly, not from noise:
   * their pitches in Hz (times by), or null. So that a band's loudness still means its loudness, what the
   * squares have there (every odd multiple n, 1/n as loud) is worked out and evened.
   */
  squares(list, by) {
    this.osc = list;
    if (!list) { this.white.fill(1); return; }
    list.forEach((f, i) => { this.step[i] = Math.min(0.45, f * by / this.sr); });
    for (let b = 0; b < NB; b++) {
      let e = 0; const lo = bandAt(b) * by * 2 ** -0.25, hi = bandAt(b) * by * 2 ** 0.25;
      for (const f of list) for (let n = 1; n * f * by < hi && n < 400; n += 2) if (n * f * by > lo) e += 0.81 / (n * n);
      const flat = (hi - lo) / (this.sr / 2) / 3; // (noise from -1 to 1 has a third)
      this.white[b] = e > 0 ? Math.sqrt(flat / e) : 1;
    }
  }
  /** Energy for band b: at once, and by and by (amplitudes). */
  give(b, now, later) { this.fast[b] += now * now; this.wait[b] += later * later; this.on = true; }
  /** The same stick on the same spot sounds nearly the same: the noise of the first moment comes from the drum's own seed. */
  start(own, seed) {
    this.r1 = (own * 2654435761) | 0 || 1; this.r2 = (seed * 1597334677) | 0 || 7;
    if (this.osc) for (let i = 0; i < 6; i++) { this.r2 = (Math.imul(this.r2, 1664525) + 1013904223) | 0; this.phase[i] = (this.r2 >>> 1) / 2147483648; } // (they run all the time: every hit finds them elsewhere)
  }
  hold(t) { this.extra = Math.exp(-L60 / t / this.sr * STEP); }
  reset() { for (const a of [this.fast, this.wait, this.slow, this.now, this.nowS, this.z]) a.fill(0); this.on = false; this.extra = 1; }

  /** Adds n samples (at most 64) into al and ar. */
  render(al, ar, n) {
    if (!this.on) return;
    const { fast, wait, slow, now, nowS, kF, kW, kS, a, g, z, grain, side, mid, extra } = this, wide = side > 0;
    let { r1, r2 } = this;
    const dice = grain < 1, up = dice ? Math.sqrt(1 / grain) : 1;
    // neighbours meet at their edges with opposite phase: from one noise they would eat each other there, so every other
    // band has a noise of its own
    for (let o = 0; o < 2; o++) {
      const [n1, n2, n3, n4] = o ? [this.n[4], this.n[5], this.n[6], this.n[7]] : this.n;
      for (let k = 0; k < n; k++) {
        r1 = (Math.imul(r1, 1664525) + 1013904223) | 0; r2 = (Math.imul(r2, 1664525) + 1013904223) | 0;
        const own = r1 / 2147483648, luck = r2 / 2147483648;
        n1[k] = 0.93 * own + 0.36 * luck;
        if (dice) { r2 = (Math.imul(r2, 1664525) + 1013904223) | 0; n2[k] = (r2 >>> 1) / 2147483648 < grain ? luck * up : 0; } else n2[k] = luck;
        if (wide) { r2 = (Math.imul(r2, 1664525) + 1013904223) | 0; const q = r2 / 2147483648; n3[k] = mid * n1[k] + side * q; n4[k] = mid * n2[k] + side * (dice ? (n2[k] ? q * up : 0) : q); }
      }
    }
    this.r1 = r1; this.r2 = r2;
    if (this.osc) {
      const n1 = this.n[0];
      n1.fill(0, 0, n);
      const { phase, step } = this;
      for (let i = 0; i < this.osc.length; i++) {
        let p = phase[i];
        const d = step[i];
        for (let k = 0; k < n; k++) {
          p += d; if (p >= 1) p -= 1;
          let o = p < 0.5 ? 1 : -1, t = p < 0.5 ? p : p - 0.5; // edges rounded so that nothing folds back
          if (t < d) { t = t / d; o += (p < 0.5 ? 1 : -1) * (t + t - t * t - 1); } else if (t > 0.5 - d) { t = (t - 0.5) / d; o -= (p < 0.5 ? 1 : -1) * (t * t + t + t + 1); }
          n1[k] += o;
        }
        phase[i] = p;
      }
      for (let q = 1; q < 8; q++) { const o = this.n[q], way = q > 3 ? -1 : 1; for (let k = 0; k < n; k++) o[k] = way * n1[k]; } // (tones: turned round they add up at the edges)
    }
    let any = false;
    for (let b = 0; b < NB; b++) {
      const q = b * 8, odd = (b & 1) * 4, n1 = this.n[odd], n2 = this.n[odd + 1], n3 = this.n[odd + 2], n4 = this.n[odd + 3];
      if (fast[b] + wait[b] + slow[b] < 1e-13 && now[b] + nowS[b] < 1e-6) { fast[b] = wait[b] = slow[b] = now[b] = nowS[b] = 0; if (z[q] || z[q + 1]) for (let i = 0; i < 8; i++) z[q + i] = Math.abs(z[q + i]) < 1e-9 ? 0 : z[q + i] * 0.5; continue; }
      any = true;
      const A1 = a[b * 4], A2 = a[b * 4 + 1], B1 = a[b * 4 + 2], B2 = a[b * 4 + 3], G = g[b];
      // energy to loudness, sixteen samples at a time
      let e1 = now[b], e2 = nowS[b];
      const E = this.f[b] > this.sr * 0.47 ? 0 : G * this.white[b], F = fast[b], hadE1 = e1, hadE2 = e2;
      let ff = F, w = wait[b], s = slow[b];
      let z0 = z[q], z1 = z[q + 1], z2 = z[q + 2], z3 = z[q + 3], y0 = z[q + 4], y1 = z[q + 5], y2 = z[q + 6], y3 = z[q + 7];
      for (let k = 0; k < n; k += STEP) {
        const m = Math.min(STEP, n - k), whole = m === STEP, q1 = m / STEP; // (a hit in between leaves a shorter piece)
        const f1 = whole ? kF[b] : kF[b] ** q1, w1 = whole ? kW[b] : kW[b] ** q1, s1 = whole ? kS[b] : kS[b] ** q1, x1 = extra === 1 || whole ? extra : extra ** q1;
        const start1 = Math.sqrt(ff) * E; if (start1 > e1) e1 = start1; // a blow starts at once
        ff *= f1 * x1;
        const moved = w * (1 - w1); w -= moved; s = s * s1 * x1 + moved; w *= x1;
        const t1 = Math.sqrt(ff) * E, t2 = Math.sqrt(s) * E, d1 = (t1 - e1) / m, d2 = (t2 - e2) / m;
        for (let i = k, end = k + m; i < end; i++) {
          e1 += d1; e2 += d2;
          // (1 - z^-2) twice over two pairs of poles
          const u = n1[i] * e1 + n2[i] * e2, o = u + z0; z0 = A1 * o + z1; z1 = -u - A2 * o;
          const p = o + z2; z2 = B1 * p + z3; z3 = -o - B2 * p;
          al[i] += p;
          if (!wide) ar[i] += p;
          else { const u2 = n3[i] * e1 + n4[i] * e2, o2 = u2 + y0; y0 = A1 * o2 + y1; y1 = -u2 - A2 * o2; const p2 = o2 + y2; y2 = B1 * p2 + y3; y3 = -o2 - B2 * p2; ar[i] += p2; }
        }
        e1 = t1; e2 = t2;
      }
      fast[b] = ff; wait[b] = w; slow[b] = s; now[b] = e1; nowS[b] = e2;
      z[q] = z0; z[q + 1] = z1; z[q + 2] = z2; z[q + 3] = z3; z[q + 4] = y0; z[q + 5] = y1; z[q + 6] = y2; z[q + 7] = y3;
    }
    this.on = any;
  }
  get energy() { let e = 0; for (let b = 0; b < NB; b++) e += this.fast[b] + this.wait[b] + this.slow[b]; return e; }
  /** What sounds of it now (the rest still waits). */
  get loud() { let e = 0; for (let b = 0; b < NB; b++) e += this.fast[b] + this.slow[b]; return e; }
}
