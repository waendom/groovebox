// Drums with a skin: bass drum, snare drum, tom, and hand drums. The skin is a round membrane that swings
// in many shapes at once (circles and spokes: Bessel functions). A beater of a certain mass and softness
// really flies into it, is thrown back, and meanwhile the skin moves under it, so how hard, how fast and
// where it lands changes the sound the way it does on a drum. Under the skin: the air in the shell couples it to
// the lower head; on a snare drum wires lie against that head, are thrown off and fall back.
//
// Every shape is one rotating pair (x its speed, y its place times its frequency): it can never blow up,
// whatever the pitch does. Lengths in metres, masses in kg, times in samples where nothing else is said.
// Nothing is allocated while it sounds.
import { decayPerSample } from '../pm/dsp.js';

const TAU = 2 * Math.PI, RHO = 1.2, C = 343;
const clip = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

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
// shapes by frequency; every one with spokes twice (it can lie two ways), so a skin that is not quite even beats
const SHAPES = ZERO.flatMap((l, m) => l.map((j, i) => ({ m, n: i + 1, j }))).sort((a, b) => a.j - b.j);
for (const s of SHAPES) { s.edge = bessel(s.m + 1, s.j); s.area = s.m ? 0 : 2 * bessel(1, s.j) / s.j; }
const HEAD = SHAPES.slice(1).flatMap((s) => (s.m ? [{ ...s, side: 0 }, { ...s, side: 1 }] : [{ ...s, side: 0 }])).slice(0, 58);
const LOW = SHAPES.slice(1, 7); // the lower head: its own first shapes

/** Where the air inside a closed shell rings by itself: across it (zeros of J'_1, J'_2, J'_0, J'_3), and once along it. */
const ACROSS = [1.84118, 3.05424, 3.83171, 4.20119];

const N = 2 + HEAD.length, R = LOW.length, WIRES = 9, TONES = 4, HOLLOW = 5;

/**
 * kind: what sort of drum. a(f): radius for a pitch; skin: kg per square metre; depth: shell in radii;
 * low: pitch of the lower head against the upper one (0: open below); out: level trim.
 */
const KINDS = {
  kick: { a: () => 0.28, skin: 0.52, depth: 1.5, low: 1.12, out: 0.62 },
  snare: { a: () => 0.178, skin: 0.33, depth: 0.8, low: 1.55, out: 0.42 },
  tom: { a: (f) => clip(0.2 * (100 / f) ** 0.62, 0.1, 0.26), skin: 0.36, depth: 1.15, low: 1.08, out: 0.5 },
  skin: { a: (f) => clip(0.14 * (200 / f) ** 0.7, 0.06, 0.2), skin: 0.8, depth: 4.2, low: 0, out: 0.55 },
};

const K_TIP = { kick: 0.0062, snare: 0.012, tom: 0.008, skin: 0.012 };

export class Drumhead {
  constructor(sr, kind) {
    const v = (n) => new Float64Array(n);
    Object.assign(this, { sr, kind, K: KINDS[kind], x: v(N), y: v(N), c: v(N), s: v(N), th: v(N), th0: v(N), d: v(N), mob: v(N), hit: v(N), wl: v(N), wr: v(N), k2: v(N), under: v(N),
      rx: v(R), ry: v(R), rc: v(R), rs: v(R), rin: v(R), rwl: v(R), rwr: v(R), wireAt: Array.from({ length: WIRES }, () => v(R + 2)),
      wz: v(WIRES), wv: v(WIRES), ww: v(WIRES), wg: v(WIRES), wp: v(WIRES), wd: v(WIRES), t1: v(TONES), t2: v(TONES), ta: v(TONES), tb: v(TONES), tg: v(TONES), c1: v(HOLLOW), c2: v(HOLLOW), ca: v(HOLLOW), cb: v(HOLLOW), cg: v(HOLLOW), n1: v(10), n2: v(10), iw: v(N), riw: v(R), al: v(128), ar: v(128), ax0: v(128), ax1: v(128), ay0: v(128), ay1: v(128), jerk: v(128), na: v(5), nb: v(5), nl: v(5),
      rX: Array.from({ length: R }, () => v(128)), rY: Array.from({ length: R }, () => v(128)), airAt: v(128), din: v(128), eu: v(128), ev: v(128), ou: v(128), ov: v(128), np: v(128), nq: v(128), into: v(128) });
    this.p1 = this.p2 = this.q1 = this.q2 = this.hiss = this.lp = this.pre = this.left = this.tips = 0; this.hold = 1; this.detune = 1; this.rng = 1; this.g = 1; this.stretch = 1; this.lying = false;
  }
  noise() { this.rng = (Math.imul(this.rng, 1664525) + 1013904223) | 0; return this.rng / 2147483648; }

