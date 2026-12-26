// The singer: one voice, made sample by sample. The vocal folds close (f0), every closing is answered by the mouth
// (tract.js), breath and hiss are grains through the same mouth. What the mouth does are pieces (pieces.js); perform.js
// says when a piece begins and when its vowel has to be there. Everything here is allocated once: it runs in the audio
// thread and, the same to the last bit, in tests and exports.
import { BANDS, GRID, Tract, bandOf } from './tract.js';
import { Motion } from './motion.js';
import { HISS_BANDS } from './mouth.js';

const MAXF = 2048, RING = 8192, MASK = RING - 1, TICK = 64, SLOW = 4;
const HISS_AT = [0, 1000, 2000, 4000, 7000, 11025];   // bands in which a sound can hiss (pieces.js)
// How far the air that always escapes between the folds lies under the tone (dB), as in 65 held vowels of trained singers
// recorded in a studio: next to nothing at the bottom, as loud as the tone only at the very top.
const CLEAR = [[0, 40], [500, 37], [1000, 32], [2000, 27], [3000, 23], [4000, 19], [6000, 13], [8000, 9], [11025, 5]];
const exp2 = (x) => Math.exp(2 * x);
const under = (f) => { let i = 1; while (i < CLEAR.length - 1 && CLEAR[i][0] < f) i++; const [a, x] = CLEAR[i - 1], [b, y] = CLEAR[i]; return x + (y - x) * Math.min(1, (f - a) / (b - a)); };
const EVEN = -1.8;                // loudness (log) a vowel is drawn towards
export const START = 1, JOIN = 2, END = 3, AGAIN = 4, TIED = 5;
/** What can be turned while it sounds, 0 to 1 (centre or rest value). perform.js and the voice's knobs feed these. */
export const CONTROLS = { tension: 0.42, breath: 0.25, power: 0.6, rough: 0, bright: 0.5, size: 0.5, register: 0, vib: 0.35, vibrate: 0.5, vibdelay: 0.35, drift: 0.4, scoop: 0.2, fall: 0, port: 0.35 };
export const CONTROL_KEYS = Object.keys(CONTROLS);

export class Voice {
  constructor(sr, { seed = 1 } = {}) {
    this.sr = sr; this.tract = new Tract(sr); this.seed = seed >>> 0 || 1; this.ring = new Float64Array(RING); this.at = 0;
    this.h = new Float64Array(this.tract.len); this.hn = new Float64Array(this.tract.nlen);
    const B = () => new Float64Array(BANDS);
    this.shape = B(); this.last = B(); this.from = B(); this.vs = B(); this.ns = B(); this.hush = B(); this.air = new Float64Array(HISS_BANDS); this.warp = new Float64Array(MAXF);
    const mid = (i) => (HISS_AT[i] + HISS_AT[i + 1]) / 2;
    this.hiss = Float64Array.from(GRID, (f) => { if (f <= mid(0)) return 0; for (let i = 1; i < HISS_BANDS; i++) if (f < mid(i)) return i - 1 + (f - mid(i - 1)) / (mid(i) - mid(i - 1)); return HISS_BANDS - 1; });
    this.oct = Float64Array.from(GRID, (f) => Math.log2((f + 200) / 700)); this.leak = Float64Array.from(GRID, (f) => 10 ** (-under(f) / 10));
    this.even = EVEN;
    this.phonation = new Motion(this.seed);
    this.singing = false;
    this.link = 0;
    this.murmur = 0;
    this.nasalWeight = Float64Array.from(GRID, f => Math.min(1, Math.max(0, (850 - f) / 440)));
    this.outFrame = 0; this.bodyFrame = 0;
    this.outgoing = null; this.vowel = null; this.motion = 0; this.bendCue = 0;
    this.sustain = null; this.sustainStart = 0; this.pressure = 0;
    this.c = { ...CONTROLS }; this.lines = [];
    this.piece = null; this.kind = 0; this.syl = -1; this.pos = 0; this.pieceN = 0; this.t0 = 0; this.blend = 1; this.blendS = 1; this.last.fill(-14);
    this.held = false; this.done = true; this.level = 0; this.st = 60; this.stV = 0; this.goal = 60; this.vel = 0.8; this.gain = 1; this.gainTo = 1;
    this.onT = -9; this.vibP = 0; this.vibA = 0; this.scoopA = 0; this.fallA = 0; this.d1 = this.d2 = this.d3 = 0; this.next = 0; this.nextN = 0; this.voiced = 0; this.sub = 0; this.closed = 0; this.turning = false; this.f0 = 200; this.rd = 1.1; this.hAt = -1e9; this.ticks = 0; this.f1 = 600;
  }
  rnd() { let s = this.seed; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; this.seed = s >>> 0; return this.seed / 4294967296; }
  /** New words: a list of { start, end, join, again } per syllable. What sounds goes on until the next command. */
  words(lines) { this.lines = lines; }
  get idle() { return !this.piece; }

