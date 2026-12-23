// A drum, a cymbal, a bell, a block, a pair of hands: everything here that is struck. What it can ring at (its partials:
// pitch, loudness, phase, how long), and what of it is too dense to tell apart (dense.js), was measured on recordings
// (makes.js says which; how, and how close it comes: README.md). How it answers is worked out: a round skin swings in
// the shapes a membrane can take, and a stick wakes each as far as it can reach it from that spot; the softer and slower
// the beater, the longer it stays (Hertz) and the fewer high tones it leaves; a skin that swings far is tighter and
// sounds higher; what rings goes on ringing under the next hit; other drums move it through the air.
//
// Every partial is one rotating pair (x, y): it can never blow up, whatever the pitch does. Nothing is allocated while
// it sounds.
import { decayPerSample } from '../pm/dsp.js';
import { Dense, NB, bandAt } from './dense.js';

const TAU = 2 * Math.PI;
const clip = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const dB = (x) => 10 ** (x / 20);

/** Zeros of the Bessel functions J_m: the shapes a round skin can swing in, [m spokes][n circles]. */
const ZERO = [
  [2.40483, 5.52008, 8.65373, 11.79153, 14.93092], [3.83171, 7.01559, 10.17347, 13.32369, 16.47063],
  [5.13562, 8.41724, 11.61984, 14.79595, 17.95982], [6.38016, 9.76102, 13.0152, 16.22347], [7.58834, 11.06471, 14.37254, 17.616],
  [8.77148, 12.3386, 15.70017], [9.93611, 13.58929, 17.00382], [11.08637, 14.82127, 18.28758], [12.22509, 16.03777], [13.3543, 17.24122], [14.47550, 18.43346],
];
/** J_m(x) by Miller's backward recurrence. */
export function bessel(m, x) {
  if (x < 1e-6) return m ? 0 : 1;
  const top = 2 * ((Math.max(m, Math.ceil(x)) + 14) >> 1);
  let b1 = 0, b0 = 1e-30, sum = 0, out = 0;
  for (let k = top; k > 0; k--) {
    const b = (2 * k / x) * b0 - b1;
    b1 = b0; b0 = b;
    if (k - 1 === m) out = b0;
    if ((k & 1) === 1 && k > 1) sum += b0; // even orders k-1
    if (Math.abs(b0) > 1e150) { b0 *= 1e-150; b1 *= 1e-150; sum *= 1e-150; out *= 1e-150; }
  }
  return out / (2 * sum + b0);
}
export const SHAPES = ZERO.flatMap((l, m) => l.map((j, i) => ({ m, n: i + 1, j, edge: bessel(m + 1, j) }))).sort((a, b) => a.j - b.j);

export const TONES = 64;
/**
 * The drums with a skin. a(f): radius for a pitch in metres (only what the others push through the air depends on it);
 * touch: how long the beater of the recording stays at a strong hit (s); soft: how many times longer felt stays than
 * wood; wide: the part of the skin it covers (radii).
 */
const SKINS = {
  kick: { touch: 0.0042, soft: 3, wide: 0.12 },
  snare: { touch: 0.0011, soft: 5, wide: 0.05 },
  tom: { touch: 0.0013, soft: 5, wide: 0.05 },
  skin: { touch: 0.0024, soft: 4, wide: 0.2 },
};
/** Sticks on metal and wood stay for less than a millisecond. */
const STICK = { touch: 0.0005, soft: 6, wide: 0 };
const WAITING = 12;
/** How loud a skin sings along when another drum hits exactly its pitch, against that drum (AIR all the way up), however long it rings; and how much the wires rattle. */
const PUSH = 0.1, RATTLE = 0.12;