  /** The drum itself: size, tension, air, damping. Can change while it sounds. */
  tune(q) {
    const { K, sr } = this, f0 = clip(q.hz, 20, sr * 0.1), a = K.a(f0), area = Math.PI * a * a, dt = 1 / sr;
    const kick = this.kind === 'kick', snare = this.kind === 'snare', hand = this.kind === 'skin';
    // the first circle shape and the lower head (or the air in an open shell) push each other through the air inside
    const S = SHAPES[0], load = (s) => 1 + 0.85 * RHO * a / (K.skin * s.j ** 0.9); // the air that moves along
    const mass = (s) => K.skin * load(s) * area * s.edge ** 2 * (s.m ? 0.5 : 1);
    const vol = area * a * K.depth * (1.6 - 1.1 * q.body), stiff = RHO * C * C * (area * S.area) ** 2 / vol, m1 = mass(S);
    const m2 = hand ? RHO * area * a * (0.9 + 0.8 * K.depth * 0.3) * S.area ** 2 * 3 : m1 * (snare ? 0.62 : 1);
    // which pitch the skin alone must have, so that the whole drum's lowest tone is f0: solved by a few steps
    let w = TAU * f0, l1 = 0, l2 = 0, e = 0;
    const kb = stiff / m1, kr = stiff / m2, kx = stiff / Math.sqrt(m1 * m2), low = hand ? 0 : K.low * (snare ? 1 : 0.9 + 0.3 * q.body);
    let wb = w;
    for (let i = 0; i < 24; i++) {
      const A = wb * wb + kb, B = low ? (wb * low) ** 2 + kr : kr, D = Math.sqrt(((A - B) / 2) ** 2 + kx * kx);
      l1 = (A + B) / 2 - D; l2 = (A + B) / 2 + D; e = Math.atan2(2 * kx, A - B) / 2; // turn of the pair
      if (hand) { l1 = l2; } // the skin's own tone is the upper one of the two here; the lower is the shell's air
      const now = Math.sqrt(Math.max(1, l1));
      wb = clip(wb * w / now, w * 0.05, w * 4);
    }
    const A = wb * wb + kb, B = low ? (wb * low) ** 2 + kr : kr, D = Math.sqrt(((A - B) / 2) ** 2 + kx * kx);
    const lo = Math.sqrt(Math.max((TAU * 18) ** 2, (A + B) / 2 - D)), hi = Math.sqrt((A + B) / 2 + D);
    // shares: how much of the upper head is in each of the two (the lower tone: both the same way)
    const cs = Math.cos(e), sn = Math.sin(e);
    this.f1 = lo / TAU; this.f2 = hi / TAU;
    const T = q.ring, uneven = 0.004 + 0.006 * (this.kind === 'tom');
    const set = (m, f, t60) => { this.th0[m] = TAU * Math.min(f, sr * 0.45) * dt; this.iw[m] = 1 / this.th0[m]; this.d[m] = decayPerSample(Math.max(0.012, t60), sr); };
    // (0,1) moves the most air: it is loud and gone first; shapes with spokes ring on
    set(0, this.f1, T * (kick ? 1 : hand ? 0.7 : snare ? 0.55 : 0.6)); set(1, this.f2, T * (kick ? 0.5 : hand ? 0.8 : 0.42));
    this.mob[0] = sn * sn / m1; this.mob[1] = cs * cs / m1; // (speed per push, at the skin)
    this.under[0] = cs * Math.abs(sn) / Math.sqrt(m1 * m2) / this.mobSafe(0); this.under[1] = -Math.abs(sn) * cs / Math.sqrt(m1 * m2) / this.mobSafe(1);
    this.k2[0] = this.k2[1] = S.j * S.j * S.edge ** 2;
    const base = wb / TAU * Math.sqrt(load(S)) / S.j;
    HEAD.forEach((s, i) => {
      const m = i + 2, stiffen = 1 + 0.0009 * s.j * s.j * (hand ? 1.6 : 1), f = base * s.j / Math.sqrt(load(s)) * Math.sqrt(stiffen) * (1 + (s.side ? 1 : -1) * uneven * (s.m ? 1 : 0) * (1 + 0.4 * Math.sin(7 * s.j)));
      const r = f / f0, rad = s.m ? 1 : 0.75;
      set(m, f, T * rad / (kick ? 1 + 0.75 * (r - 1) : snare ? 1 + 0.32 * (r - 1) : hand ? 1 + 0.42 * (r - 1) : 1 + 0.3 * (r - 1)));
      this.mob[m] = 1 / mass(s);
      this.k2[m] = s.j * s.j * s.edge ** 2 * (s.m ? 0.5 : 1);
    });
    this.a = a; this.f0 = f0; this.sway = snare ? 0.0022 : 0.0016;
    // where the microphones are: two above the skin, off the middle; far shapes with spokes cancel out
    const near = 0.72, room = q.room;
    const loud = (f, m) => { const ka = TAU * f * a / C, far = m ? Math.min(1, (ka / (0.8 + m)) ** m) : 1; return (f / f0) ** 0.72 * (0.42 * (1 - 0.6 * room) + (0.58 + 0.25 * room) * far); };
    const J0 = bessel(0, S.j * near * 0.8);
    this.wl[0] = this.wr[0] = loud(this.f1, 0) * (J0 + 0.35); this.wl[1] = this.wr[1] = loud(this.f2, 0) * J0 * 0.8;
    HEAD.forEach((s, i) => {
      const J = bessel(s.m, s.j * near), f = this.th0[i + 2] / (TAU * dt), g = loud(f, s.m) * J, tl = s.m * 0.9, tr = s.m * -0.75;
      this.wl[i + 2] = g * (s.m ? (s.side ? Math.sin(tl) : Math.cos(tl)) : 1); this.wr[i + 2] = g * (s.m ? (s.side ? Math.sin(tr) : Math.cos(tr)) : 1);
    });
    if (low) LOW.forEach((s, i) => {
      const f = base * K.low * s.j / Math.sqrt(load(s)) * 1.01, w1 = TAU * Math.min(f, sr * 0.45) * dt, r = decayPerSample(Math.max(0.03, T * 0.5 / (1 + 0.3 * (f / f0 - 1))), sr);
      this.riw[i] = 1 / (w1 * sr);
      this.rc[i] = r * Math.cos(w1); this.rs[i] = r * Math.sin(w1); this.rin[i] = s.m ? 0.035 : 0.12; // the air pushes evenly: shapes with spokes hardly notice
      const J = bessel(s.m, s.j * 0.6) * (snare ? 0.35 : 0.2) * (f / f0) ** 0.6; this.rwl[i] = J * Math.cos(s.m * 0.6); this.rwr[i] = J * Math.cos(s.m * 1.1);
    });
    // the hollow of the shell: tones of the air across and along it; an open tube (hand drums) has every other one
    const long = a * K.depth * (1.6 - 1.1 * q.body), loudness = (hand ? 0.55 : kick ? 0.8 : 0.65) * (1 - 0.6 * q.body);
    for (let k = 0; k < HOLLOW; k++) {
      const f = Math.min(sr * 0.4, hand ? (2 * k + 1) * C / (4 * (long + 0.6 * a)) : k < 4 ? ACROSS[k] * C / (TAU * a) : C / (2 * long)), r = decayPerSample((kick ? 0.07 : 0.1) / (1 + 0.25 * k), sr);
      this.ca[k] = 2 * r * Math.cos(TAU * f / sr); this.cb[k] = r * r; this.cg[k] = (1 - r * r) / 2 * loudness * (f < f0 * 1.5 ? 0.25 : 1) / (1 + 0.2 * k);
    }
    this.turn(this.g);
    if (snare) this.stringUp(q, base * K.low);
  }
  mobSafe(m) { return Math.max(1e-6, this.mob[m]); }

