// The small ones: struck wood and metal, clapping hands, and shakers. Bars and bells swing in a few shapes whose
// pitches are known (free bars, blocks, bells); a clap is air shot out of the hollow of two hands; in a shaker
// beans fly and hit the shell, each time a little of the shake is used up.
import { decayPerSample } from '../pm/dsp.js';

const TAU = 2 * Math.PI;
const clip = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
class Lucky { constructor() { this.rng = 1; } noise() { this.rng = (Math.imul(this.rng, 1664525) + 1013904223) | 0; return this.rng / 2147483648; } seed(n) { this.rng = (n * 2654435761) | 0 || 1; } }

/** Pitches against the lowest one, loudness, how long they ring against the lowest. BODY goes from one to the next. */
const WOOD = [
  { f: [1, 2.71, 5.18, 6.3, 8.4, 10.2, 11.9, 13.6], a: [1, 0.24, 0.1, 0.05, 0.03, 0.02, 0.01, 0.01], t: 0.55, g: 1.2 }, // clave: one round stick on another
  { f: [1, 1.52, 2.31, 3.28, 4.4, 5.9, 7.3, 9.1], a: [1, 0.42, 0.3, 0.16, 0.1, 0.07, 0.04, 0.02], t: 0.8, g: 1.15 }, // wood block: a slit and the plate above it
  { f: [1, 1.78, 2.86, 4.35, 6.2, 8.3, 10.1, 12.4], a: [0.62, 1, 0.78, 0.62, 0.45, 0.32, 0.2, 0.12], t: 0.5, g: 1 }, // stick laid across a rim
  { f: [1, 3.932, 9.538, 2.02, 5.6, 7.1, 12.1, 16.69], a: [1, 0.3, 0.1, 0.06, 0.04, 0.03, 0.02, 0.02], t: 1.6, g: 0.75 }, // a tuned bar over a pipe
];
const METAL = [
  { f: [1, 1.482, 2.55, 3.62, 4.71, 5.93, 7.4, 9.2], a: [0.82, 1, 0.36, 0.34, 0.26, 0.2, 0.14, 0.09], t: 0.6, g: 1.35 }, // cowbell
  { f: [1, 2.03, 2.94, 4.16, 5.43, 6.79, 8.21, 9.68], a: [1, 0.55, 0.42, 0.3, 0.2, 0.14, 0.1, 0.07], t: 1, g: 0.9 }, // agogo
  { f: [1, 1.0041, 2.979, 2.995, 5.704, 5.72, 9.005, 12.82], a: [1, 0.8, 0.6, 0.5, 0.32, 0.3, 0.18, 0.1], t: 2.6, g: 0.42 }, // bowl, bell: every shape twice, so it beats
  { f: [1, 2.756, 5.404, 8.933, 13.34, 18.64, 3.21, 6.02], a: [0.3, 0.8, 1, 0.85, 0.55, 0.3, 0.35, 0.45], t: 3, g: 0.4 }, // triangle: a long rod
];
const B = 8;
export class Bar extends Lucky {
  constructor(sr, kind) {
    super();
    const v = (n) => new Float64Array(n);
    Object.assign(this, { sr, sets: kind === 'wood' ? WOOD : METAL, wood: kind === 'wood', x: v(B), y: v(B), c: v(B), s: v(B), f: v(B), a: v(B), wl: v(B), wr: v(B), r1: v(6), r2: v(6), ra: v(3), rb: v(3), hiss: 0, tips: 0, extra: 1, level: 0 });
  }
  tune(q) {
    const at = clip(q.body, 0, 1) * (this.sets.length - 1), i = Math.min(this.sets.length - 2, Math.floor(at)), k = at - i, A = this.sets[i], Z = this.sets[i + 1], sr = this.sr;
    const long = A.t ** (1 - k) * Z.t ** k; this.gain = A.g ** (1 - k) * Z.g ** k;
    for (let m = 0; m < B; m++) {
      const f = clip(q.hz * A.f[m] ** (1 - k) * Z.f[m] ** k, 20, sr * 0.44), th = TAU * f / sr;
      // wood eats its high tones quickly, metal keeps them
      const r = decayPerSample(Math.max(0.008, q.ring * long / (1 + (this.wood ? 0.9 : 0.28) * (f / q.hz - 1)) * (this.wood ? 1 : 1 / (1 + f / 9000))), sr);
      this.f[m] = f; this.a[m] = A.a[m] * (1 - k) + Z.a[m] * k; this.c[m] = r * Math.cos(th); this.s[m] = r * Math.sin(th);
      const p = 0.16 * Math.sin(m * 2.4); this.wl[m] = 1 - p; this.wr[m] = 1 + p;
    }
    const F = this.wood ? [900, 2100, 4600] : [2900, 5600, 9300];
    for (let b = 0; b < 3; b++) { const f = Math.min(F[b], sr * 0.43), r = Math.exp(-Math.PI * f / 2.4 / sr); this.ra[b] = 2 * r * Math.cos(TAU * f / sr); this.rb[b] = r * r; }
    this.loose = q.special; this.fall = Math.exp(-1 / (0.004 * sr)); this.lowest = this.f[0];
  }
  strike(q) {
    this.seed(q.seed);
    const v = (0.03 + 0.97 * q.vel ** 1.45) * this.gain, spot = clip(q.spot + 0.02 * this.noise(), 0, 1), touch = (this.wood ? 1500 : 2300) * 9 ** q.hard * (0.65 + 0.5 * q.vel);
    for (let m = 0; m < B; m++) {
      this.x[m] *= 0.72; this.y[m] *= 0.72; // the stick lies on it for a moment
      const shape = 0.3 + 0.7 * Math.abs(Math.cos(Math.PI * (m + 0.6) * (0.12 + 0.38 * spot))), g = this.a[m] * shape / (1 + (this.f[m] / touch) ** 2) * (1 + 0.1 * this.noise());
      this.y[m] += v * g * 0.55; this.x[m] += v * g * 0.1;
    }
    // the knock of the stick, broad and short
    this.knock = v * (this.wood ? 0.16 : 0.07) * (0.3 + q.hard); this.knockFall = Math.exp(-1 / ((0.0024 - 0.0014 * q.hard) * this.sr));
    this.level = v; this.extra = 1; this.tips = Math.round(this.sr * 0.03);
  }
  damp(t) { this.extra = decayPerSample(t, this.sr); }
  reset() { for (const a of [this.x, this.y, this.r1, this.r2]) a.fill(0); this.hiss = this.tips = 0; }
  render(l, r, from, to) {
    const { x, y, c, s, wl, wr, r1, r2, ra, rb, extra } = this, loose = this.loose > 0.01 ? this.loose : 0;
    let peak = 0;
    for (let i = from; i < to; i++) {
      let a = 0, b = 0;
      for (let m = 0; m < B; m++) { const xm = x[m] * extra, ym = y[m] * extra, nx = c[m] * xm - s[m] * ym; y[m] = s[m] * xm + c[m] * ym; x[m] = nx; a += wl[m] * nx; b += wr[m] * nx; }
      let n = 0;
      if (this.tips > 0) { n = this.knock * this.noise(); this.knock *= this.knockFall; this.tips--; }
      if (loose) {
        // something loose on it: it lands whenever the metal swings against it
        const over = Math.abs(a) - 0.02 / (0.1 + loose);
        this.hiss = this.hiss * this.fall + (over > 0 ? over * 0.05 * loose : 0);
        n += this.hiss * this.noise() * 1.6;
      }
      if (n || this.hiss > 1e-7 || r1[0] > 1e-7 || r1[0] < -1e-7) for (let k = 0; k < 3; k++) { const v = ra[k] * r1[k] - rb[k] * r2[k] + n * 0.3; const w = v - r2[k]; r2[k] = r1[k]; r1[k] = v; a += w * 0.5; b += w * 0.5; }
      l[i] += a; r[i] += b;
      const p = Math.max(Math.abs(a), Math.abs(b)); if (p > peak) peak = p;
    }
    return peak;
  }
  quiet() { let e = 0; for (let m = 0; m < B; m++) e += this.x[m] ** 2 + this.y[m] ** 2; return this.tips <= 0 && e < 1e-9 && this.hiss < 1e-7; }
}