export class Struck {
  constructor(sr, kind) {
    const v = (n) => new Float64Array(n), T = TONES;
    this.skin = SKINS[kind] ? 1 : 0; this.K = SKINS[kind] ?? STICK;
    Object.assign(this, { sr, kind, P: 0, x: v(T), y: v(T), c: v(T), s: v(T), th0: v(T), d: v(T), wl: v(T), wr: v(T), ph: v(T), base: v(T), f: v(T), gx: v(T), gy: v(T), off: v(T), luck: v(10), ramp: v(2048),
      a1: v(NB), a2: v(NB), t1: v(NB), ta: v(NB), t2: v(NB), al: v(64), ar: v(64), ca: v(9), cz: v(12), later: Array.from({ length: WAITING }, () => ({ at: -1, by: 0, q: null })),
      dense: new Dense(sr, kind !== 'kick'), make: null });
    this.left = 0; this.long = 1; this.hold = 1; this.turned = 1; this.detune = 1; this.rng = 1; this.g = 1; this.stretch = 1; this.age = 1e9; this.staying = false; this.lift = this.lift1 = 1; this.top0 = 0; this.push0 = 0; this.push1 = 0; this.over = false; this.end = 0; this.gone = 0.02; this.held = 0;
  }
  noise() { this.rng = (Math.imul(this.rng, 1664525) + 1013904223) | 0; return this.rng / 2147483648; }

  /** Which one it is (an entry of makes.js, unpacked). */
  take(make) {
    if (this.make === make) return;
    this.make = make; this.P = Math.min(TONES, make.f.length);
    let u = (make.own ?? 1) * 7919 | 0; // this drum's own accidents, always the same ones
    const own = () => { u = (Math.imul(u, 1664525) + 1013904223) | 0; return u / 4294967296 + 0.5; };
    const wide = this.kind === 'kick' ? 0 : make.w ?? 0.5;
    for (let p = 0; p < this.P; p++) {
      const o = (own() - 0.5) * 2 * wide * (this.skin && p < 2 ? 0.25 : 1);
      this.wl[p] = 1 - o * 0.7; this.wr[p] = 1 + o * 0.7;
    }
    this.x.fill(0); this.y.fill(0); this.dense.reset();
  }
  /** How far a beater at this spot reaches shape p of the skin; on the others where the stick lands matters less. */
  reach(p, spot, wide, turn) {
    if (!this.skin) return 0.35 + 0.65 * Math.abs(Math.cos(Math.PI * (p + 0.6) * (0.12 + 0.38 * spot)));
    const s = SHAPES[this.make.sh[p]];
    return Math.abs(bessel(s.m, s.j * spot)) * Math.exp(-((s.j * wide) ** 2) / 6) * (s.m ? 1 - 0.3 * turn * turn : 1) + 0.035;
  }