  /** All pitches times g (a skin that is stretched by a hard hit sounds higher until it calms down). */
  turn(g) {
    const { th0, c, s, d } = this;
    this.g = g;
    for (let m = 0; m < N; m++) { const w = Math.min(3, th0[m] * g); c[m] = d[m] * Math.cos(w); s[m] = d[m] * Math.sin(w); }
  }

  /** The snare wires: small masses on springs along a line under the lower head, each a bit different. */
  stringUp(q, base) {
    const { sr } = this, w = q.special;
    this.wires = w; this.calm = 0.0008; const press = 2.2e-4 * (0.12 + 0.88 * w * w); this.fall = Math.exp(-1 / ((0.0035 + 0.006 * (1 - w)) * sr)); this.wireOut = 0.13 * w ** 0.7;
    for (let k = 0; k < WIRES; k++) {
      const r = Math.abs((k + 0.5) / WIRES * 2 - 1) * 0.82, u = (k * 0.618034) % 1;
      const f = (85 + 190 * u) * (0.75 + 0.9 * w); // tighter wires come back faster
      this.ww[k] = (TAU * f / sr) ** 2;
      this.wd[k] = 1 - (0.006 + 0.006 * u); this.wg[k] = 0.7 + 0.6 * ((k * 0.754877) % 1); this.wp[k] = press * 0.004 ** ((k * 4 % WIRES) / (WIRES - 1)); // no two lie equally tight
      const at = this.wireAt[k]; at[0] = bessel(0, 2.40483 * r); at[1] = at[0];
      LOW.forEach((s, i) => { at[i + 2] = bessel(s.m, s.j * r) * (s.m & 1 && k < WIRES / 2 ? -1 : 1); });
    }
    // the sound of wires on a skin: five broad bands, brighter when they are tight and the skin is thin
    const F = [1150, 2300, 4100, 6700, 10200], G = [0.34, 0.62, 1, 0.92, 0.6], Q = [1.5, 1.6, 1.7, 1.7, 1.5];
    for (let b = 0; b < 5; b++) {
      const f = Math.min(sr * 0.44, F[b] * (0.82 + 0.3 * w + 0.12 * q.hard)), r = Math.exp(-Math.PI * f / Q[b] / sr), th = TAU * f / sr;
      this.na[b] = 2 * r * Math.cos(th); this.nb[b] = r * r;
      const g = G[b] * (1 - r) * 2.2 * (b > 2 ? 0.55 + 0.75 * w : 1); this.nl[b] = g;
    }
  }