const HANDS = 10;
/** Clapping hands: special how many people, body how far apart in time, spot flat or hollow hands. */
export class Clap extends Lucky {
  constructor(sr) {
    super();
    const v = (n) => new Float64Array(n);
    Object.assign(this, { sr, wait: v(HANDS), env: v(HANDS), fall: v(HANDS), pop: v(HANDS), a1: v(HANDS), a2: v(HANDS), y1: v(HANDS), y2: v(HANDS), z1: v(HANDS), z2: v(HANDS), b1: v(HANDS), b2: v(HANDS), a3: v(HANDS), b3: v(HANDS), gl: v(HANDS), gr: v(HANDS), hi: v(HANDS), on: 0, extra: 1 });
  }
  tune(q) { this.q = q; }
  strike(q) {
    this.seed(q.seed);
    const { sr } = this, many = 1 + Math.round(q.special * (HANDS - 1)), v = 0.04 + 0.96 * q.vel ** 1.4;
    this.on = many; this.left = Math.round(sr * (0.05 + q.body * 0.07 + q.ring * 1.4)); this.extra = 1;
    for (let k = 0; k < many; k++) {
      // everyone has hands of another size and is a little early or late
      const size = 2 ** (0.42 * this.noise() * Math.min(1, k)), hollow = q.spot, f = clip(q.hz * size * (1.35 - 0.6 * hollow), 200, sr * 0.4), Q = 1.3 + 4 * hollow, r = Math.exp(-Math.PI * f / Q / sr);
      this.wait[k] = Math.round(sr * (k ? Math.abs(this.noise()) ** 0.8 * (0.002 + 0.034 * q.body) * (1 + 0.25 * (k > 3)) : 0));
      this.a1[k] = 2 * r * Math.cos(TAU * f / sr); this.a2[k] = r * r; this.a3[k] = Math.sqrt(1 - r * r); this.y1[k] = this.y2[k] = this.z1[k] = this.z2[k] = 0;
      const g = f * (2.2 + 0.5 * this.noise()), r2 = Math.exp(-Math.PI * g / 1.4 / sr); this.b1[k] = 2 * r2 * Math.cos(TAU * Math.min(g, sr * 0.42) / sr); this.b2[k] = r2 * r2; this.b3[k] = Math.sqrt(1 - r2 * r2);
      this.env[k] = 0; this.pop[k] = v * (0.65 + 0.35 * Math.abs(this.noise())) / Math.sqrt(0.6 + 0.4 * many); this.fall[k] = Math.exp(-1 / ((0.0016 + 0.0035 * (1 - q.hard) + q.ring * 0.05) * sr));
      this.hi[k] = 0.15 + 0.75 * q.hard; const p = many > 1 ? 0.55 * this.noise() : 0; this.gl[k] = 1 - p; this.gr[k] = 1 + p;
    }
  }
  damp(t) { this.extra = decayPerSample(t, this.sr); }
  reset() { this.on = this.left = 0; }
  render(l, r, from, to) {
    let peak = 0;
    for (let i = from; i < to; i++) {
      let a = 0, b = 0;
      for (let k = 0; k < this.on; k++) {
        if (this.wait[k] > 0) { this.wait[k]--; continue; }
        if (this.pop[k]) { this.env[k] = this.pop[k]; this.pop[k] = 0; }
        const e = this.env[k] *= this.fall[k] * this.extra, n = e * this.noise();
        const v = this.a1[k] * this.y1[k] - this.a2[k] * this.y2[k] + this.a3[k] * n, w = v - this.y2[k]; this.y2[k] = this.y1[k]; this.y1[k] = v;
        const h = this.b1[k] * this.z1[k] - this.b2[k] * this.z2[k] + this.b3[k] * n, u = h - this.z2[k]; this.z2[k] = this.z1[k]; this.z1[k] = h;
        const o = w * 0.62 + u * this.hi[k] * 0.6;
        a += o * this.gl[k]; b += o * this.gr[k];
      }
      l[i] += a; r[i] += b;
      const p = Math.max(Math.abs(a), Math.abs(b)); if (p > peak) peak = p;
    }
    this.left -= to - from;
    return peak;
  }
  quiet() { return this.left <= 0; }
}

