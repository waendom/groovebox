// Cymbals and the hi-hat: thin bronze plates that swing in hundreds of shapes, too many to tell apart, spread
// here as evenly as the ear hears. A stick puts most of its energy into the lower ones. When a plate swings far it is no longer
// even: energy wanders up to the higher shapes. That is the bloom of a crash, and why a soft hit stays dark. The two
// plates of a hi-hat touch: closed they stop each other at once, half open they rattle.
import { decayPerSample } from '../pm/dsp.js';

const TAU = 2 * Math.PI, MODES = 176, BANDS = 11, PER = MODES / BANDS;
const clip = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const erb = (f) => 21.4 * Math.log10(1 + 0.00437 * f), fromErb = (e) => (10 ** (e / 21.4) - 1) / 0.00437;

export class Plate {
  constructor(sr, kind) {
    const v = (n) => new Float64Array(n);
    Object.assign(this, { sr, kind, hat: kind === 'hat', x: v(MODES), y: v(MODES), c: v(MODES), s: v(MODES), f: v(MODES), wl: v(MODES), wr: v(MODES), al: v(MODES), be: v(MODES), d: v(MODES), sg: v(MODES),
      g: v(BANDS), e: v(BANDS), n: v(128), bl: v(128), br: v(128), tap: v(3), tap2: v(3), ta: v(3), tb: v(3), tg: v(3) });
    this.rng = 1; this.rock = 0; this.open = 1; this.extra = 1; this.tips = 0;
  }
  noise() { this.rng = (Math.imul(this.rng, 1664525) + 1013904223) | 0; return this.rng / 2147483648; }

  /** The plates: hz the lowest shape that is heard, ring, body (rivets; hi-hat: how loose), special (hi-hat: open). */
  tune(q) {
    const { sr, hat } = this, from = clip(q.hz, 80, 1600), upTo = Math.min(sr * 0.42, 17800), lo = erb(from), hi = erb(upTo), even = hat ? 0.42 : 0.24;
    let u = 11; // the same plate every time: its own numbers, not the ones of the hit
    const own = () => { u = (Math.imul(u, 1664525) + 1013904223) | 0; return u / 4294967296 + 0.5; };
    this.open = hat ? q.special : 1;
    const o = this.open, room = q.room;
    for (let m = 0; m < MODES; m++) {
      const u1 = (m + 0.15 + 0.7 * own()) / MODES, f = (1 - even) * fromErb(lo + u1 * (hi - lo)) + even * (from + (upTo - from) * u1 ** 1.4), th = TAU * f / sr;
      this.f[m] = f;
      // high shapes die sooner; closed, the plates press on each other: the low shapes have no chance at all
      let t = q.ring * (f / 1000) ** -0.62 * (0.7 + 0.6 * own());
      if (hat) t = 1 / (1 / t + (1 - o) ** 4 * (8.5 + 13 * (1200 / (f + 500))) * (0.9 / q.ring) ** 0.7);
      const d = decayPerSample(Math.max(0.006, t), sr);
      this.d[m] = d; this.c[m] = d * Math.cos(th); this.s[m] = d * Math.sin(th);
      this.al[m] = own() * TAU; this.be[m] = (1 + 5 * own()) * (own() < 0.5 ? -1 : 1); this.sg[m] = own() < 0.5 ? -1 : 1;
      // plates radiate their high shapes far better than the low ones
      const rad = Math.min(1, f / (hat ? 8500 : 4400)) ** ((hat ? 1.55 : 0.92) - 0.25 * room), wide = 0.5 + 0.35 * room;
      this.wl[m] = rad * (1 - wide / 2 + wide * own()); this.wr[m] = rad * (1 - wide / 2 + wide * own()) * (own() < 0.12 + 0.2 * room ? -1 : 1);
    }
    this.loose = hat ? q.body * 4 * o * (1 - o) : 0; this.rivet = hat ? 0 : q.body;
    this.rockStep = TAU * (hat ? 27 + 16 * (1 - o) : 19) / sr;
  }

  strike(q) {
    this.rng = (q.seed * 2654435761) | 0 || 1;
    const { sr, hat, x, f } = this, spot = clip(q.spot + 0.03 * this.noise(), 0, 1), v = 0.04 + 0.96 * q.vel ** 1.5;
    // near the bell the plate is thick and stiff: little of the low, a clear ping. At the edge everything swings
    const bell = clip(1 - spot * 2.4, 0, 1), edge = clip(spot * 1.6 - 0.6, 0, 1);
    const tip = (hat ? 3200 : 2400) * 5 ** q.hard * (0.6 + 0.6 * q.vel); // a hard, fast tip touches for a shorter time
    const push = v * (0.55 + 0.75 * edge) * (hat ? 0.105 : 0.075);
    for (let m = 0; m < MODES; m++) {
      const shape = 0.25 + 0.75 * Math.abs(Math.cos(this.al[m] + this.be[m] * spot)), r = f[m];
      const low = bell ? 1 - bell * (r < 1500 ? 0.8 : 0) + bell * 1.6 * Math.exp(-(((r - 3300) / 1500) ** 2)) * (m % 5 === 0 ? 2.2 : 0.25) : 1;
      x[m] += push * this.sg[m] * shape * low * (1 + 0.25 * this.noise()) / (1 + (r / tip) ** 2) * (r / 900) ** -0.22;
    }
    this.wash = hat ? 0.35 + 0.4 * edge : q.special;
    this.extra = 1; this.full = (0.075 * 0.075) * MODES * 0.35; this.rock = 0.7 * this.noise();
    // the tick of the stick itself
    const F = [1700, 3900, 7400];
    for (let k = 0; k < 3; k++) { const h = F[k] * (0.85 + 0.3 * q.hard) * (1 + 0.04 * this.noise()), r = decayPerSample(0.009 / (1 + k * 0.5), sr); this.ta[k] = 2 * r * Math.cos(TAU * h / sr); this.tb[k] = r * r; this.tg[k] = 0.05 * v * (0.25 + q.hard) * [0.6, 1, 0.7][k]; }
    this.kick = 1; this.tips = Math.round(sr * 0.04);
  }
  /** Somebody takes hold of it (or the hi-hat closes): gone in about t seconds. */
  reset() { this.x.fill(0); this.y.fill(0); this.tap.fill(0); this.tap2.fill(0); this.tips = 0; }
  damp(t) { this.extra = decayPerSample(t, this.sr); }