  /**
   * One hit. q.vel 0..1; spot: 0 the middle, 1 the rim; hard: felt or hand to wood; bend: how much a hit
   * stretches the skin; special: click (kick), wires (snare), slap (hand drums); seed: no two hits are the same.
   */
  strike(q) {
    this.rng = (q.seed * 2654435761) | 0 || 1;
    const { sr, kind } = this, hand = kind === 'skin', kick = kind === 'kick', a = this.a;
    const spot = clip(q.spot * 0.96 + 0.018 * this.noise(), 0, 0.97), turnBy = 0.35 * this.noise() + 0.4;
    const patch = kick ? 0.1 + 0.05 * (1 - q.hard) : hand ? 0.34 - 0.2 * q.special : 0.03 + 0.05 * (1 - q.hard); // how wide it lands, in radii
    const wide = (j) => Math.exp(-((j * patch) ** 2) / 6);
    const J0 = bessel(0, 2.40483 * spot) * wide(2.40483);
    this.hit[0] = J0; this.hit[1] = J0;
    HEAD.forEach((s, i) => { this.hit[i + 2] = bessel(s.m, s.j * spot) * wide(s.j) * (s.m ? (s.side ? Math.sin(s.m * turnBy) : Math.cos(s.m * turnBy)) : 1); });
    // the beater: its mass, its speed, how stiff its tip is
    this.M = kick ? 0.11 : hand ? 0.16 - 0.1 * q.special : 0.028;
    this.v = -(kick ? 4.2 : hand ? 3.4 : 5.2) * (0.05 + 0.95 * q.vel ** 1.55);
    this.v0 = Math.max(0.05, -this.v);
    this.give = 1 / this.M; for (let m = 0; m < N; m++) this.give += this.hit[m] ** 2 * this.mob[m]; // how easily the two are pushed apart
    this.z = 0; this.first = true;
    this.Kc = (kick ? 5e4 * 60 ** q.hard : hand ? 2.2e4 * 25 ** (0.6 * q.hard + 0.4 * q.special) : 8e4 * 14 ** q.hard) * 30;
    this.loss = hand ? 0.55 : kick ? 0.4 : 0.22;
    this.left = Math.round(sr * (kick ? 0.02 : hand ? 0.018 : 0.012)); this.away = 0; this.tips = Math.round(sr * 0.09);
    this.bend = q.bend;
    // what the ear hears of the tip itself: a few short tones of stick, plastic and the skin around the spot
    const F = kick ? [820, 1900, 3300, 5600] : hand ? [640, 1350, 2700, 4700] : [560, 1250, 2650, 5100], G = kick ? [0.5, 0.75, 1, 0.55] : hand ? [0.5, 0.8, 1, 0.7] : [0.55, 0.8, 1, 0.6];
    const amount = (kick ? 0.05 + 1.2 * q.special ** 1.5 : hand ? 0.12 + 1.6 * q.special ** 1.5 : kind === 'tom' ? 0.08 + 1.5 * q.special ** 1.5 : 0.4 + 0.6 * q.hard) * K_TIP[kind];
    for (let b = 0; b < TONES; b++) {
      const f = F[b] * (0.8 + 0.42 * q.hard) * (1 + 0.03 * this.noise()), t = (kick ? 0.02 : 0.026) / (1 + b * 0.7), r = decayPerSample(t, sr), th = TAU * Math.min(f, sr * 0.43) / sr;
      this.ta[b] = 2 * r * Math.cos(th); this.tb[b] = r * r; this.tg[b] = G[b] * amount * Math.sin(th) * (0.35 + q.hard * (0.65 + 0.3 * b));
    }
    this.hold = 1;
  }