  /** The drum itself. q: hz, ring (s), spot, hard, body, special. Can change while it sounds. */
  tune(q) {
    this.take(q.make);
    const { make, sr, skin, kind, P } = this, plate = kind === 'hat' || kind === 'cymbal', st = make.st, at = make.ax === 'open' ? q.special : make.ax === 'spot' ? q.spot : 0;
    let i = 0; while (i < st.length - 2 && st[i + 1].at < at) i++;
    const A = st[i], Z = st[Math.min(st.length - 1, i + 1)], k = A === Z ? 0 : clip((at - A.at) / (Z.at - A.at), 0, 1), mix = (a, z) => (k ? a * (1 - k) + z * k : a), mul = (a, z) => (k ? a ** (1 - k) * z ** k : a);
    const up = clip(q.hz / make.hz, 0.1, 10), long = clip(q.ring / (make.ringAt ? mul(A.ring ?? make.ring, Z.ring ?? make.ring) : make.ring), 0.02, 50), flat = skin ? q.body * 2 - 1 : 0, w = q.special;
    const last = (t) => (long > 1 ? Math.min(t * long, Math.max(t, q.ring * 3)) : t * long); // (RING turned up: a tone that outlasted the others does not do so for minutes)
    for (let p = 0; p < P; p++) {
      const high = clip(Math.log2(make.f[p]) - 0.2, 0, 1); // (SHELL goes from the lowest tones to the ones above without a step: some of them only sound right together)
      const f = Math.min(sr * 0.45, q.hz * make.f[p] ** (1 + 0.1 * flat)), th = TAU * f / sr, t = Math.max(0.004, last(mul(A.t[p], Z.t[p])) * (flat ? 2 ** (-0.5 * flat * (1 - 1.4 * high)) : 1));
      this.f[p] = f; this.th0[p] = th; this.d[p] = decayPerSample(t, sr);
      this.ph[p] = (k < 0.5 ? A : Z).ph?.[p] ?? 1.5 * Math.PI;
      this.base[p] = dB(mix(A.a[p], Z.a[p]) + (flat ? -flat * (7 - 10 * high) : 0));
    }
    this.full = 1e-12; for (let p = 0; p < P; p++) this.full += (this.base[p] / this.f[p]) ** 2;
    this.peak = mul(A.pk ?? 0.4, Z.pk ?? 0.4); // how far it swings at a strong hit (DRIVE is measured from there)
    const over = A.end || Z.end ? mul(A.end ?? Z.end * 3, Z.end ?? A.end * 3) : 0;
    this.end = over * sr * Math.max(0.05, long); this.gone = mul(A.gone ?? 0.05, Z.gone ?? 0.05) * Math.max(0.05, long);
    this.ceiling(make.top ? Math.min(make.top * up, sr * 0.45) : 0);
    this.push0 = PUSH * 2 * (1 - this.d[0]); this.push1 = P > 1 ? PUSH * (1 - this.d[1]) : 0;
    this.turn(this.g);
    // the dense part. HARD tips it towards the highs; the model's own knob gives it more or less
    const tilt = (q.hard - 0.5) * 7, by = clip(up ** (skin ? 0.6 : 1), 0.3, 3);
    let one = 0, two = 0, wires = 1;
    if (kind === 'snare') { two = w < 0.008 ? -90 : 20 * Math.log10(w / 0.6) * (w < 0.6 ? 1.25 : 1.6); wires = 2 ** ((0.6 - w) * 0.9); } // the wires
    else if (kind === 'cymbal') two = (w - 0.5) * 22;
    else if (kind !== 'hat' && kind !== 'clap' && kind !== 'shaker') { one = (w - 0.5) * 26 - (w < 0.02 ? 40 : 0); two = one * 0.35; if (skin && two > 0) two = 0; } // (more CLICK: the first moment, not what rattles on)
    for (let b = 0; b < NB; b++) {
      const oct = b / 2 - 2, h = tilt * clip(oct, -1.5, 3.5) * 0.5, part = kind === 'snare' ? clip((b - 1) / 3, 0.3, 1) : kind === 'cymbal' ? 1 : clip((b - 2) / 3, 0.15, 1);
      this.a1[b] = dB(mix(A.a1[b], Z.a1[b]) + h + one * part); this.a2[b] = dB(mix(A.a2[b], Z.a2[b]) + h * (skin && kind !== 'snare' && h > 0 ? 0 : 0.7) + two * part);
      this.t1[b] = mul(A.t1[b], Z.t1[b]); this.ta[b] = mul(A.ta[b], Z.ta[b]) * long ** 0.3; this.t2[b] = Math.max(0.004, last(mul(A.t2[b], Z.t2[b])) / Math.max(1, long) ** 0.1 * wires);
    }
    let grains = make.gr ?? 0;
    if (kind === 'shaker') { const g = (grains || 20000) * 24 ** (q.special * 2 - 1); grains = g > sr * 0.7 ? 0 : g; }
    if (plate && q.body > 0.02) {
      // rivets hop on the plate and go on sizzling; the plates of a loose hi-hat rattle against each other
      const r = q.body * (kind === 'hat' ? 4 * q.special * (1 - q.special) : 1);
      for (let b = 6; b < NB; b++) { this.a2[b] *= dB((kind === 'hat' ? 3 : 5) * r); this.t2[b] *= 1 + (kind === 'hat' ? 0.5 : 1.1) * r; }
      if (kind === 'cymbal') grains = 26000 * (1.02 - r) + 1500;
    }
    this.dense.set(by, this.t1, this.ta, this.t2); this.dense.sort(make.osc ? 0 : make.w ?? 0.5, grains); this.dense.squares(make.osc ?? null, by);
  }
  /** The converter of a machine that plays recordings: nothing above f (six poles, both sides). 0: none. */
  ceiling(f) {
    this.top = f;
    if (!f) return;
    const g = Math.tan(Math.PI * f / this.sr);
    for (let k = 0; k < 3; k++) { const q = 2 * Math.sin(Math.PI * (2 * k + 1) / 12), a = 1 / (1 + g * (g + q)); this.ca[k * 3] = q; this.ca[k * 3 + 1] = a; this.ca[k * 3 + 2] = g; }
  }
  under(x, n, o) {
    const { ca, cz } = this;
    for (let k = 0; k < 3; k++) {
      const q = ca[k * 3], a = ca[k * 3 + 1], g = ca[k * 3 + 2];
      let s1 = cz[o + k * 2], s2 = cz[o + k * 2 + 1];
      for (let i = 0; i < n; i++) { const v3 = x[i] - s2, v1 = a * (s1 + g * v3), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[i] = v2; }
      cz[o + k * 2] = s1; cz[o + k * 2 + 1] = s2;
    }
  }
  /** All pitches times g (a skin that is stretched by a hard hit sounds higher until it calms down). */
  turn(g) {
    const { th0, c, s, d, P } = this;
    this.g = g;
    for (let p = 0; p < P; p++) { const w = Math.min(3, th0[p] * g), r = (this.staying ? 1 : d[p]) * this.hold; c[p] = r * Math.cos(w); s[p] = r * Math.sin(w); }
  }