  render(l, r, from, to) {
    const { x, y, c, s, wl, wr, g, e, n, bl, br, sg } = this, len = to - from, hold = this.extra ** len;
    for (let k = 0; k < len; k++) { bl[k] = 0; br[k] = 0; n[k] = this.noise(); }
    // how much swings in each band, and what wanders up from here
    let all = 0;
    for (let b = 0; b < BANDS; b++) { let q = 0; for (let m = b * PER, z = m + PER; m < z; m++) q += x[m] * x[m] + y[m] * y[m]; e[b] = q; all += q; }
    this.rock = (this.rock + this.rockStep * len) % TAU;
    const far = Math.min(4, all / this.full), clash = this.loose * Math.max(0, Math.sin(this.rock) - 0.25) * 1.6 + this.rivet * 0.03 * (0.4 + 0.6 * Math.max(0, Math.sin(this.rock * 0.37)));
    const move = Math.min(0.3, (this.wash * 0.16 * far ** 0.85 + clash * 0.12) * len / 64);
    for (let b = BANDS - 1; b > 0; b--) {
      const up = e[b - 1] * move * (0.35 + 0.1 * b);
      g[b] = up > 1e-14 ? Math.sqrt(3 * up / (PER * len)) : 0;
    }
    g[0] = 0;
    let peak = 0;
    for (let b = 0; b < BANDS; b++) {
      const lose = hold * Math.sqrt(1 - Math.min(0.5, move * (0.35 + 0.1 * (b + 1)) * (b < BANDS - 1 ? 1 : 0))), G = g[b];
      if (e[b] < 1e-9 && G * G < 1e-12) { for (let m = b * PER, z = m + PER; m < z; m++) x[m] = y[m] = 0; continue; }
      // four shapes at a time: the same sums in half the time
      for (let m = b * PER, z = m + PER; m < z; m += 4) {
        const o = m + 1, p = m + 2, q = m + 3, c1 = c[m], s1 = s[m], c2 = c[o], s2 = s[o], c3 = c[p], s3 = s[p], c4 = c[q], s4 = s[q];
        const L1 = wl[m], L2 = wl[o], L3 = wl[p], L4 = wl[q], R1 = wr[m], R2 = wr[o], R3 = wr[p], R4 = wr[q], N1 = G * sg[m], N2 = G * sg[o], N3 = G * sg[p], N4 = G * sg[q];
        let x1 = x[m] * lose, y1 = y[m] * lose, x2 = x[o] * lose, y2 = y[o] * lose, x3 = x[p] * lose, y3 = y[p] * lose, x4 = x[q] * lose, y4 = y[q] * lose;
        for (let k = 0; k < len; k++) {
          const w = n[k], a1 = c1 * x1 - s1 * y1 + N1 * w, a2 = c2 * x2 - s2 * y2 + N2 * w, a3 = c3 * x3 - s3 * y3 + N3 * w, a4 = c4 * x4 - s4 * y4 + N4 * w;
          y1 = s1 * x1 + c1 * y1; y2 = s2 * x2 + c2 * y2; y3 = s3 * x3 + c3 * y3; y4 = s4 * x4 + c4 * y4;
          x1 = a1; x2 = a2; x3 = a3; x4 = a4;
          bl[k] += L1 * a1 + L2 * a2 + L3 * a3 + L4 * a4; br[k] += R1 * a1 + R2 * a2 + R3 * a3 + R4 * a4;
        }
        x[m] = x1; y[m] = y1; x[o] = x2; y[o] = y2; x[p] = x3; y[p] = y3; x[q] = x4; y[q] = y4;
      }
    }
    if (this.tips > 0) {
      for (let q = 0; q < 3; q++) { let a = this.tap[q], b = this.tap2[q]; const A = this.ta[q], B = this.tb[q]; for (let k = 0; k < len; k++) { const v = A * a - B * b + (k === 0 && this.kick ? this.tg[q] : 0); b = a; a = v; bl[k] += v; br[k] += v; } this.tap[q] = a; this.tap2[q] = b; }
      this.kick = 0; this.tips -= len;
    }
    for (let k = 0, q = from; k < len; k++, q++) { const a = bl[k], b = br[k]; l[q] += a; r[q] += b; const p = Math.max(Math.abs(a), Math.abs(b)); if (p > peak) peak = p; }
    return peak;
  }
  quiet() { let q = 0; for (let m = 0; m < MODES; m++) q += this.x[m] ** 2 + this.y[m] ** 2; return q < 1e-7; }
}