  /**
   * One command. kind START/JOIN/AGAIN: this syllable, its vowel heard at `beat` (s); JOIN comes from the syllable before;
   * TIED: the same vowel goes on, a new tone; END: the syllable closes, `room` (0 to 1) of its natural length.
   */
  command(kind, syl, now, beat, vel, room = 1) {
    if (kind === TIED) {
      // A held vowel continues through a tie, including its vibrato envelope.
      if (!this.singing) this.onT = Math.max(this.onT, beat - this.c.vibdelay * 0.5);
      this.vel = vel;
      return;
    }
    const line = this.lines[syl]; if (!line) return;
    const p = kind === START ? line.start : kind === JOIN ? line.join ?? line.start : kind === AGAIN ? line.again : line.end; if (!p) return;
    const quiet = this.level < 0.01 || !this.piece, n = Math.min(p.n, MAXF), b = p.beat >= 0 ? p.beat : n - 1; let pre = 0, wp = 0, post = 0;
    for (let f = 0; f < n; f++) if (f < b) { pre += p.D[f]; wp += p.D[f] * p.W[f]; } else post += p.D[f];
    const have = beat - now, k = kind === END || pre <= 0 ? 1 : Math.max(0.3, Math.min(1, have / pre)), cut = (1 - k) * pre; let t = 0;
    // squeezed: what stretches easily gives way first
    for (let f = 0; f < n; f++) { this.warp[f] = t; t += f < b && k < 1 ? Math.max(0.2 * p.D[f], p.D[f] - cut * p.D[f] * p.W[f] / wp) : p.D[f] * (f >= b || kind === END ? room : 1); }
    // Crossfade from the last *moving* shape when articulation resumes.
    if (quiet) {
      this.link = this.murmur = this.bendCue = 0;
      this.tract.smooth.fill(1);
      this.tract.turns.fill(0);
      this.tract.balancing = false;
    }
    this.outFrame = this.bodyFrame;
    this.outgoing = kind === START ? null : line;
    this.vowel = kind === END ? null : this.lines[kind === JOIN ? line.next : syl];
    this.sustain = this.vowel?.sustain ?? null;
    this.sustainStart = beat;
    this.singing = !!(this.vowel?.model || this.outgoing?.model);
    if (this.vowel?.model) {
      const { style, expression } = this.vowel.model;
      this.phonation.start((syl * 13 + (this.seed & 7)) % 24, style, expression);
    }
    this.from.set(this.last); this.blend = quiet ? 1 : 0; this.blendS = 1 / Math.max(0.01, Math.min(0.03, 0.3 * (kind === END ? 0.08 : have)));
    this.piece = p; this.kind = kind; this.pieceN = n; this.pos = 0; this.t0 = kind === END ? now : Math.max(now, beat - this.warp[b]); this.done = false;
    if (kind === END) { this.held = false; return; }
    this.held = true; this.vel = vel; this.syl = kind === JOIN ? line.next : syl; this.onT = beat; this.vibA *= 0.3; this.fallA = 0; this.fresh = quiet; this.beatT = beat; this.scooped = false;
  }