  /** One hit. q.vel 0..1; seed: no two hits are quite the same. */
  strike(q) {
    const { kind, sr, make } = this;
    this.rng = (q.seed * 2654435761) | 0 || 1; this.hold = 1; this.dense.extra = 1;
    for (const o of this.later) o.at = -1;
    if (make.beat) { // a machine claps by the clock: so many short bursts, and what is left of them rings on
      make.beat.forEach(([at, by], i) => { const last = i === make.beat.length - 1; if (at) this.queue(at * sr * (1 + 0.6 * (q.body * 2 - 1)), by, q, last ? 1 : 0); else this.blow(q, by, last ? 1 : 0); });
      return;
    }
    if (kind === 'clap') {
      // everyone is a little early or late
      const many = 1 + Math.round(q.special * 9), each = 1 / Math.sqrt(0.55 + 0.45 * many);
      this.blow(q, each);
      for (let k = 1; k < many; k++) this.queue(Math.abs(this.noise()) ** 0.8 * (0.002 + 0.034 * q.body) * (1 + 0.25 * (k > 3)) * sr, each * (0.7 + 0.3 * this.noise()), q);
      return;
    }
    this.blow(q, 1);
    if (kind === 'shaker' && q.spot > 0.03) this.queue(sr * (0.055 + 0.05 * (1 - q.vel)), 0.75 * q.spot, q); // the beans land again on the way back
  }
  queue(at, by, q, rest = 1) { const o = this.later.find((e) => e.at < 0); if (o) { o.at = Math.max(1, Math.round(at)); o.by = by; o.q = q; o.rest = rest; } }
  blow(q, by, rest = 1) {
    const { make, kind, P, x, y, skin, sr } = this, s = 0.05 + 0.95 * q.vel ** 1.55, s0 = 0.7222, loud = 20 * Math.log10(s / s0), ev = make.ev;
    const spot = clip(q.spot + 0.018 * this.noise(), 0, 1), seed = (q.seed * 31 + 7) | 0;
    // how long the beater stays: longer if it is soft or slow. What is faster than that it cannot wake
    const K = this.K, soft = K.soft ** ((0.5 - q.hard) * 2), stay = K.touch * soft * (s / s0) ** -0.2, wide = K.wide * (1.35 - 0.7 * q.hard), turn = this.noise();
    const keep = kind === 'cymbal' || kind === 'hat' ? 0.93 : 0.72; // it lies on what still rings for a moment
    if (skin) this.bend = q.bend;
    this.age = 0; this.over = false; this.held = q.hold ? (q.hold + (make.hold ?? 0)) * sr : 0; this.top0 = 0;
    const { luck, off } = this;
    for (let k = 0; k < 10; k++) luck[k] = 1 + 0.07 * this.noise();
    if (make.ax !== 'spot') for (let p = 0; p < P; p++) off[p] = clip(this.reach(p, Math.min(0.97, spot), wide, turn) / this.reach(p, make.spot, K.wide, 0), 0.2, 4);
    for (let p = 0; p < P; p++) {
      const f = this.f[p], oct = Math.log2(f / 1000), slow = (f * K.touch * 1.5) ** 2;
      // Neighbours that beat against each other were measured together: one that alone got louder or softer would leave a rough rest of
      // both. So no two hits are the same octave by octave, and the spot counts for all shapes within a few percent alike
      const at = clip(oct + 5, 0, 8.999), i = Math.floor(at), dice = luck[i] + (luck[i + 1] - luck[i]) * (at - i);
      let near = 1;
      if (make.ax !== 'spot') { let a = 0, b = 0; for (let j = 0; j < P; j++) { const d = Math.abs(this.f[j] / f - 1); if (d < 0.12) { const w = this.base[j] * (1 - d / 0.12); a += w * off[j]; b += w; } } near = b > 0 ? a / b : off[p]; }
      const g = by * this.base[p] * near * dB(loud * clip(ev[0] + ev[1] * oct, 0.4, 2.2)) * Math.min(3.5, (1 + slow) / (1 + slow * soft * soft)) * dice;
      this.gx[p] = g * Math.cos(this.ph[p]) - (1 - keep) * x[p]; this.gy[p] = g * Math.sin(this.ph[p]) - (1 - keep) * y[p]; // (taken away as gently as the blow comes: at once it would click)
    }
    // it pushes for that long, softly at first: the force over time, in pieces that add up to one
    const n = this.long = clip(Math.round(Math.max(stay * 0.7, make.rise ?? 0) * sr), 4, 2048); // (a plate takes its time until all of it swings)
    let sum = 0;
    for (let k = 0; k < n; k++) sum += this.ramp[k] = Math.sin(Math.PI * (k + 0.5) / n) ** 1.5;
    for (let k = 0; k < n; k++) this.ramp[k] /= sum;
    this.left = n;
    const D = this.dense;
    if (!D.on || D.energy < 1e-9) D.start(make.own ?? 1, seed); else D.r2 ^= seed;
    for (let b = 0; b < NB; b++) { const o = b / 2 - 2.5; D.give(b, by * this.a1[b] * dB(loud * clip(ev[2] + ev[3] * o, 0.4, 2.5)), rest * by * this.a2[b] * dB(loud * clip(ev[4] + ev[5] * o, 0.4, 2.5))); }
  }

