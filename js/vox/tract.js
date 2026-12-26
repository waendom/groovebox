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

// A worklet has a single sample rate. Keep only the most recent read-only tables,
// never a voice's FFT buffers, phase, or pitch history.
let cached;
function geometry(sr, N, Q) {
  if (cached?.sr === sr) return cached;
  const h = N / 2;
  // points → folded cepstrum (a linear step): cubic interpolation to the bins, then cosine sums, all worked out beforehand
  const toCep = new Float64Array(Q * BANDS); const M = h * 4;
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
    for (let q = 0; q < Q; q++) {
      let s = 0; for (let i = 0; i <= M; i++) s += w[i] * Math.cos(Math.PI * q * i / M) * (i === 0 || i === M ? 0.5 : 1);
      const lift = q < Q * 0.6 ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (q - Q * 0.6) / (Q * 0.4));
      toCep[q * BANDS + j] = s / M * (q ? 2 : 1) * lift;
    }
  }
  // above 11 kHz nothing was measured: it goes on falling as in studio recordings, about 1.3 dB a kHz, a hiss a little faster
  const past = (fall) => Float64Array.from({ length: Q }, (_, q) => { let s = 0; for (let i = 0; i <= M; i++) { const f = i * sr / 2 / M; s += (f > TOP ? -(f - TOP) / fall : 0) * Math.cos(Math.PI * q * i / M) * (i === 0 || i === M ? 0.5 : 1); } return s / M * (q ? 2 : 1); });
  const over = past(6500), overHiss = past(4000);
  const fade = Float64Array.from({ length: N * 0.18 | 0 }, (_, i) => 0.5 + 0.5 * Math.cos(Math.PI * i / (N * 0.18)));
  cached = { sr, toCep, over, overHiss, fade };
  return cached;
}

// Neighbouring harmonics of the reference straddle this frequency. Interpolate
// power, preserving broad formants as pitch bends between reference notes.
function sample(reg, freq) {
  const p = reg.power, x = Math.min(p.length - 1.001, Math.max(0, freq / reg.hz - 1));
  const i = x | 0;
  return p[i] + (p[i + 1] - p[i]) * (x - i);
}

// Bilinear lookup in the register's harmonic grid and performance clock.
function movement(reg, freq, frame, field) {
  const width = reg.power.length;
  const x = Math.max(0, Math.min(width - 1.001, freq / reg.hz - 1));
  const h = x | 0, t = Math.min(46, frame | 0);
  const i = 2 * (t * width + h) + field, j = i + 2 * width, a = reg.data;
  const lo = a[i] + (a[i+2] - a[i]) * (x-h);
  const hi = a[j] + (a[j+2] - a[j]) * (x-h);
  return lo + (hi-lo) * (frame-t);
}

// Work at the actual harmonics after the mouth AND glottal tilt. A resonant
// peak that sits between two harmonics does not need to be suppressed.
const LIMIT = 4800, COUNT = Math.floor(LIMIT / 45) + 2;
const presence = freq => Math.max(0, Math.min(1, (freq - 1600) / 550, (LIMIT - freq) / 750));
const focus = freq => 0.12 * Math.min(1, (LIMIT - freq) / 1100)
  + 0.88 * Math.max(0, Math.min(1, (2150 - freq) / 800));