  /** Adds the samples from..to-1 into l and r. Returns the loudest one. Call it with 32 to 64 samples at a time. */
  render(l, r, from, to, air = null) {
    const { x, y, c, s, hit, mob, wl, wr, K, al, ar, ax0, ax1, ay0, ay1 } = this, sr = this.sr, dt = 1 / sr, out = K.out, snare = this.kind === 'snare', low = K.low > 0;
    // the skin tightens with what swings in it
    let e = 0;
    for (let m = 0; m < 14; m++) { const w = this.th0[m] * sr; e += (x[m] * x[m] + y[m] * y[m]) / (2 * w * w) * this.k2[m]; }
    const g = Math.sqrt(1 + clip(this.bend * this.bend * 1500 * e / (this.a * this.a), 0, 3.5));
    this.stretch += (g - this.stretch) * (g > this.stretch ? 0.75 : 0.22);
    const pitch = Math.max(1, this.stretch) * this.detune;
    if (Math.abs(pitch - this.g) > 2e-4) this.turn(pitch);
    if (this.hold < 1) { const q = this.hold ** (to - from); for (let m = 0; m < N; m++) { x[m] *= q; y[m] *= q; } }
    const n = to - from, wk = 1 / sr / this.g;
    // what the other drums push through the air: the two lowest tones and the wires feel it
    if (air) { for (let m = 0; m < 2; m++) { let q = 0; for (let k = 0; k < n; k++) q += air[k]; x[m] += q * this.sway * (m ? 0.5 : 1); } }
    let i = 0;
    // while the beater touches the skin everything goes sample by sample
    for (; i < n && this.left > 0; i++) {
      let u = 0, du = 0, F = 0;
      for (let m = 0; m < N; m++) { u += hit[m] * y[m] * this.iw[m]; du += hit[m] * x[m]; }
      u *= wk;
      if (this.first) { this.z = u; this.first = false; }
      const deep = u - this.z;
      if (deep > 0) {
        // (the divisor solves the end of this sample ahead: a hard tip on a small light skin stays calm)
        const root = Math.sqrt(deep), stiff = 1.5 * this.Kc * root * this.give * dt * dt;
        F = this.Kc * deep * root * clip(1 + this.loss * (du - this.v) / this.v0, 0, 3) / (1 + stiff);
        const most = (Math.abs(this.v - du) * 0.8 + deep * sr * 0.5) / (this.give * dt);
        if (F > most) F = most;
        this.v += F / this.M * dt;
        const push = F * dt;
        for (let m = 0; m < N; m++) x[m] -= push * hit[m] * mob[m];
        this.away = 0;
      } else if (this.v > 0 && ++this.away > sr * 0.0025) this.left = 1;
      this.z += this.v * dt;
      this.left--;
      let a = 0, b = 0;
      for (let m = 0; m < N; m++) {
        const xm = x[m], ym = y[m], nx = c[m] * xm - s[m] * ym;
        y[m] = s[m] * xm + c[m] * ym; x[m] = nx;
        a += wl[m] * nx; b += wr[m] * nx;
      }
      al[i] = a; ar[i] = b; ax0[i] = x[0]; ax1[i] = x[1]; ay0[i] = y[0]; ay1[i] = y[1];
      this.jerk[i] = F - this.pre; this.pre = F;
    }
    // then the shapes one after the other, those that have died away not at all
    if (i < n) {
      for (let k = i; k < n; k++) { al[k] = 0; ar[k] = 0; this.jerk[k] = 0; }
      if (this.pre) { this.jerk[i] = -this.pre; this.pre = 0; }
      for (let m = 0; m < N; m++) {
        let xm = x[m], ym = y[m];
        if (m > 1 && xm * xm + ym * ym < 6e-10) { x[m] = y[m] = 0; continue; }
        const cm = c[m], sm = s[m], L = wl[m], Q = wr[m];
        for (let k = i; k < n; k++) {
          const nx = cm * xm - sm * ym;
          ym = sm * xm + cm * ym; xm = nx;
          al[k] += L * nx; ar[k] += Q * nx;
          if (m === 0) { ax0[k] = nx; ay0[k] = ym; } else if (m === 1) { ax1[k] = nx; ay1[k] = ym; }
        }
        x[m] = xm; y[m] = ym;
      }
    }
    // the lower head goes along with the air, and the wires with it
    if (low) {
      const { rx, ry, rc, rs, rin, rwl, rwr, rX, rY, airAt } = this, u0 = this.under[0], u1 = this.under[1];
      for (let k = 0; k < n; k++) airAt[k] = ax0[k] * u0 + ax1[k] * u1;
      let busy = 0;
      for (let q = 0; q < R; q++) {
        let xm = rx[q], ym = ry[q], prev = this.lp;
        const cq = rc[q], sq = rs[q], In = rin[q], L = rwl[q], Q = rwr[q], X = rX[q], Y = rY[q];
        for (let k = 0; k < n; k++) { const p = xm + In * (airAt[k] - prev); prev = airAt[k]; const nx = cq * p - sq * ym; ym = sq * p + cq * ym; xm = nx; X[k] = xm; Y[k] = ym; al[k] += L * xm; ar[k] += Q * xm; }
        rx[q] = xm; ry[q] = ym; busy += xm * xm + ym * ym;
      }
      this.lp = airAt[n - 1];
      if (snare && this.wires > 0.004) this.rattle(n, busy, u0 * this.iw[0] * wk, u1 * this.iw[1] * wk);
    }
    // the tip: the change of the force, through its short tones
    if (this.tips > 0) {
      const { t1, t2, ta, tb, tg, jerk } = this;
      for (let q = 0; q < TONES; q++) {
        let v1 = t1[q], v2 = t2[q];
        const A = ta[q], B = tb[q], G = tg[q];
        for (let k = 0; k < n; k++) { const v = A * v1 - B * v2 + G * jerk[k]; v2 = v1; v1 = v; al[k] += v; ar[k] += v; }
        t1[q] = v1; t2[q] = v2;
      }
      this.tips -= n;
    }
    // and the hollow under it all
    {
      const { c1, c2, ca, cb, cg, into } = this;
      for (let k = 0; k < n; k++) into[k] = (al[k] + ar[k]) * 0.5; // what the skins and the tip make of it
      for (let q = 0; q < HOLLOW; q++) {
        let v1 = c1[q], v2 = c2[q];
        const A = ca[q], B = cb[q], G = cg[q];
        for (let k = 0; k < n; k++) { const v = A * v1 - B * v2 + into[k], w = G * (v - v2); v2 = v1; v1 = v; al[k] += w; ar[k] += w; }
        c1[q] = v1; c2[q] = v2;
      }
    }
    let peak = 0;
    for (let k = 0, q = from; k < n; k++, q++) { const a = al[k] * out, b = ar[k] * out; l[q] += a; r[q] += b; const p = Math.abs(a) > Math.abs(b) ? Math.abs(a) : Math.abs(b); if (p > peak) peak = p; }
    return peak;
  }

