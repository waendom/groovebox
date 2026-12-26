// One mouth shape → one short impulse response, at audio rate. The shape comes as the loudness (natural log of the
// amplitude) at BANDS points from 0 to 11 kHz, close together at the bottom like the ear. No allocations after
// construction: this runs in the audio thread.
export const BANDS = 44, TOP = 11025;
const MEL = (f) => 1127 * Math.log(1 + f / 700), HZ = (m) => 700 * (Math.exp(m / 1127) - 1);
/** Frequencies of the points. */
export const GRID = Float64Array.from({ length: BANDS }, (_, i) => HZ(MEL(TOP) * i / (BANDS - 1)));
export const bandOf = (f) => MEL(f) * (BANDS - 1) / MEL(TOP);

/* ---------- the glottal pulse (Liljencrants-Fant): one number Rd from pressed (0.4) over normal (1) to breathy (2.5) ---------- */
export const RD = Float64Array.from({ length: 23 }, (_, i) => 0.3 + 0.1 * i), PARTIALS = 96;
function lfPulse(rd, n) {
  const ra = Math.max(0.002, (-1 + 4.8 * rd) / 100), rk = (22.4 + 11.8 * rd) / 100, rg = 1 / (4 * ((0.11 * rd) / (0.5 + 1.2 * rk) - ra) / rk);
  const tp = 1 / (2 * rg), te = Math.min(0.97, tp * (1 + rk)), ta = Math.min(ra, 0.9 * (1 - te)), wg = Math.PI / tp;
  let e = 1 / ta; for (let i = 0; i < 40; i++) e = (1 - Math.exp(-e * (1 - te))) / ta;                 // return phase
  const back = (1 / (e * ta)) * ((1 - Math.exp(-e * (1 - te))) / e - (1 - te) * Math.exp(-e * (1 - te)));   // its area (Ee = 1)
  const area = (a) => { const E0 = -1 / (Math.exp(a * te) * Math.sin(wg * te)); return E0 * (Math.exp(a * te) * (a * Math.sin(wg * te) - wg * Math.cos(wg * te)) + wg) / (a * a + wg * wg) - back; };
  let lo = -60, hi = 200; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (area(m) > 0) lo = m; else hi = m; }
  const a = (lo + hi) / 2, E0 = -1 / (Math.exp(a * te) * Math.sin(wg * te)), x = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = i / n; x[i] = t < te ? E0 * Math.exp(a * t) * Math.sin(wg * t) : -(Math.exp(-e * (t - te)) - Math.exp(-e * (1 - te))) / (e * ta); }
  return { x, te };
}
let table = null;
/** For every Rd and every partial: loudness (log) and phase of the pulse, seen from the moment the folds close. */
export function pulses() {
  if (table) return table;
  const n = 2048, mag = new Float32Array(RD.length * (PARTIALS + 1)), pha = new Float32Array(RD.length * (PARTIALS + 1));
  for (let r = 0; r < RD.length; r++) {
    const { x, te } = lfPulse(RD[r], n); let last = 0;
    for (let h = 1; h <= PARTIALS; h++) {
      let a = 0, b = 0; const w = 2 * Math.PI * h / n, c0 = Math.cos(w), s0 = Math.sin(w); let c = 1, s = 0;
      for (let i = 0; i < n; i++) { a += x[i] * c; b -= x[i] * s; const q = c * c0 - s * s0; s = s * c0 + c * s0; c = q; }
      let p = Math.atan2(b, a) + 2 * Math.PI * h * te - Math.PI;                                       // the closing peak points down: turn it
      while (p - last > Math.PI) p -= 2 * Math.PI; while (p - last < -Math.PI) p += 2 * Math.PI; last = p;
      mag[r * (PARTIALS + 1) + h] = 0.5 * Math.log(a * a + b * b + 1e-12); pha[r * (PARTIALS + 1) + h] = p;
    }
  }
  // the same loudness for every Rd, measured on an ordinary voice, so a knob changes the sound and not the level
  const N1 = PARTIALS + 1, usual = mag.slice(8 * N1, 9 * N1), part = Float64Array.from({ length: N1 }, (_, h) => (h ? (h > 10 ? 2 : 1) / (1 + (h / 4) ** 3) : 0)), all = part.reduce((x, y) => x + y);
  for (let r = 0; r < RD.length; r++) {
    const o = r * N1; let e = 0; for (let h = 1; h < N1; h++) e += part[h] * Math.exp(2 * (mag[o + h] - usual[h])); const norm = 0.5 * Math.log(e / all) + usual[2];
    for (let h = 1; h < N1; h++) mag[o + h] -= norm; mag[o] = mag[o + 1] - 1.2; pha[o] = pha[o + 1];
  }
  // What a mouth shape is made into below is a minimum phase answer: all of its energy after the closing. The folds are not
  // like that, the flow swells before they close (compared with 65 recorded vowels: 0.80 against 0.67 alike). So the phase that
  // the loudness of the ordinary pulse stands for is taken out, and the real one of each pulse put in its place.
  const n2 = 4096, q = new RealFft(n2), a = new Float64Array(n2 / 2 + 1), b = new Float64Array(n2 / 2 + 1), c = new Float64Array(n2), step = 4 * PARTIALS / n2, ref = 8 * N1;
  for (let k = 0; k <= n2 / 2; k++) { const y = k * step, j = Math.min(PARTIALS - 1, y | 0), v = Math.min(1, y - j); a[k] = y < 1 ? mag[ref + 1] : mag[ref + j] + (mag[ref + j + 1] - mag[ref + j]) * v - (y > PARTIALS ? 2 * Math.log(y / PARTIALS) : 0); }
  q.inverse(a, b.fill(0), c, n2); for (let i = 1; i < n2 / 2; i++) c[i] *= 2; q.forward(c, n2 / 2, a, b);
  for (let r = 0; r < RD.length; r++) for (let h = 0; h < N1; h++) { const y = h / step, j = y | 0, v = y - j; let t = pha[r * N1 + h] - (h ? b[j] + (b[j + 1] - b[j]) * v : 0); if (r) while (t - pha[(r - 1) * N1 + h] > Math.PI) t -= 2 * Math.PI; if (r) while (t - pha[(r - 1) * N1 + h] < -Math.PI) t += 2 * Math.PI; pha[r * N1 + h] = t; }
  return (table = { mag, pha });
}

