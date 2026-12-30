// The singer: one voice, 200 frames a second. What the mouth does are pieces (pieces.js); perform.js says when one begins
// and when its vowel has to be there. For every frame the last product of the mouth's network is taken here, with the pitch
// and the effort of the moment (tone and hiss at 80 places up to 18 kHz); a second network, learned against recordings,
// says how the closing of the folds is spread in time and what moves (vox.c `net`); from that come one period of the
// tone and a stretch of coloured hiss. The pitch is drawn step by step by a third network that has seen how people get to a
// written note, and long tones move the way the singer's own long tones did (holds-data.js).
// Everything is allocated once: this runs in the audio thread and, the same to the last bit, in tests and exports.
import { AGAIN, CONTROLS, END, JOIN, START, TIED } from './controls.js';
import { kernel, bytesOf, packed, weights } from './kernel.js';
import { TONE } from './tone-data.js';
import { TUNE } from './tune-data.js';
import { HOLDS } from './holds-data.js';
import { SINGERS } from './singers.js';
export { AGAIN, CONTROLS, CONTROL_KEYS, END, JOIN, START, TIED } from './controls.js';

export const POINTS = 80, FRAME = 0.005;
const K = POINTS, LT = 1024, NVX = 165, VZ = 4, OUT = 244, MAXF = 2048, RING = 8192, MASK = RING - 1, AHEAD = 0.025, LAYERS = 6 * 80 * 48;
const MEL = (f) => 1127 * Math.log(1 + f / 700), STEP = MEL(18000) / (K - 1), CLAMP = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Frequencies of the 80 places. */
export const GRID = Float64Array.from({ length: K }, (_, i) => 700 * (Math.exp(i * STEP / 1127) - 1));
const OCT = Float32Array.from(GRID, (f) => Math.log2((f + 200) / 700)), WIDTH = Float32Array.from(GRID, (_, j) => (GRID[Math.min(K - 1, j + 1)] - GRID[Math.max(0, j - 1)]) / 2), LOW = Float32Array.from(GRID, (f) => 1 / (1 + (f / 420) ** 4));
// between the partials of a tone the analysis also counts what the tone's own movement spills there; this much of the hiss was not air (tools/voice/g/held.py)
const SPILL = Float32Array.from(GRID, (_, j) => { const x = j * STEP, at = [0, MEL(1000), MEL(2500), MEL(5000), MEL(18000)], v = [-9, -9, -6, -3, -3]; let i = 1; while (at[i] < x) i++; return (v[i - 1] + (v[i] - v[i - 1]) * (x - at[i - 1]) / (at[i] - at[i - 1])) / 8.686; });
// and below 250 Hz it is the rooms the recordings were made in
const ROOM = Float32Array.from(GRID, (f) => -Math.max(0, 1 - f / 250) * 30 / 8.686);