  /**
   * The wires over n samples: thrown off by the lower head, pulled back; every landing hisses. Wires at the same
   * distance from the middle share the head's round shapes and see those with an odd number of spokes the other way round.
   */
  rattle(n, busy, p0, p1) {
    const { wz, wv, ww, wd, wg, wp, riw, rX, rY, airAt, ay0, ay1, din, eu, ev, ou, ov, n1, n2, na, nb, nl, al, ar } = this, sr = this.sr;
    // a head that hardly moves cannot throw them: they lie still
    let top = 0;
    for (let k = 0; k < n; k++) { const v = airAt[k]; if (v > top) top = v; else if (-v > top) top = -v; }
    const still = top + Math.sqrt(busy) < this.calm * 0.35;
    if (still && this.hiss < 1e-7 && Math.abs(n1[0]) + Math.abs(n1[4]) < 1e-7) { if (this.lying) return; }
    this.lying = still;
    din.fill(0, 0, n);
    const half = (WIRES + 1) >> 1;
    for (let w = 0; w < half; w++) {
      const at = this.wireAt[WIRES - 1 - w], a0 = at[0], mid = w === WIRES - 1 - w;
      for (let k = 0; k < n; k++) { eu[k] = a0 * (ay0[k] * p0 + ay1[k] * p1); ev[k] = a0 * airAt[k]; ou[k] = 0; ov[k] = 0; }
      for (let q = 0; q < R; q++) {
        const g = at[q + 2], gu = g * riw[q], X = rX[q], Y = rY[q], odd = LOW[q].m & 1, U = odd ? ou : eu, V = odd ? ov : ev;
        if (odd && mid) { for (let k = 0; k < n; k++) { eu[k] += gu * Y[k]; ev[k] += g * X[k]; } continue; }
        for (let k = 0; k < n; k++) { U[k] += gu * Y[k]; V[k] += g * X[k]; }
      }
      for (let side = 0; side < (mid ? 1 : 2); side++) {
        const i = side ? w : WIRES - 1 - w, sg = side ? -1 : 1, pull = ww[i] * sr, away = wp[i], d = wd[i], g = wg[i], rest = this.calm + 3 * pull * away, dt = 1 / sr;
        let z = wz[i], v = wv[i];
        for (let k = 0; k < n; k++) {
          const u = eu[k] + sg * ou[k];
          v = v * d - pull * (z + away); // pulled against the head, a little beyond where it rests
          z += v * dt;
          if (z < u) { // the head is in the way: it lands (and bounces a little)
            const fast = ev[k] + sg * ov[k] - v;
            if (fast > 0) { v += fast * 1.3; if (fast > rest) din[k] += (fast - rest) * g; }
            z = u;
          }
        }
        wz[i] = z; wv[i] = v;
      }
    }
    // the hiss of all landings through five broad bands, a little different on both sides
    let { hiss, p1: a1, p2: a2, q1: b1, q2: b2 } = this;
    const fall = this.fall, out = this.wireOut, P = this.np, Q = this.nq;
    for (let k = 0; k < n; k++) {
      hiss = hiss * fall + din[k];
      const e = hiss * out, x = e * this.noise(), y = e * this.noise();
      P[k] = x - a2; Q[k] = 0.75 * P[k] + 0.66 * (y - b2);
      a2 = a1; a1 = x; b2 = b1; b1 = y;
    }
    this.hiss = hiss; this.p1 = a1; this.p2 = a2; this.q1 = b1; this.q2 = b2;
    for (let q = 0; q < 5; q++) {
      const A = na[q], B = nb[q], G = nl[q];
      let u1 = n1[q], u2 = n2[q], w1 = n1[q + 5], w2 = n2[q + 5];
      for (let k = 0; k < n; k++) { const v = A * u1 - B * u2 + P[k], w = A * w1 - B * w2 + Q[k]; u2 = u1; u1 = v; w2 = w1; w1 = w; al[k] += G * v; ar[k] += G * w; }
      n1[q] = u1; n2[q] = u2; n1[q + 5] = w1; n2[q + 5] = w2;
    }
  }
  reset() { for (const a of [this.x, this.y, this.rx, this.ry, this.wz, this.wv, this.t1, this.t2, this.c1, this.c2, this.n1, this.n2]) a.fill(0); this.hiss = this.lp = this.pre = this.left = this.tips = this.p1 = this.p2 = this.q1 = this.q2 = 0; this.stretch = 1; }
  /** Somebody puts a hand on it. */
  damp(t) { this.hold = decayPerSample(t, this.sr); }
  /** Nothing left to hear. */
  quiet() { if (this.left > 0) return false; let e = 0; for (let m = 0; m < N; m++) e += this.x[m] ** 2 + this.y[m] ** 2; return e < 1e-8 && this.hiss < 1e-6; }
}