function balance(tract, f0, line, step, count) {
  const { la, power, target, gains, movingPower } = tract;
  const regs = line.model.registers, lo = f0 > regs[1].hz ? 1 : 0;
  const a = regs[lo], b = regs[lo + 1];
  const u = Math.min(1, Math.max(0, (f0 - a.hz) / (b.hz - a.hz)));
  const direct = line.affinity / 0.64;
  let sum = 1e-14, ref = 1e-14;
  for (let i = 1; i <= count; i++) {
    const x = step * i, k = x | 0;
    const y = la[k] + (la[k + 1] - la[k]) * (x - k);
    const freq = i * f0;
    sum += power[i] = y * y;
    const frame = tract.frame;
    const change = (1-u) * movement(a, freq, frame, 0) + u * movement(b, freq, frame, 0);
    const phase = (1-u) * movement(a, freq, frame, 1) + u * movement(b, freq, frame, 1);
    const fade = Math.min(1, (LIMIT-freq)/900);
    tract.angle[i] = i === 1 ? 0 : 1.22 * phase * direct * fade;
    tract.delta[i] = 1.14 * change * direct * fade;
    ref += target[i] = (1 - u) * sample(a, freq) + u * sample(b, freq);
  }
  let predicted = 1e-14, moving = 1e-14;
  for (let i = 1; i <= count; i++) {
    const p = power[i] / sum, t = target[i] / ref;
    const freq = i * f0;
    const match = 0.5 * Math.log((t + 0.000035) / (p + 0.000035));
    const taper = focus(freq) + 0.91 * tract.colour * (Math.min(1, (LIMIT-freq)/900) - focus(freq));
    // Keep presence boosts modest. Large cuts at the fundamental already
    // bring the high harmonics forward when level is restored below.
    const headroom = 1.85 - 0.42 * Math.min(1, Math.max(0, (freq - 1450) / 650));
    const colour = line.affinity * 1.45 * Math.max(-1.7, Math.min(headroom, match)) * taper;
    const expressive = tract.expressionTilt * Math.min(1, Math.max(0, (freq - 1100) / 1000)) * Math.min(1, (LIMIT - freq) / 900);
    // Estimate dominance against the moving reference, not its mean.
    // The correction should allow natural exchanges between low harmonics.
    const delta = tract.delta[i] * (1 + 0.30 * tract.hold * focus(freq));
    gains[i] = Math.exp(colour + delta + expressive);
    moving += movingPower[i] = tract.hold ? target[i] * Math.exp(2 * delta) : target[i];
    predicted += power[i] * gains[i] ** 2;
  }
  // Estimate dominance AFTER matching. Otherwise reducing H1 can simply
  // substitute a new drone on H2. Allow more body on naturally narrow vowels.
  let after = 1e-14, upper = 0, wanted = 0;
  for (let i = 1; i <= count; i++) {
    const share = power[i] * gains[i] ** 2 / predicted;
    const instantaneous = movingPower[i] / moving;
    const base = target[i] / ref;
    const knee = 0.16 + (0.25 + 0.29 * direct) * base
      + tract.hold * Math.max(-0.12, Math.min(0.12, 0.86 * (instantaneous - base)));
    const weight = Math.max(0, Math.min(1, (1800 - i * f0) / 750));
    gains[i] *= Math.exp(-1.72 * weight * Math.max(0, share - knee));
    const energy = power[i] * gains[i] ** 2;
    after += energy;
    const band = presence(i * f0);
    upper += band * energy;
    wanted += band * target[i];
  }
  // Recover part of the lost level without raising the air or the sibilants.
  const norm = Math.min(2.2, (sum / after) ** 0.43);
  // Low partials receive most of the restoration. Estimate the resulting
  // presence deficit against the current vowel and register. Restore at most
  // 2.2 dB to voiced partials only, leaving sibilants and air untouched.
  const deficit = (wanted / ref + 0.001) / (upper / (after * norm * norm) + 0.001);
  const lift = direct * tract.colour * Math.max(0, Math.min(0.29, deficit ** 0.31 - 1));
  for (let i = 1; i <= count; i++) {
    const freq = i * f0;
    const band = presence(freq);
    gains[i] *= (1 + (norm - 1) * focus(freq)) * (1 + lift * band);
  }
}