/** What all voices of one place share: the networks and tables in the compiled part's memory. */
let shared = null;
function model(sr) {
  if (shared?.sr === sr) return shared;
  const k = kernel(), nf = sr > 60000 ? 2048 : 1024, cs = (n) => k.floats(Float32Array.from({ length: n + 4 }, (_, i) => (i & 1 ? Math.sin : Math.cos)(2 * Math.PI * (i >> 1) / n)));
  const m = { sr, k, nf, hop: Math.round(sr * FRAME) }, n = TONE.W; m.last = [TONE.out, TONE.said].map((x) => k.floats(packed(x))); m.W = n;
  const s = new Float32Array(bytesOf(TONE.norm).buffer); [m.em, m.es, m.nm, m.ns] = [0, 1, 2, 3].map((i) => s.slice(i * K, i * K + K)); m.shapes = s.slice(4 * K, 12 * K); // K × 8
  const minimum = k.floats(new Float32Array(bytesOf(TONE.phase).buffer)), win = k.floats(Float32Array.from({ length: nf }, (_, i) => Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / nf))));
  const place = k.floats(Float32Array.from({ length: 1026 }, (_, i) => Math.min(K - 1.001, MEL(i * 18000 / 1024) / STEP))); m.bins = k.floats(Float32Array.from({ length: nf / 2 + 1 }, (_, i) => Math.min(K - 1.001, MEL(Math.min(18000, i * sr / nf)) / STEP)));
  k.ex.setup(k.floats(packed(TONE.net)), minimum, cs(LT), cs(nf), win, nf, m.hop, sr, place, 1024 / 18000); m.wave = k.floats(Float32Array.from({ length: LT + LT / 4 + 2 }, (_, i) => Math.sin(2 * Math.PI * i / LT)));
  // (the first three parts of the pitch net are what stands for a sound or a singer: looked up here, not multiplied)
  const t = weights(TUNE.net), { PE, PS, kinds, singers } = TUNE; m.e1 = t.slice(0, kinds * PE); m.e2 = t.slice(kinds * PE, 2 * kinds * PE); m.sp = t.slice(2 * kinds * PE, 2 * kinds * PE + singers.length * PS); m.tune = k.floats(packed(TUNE.net, { skip: 3 })); m.ntune = 2 + 2 * PE + PS + 11;
  m.holds = Object.fromEntries(Object.entries(HOLDS.takes).map(([who, list]) => [who, list.map((x) => new Int8Array(bytesOf(x).buffer))])); m.pool = []; return (shared = m);
}

/** Unpacks the networks before the first note asks for them: that takes longer than a block of sound. */
export const ready = (sr) => { model(sr); };

export class Voice {
  constructor(sr, { seed = 1, singer = 0 } = {}) {
    const m = this.m = model(sr), { k } = m; this.sr = sr; this.seed = seed >>> 0 || 1; this.singer = singer; this.c = { ...CONTROLS }; this.lines = [];
    // memory of its own: addresses in the compiled part, handed on when a voice is given up
    this.p = m.pool.pop() ?? { net: k.room(k.ex.netsize()), x: k.room(4 * (NVX + VZ)), o: k.room(4 * OUT * 4), e: k.room(4 * 2 * K * 8), h: k.room(4 * m.W), q: k.room(16), mo: k.room(4 * (2 * K + 4)), tab: k.room(8 * (LT + 4)), ring: k.room(4 * RING), out: k.room(4 * 2048), ph: k.room(8), md: k.room(16), seed: k.room(4), tx: k.room(4 * m.ntune), th: k.room(4 * LAYERS), to: k.room(16) };
    k.ex.netclear(this.p.net); for (const [a, n] of [[this.p.o, OUT * 4], [this.p.e, 16 * K], [this.p.ring, RING], [this.p.tab, 2 * LT + 8], [this.p.th, LAYERS], [this.p.md, 4]]) k.f32(a, n).fill(0); k.f32(this.p.e, 16 * K).fill(-14); k.f64(this.p.ph, 1)[0] = (this.seed * 0.618034) % 1; // (two voices do not begin in step)
    k.i32(this.p.seed, 1)[0] = (Math.imul(this.seed, 0x9e3779b1) | 0) || 1;
    this.view(); const B = () => new Float32Array(2 * K + 1); this.now = B(); this.last = B(); this.from = B(); this.warp = new Float64Array(MAXF); this.held = new Float32Array(11); this.slow = new Float32Array(8);
    this.piece = null; this.kind = 0; this.syl = -1; this.pieceN = 0; this.pos = 0; this.t0 = 0; this.blend = 1; this.blendS = 1; this.done = true; this.level = 0; this.count = 0; this.left = 0; this.at = 0; this.tick = 0; this.flip = 0;
    this.goal = 60; this.slow = this.slip = this.own = this.scoopB = 0; this.hand = false; this.step = 0; this.since = 9; this.res = this.mid = 0; this.f0 = this.fa = 220; this.beatT = -9; this.onT = -9; this.sounding = false; this.vel = 0.8; this.gain = 1; this.fallA = 0; this.scoopA = 0; this.vibP = 0; this.vibA = 0; this.d = 0; this.take = 0; this.takeAt = 0; this.eff = 0; this.arc = this.keep = -0.5; this.flat = 0; this.flatNew = true; this.push = 0; this.sung = 0; this.kindNow = 0; this.kindNext = 0; this.kindAge = 0; this.fresh = true;
  }
  /** Views into the memory of the compiled part; new ones if it has grown. */
  view() { const { k } = this.m, { p } = this, buf = k.ex.memory.buffer; if (this.buf === buf) return; this.buf = buf; this.X = k.f32(p.x, NVX + VZ); this.Ering = k.f32(p.e, 16 * K); this.Oring = k.f32(p.o, OUT * 4); this.Hin = k.f32(p.h, this.m.W); this.Q = k.f32(p.q, 4); this.Mo = k.f32(p.mo, 2 * K + 1); this.Out = k.f32(p.out, 2048); this.Md = k.f32(p.md, 4); this.Tx = k.f32(p.tx, this.m.ntune); this.To = k.f32(p.to, 4); this.Ph = k.f64(p.ph, 1); this.Ring = k.f32(p.ring, RING); }
  words(lines) { this.lines = lines; }
  /** This voice will not sing again: another one gets its memory. */
  free() { if (!this.gone) { this.gone = true; this.piece = null; this.m.pool.push(this.p); } }
  get idle() { return !this.piece && this.level === 0; }
  rnd() { let x = this.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; this.seed = x >>> 0; return this.seed / 4294967296; }
  /** Mostly small, sometimes a jump: Student's t with four degrees of freedom, as the pitch net was taught. */
  leap() { const t = this.gauss() / Math.sqrt(-Math.log(this.rnd() * this.rnd() + 1e-12) / 2); return CLAMP(t, -4, 4); }
  gauss() { return Math.sqrt(-2 * Math.log(this.rnd() + 1e-9)) * Math.cos(2 * Math.PI * this.rnd()); }