/* ---------- small FFT for real signals (half size complex) ---------- */
class RealFft {
  constructor(n) {
    this.n = n; const h = this.h = n / 2; this.re = new Float64Array(h); this.im = new Float64Array(h);
    this.c = Float64Array.from({ length: h }, (_, i) => Math.cos(2 * Math.PI * i / h)); this.s = Float64Array.from({ length: h }, (_, i) => Math.sin(2 * Math.PI * i / h));
    this.tc = Float64Array.from({ length: h + 1 }, (_, i) => Math.cos(2 * Math.PI * i / n)); this.ts = Float64Array.from({ length: h + 1 }, (_, i) => Math.sin(2 * Math.PI * i / n));
    this.rev = new Uint16Array(h); const bits = Math.log2(h); for (let i = 0; i < h; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
  }
  run(dir) { // dir -1 forward, 1 inverse, input already in bit-reversed order
    const { re, im, h, c, s } = this;
    for (let m = 1; m < h; m *= 2) {
      const step = h / (2 * m);
      for (let k = 0, t = 0; k < m; k++, t += step) {
        const wr = c[t], wi = dir * s[t];
        for (let i = k; i < h; i += 2 * m) { const j = i + m, x = re[j] * wr - im[j] * wi, y = re[j] * wi + im[j] * wr; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
      }
    }
  }
  /** x (first `len` values, the rest is silent) → spectrum a + ib, 0..n/2 */
  forward(x, len, a, b) {
    const { re, im, h, rev, tc, ts } = this;
    for (let i = 0; i < h; i++) { const j = 2 * rev[i]; re[i] = j < len ? x[j] : 0; im[i] = j + 1 < len ? x[j + 1] : 0; }
    this.run(-1);
    for (let k = 0; k <= h; k++) { const p = k % h, q = (h - k) % h, er = (re[p] + re[q]) / 2, ei = (im[p] - im[q]) / 2, or = (im[p] + im[q]) / 2, oi = (re[q] - re[p]) / 2; a[k] = er + or * tc[k] + oi * ts[k]; b[k] = ei + oi * tc[k] - or * ts[k]; }
  }
  /** spectrum a + ib (0..n/2) → real signal, first `len` values */
  inverse(a, b, y, len) {
    const { re, im, h, rev, tc, ts, n } = this;
    for (let i = 0; i < h; i++) { const k = rev[i], q = h - k, er = (a[k] + a[q]) / 2, ei = (b[k] - b[q]) / 2, dr = (a[k] - a[q]) / 2, di = (b[k] + b[q]) / 2; re[i] = er - (dr * ts[k] + di * tc[k]); im[i] = ei + (dr * tc[k] - di * ts[k]); }
    this.run(1);
    const g = 2 / n; for (let i = 0; i < len; i++) y[i] = (i & 1 ? im[i >> 1] : re[i >> 1]) * g;
  }
}

// powers, sines and cosines from tables: this is done some 200,000 times a second, and a rounding at -70 dB is far below the breath
const FINE = 4096, CIRCLE = 8192, FRACTION = Float64Array.from({ length: FINE }, (_, i) => 2 ** ((i + 0.5) / FINE)), WHOLE = Float64Array.from({ length: 128 }, (_, i) => 2 ** (i - 96)), WAVE = Float32Array.from({ length: CIRCLE * 1.25 }, (_, i) => Math.sin(2 * Math.PI * i / CIRCLE));
const exp = (x) => { const e = x * Math.LOG2E + 96; if (e < 0) return 0; const i = e | 0; return WHOLE[i > 127 ? 127 : i] * FRACTION[((e - i) * FINE) | 0]; };
const turn = (t) => ((t * (CIRCLE / 2 / Math.PI) + 67108864.5) | 0) & (CIRCLE - 1);

/** Turns shapes into responses. `size` = samples of the voiced response, half of it for the noise. */
export class Tract {
  constructor(sr) {
    this.sr = sr; const N = this.N = sr > 60000 ? 2048 : 1024; this.fft = new RealFft(N); this.nfft = new RealFft(N / 2);
    this.len = N; this.ring = 0.0165 * sr | 0; this.nlen = N / 4; this.Q = 150;
    const h = N / 2; this.a = new Float64Array(h + 1); this.b = new Float64Array(h + 1); this.la = new Float64Array(h + 1); this.lb = new Float64Array(h + 1); this.cep = new Float64Array(this.Q);
    // points → folded cepstrum (a linear step): cubic interpolation to the bins, then cosine sums, all worked out beforehand
    this.toCep = new Float64Array(this.Q * BANDS); const row = new Float64Array(h + 1), fine = 4, M = h * fine;
    for (let j = 0; j < BANDS; j++) {
      const w = new Float64Array(M + 1);
      for (let i = 0; i <= M; i++) {
        const f = i * sr / 2 / M;
        if (f >= TOP) { w[i] = j === BANDS - 1 ? 1 : 0; continue; }
        const x = bandOf(f), k = Math.min(BANDS - 2, Math.floor(x)), t = x - k; let v = 0;
        const c = [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2];
        for (let q = -1; q <= 2; q++) if (Math.min(BANDS - 1, Math.max(0, k + q)) === j) v += c[q + 1];
        w[i] = v;
      }
      for (let q = 0; q < this.Q; q++) {
        let s = 0; for (let i = 0; i <= M; i++) s += w[i] * Math.cos(Math.PI * q * i / M) * (i === 0 || i === M ? 0.5 : 1);
        const lift = q < this.Q * 0.6 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (q - this.Q * 0.6) / (this.Q * 0.4));
        this.toCep[q * BANDS + j] = s / M * (q ? 2 : 1) * lift;
      }
    }
    // above 11 kHz nothing was measured: it goes on falling as in studio recordings, about 1.3 dB a kHz, a hiss a little faster
const past = (fall) => Float64Array.from({ length: this.Q }, (_, q) => { let s = 0; for (let i = 0; i <= M; i++) { const f = i * sr / 2 / M; s += (f > TOP ? -(f - TOP) / fall : 0) * Math.cos(Math.PI * q * i / M) * (i === 0 || i === M ? 0.5 : 1); } return s / M * (q ? 2 : 1); });
    this.over = past(6500); this.overHiss = past(4000);
    this.fade = Float64Array.from({ length: N * 0.18 | 0 }, (_, i) => 0.5 + 0.5 * Math.cos(Math.PI * i / (N * 0.18)));
    this.p = pulses();
  }
  cepstrum(shape, Q, over) { const { toCep, cep } = this; for (let q = 0, at = 0; q < Q; q++, at += BANDS) { let s = over[q]; for (let j = 0; j < BANDS; j++) s += toCep[at + j] * shape[j]; cep[q] = s; } }
  /**
   * The answer of the mouth to one closing of the vocal folds, which is `pre` samples into it: the flow swells before it.
   * f0 and rd bend the pulse from the measured one (rd 1.1). Returns how many samples it is long. `moved`: the shape is another one than for the pulse before.
   */
  voiced(shape, f0, rd, pre, out, moved = true) {
    const { a, b, la, lb, fft, N, p } = this, h = N / 2;
    if (moved) {
      this.cepstrum(shape, this.Q, this.over); fft.forward(this.cep, this.Q, la, lb);
      const per = this.sr / N / f0, W = PARTIALS + 1, x = Math.min(RD.length - 1.001, Math.max(0, (rd - 0.3) * 10)), r = x | 0, u = x - r, o0 = r * W, o1 = o0 + W, ref = 8 * W, { mag, pha } = p;
      for (let k = 0; k <= h; k++) {
        const y = Math.min(PARTIALS - 0.001, k * per), j = y | 0, v = y - j, w00 = (1 - u) * (1 - v), w01 = (1 - u) * v, w10 = u * (1 - v), w11 = u * v;
        la[k] = exp(la[k] + mag[o0 + j] * w00 + mag[o0 + j + 1] * w01 + mag[o1 + j] * w10 + mag[o1 + j + 1] * w11 - mag[ref + j] * (1 - v) - mag[ref + j + 1] * v) * (y < 0.75 ? y * y * 1.78 : 1); // (nothing below the tone, no offset)
        lb[k] += pha[o0 + j] * w00 + pha[o0 + j + 1] * w01 + pha[o1 + j] * w10 + pha[o1 + j + 1] * w11;
      }
    }
    const late = 2 * Math.PI * pre / N; for (let k = 0; k <= h; k++) { const t = turn(lb[k] - late * k); a[k] = la[k] * WAVE[t + CIRCLE / 4]; b[k] = la[k] * WAVE[t]; }
    b[0] = b[h] = 0; fft.inverse(a, b, out, this.len);
    const end = Math.min(this.len, pre + this.ring | 0), n = this.fade.length; for (let i = 0; i < n; i++) out[end - n + i] *= this.fade[i];
    for (let i = 0; i < 24; i++) out[i] *= i / 24;
    return end;
  }
  /** The same for a grain of hiss: shorter, no pulse. */
  noise(shape, out) {
    const Q = 90; this.cepstrum(shape, Q, this.overHiss); const { a, b, nfft, N } = this, h = N / 4;
    nfft.forward(this.cep, Q, a, b);
    for (let k = 0; k <= h; k++) { const g = exp(a[k]), t = turn(b[k]); a[k] = g * WAVE[t + CIRCLE / 4]; b[k] = g * WAVE[t]; }
    b[0] = b[h] = 0; nfft.inverse(a, b, out, this.nlen);
    for (let i = this.nlen * 0.7 | 0; i < this.nlen; i++) out[i] *= 0.5 + 0.5 * Math.cos(Math.PI * (i / this.nlen - 0.7) / 0.3);
  }
}

// how much each band is heard: its width, and a little more above 1.8 kHz
const HEARD = Float64Array.from(GRID, (f, j) => (((GRID[j + 1] ?? f) - (GRID[j - 1] ?? 0)) / 2000) * (f < 90 ? 0.1 : f > 1800 ? 2.4 : 1));
/** How loud a shape is (log), its bands from `at` on. */
export const loudness = (S, at = 0) => { let e = 1e-9; for (let j = 2; j < BANDS; j++) e += HEARD[j] * Math.exp(2 * S[at + j]); return 0.5 * Math.log(e); };