// Smooth the correction over consecutive closures. Fade back to unity at
// consonants without carrying a vowel model across silence.
function applyBalance(tract, f0, line) {
  const { la, lb, sr, N, gains, smooth, turns, angle } = tract;
  const step = f0 * N / sr, count = Math.min(COUNT - 2, Math.floor(Math.min(LIMIT, sr / 2 - sr / N) / f0));
  if (count < 1) return;
  const model = line?.model;
  if (model) balance(tract, f0, line, step, count);
  const mix = 1 - Math.exp(-Math.max(0.0048, 1 / f0) / (model ? 0.016 : 0.005));
  let delta = 0;
  for (let i = 1; i <= count; i++) {
    smooth[i] += mix * ((model ? gains[i] : 1) - smooth[i]);
    turns[i] += mix * ((model ? angle[i] : 0) - turns[i]);
    delta = Math.max(delta, Math.abs(smooth[i] - 1), Math.abs(turns[i]));
  }
  smooth.fill(1, count + 1); turns.fill(0, count + 1);
  tract.balancing = delta > 0.001;
  smooth[0] = smooth[1];
  for (let k = 1; k < Math.min(la.length, (count + 1) * step); k++) {
    const x = k / step, i = x | 0, v = x - i;
    const w = v * v * (3 - 2 * v);
    la[k] *= smooth[i] + (smooth[i + 1] - smooth[i]) * w;
    lb[k] += turns[i] + (turns[i + 1] - turns[i]) * w;
  }
}

/** Turns shapes into responses. `size` = samples of the voiced response, half of it for the noise. */
export class Tract {
  constructor(sr) {
    this.sr = sr; const N = this.N = sr > 60000 ? 2048 : 1024; this.fft = new RealFft(N); this.nfft = new RealFft(N / 2);
    this.len = N; this.ring = 0.0165 * sr | 0; this.nlen = N / 4; this.Q = 150;
    const h = N / 2; this.a = new Float64Array(h + 1); this.b = new Float64Array(h + 1); this.la = new Float64Array(h + 1); this.lb = new Float64Array(h + 1); this.cep = new Float64Array(this.Q);
    const tables = geometry(sr, N, this.Q);
    this.toCep = tables.toCep; this.over = tables.over; this.overHiss = tables.overHiss; this.fade = tables.fade;
    this.p = pulses();
    this.hold = 0; this.movingPower = new Float64Array(COUNT);
    this.power = new Float64Array(COUNT); this.target = new Float64Array(COUNT); this.gains = new Float64Array(COUNT);
    this.colour = 1; this.expressionTilt = 0; this.frame = 0; this.angle = new Float64Array(COUNT);
    this.turns = new Float64Array(COUNT); this.delta = new Float64Array(COUNT);
    this.smooth = new Float64Array(COUNT).fill(1); this.balancing = false;
  }
  cepstrum(shape, Q, over) { const { toCep, cep } = this; for (let q = 0, at = 0; q < Q; q++, at += BANDS) { let s = over[q]; for (let j = 0; j < BANDS; j++) s += toCep[at + j] * shape[j]; cep[q] = s; } }
  /**
   * The answer of the mouth to one closing of the vocal folds, which is `pre` samples into it: the flow swells before it.
   * f0 and rd bend the pulse from the measured one (rd 1.1). Returns how many samples it is long. `moved`: the shape is another one than for the pulse before.
   */
  voiced(shape, f0, rd, pre, out, moved = true, line = null) {
    const { a, b, la, lb, fft, N, p } = this, h = N / 2;
    if (moved) {
      this.cepstrum(shape, this.Q, this.over); fft.forward(this.cep, this.Q, la, lb);
      const per = this.sr / N / f0, W = PARTIALS + 1, x = Math.min(RD.length - 1.001, Math.max(0, (rd - 0.3) * 10)), r = x | 0, u = x - r, o0 = r * W, o1 = o0 + W, ref = 8 * W, { mag, pha } = p;
      for (let k = 0; k <= h; k++) {
        const y = Math.min(PARTIALS - 0.001, k * per), j = y | 0, v = y - j, w00 = (1 - u) * (1 - v), w01 = (1 - u) * v, w10 = u * (1 - v), w11 = u * v;
        la[k] = exp(la[k] + mag[o0 + j] * w00 + mag[o0 + j + 1] * w01 + mag[o1 + j] * w10 + mag[o1 + j + 1] * w11 - mag[ref + j] * (1 - v) - mag[ref + j + 1] * v) * (y < 0.75 ? y * y * 1.78 : 1); // (nothing below the tone, no offset)
        lb[k] += pha[o0 + j] * w00 + pha[o0 + j + 1] * w01 + pha[o1 + j] * w10 + pha[o1 + j + 1] * w11;
      }
      if (line?.model || this.balancing) applyBalance(this, f0, line);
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