  /**
   * kind: START out of silence, JOIN from syllable `syl` on to the next, AGAIN the same once more: the vowel is there at `beat`;
   * TIED: the same vowel goes on, a new tone; END: the syllable closes, `room` (0 to 1) of its natural length.
   */
  command(kind, syl, now, beat, vel, room = 1) {
    if (kind === TIED) { this.vel = vel; return; }
    const line = this.lines[syl]; if (!line) return; const p = kind === START ? line.start : kind === JOIN ? line.join ?? line.start : kind === AGAIN ? line.again : line.end; if (!p) return;
    const quiet = this.level < 0.01 || !this.piece, n = Math.min(p.n, MAXF), b = p.beat >= 0 ? p.beat : n - 1; let pre = 0, wp = 0;
    for (let f = 0; f < b; f++) { pre += p.D[f]; wp += p.D[f] * p.W[f]; }
    const have = beat - now, k = kind === END || pre <= 0 ? 1 : Math.max(0.3, Math.min(1, have / pre)), cut = (1 - k) * pre; let t = 0;
    for (let f = 0; f < n; f++) { this.warp[f] = t; t += f < b && k < 1 ? Math.max(0.2 * p.D[f], p.D[f] - cut * p.D[f] * p.W[f] / wp) : p.D[f] * (f >= b || kind === END ? room : 1); }
    this.from.set(this.last); this.blend = quiet ? 1 : 0; this.blendS = 1 / Math.max(0.015, Math.min(0.045, 0.3 * (kind === END ? 0.15 : have)));
    this.piece = p; this.kind = kind; this.pieceN = n; this.pos = 0; this.t0 = kind === END ? now : Math.max(now, beat - this.warp[b]); this.done = false;
    if (quiet) { this.fresh = true; this.level = 1; this.fallA = 0; } else this.hand = true;
    if (kind === END) { this.sounding = false; return; }
    this.syl = kind === JOIN ? line.next : syl; this.vel = vel; this.beatT = beat; this.onT = beat; this.sounding = true; this.fallA = 0; this.vibA = 0;
    const deep = Math.max(0, this.c.scoop - 0.2) * (2 + 1.6 * this.rnd()); this.scoopA = kind === START ? -deep : 0; this.scoopB = kind === START ? 0 : 0.6 * deep;
    const list = this.m.holds[SINGERS[this.singer].hold]; this.take = this.rnd() * list.length | 0; this.takeAt = this.rnd() * Math.max(0, list[this.take].length / 11 - 220) | 0;
  }