  look(now) { // the shape of the mouth at this moment → shape, air, voiced
    const p = this.piece, { shape, air } = this, x = now - this.t0;
    while (this.pos < this.pieceN - 1 && this.warp[this.pos + 1] <= x) this.pos++;
    const f = this.pos, g = Math.min(this.pieceN - 1, f + 1), u = g > f ? Math.min(1, Math.max(0, (x - this.warp[f]) / (this.warp[g] - this.warp[f]))) : 0, a = f * BANDS, b = g * BANDS;
    for (let j = 0; j < BANDS; j++) shape[j] = p.S[a + j] + (p.S[b + j] - p.S[a + j]) * u;
    for (let j = 0, c = f * HISS_BANDS, d = g * HISS_BANDS; j < HISS_BANDS; j++) air[j] = p.A[c + j] + (p.A[d + j] - p.A[c + j]) * u;
    this.voiced = p.V[f] + (p.V[g] - p.V[f]) * u; this.turning = Math.abs(p.V[g] - p.V[f]) > 0.1; // (from hiss to tone: what still hisses is the s, not the vowel)
    if (this.turning) for (let j = 0, o = p.V[f] < p.V[g] ? a : b; j < BANDS; j++) this.hush[j] = p.S[o + j]; const w1 = p.f1 ? p.f1[0] + (p.f1[1] - p.f1[0]) * f / this.pieceN : 620; this.f1 += (w1 - this.f1) * 0.1;
    // an open vowel is much louder than a closed one, one singer's than another's: most of that is taken back
    if (p.loud) { const u = Math.min(1, Math.max(0, f / this.pieceN * 2 - 0.5)); this.even += (p.loud[0] + (p.loud[1] - p.loud[0]) * u - this.even) * (this.fresh ? 1 : 0.1); }
    // After the vowel arrives, continue the singer's measured dynamics and
    // change of resonance. Tied notes keep the motion of the same vowel.
    this.motion = 0;
    if (this.sustain) {
      const age = Math.max(0, now - this.sustainStart);
      const rise = Math.min(1, Math.max(0, (x - this.warp[f]) / 0.062));
      const depth = rise * rise * (3 - 2 * rise) * (0.32 + this.c.drift);
      const last = this.sustain.length / BANDS - 1;
      const pos = this.phonation.position, row = Math.min(last - 1, pos | 0);
      const part = pos - row, mix = part * part * (3 - 2 * part);
      this.bodyFrame = pos;
      if (f === this.pieceN - 1 && this.voiced > 0.8) {
        const pitch = this.vowel?.model?.pitch;
        if (pitch) {
          const t = pos * 4, k = Math.min(t | 0, pitch.length - 2);
          this.motion = 0.33 * rise * (pitch[k] + (pitch[k + 1] - pitch[k]) * (t - k));
        }
        // The slight swell and relaxation follow the syllable, not each pitch change.
        const support = 0.17 * Math.exp(-(((age - 0.19) / 0.16) ** 2)) - 0.1 * Math.min(1, age / 0.55);
        for (let j = 0, i = row * BANDS; j < BANDS; j++, i++) {
          const y = this.sustain[i] + (this.sustain[i + BANDS] - this.sustain[i]) * mix;
          shape[j] += depth * (0.25 * y + support * (1 + 0.23 * this.oct[j]));
        }
      }
    }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + this.blendS * TICK / this.sr); const w = this.blend; for (let j = 0; j < BANDS; j++) shape[j] = this.from[j] + (shape[j] - this.from[j]) * w; }
    this.last.set(shape); if (f >= this.pieceN - 1 && this.kind === END) this.done = true;
  }

  /** note: the tone to reach (semitones), bend: what is added at once (cents), gain: loudness of the syllable. */
  tick(now, note, bend, gain) {
    const dt = TICK / this.sr, { c, phonation } = this;
    if (this.singing) phonation.advance(dt, c.vibrate);
    this.look(now);
    if (this.done) { this.level *= 0.88; if (this.level < 5e-4) { this.piece = null; this.level = 0; return; } } else this.level += (1 - this.level) * 0.4;
    // the tone: a spring towards the goal, and what a throat adds
    if (this.fresh) { this.st = note; this.stV = 0; this.fresh = false; }
    if (!this.scooped && now >= this.beatT - 0.03) {
      this.scooped = true;
      const move = Math.abs(note - this.st);
      this.scoopA = -c.scoop * (1.6 + 1.6 * this.rnd()) * (move > 0.5 ? 0.6 : 1);
      // A joined vowel already has a portamento into it. Avoid restarting
      // the same deep upward slide at each syllable. Keep full SCOOP intact.
      if (this.singing && this.kind !== START) this.scoopA *= 0.2 + 0.8 * c.scoop ** 3;
    }
    const w = 1.9 / (0.008 + 0.16 * c.port * c.port + 0.03 * c.port); this.stV += (w * w * (note - this.st) - 1.75 * w * this.stV) * dt; this.st += this.stV * dt;
    if (now > this.beatT + 0.01) this.scoopA *= Math.exp(-dt / 0.08);
    const since = now - this.onT, start = 0.05 + 0.9 * c.vibdelay, want = this.held && since > start ? Math.min(1, (since - start) / 0.45) : 0; this.vibA += (want - this.vibA) * dt * 8;
    this.vibP += dt * (4 + 3 * c.vibrate) * (1 + 0.05 * this.d2 + (this.singing ? 0.14 * phonation.level : 0));
    if (this.vibP > 1) this.vibP -= 1;
    const wave = Math.sin(2 * Math.PI * this.vibP);
    // Only the top of VIB calls for a wide, regular oscillation. At neutral
    // settings the learned residual supplies most of the inflection.
    // Give more space to singers with broad natural inflection on holds.
    // Increase the learned component only. Reserve the top of VIB for the
    // player's own depth. Never amplify the steady sinusoid by singer.
    const scope = phonation.expression + 1.8 * Math.max(0, phonation.expression - 1) * (1 - c.vib ** 2);
    const vib = this.vibA * c.vib * (this.singing
      ? 0.52 * scope * phonation.pitch * (1 - 0.65 * c.vib ** 5) + (0.03 + 0.97 * c.vib ** 4) * wave : wave);
    // A natural pitch change can coincide with a level change in either
    // direction. Use the singer's sign and strength, never the VIB sinusoid.
    const registers = this.vowel?.model?.registers;
    if (registers) {
      const i = this.f0 > registers[1].hz ? 1 : 0;
      const a = registers[i], b = registers[i+1];
      const u = Math.max(0, Math.min(1, (this.f0 - a.hz) / (b.hz - a.hz)));
      this.link += dt * 30 * ((1-u) * a.coupling + u * b.coupling - this.link);
    }
    const drive = this.link * phonation.pitch + Math.sqrt(1 - this.link ** 2) * phonation.level;
    const pressure = this.pressure = this.singing ? (0.10 + 1.10 * c.drift) * phonation.expression * drive : vib;
    this.d1 += (this.rnd() * 2 - 1 - this.d1) * dt * 2.2; this.d2 += (this.rnd() * 2 - 1 - this.d2) * dt * 7; this.d3 += (this.rnd() * 2 - 1 - this.d3) * dt * 40;
    if (!this.held) this.fallA -= c.fall * dt * 22;
    let open = -14; for (let j = 2; j < 16; j++) if (this.last[j] > open) open = this.last[j];
    const dip = 0.45 * (1 - Math.min(1, Math.max(0, (open + 4.8) / 1.6)));                                  // the tone sinks a little behind a closed mouth
    // Subtle measured inflection before vibrato opens, joined through releases.
    this.bendCue += (this.motion - this.bendCue) * dt * 55;
    const drift = this.singing ? phonation.drift * phonation.expression * 0.52 : 0;
    const st = this.st + c.drift * this.bendCue * (1 - 0.75 * this.vibA) + bend / 100 + this.scoopA + this.fallA + vib * 1.1 + c.drift * (this.d1 * 2.4 + this.d2 + drift) - dip; this.f0 = Math.min(1500, Math.max(45, 440 * 2 ** ((st - 69) / 12)));
    this.gain += (gain - this.gain) * 0.12;
    // the source: pressed or loose, loud or soft
    const loud = Math.min(1.2, 0.5 + 0.5 * this.vel) * this.gain, press = (c.power - 0.6) + (loud - 0.9) * 0.8, breath = c.breath, reg = c.register;
    this.rd = Math.max(0.35, Math.min(2.45, 1.15 - (c.tension - 0.42) * 1.5 + (breath - 0.25) * 0.8 - press * 0.6 + reg * 0.9 + 0.04 * this.d2 + 0.08 * pressure));
    const upper = Math.min(1, Math.max(0, this.f0 / 150 - 1)); // (a high voice gets louder by other means than a low one)
    const v = this.voiced, amp = this.level * loud * (0.64 + 0.6 * c.power) * (1 + 0.10 * pressure + 0.10 * c.drift * this.d2), la = Math.log(amp + 1e-6) + 0.7 * (EVEN - this.even) + Math.max(0, c.tension - 0.42) * (2 * upper - 0.9) - 0.5 * Math.max(0, c.bright - 0.5) * (1 - upper) + 0.3 * upper * (c.power - 0.6) - 0.1 * reg, sh = this.shape, { vs, ns, oct } = this;
    // A sung nasal already has a strong low resonance in the learned mouth.
    // Ease just its voiced low end, retaining the zero and the consonant noise.
    const phone = this.piece.ids?.[this.piece.who[this.pos]];
    const nasal = (this.vowel?.model || this.outgoing?.model) && (phone === 'M' || phone === 'N' || phone === 'NG');
    this.murmur += ((nasal ? 0.52 : 0) - this.murmur) * dt * 85;
    const tilt = (c.bright - 0.5) * 0.75 + press * 0.55 - reg * 0.35, shift = (c.size - 0.5) * 9;
    // the air between the folds: more with BREATH, less when they are pressed together or driven hard, more on low tones
    // With soft closure, the LF pulse loses upper partials, but the original air path
    // kept full bandwidth. Compensate that imbalance before splitting the energy.
    // Taper the correction out for deliberate whispering. Do not attenuate unvoiced phones.
    const soft = Math.max(0, Math.min(1, (this.rd - 1.05) * 2.8));
    const clear = (0.32 + 0.83 * soft) * Math.min(1, (1 - breath) / 0.32);
    const leak = 10 ** (-clear + 2.6 * (breath - 0.25) - 1.0 * (c.tension - 0.42) - 0.7 * press + 0.7 * c.rough + Math.max(-0.5, Math.min(0.6, 0.6 * Math.log2(220 / this.f0)))), whisper = 0.9 * Math.max(0, (breath - 0.72) / 0.28);
    // a tone above the first resonance takes it along, or the voice would lose its body
    const at1 = bandOf(this.f1), up = v > 0.5 && this.f0 > this.f1 * 0.92 ? Math.min(9, bandOf(this.f0 * 1.06) - at1) : 0;
    for (let j = 0; j < BANDS; j++) {
      let x = j - shift; if (up > 0 && j < at1 + up + 12) x -= up * (j <= at1 + up ? 1 : 1 - (j - at1 - up) / 12); x = x < 0 ? 0 : x > BANDS - 1.001 ? BANDS - 1.001 : x;
      const i = x | 0, u = x - i, s = sh[i] + (sh[i + 1] - sh[i]) * u, q = this.hiss[j], qi = q | 0, share = this.air[qi] + (this.air[Math.min(HISS_BANDS - 1, qi + 1)] - this.air[qi]) * (q - qi);
      const n = this.leak[j] * leak, air = n / (1 + n);
      // A voiced fricative has its own source. A cleaner glottis must not turn a Z into a vowel.
      const hs = (air + share * (1 - air)) * v + 1 - v;
      vs[j] = s + 0.5 * Math.log(Math.max(1e-4, 1 - hs)) + la + tilt * oct[j] - whisper - this.murmur * this.nasalWeight[j];
      ns[j] = (this.turning ? 0.5 * Math.log(exp2(s) * (hs - 1 + v) + exp2(this.hush[i] + (this.hush[i + 1] - this.hush[i]) * u) * (1 - v) + 1e-14) : s + 0.5 * Math.log(hs + 1e-7)) + la + 0.4 * tilt * oct[j] * v;
    }
  }

  /** Adds n samples (a multiple of 64) to out from time t0 (s). note in semitones (60 = C-4), bend in cents, gain 1 = as it is. */
  process(out, n, t0, note, bend = 0, gain = 1) {
    const { ring, sr, tract, h, hn } = this, nlen = tract.nlen, dens = sr / 4600, gN = Math.sqrt(dens * sr / 22050), pre0 = 0.42 * tract.N;
    for (let o = 0; o < n; o += TICK) {
      if (this.piece) this.tick(t0 + o / sr, note, bend, gain);
      if (this.piece) {
        const per = sr / this.f0, rough = this.c.rough;
        while (this.next < TICK) {
          if (this.voiced > 0.02) {
            const jit = (this.rnd() - 0.5) * (0.0024 + 0.05 * rough * (0.25 + 0.75 * rough)), shim = 1 + (this.rnd() - 0.5) * (0.022 + 0.5 * rough * (0.45 + 0.55 * rough)), at = this.at + this.next, i0 = Math.floor(at), pre = Math.min(pre0, 0.8 * per + 40); this.sub ^= 1;
            // the pulse is made for its exact place between two samples; how the mouth stands is worked out 200 times a second, as it is given
            const moved = at - this.hAt > 0.0048 * sr || this.voiced < 0.99; if (moved) this.hAt = at;
            // A join or release begins on the previous vowel. Keep its model
            // until the mouth actually moves to the intervening consonants.
            const phone = this.piece.who?.[this.pos];
            const line = phone === 0 ? this.outgoing : phone === this.piece.ids?.length - 1 ? this.vowel : null;
            tract.frame = phone === 0 ? this.outFrame : this.bodyFrame;
            // Restore effort and breath tilt that a match to a neutral
            // reference would otherwise undo.
            // Let the extra harmonic exchange in gradually on long holds.
            // Short syllables already have plenty of articulation.
            const age = Math.max(0, Math.min(1, (t0 + o/sr - this.sustainStart - 0.45) / 0.36));
            tract.hold = age * age * (3 - 2 * age);
            // Stronger closure adds upper partials with breath pressure. Keep
            // this independent of the pitch oscillator and bounded at 1.6 dB.
            tract.expressionTilt = 1.15 * (this.c.power - 0.6) - 0.8 * Math.max(0, this.c.breath - 0.38)
              + Math.max(-0.18, Math.min(0.18, this.pressure * 0.26));
            tract.colour = Math.max(0, 1 - 2 * Math.max(0, this.c.breath - 0.38)
              - 1.5 * Math.abs(this.c.tension - 0.42) - Math.abs(this.c.bright - 0.5));
            const len = tract.voiced(this.vs, this.f0, this.rd, pre + at - i0, h, moved, this.voiced > 0.85 ? line : null);
            const a = Math.sqrt(per * sr / 22050) * shim * Math.min(1, this.voiced * 1.4) * (1 - (this.sub ? 0.4 * rough * (0.3 + 0.7 * rough) : 0));
            for (let i = 0; i < len; i++) ring[(i0 + i) & MASK] += h[i] * a;
            this.closed = at + pre; this.next += per * (1 + jit);
          } else this.next += per;
        }
        this.next -= TICK;
        if (this.ticks++ % (this.voiced > 0.9 ? SLOW : 1) === 0 || this.voicedWas !== this.voiced > 0.9) tract.noise(this.ns, hn); this.voicedWas = this.voiced > 0.9;
        while (this.nextN < TICK) {
          const at = this.at + (this.nextN | 0); let g = this.rnd() < 0.5 ? -gN : gN;
          if (this.voiced > 0.3) { let ph = (at - this.closed) / per; ph -= Math.floor(ph); g *= 0.5 + 1.0 * Math.exp(-((ph - (ph > 0.55 ? 1 : 0) - 0.03) ** 2) / 0.05); } // breath comes in puffs, with the pulse
          for (let i = 0; i < nlen; i++) ring[(at + i) & MASK] += g * hn[i];
          this.nextN += dens * (0.5 + this.rnd());
        }
        this.nextN -= TICK;
      }
      for (let i = 0; i < TICK; i++) { const k = (this.at + i) & MASK; out[o + i] += ring[k]; ring[k] = 0; }
      this.at += TICK;
    }
  }
}