/** What a shaker is made of: resonances, how narrow they are, loudness, how many hits per second at full shake, how long one bean sounds. */
const SHELLS = [
  { f: [3200, 5900, 8200], q: [9, 5, 4], g: [1, 0.35, 0.2], rate: 2600, one: 0.0011, amp: 1.25 }, // maraca
  { f: [3900, 6800, 10500], q: [2.2, 2, 2], g: [0.8, 1, 0.7], rate: 7000, one: 0.0007, amp: 0.55 }, // egg, shaker of steel
  { f: [5200, 7600, 10800], q: [2.6, 2.6, 2.2], g: [0.9, 1, 0.7], rate: 9000, one: 0.0008, amp: 0.6 }, // cabasa, beads on a shell
  { f: [5600, 8100, 11200], q: [30, 34, 28], g: [0.9, 1, 0.55], rate: 700, one: 0.0022, amp: 1 }, // tambourine: jingles
  { f: [2550, 5300, 8300], q: [48, 60, 60], g: [0.7, 1, 0.8], rate: 420, one: 0.003, amp: 0.95 }, // sleigh bells
];
export class Shaker extends Lucky {
  constructor(sr) { super(); const v = (n) => new Float64Array(n); Object.assign(this, { sr, y1: v(6), y2: v(6), a1: v(6), a2: v(6), a3: v(6), g: v(3), f: v(3), q: v(3), e: 0, snd: 0, push: 0, left: 0, extra: 1 }); }
  tune(q) {
    const at = clip(q.body, 0, 1) * (SHELLS.length - 1), i = Math.min(SHELLS.length - 2, Math.floor(at)), k = at - i, A = SHELLS[i], Z = SHELLS[i + 1], mix = (a, z) => a ** (1 - k) * z ** k;
    for (let b = 0; b < 3; b++) { this.f[b] = clip(mix(A.f[b], Z.f[b]) * q.hz / 3000, 200, this.sr * 0.43); this.q[b] = mix(A.q[b], Z.q[b]); this.g[b] = (A.g[b] * (1 - k) + Z.g[b] * k) * (b ? 0.45 + 1.1 * q.hard : 1.3 - 0.6 * q.hard); this.set(b, 1); this.set(b + 3, 1.04); }
    this.rate = mix(A.rate, Z.rate) * 12 ** (q.special - 0.5) / this.sr; this.one = Math.exp(-1 / (mix(A.one, Z.one) * (1.5 - q.hard) * this.sr));
    this.loud = mix(A.amp, Z.amp) / Math.sqrt(1 + this.rate * this.sr * mix(A.one, Z.one)); // many beans are not louder than few, only denser
  }
  set(b, by) { const f = Math.min(this.f[b % 3] * by, this.sr * 0.45), r = Math.exp(-Math.PI * f / this.q[b % 3] / this.sr); this.a1[b] = 2 * r * Math.cos(TAU * f / this.sr); this.a2[b] = r * r; this.a3[b] = Math.sqrt(1 - r * r); }
  strike(q) {
    this.seed(q.seed);
    const { sr } = this;
    this.goal = 0.05 + 0.95 * q.vel ** 1.4; this.t = 0; this.extra = 1;
    // the hand moves, the beans fly and land together; with SPOT turned up they also land on the way back
    this.rise = Math.round(sr * (0.004 + 0.02 * (1 - q.hard))); this.again = q.spot > 0.03 ? Math.round(sr * (0.055 + 0.04 * (1 - q.vel))) : -1; this.back = q.spot;
    this.use = decayPerSample(Math.max(0.03, q.ring), sr); this.left = Math.round(sr * (0.15 + q.ring * 1.6));
  }
  damp(t) { this.extra = decayPerSample(t, this.sr); }
  reset() { this.y1.fill(0); this.y2.fill(0); this.e = this.snd = this.left = 0; }
  render(l, r, from, to) {
    const { y1, y2, a1, a2, a3, g } = this;
    let peak = 0;
    for (let i = from; i < to; i++) {
      if (this.t < this.rise) this.e += (this.goal - this.e) * 6 / this.rise * (this.t / this.rise); else if (this.t === this.again) this.e = Math.max(this.e, this.goal * this.back);
      this.t++;
      this.e *= this.use * this.extra;
      if (0.5 + 0.5 * this.noise() < this.rate) { this.snd += this.e * (0.6 + 0.4 * Math.abs(this.noise())); if (this.q[0] > 20) { const b = Math.floor((0.5 + 0.5 * this.noise()) * 2.999); this.set(b, 1 + 0.05 * this.noise()); this.set(b + 3, 1 + 0.05 * this.noise()); } }
      const n = this.snd * this.noise() * this.loud, n2 = this.snd * this.noise() * this.loud;
      this.snd *= this.one * this.extra;
      let a = 0, b = 0;
      for (let k = 0; k < 3; k++) {
        const v = a1[k] * y1[k] - a2[k] * y2[k] + a3[k] * n, o = v - y2[k]; y2[k] = y1[k]; y1[k] = v; a += o * g[k];
        const w = a1[k + 3] * y1[k + 3] - a2[k + 3] * y2[k + 3] + a3[k + 3] * 0.7 * (n + n2), u = w - y2[k + 3]; y2[k + 3] = y1[k + 3]; y1[k + 3] = w; b += u * g[k];
      }
      a *= 0.5; b *= 0.5;
      l[i] += a; r[i] += b;
      const p = Math.max(Math.abs(a), Math.abs(b)); if (p > peak) peak = p;
    }
    this.left -= to - from;
    return peak;
  }
  quiet() { return this.left <= 0; }
}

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