  /** The mouth at time t: → this.now (tone and hiss as the network counts them, sounding). */
  look(t) {
    const p = this.piece, W = this.m.W, n = this.pieceN, x = t - this.t0; let f = this.pos; while (f < n - 1 && this.warp[f + 1] <= x) f++; this.pos = f;
    const g = Math.min(n - 1, f + 1), d = this.warp[g] - this.warp[f], u = g === f || x < 0 || !(d > 0) ? 0 : Math.min(1, (x - this.warp[f]) / d), a = f * W, b = g * W, { H } = p, h = this.Hin; for (let j = 0; j < W; j++) h[j] = H[a + j] + (H[b + j] - H[a + j]) * u;
    if (f === n - 1 && p.stay && this.kind !== END) { const k = (x - this.warp[f]) / FRAME, len = p.stay.length / W, y = k % (2 * len - 2), z = y > len - 1 ? 2 * len - 2 - y : y, i = Math.min(len - 2, z | 0), v = z - i, w = Math.min(1, k / 16), q = i * W, r = p.stay; for (let j = 0; j < W; j++) h[j] += w * (r[q + j] + (r[q + W + j] - r[q + j]) * v); }
    this.kindNow = p.kind[f]; this.kindNext = p.next[f]; this.kindAge = p.since[f] + (f === n - 1 ? Math.max(0, (x - this.warp[f]) / FRAME) : 0);
    const lf = CLAMP(Math.log2(this.f0 / 220), -1.6, 2), q = this.Q; q[0] = 1; q[1] = lf; q[2] = lf * lf - 0.5; q[3] = this.eff; const { ex } = this.m.k; ex.mouthout(this.p.h, this.m.last[p.said ? 1 : 0], this.p.q, this.p.mo, W, 8 * K + 1);
    const o = this.now, mo = this.Mo; for (let j = 0; j <= 2 * K; j++) o[j] = mo[j]; o[2 * K] = CLAMP((o[2 * K] + 1) / 2, 0, 1);
    // a tone that is held: what the singer's own long tones did, from the same moment on in loudness, colour, breath and pitch
    // (another VOICE may be chosen in the middle of a note, and not every singer has as many long tones)
    const age = t - this.beatT - 0.3, w0 = this.sounding ? CLAMP(age / 0.25, 0, 1) : 0, w = w0 * w0 * (3 - 2 * w0), takes = this.m.holds[SINGERS[this.singer].hold], take = takes[this.take % takes.length], len = take.length / 11; this.hold = w;
    if (w > 0) {
      const y = (this.takeAt + Math.max(0, age) * 100) % (2 * len - 2), z = y > len - 1 ? 2 * len - 2 - y : y, i = Math.min(len - 2, z | 0), v = z - i, r = this.held; for (let c = 0; c < 11; c++) r[c] = (take[i * 11 + c] + (take[(i + 1) * 11 + c] - take[i * 11 + c]) * v) * HOLDS.scale[c];
      const s = this.m.shapes, deep = w * (0.4 + 1.5 * this.c.drift); for (let j = 0; j < K; j++) { let e = 0.6 * r[1]; for (let c = 0; c < 8; c++) e += 0.5 * s[j * 8 + c] * r[2 + c]; o[j] += deep * e; o[K + j] += deep * 0.7 * (0.6 * r[1] + r[10]); }
    } else this.held[0] = 0;
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + this.blendS * FRAME); const y = this.blend; for (let j = 0; j <= 2 * K; j++) o[j] = this.from[j] + (o[j] - this.from[j]) * y; }
    this.last.set(o); if (f >= n - 1 && this.kind === END) this.done = true;
  }

  /** The next value of the pitch: the written note, and what a throat makes of it. */
  sing(note, bend) {
    const { m, c } = this, { PE, PS, singers } = TUNE, x = this.Tx, who = singers.indexOf(SINGERS[this.singer].tune), dt = FRAME;
    if (this.fresh) { this.goal = note; this.step = 0; this.since = 0; this.res = this.mid = this.slow = this.slip = this.own = 0; this.fresh = this.hand = false; this.tick = 0; this.arc = -0.5; m.k.f32(this.p.th, LAYERS).fill(0); }
    else if (Math.abs(note - this.goal) > 0.01) { // a new note moves the goal, never the voice: how it gets there the net knows. PORT over its middle takes a part of the way slowly
      const far = this.goal - note, part = Math.max(0, c.port - 0.4) / 0.6; this.step = CLAMP(-far * (1 - part), -12, 12); this.goal = note; this.since = 0; this.res += far * (1 - part); this.own += far * (1 - part); this.mid = this.res; this.slow += far * part;
    }
    this.slow *= Math.exp(-dt / (0.03 + 0.16 * Math.max(0, c.port - 0.4)));
    const k = this.since; let o = 0; x[o++] = this.res; x[o++] = this.arc; for (let e = 0; e < PE; e++) x[o++] = m.e1[this.kindNow * PE + e]; for (let e = 0; e < PE; e++) x[o++] = m.e2[this.kindNext * PE + e]; for (let e = 0; e < PS; e++) x[o++] = m.sp[who * PS + e];
    x[o++] = this.step / 6 * Math.exp(-k / 0.12); x[o++] = Math.exp(-k / 0.03); x[o++] = Math.exp(-k / 0.1); x[o++] = Math.exp(-k / 0.4); x[o++] = Math.min(k, 3) / 3; x[o++] = (this.goal - 60) / 12; x[o++] = this.now[2 * K]; x[o++] = Math.exp(-this.kindAge / 6); x[o++] = Math.abs(this.step) / 6 * Math.exp(-k / 0.2); this.sung = this.kindNow ? Math.min(10, this.sung + dt) : 0; x[o++] = Math.exp(-this.sung / 0.5); x[o++] = Math.exp(-this.sung / 2.5);
    m.k.ex.tune(this.p.tx, m.ntune, m.tune, this.p.th, this.tick, this.p.to); this.tick = (this.tick + 1) % 80; this.since += dt;
    const free = 0.35 + 1.6 * c.drift; this.res = CLAMP(this.res + this.To[0] + CLAMP(Math.exp(this.To[1]) * free * this.leap(), -0.5, 0.5), -9, 9); this.arc = CLAMP(this.arc + this.To[2] + Math.exp(this.To[3]) * free * this.leap(), -2.5, 1.5);
    // a held tone: its own movement, more of it with VIB; over the middle a regular vibrato on top
    const wide = c.vib < 0.35 ? 0.1 + 0.9 * c.vib / 0.35 : 1 + 0.6 * (c.vib - 0.35), w = this.hold ?? 0, own = this.held[0] * wide;
    // how exact: on the way to a note everything; on the note the small quick movements stay, being off by more than that is what DRIFT lets through
    const near = Math.exp(-k / 0.075), slow = 0.06 + 0.9 * c.drift, quick = Math.min(1.3, 0.06 + 2.6 * c.drift); this.mid += (this.res - this.mid) * dt / CLAMP(0.3 * k, dt, 0.045);
    let r = (this.mid * (slow + (1 - slow) * near) + (this.res - this.mid) * (quick + (1 - quick) * near)) * (1 - w) + own * 1.2 * Math.min(1, quick) * w;
    const wait = 0.05 + 0.9 * c.vibdelay, want = this.sounding && this.now_ - this.onT > wait ? 1 : 0; this.vibA += (want - this.vibA) * dt * 5; this.d += (this.gauss() - this.d) * dt * 4; this.vibP += dt * (4 + 3 * c.vibrate) * (1 + 0.5 * this.d); if (this.vibP > 1) this.vibP -= 1;
    r += Math.sin(2 * Math.PI * this.vibP) * this.vibA * Math.max(0, c.vib - 0.42) * 1.25; if (this.now_ > this.beatT) this.scoopA *= Math.exp(-dt / 0.08); if (!this.sounding) this.fallA -= c.fall * dt * 22;
    // SCOOP out of silence begins below; inside a phrase the voice dips on its way to the new note
    const dip = Math.max(0, this.now_ - this.beatT + 0.035) / 0.06; r += this.scoopA + this.fallA - this.scoopB * dip * Math.exp(1 - dip);
    // what one syllable did with the pitch (its long tone, vibrato, dip) goes over into the next, it does not stop
    if (this.hand) { this.slip = this.own - r; this.hand = false; } r += this.slip; this.own = r; this.slip *= Math.exp(-dt / 0.05); r += this.slow + c.rough * 0.5 * (this.rnd() - 0.5);
    this.fa = this.f0; this.f0 = CLAMP(440 * 2 ** ((this.goal + r + bend / 100 - 69) / 12), 45, 1500); if (this.count === 0) this.fa = this.f0;
  }

  /** One frame: what will be heard from `now` on for 5 ms. */
  frame(now, note, bend, gain) {
    const { m, c, p } = this, { ex } = m.k, n = this.count, s = SINGERS[this.singer]; this.view(); this.now_ = now;
    if (this.done) { this.level *= 0.6; if (this.level < 5e-3) { this.piece = null; this.level = 0; } }
    this.gain += (gain - this.gain) * 0.3; const loud = Math.min(1.3, 0.5 + 0.5 * this.vel) * this.gain, want = CLAMP(2.4 * (c.power - 0.6) + 2.6 * (loud - 0.9), -2.4, 0.9); this.push = this.fresh ? want : this.push + (want - this.push) * 0.15; const h = this.hold ?? 0;
    // who reads keeps the voice up; a tone that is held keeps the loudness it had
    if (!h) this.keep = this.arc; else this.arc += (this.keep - this.arc) * h * FRAME / 0.4;
    const goal = CLAMP(this.push + (this.piece?.said ? 0.4 * this.arc + 0.2 : this.arc), -2.5, 1.2); this.eff += (goal - this.eff) * (this.fresh ? 1 : 0.12);
    if (this.piece) this.look(now + AHEAD); this.sing(note, bend);
    // knobs that bend the sound itself, on top of what people did
    const e = (n & 7) * 2 * K, E = this.Ering, x = this.X, a = this.now, size = (c.size - 0.5) * 14, V = a[2 * K], press = c.tension - 0.42, air = c.breath - 0.25, lift = s.gain;
    for (let j = 0; j < K; j++) {
      let y = j - size; y = y < 0 ? 0 : y > K - 1.001 ? K - 1.001 : y; const i = y | 0, u = y - i, tone = (a[i] + (a[i + 1] - a[i]) * u) * m.es[j] + m.em[j], hiss = (a[K + i] + (a[K + i + 1] - a[K + i]) * u) * m.ns[j] + m.nm[j], tilt = (c.bright - 0.5) * 0.7 * OCT[j];
      E[e + j] = tone + s.tone[j] + tilt + press * (0.8 * OCT[j] - 1.1 * LOW[j]) - Math.max(0, air) * 0.45 * (OCT[j] + 0.6) - c.register * (0.5 * OCT[j] - 0.4 * LOW[j]) - Math.max(0, (c.breath - 0.72) / 0.28) * 1.1;
      E[e + K + j] = hiss + s.tone[j] + V * SPILL[j] + ROOM[j] + tilt * (0.4 + 0.6 * (1 - V)) + V * ((air > 0 ? 4.2 : 2.6) * air - 0.8 * press + 0.5 * c.rough);
      x[j] = CLAMP((E[e + j] - m.em[j]) / m.es[j], -5, 5) * V; x[K + j] = CLAMP((E[e + K + j] - m.nm[j]) / m.ns[j], -5, 5);
    }
    // some vowels are much louder than others at the same effort, and low tones softer: half of that is evened out, what the effort does is not touched
    if (V > 0.6 && this.kindNow > 8) { let p2 = 0; for (let j = 8; j < 58; j++) p2 += WIDTH[j] * Math.exp(2 * (a[j] * m.es[j] + m.em[j])); this.loud = 0.5 * Math.log(p2 / 200 + 1e-9) - this.eff; this.flat += (CLAMP(0.5 * (s.even - this.loud), -0.8, 0.8) - this.flat) * (this.flatNew ? 1 : 0.08); this.flatNew = false; }
    const lf = Math.log2(this.f0 / 220); x[2 * K] = V; x[2 * K + 1] = lf; x[2 * K + 2] = lf * lf; x[2 * K + 3] = Math.sin(3 * lf); x[2 * K + 4] = Math.cos(3 * lf); for (let j = 0; j < VZ; j++) x[NVX + j] = this.gauss() * TONE.lively; this.Vs ??= new Float32Array(8); this.Vs[n & 7] = V;
    // the network answers for two frames ago; the hiss needs that at once, because its windows reach back, the tone two frames later
    ex.net(p.net, p.x, p.o + 4 * OUT * (n & 3)); const hi = (n + 6) & 7, amp = lift * this.level * (this.piece?.air ? 0.9 + 1.4 * this.vel : Math.exp(this.flat)); // (a breath is as loud as it is asked for: people's lie 24 to 30 dB under their vowels)
    ex.hiss(p.e + 4 * (hi * 2 * K + K), p.o + 4 * (OUT * (n & 3) + 2 * K), amp, p.seed, p.ring, MASK, (this.at + 3 * m.hop - m.nf / 2) & MASK, m.bins);
    const to = (n + 4) & 7, on = (n + 2) & 3; this.flip ^= 1; ex.period(p.e + 4 * to * 2 * K, p.o + 4 * OUT * on, this.f0, amp * this.Vs[to], p.tab + 4 * (LT + 4) * this.flip);
    const md = this.Md; md[0] = md[2]; md[1] = md[3]; md[2] = CLAMP(this.Oring[OUT * on + 3 * K], -3, 3) * this.Vs[to]; md[3] = CLAMP(this.Oring[OUT * on + 3 * K + 1], -3, 3) * this.Vs[to]; this.count++; this.left = m.hop;
  }

  /** note: the tone to reach (semitones), bend: what is added at once (cents), gain: loudness of the syllable. Fills out. */
  process(out, len, now, note, bend = 0, gain = 1) {
    const { m, p } = this, { ex } = m.k; if (this.idle && this.tail <= 0) { out.fill(0, 0, len); return; }
    this.view(); // another voice may have been made since the last block, and the memory has grown: the old views read nothing any more
    for (let o = 0; o < len;) {
      if (!this.left) this.frame(now + o / this.sr, note, bend, gain); const n = Math.min(this.left, len - o), u = 1 - this.left / m.hop, v = u + n / m.hop, r = this.Ring, y = this.Out, a = p.tab + 4 * (LT + 4) * (this.flip ^ 1), b = p.tab + 4 * (LT + 4) * this.flip, f = (this.fa + (this.f0 - this.fa) * u) / this.sr, g = (this.fa + (this.f0 - this.fa) * v) / this.sr;
      for (let i = 0; i < n; i++) y[i] = 0; const c = this.Md, d0 = c[0], d1 = c[1], d2 = c[2], d3 = c[3]; c[0] = d0 + (d2 - d0) * u; c[1] = d1 + (d3 - d1) * u; const e2 = d0 + (d2 - d0) * v, e3 = d1 + (d3 - d1) * v; c[2] = e2; c[3] = e3;
      ex.play(a, b, p.ph, f, g, u, v, p.md, p.ring, MASK, this.at, p.out, n, m.wave); c[0] = d0; c[1] = d1; c[2] = d2; c[3] = d3;
      for (let i = 0; i < n; i++) { out[o + i] = y[i]; r[(this.at + i) & MASK] = 0; } this.at = (this.at + n) & MASK; this.left -= n; o += n;
    }
    this.tail = this.idle ? (this.tail ?? 0) - len : m.nf;
  }
}