  /** Adds the samples from..to-1 into l and r. Returns the loudest one. At most 64 samples at a time. */
  render(l, r, from, to, air = null) {
    if (!this.skin) {
      // a hand or a bean that lands a little later: up to there first
      let next = null;
      for (const o of this.later) if (o.at >= 0 && (!next || o.at < next.at)) next = o;
      if (next && next.at < to - from) {
        const at = next.at, a = at ? this.some(l, r, from, from + at) : 0;
        for (const o of this.later) if (o.at >= 0) o.at -= at;
        next.at = -1; this.blow(next.q, next.by, next.rest);
        return Math.max(a, this.render(l, r, from + at, to));
      }
      for (const o of this.later) if (o.at >= 0) o.at -= to - from;
    }
    // while a machine's pitch falls it is worked out in small steps
    if (this.make.fall && this.age < (this.make.fall[1] * 6 + 0.02) * this.sr) {
      let top = 0;
      for (let at = from; at < to; at += 16) top = Math.max(top, this.some(l, r, at, Math.min(to, at + 16), air));
      return top;
    }
    return this.some(l, r, from, to, air);
  }
  some(l, r, from, to, air = null) {
    const { x, y, c, s, wl, wr, al, ar, P, skin } = this, n = to - from;
    for (let k = 0; k < n; k++) { al[k] = 0; ar[k] = 0; }
    let i = 0;
    // some machines stay loud for a moment before they let go
    const stay = this.make.hold > 0 && this.age < this.make.hold * this.sr;
    if (this.end > 0 && !this.over && this.age > this.end + this.held) { this.over = true; this.hold = decayPerSample(this.gone, this.sr); this.dense.hold(this.gone); } // here the machine lets go
    if (stay !== this.staying || this.hold !== this.turned) { this.staying = stay; this.turned = this.hold; this.turn(this.g); } // (a hand on it: every sample a little less, not every block a step)
    if (skin) {
      // the skin tightens with what swings in it
      let pitch = this.detune;
      const fall = this.make.fall;
      if (fall) pitch *= 1 + fall[0] * (2 * this.bend) ** 1.3 * Math.exp(-Math.max(0, (this.age + n / 2) / this.sr - (fall[2] ?? 0)) / fall[1]); // a machine's oscillator is simply pulled down
      else {
        let e = 0;
        for (let m = 0; m < P; m++) e += (x[m] * x[m] + y[m] * y[m]) / (this.f[m] * this.f[m]);
        const g = Math.sqrt(1 + clip(4.7 * this.bend * this.bend * Math.min(1.6, e / this.full), 0, 3.5)); // (a skin gives only so much)
        this.stretch += (g - this.stretch) * (g > this.stretch ? 0.75 : 0.22);
        pitch *= Math.max(1, this.stretch);
      }
      if (Math.abs(pitch - this.g) > 2e-4) this.turn(pitch);
      // what the other drums push through the air: the lowest tones feel it, and the wires
      if (air) {
        let loud = 0;
        for (let k = 0; k < n; k++) loud += air[k] * air[k];
        if (this.kind === 'snare') { const buzz = Math.min(0.3, 0.9 * Math.sqrt(loud / n)) ** 2 * n / this.sr / 0.05; for (let b = 3; b < NB; b++) this.dense.give(b, 0, RATTLE * this.a2[b] * Math.sqrt(buzz)); }
      }
    }
    // while the beater touches it everything goes sample by sample
    const { gx, gy, ramp, long } = this;
    for (; i < n && this.left > 0; i++) {
      const k = ramp[long - this.left--];
      let a = 0, b = 0;
      if (air) { x[0] += air[i] * this.push0; if (P > 1) x[1] += air[i] * this.push1; }
      for (let m = 0; m < P; m++) { const xm = x[m] + gx[m] * k, ym = y[m] + gy[m] * k, nx = c[m] * xm - s[m] * ym; y[m] = s[m] * xm + c[m] * ym; x[m] = nx; const w = c[m], v = s[m], tx = gx[m]; gx[m] = w * tx - v * gy[m]; gy[m] = v * tx + w * gy[m]; a += wl[m] * nx; b += wr[m] * nx; }
      al[i] = a; ar[i] = b;
    }
    // then the partials one after the other, those that have died away not at all
    if (i < n) for (let m = 0; m < P; m++) {
      let xm = x[m], ym = y[m];
      const L = wl[m], Q = wr[m];
      const cm = c[m], sm = s[m];
      if (air && m < 2) { // the air pushes at every sample: in one go for all of them it would rasp at 750 Hz and its multiples
        const by = m ? this.push1 : this.push0;
        for (let k = i; k < n; k++) { xm += air[k] * by; const nx = cm * xm - sm * ym; ym = sm * xm + cm * ym; xm = nx; al[k] += L * nx; ar[k] += Q * nx; }
        x[m] = xm; y[m] = ym;
        continue;
      }
      if (xm * xm + ym * ym < 1e-13) { x[m] = y[m] = 0; continue; }
      for (let k = i; k < n; k++) { const nx = cm * xm - sm * ym; ym = sm * xm + cm * ym; xm = nx; al[k] += L * nx; ar[k] += Q * nx; }
      x[m] = xm; y[m] = ym;
    }
    this.dense.render(al, ar, n);
    if (this.top) { this.under(al, n, 0); this.under(ar, n, 6); }
    if (this.held > 0 || this.lift > 1) this.keep(al, ar, n);
    this.age += n;
    let peak = 0;
    for (let k = 0, q = from; k < n; k++, q++) { const a = al[k], b = ar[k]; l[q] += a; r[q] += b; const p = Math.abs(a) > Math.abs(b) ? Math.abs(a) : Math.abs(b); if (p > peak) peak = p; }
    return peak;
  }
  /** HOLD: for so long a hit stays as loud as it was right after the stick; from there it dies away as ever. */
  keep(l, r, n) {
    // how loud it is: the wave and what it is a quarter swing later (y). From the wave alone the loudness would tremble with every swing of a kick, and buzz
    const { x, y, wl, wr, P } = this;
    let a = 0, b = 0, c = 0, d = 0; for (let m = 0; m < P; m++) { a += wl[m] * x[m]; b += wl[m] * y[m]; c += wr[m] * x[m]; d += wr[m] * y[m]; }
    const slow = 1 - Math.exp(-n / this.sr / 0.01), now = (a * a + b * b + c * c + d * d) * 0.5 + 2 * this.dense.loud;
    this.near = this.age < 0.004 * this.sr ? now : this.near + (now - this.near) * slow;
    if (this.age > 0.008 * this.sr) this.top0 = Math.max(this.top0, this.near);
    const to = this.age >= this.held ? (this.top0 ? this.lift1 : 1) : this.top0 && this.near > 1e-12 ? clip(Math.sqrt(this.top0 / this.near), 1, 300) : 1, glide = 1 / (0.004 * this.sr);
    let g = this.lift, h = this.lift1; // (two in a row: no corner where a new aim is set)
    for (let k = 0; k < n; k++) { h += (to - h) * glide; g += (h - g) * glide; l[k] *= g; r[k] *= g; }
    if (to === 1 && g < 1.001) g = h = 1;
    this.lift = g; this.lift1 = h;
  }
  reset() { this.lift = this.lift1 = 1; this.x.fill(0); this.y.fill(0); this.cz.fill(0); this.dense.reset(); this.left = 0; this.held = 0; this.stretch = 1; for (const o of this.later) o.at = -1; }
  /** Somebody puts a hand on it, or the hi-hat closes: gone in about t seconds. */
  damp(t) { this.held = Math.min(this.held, this.age); this.hold = decayPerSample(t, this.sr); this.dense.hold(t); for (const o of this.later) o.at = -1; }
  /** Nothing left to hear. */
  quiet() { if (this.left > 0 || this.dense.energy > 1e-10) return false; for (const o of this.later) if (o.at >= 0) return false; for (let m = 0; m < this.P; m++) if (this.x[m] ** 2 + this.y[m] ** 2 > 1e-10) return false; return true; }
}
export { NB, bandAt };
