// Granular synthesis on the audio thread. Three processors that share one kind of grain (Cloud):
//   gb-grain     the voice of a GRAIN instrument: a cloud over a sample, or over what a track has just played
//   gb-ear       listens to a track and keeps its last seconds, for the grain voices
//   gb-grainfx   the effects of the group GRAIN on a channel
// Sounds and ears live in this global scope, by key: a voice only names what it plays, so a chord of voices needs
// one copy, and no cable runs from a track to a voice (which could play into the same track). Chance is seeded:
// the same notes make the same grains, live and in a WAV.
/* global AudioWorkletProcessor, registerProcessor, currentFrame, sampleRate */

const SOUNDS = new Map(); // key -> { l, r, size, rate (its sample rate against ours) }
const EARS = new Map();   // track -> { l, r, size } a ring; frame f stands at f % size
const EAR_SECONDS = 9;

const HANN = Float32Array.from({ length: 1026 }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * Math.min(i, 1024)) / 1024));
/** Random numbers 0..1 of their own (mulberry32). */
class Dice {
  constructor(seed) { this.s = seed | 0; }
  next() { let t = (this.s = (this.s + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
}

/** Up to `max` grains over a stereo source. Each has a place, a step per frame, a window and a gain per side. */
class Cloud {
  constructor(max) {
    this.max = max;
    this.pos = new Float64Array(max); this.inc = new Float64Array(max);
    this.at = new Float64Array(max); this.len = new Float64Array(max); // frames gone, frames in all
    this.gl = new Float32Array(max); this.gr = new Float32Array(max);
    this.wait = new Int32Array(max); // frames of this block before it begins
    this.n = 0;
  }
  clear() { this.n = 0; }
  spawn(wait, pos, inc, len, gain, pan) {
    if (this.n >= this.max || len < 8) return false;
    const i = this.n++, a = (pan + 1) * Math.PI / 4;
    this.pos[i] = pos; this.inc[i] = inc; this.at[i] = 0; this.len[i] = len;
    this.gl[i] = gain * Math.cos(a) * Math.SQRT2; this.gr[i] = gain * Math.sin(a) * Math.SQRT2;
    this.wait[i] = wait;
    return true;
  }
  /** Adds N frames into l and r, read from src (it wraps round). */
  render(l, r, N, src) {
    const { l: sl, r: sr, size } = src;
    for (let i = 0; i < this.n; i++) {
      let pos = this.pos[i], at = this.at[i];
      const inc = this.inc[i], len = this.len[i], gl = this.gl[i], gr = this.gr[i], w = 1024 / len;
      let k = this.wait[i];
      this.wait[i] = 0;
      const end = Math.min(N, k + Math.ceil(len - at));
      pos %= size; if (pos < 0) pos += size;
      for (; k < end; k++) {
        const x = at * w, xi = x | 0, win = HANN[xi] + (HANN[xi + 1] - HANN[xi]) * (x - xi);
        const p = pos | 0, q = p + 1 === size ? 0 : p + 1, f = pos - p;
        l[k] += (sl[p] + (sl[q] - sl[p]) * f) * win * gl;
        r[k] += (sr[p] + (sr[q] - sr[p]) * f) * win * gr;
        pos += inc; if (pos >= size) pos -= size; else if (pos < 0) pos += size;
        at++;
      }
      this.pos[i] = pos; this.at[i] = at;
      if (at >= len) { // the last one takes its place
        const z = --this.n;
        if (z !== i) { for (const a of [this.pos, this.inc, this.at, this.len, this.gl, this.gr, this.wait]) a[i] = a[z]; i--; }
      }
    }
  }
}

class Ear extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const size = Math.round(EAR_SECONDS * sampleRate);
    this.track = o.processorOptions.track;
    this.ring = { l: new Float32Array(size), r: new Float32Array(size), size };
    EARS.set(this.track, this.ring);
    this.on = true;
    this.port.onmessage = () => { this.on = false; if (EARS.get(this.track) === this.ring) EARS.delete(this.track); };
  }
  process(inputs) {
    const a = inputs[0]?.[0], b = inputs[0]?.[1] ?? a, { l, r, size } = this.ring;
    let w = currentFrame % size;
    for (let k = 0; k < 128; k++) { l[w] = a ? a[k] : 0; r[w] = b ? b[k] : 0; w = w + 1 === size ? 0 : w + 1; }
    return this.on;
  }
}
registerProcessor('gb-ear', Ear);

const K = (name, defaultValue, minValue = 0, maxValue = 1) => ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' });
/* what the knobs (0..1) stand for; state/schema.js writes the same numbers on the page */
const sizeOf = (v) => 0.01 * 60 ** v;       // 10 ms .. 600 ms
const rateOf = (v) => 1 * 120 ** v;         // 1 .. 120 grains a second
const grabOf = (v) => 0.05 * 100 ** v;      // 50 ms .. 5 s
const MOST = 26;                            // grains at once in a voice

class GrainVoice extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'trig', defaultValue: 0, automationRate: 'a-rate' }, { name: 'gate', defaultValue: 0, automationRate: 'a-rate' }, K('vel', 1), K('off', 0),
      { name: 'pitch', defaultValue: 0, minValue: -12000, maxValue: 12000, automationRate: 'k-rate' },
      K('pos', 0), K('size', .5), K('dens', .5), K('spray', 0), K('jitter', 0), K('spread', 0), K('speed', .5), K('freeze', 0), K('rev', 0), K('grab', .5),
      K('a', .01, 0, 20), K('d', .3, 0, 20), K('s', 1), K('r', .1, 0, 20),
    ];
  }
  constructor(o) {
    super();
    this.cloud = new Cloud(MOST + 4);
    this.dice = new Dice(1);
    this.trig = 0; this.notes = 0; this.env = 0; this.stage = 0; // 0 silent, 1 attack, 2 decay and sustain, 3 release
    this.next = 0; this.travel = 0; this.own = null; this.alive = true;
    this.src = o.processorOptions; // { track } or { key }
    if (o.processorOptions.sound) SOUNDS.set(o.processorOptions.key, make(o.processorOptions.sound));
    this.port.onmessage = ({ data }) => {
      if (data.end) this.alive = false;
      if (data.sound) SOUNDS.set(data.key, make(data.sound));
      if (data.key || data.track !== undefined) { this.src = data; this.own = null; this.cloud.clear(); }
    };
  }
  /** What the track played last, without the silence after it, as a sound of this note's own and at an even level. */
  grab(seconds, frame) {
    const ear = EARS.get(this.src.track);
    if (!ear) return null;
    const { l, r, size } = ear, block = 480;
    const at = (f) => ((f % size) + size) % size;
    const loud = (from) => { let s = 0; for (let k = 0; k < block; k += 4) { const p = at(from + k); s += l[p] * l[p] + r[p] * r[p]; } return s / (block / 4); };
    let want = Math.round(seconds * sampleRate), end = frame;
    const back = Math.min(size - 2 * block, Math.max(0, frame));
    let gone = 0;
    while (gone + block < back && loud(end - block) < 1e-5) { end -= block; gone += block; }
    want = Math.max(2 * block, Math.min(want, back - gone));
    if (!this.mine || this.mine.l.length < want) this.mine = { l: new Float32Array(Math.max(want, sampleRate)), r: new Float32Array(Math.max(want, sampleRate)) };
    const m = this.mine;
    let e = 0;
    for (let k = 0, p = at(end - want); k < want; k++) { const a = l[p], b = r[p]; m.l[k] = a; m.r[k] = b; e += a * a + b * b; if (++p === size) p = 0; }
    const g = e > 1e-7 * want ? Math.min(12, .16 / Math.sqrt(e / (2 * want))) : 0;
    return { l: m.l, r: m.r, size: want, rate: 1, gain: g };
  }
  process(_, outputs, P) {
    const [l, r] = outputs[0], N = l.length, { trig, gate } = P;
    const v = (k) => P[k][0];
    let k = 0;
    while (k < N) {
      // up to the next note or release inside this block
      let to = N;
      const now = trig.length > 1 ? trig[k] : trig[0];
      if (now !== this.trig) {
        this.trig = now;
        if (now > 0) {
          this.dice = new Dice(Math.imul(++this.notes, 7919) + Math.round(v('pitch')));
          this.live = this.src.track !== undefined;
          this.own = this.live && v('freeze') > .5 ? this.grab(grabOf(v('grab')), currentFrame + k) : null;
          this.stage = 1; this.next = 0; this.vel = v('vel');
          this.travel = 0; this.off = v('off'); // OFS: this far on
        }
      }
      if (trig.length > 1) for (let i = k + 1; i < to; i++) if (trig[i] !== now) { to = i; break; }
      const open = (gate.length > 1 ? gate[k] : gate[0]) > .5;
      if (gate.length > 1) for (let i = k + 1; i < to; i++) if ((gate[i] > .5) !== open) { to = i; break; }
      if (!open && this.stage && this.stage < 3) this.stage = 3;
      if (this.stage) this.play(l, r, k, to, v);
      k = to;
    }
    return this.alive;
  }
  play(l, r, from, to, v) {
    const ring = this.live && !this.own ? EARS.get(this.src.track) : null;
    const src = this.own ?? ring ?? (this.live ? null : SOUNDS.get(this.src.key));
    if (!src) return;
    const long = this.own || !ring ? src.size : grabOf(v('grab')) * sampleRate;
    const size = Math.min(sizeOf(v('size')) * sampleRate, this.live && !this.own ? long : Infinity), rate = Math.min(rateOf(v('dens')), (MOST * sampleRate) / size);
    const every = sampleRate / rate, spray = v('spray'), jit = v('jitter'), over = rate * size / sampleRate;
    const gain = (src.gain ?? 1) * Math.max(1, over) ** -.58, { cloud, dice } = this, frame = currentFrame;
    const speed = (Math.round(v('speed') * 255) - 128) / 64, still = v('freeze') > .5;
    for (this.next -= to - from; this.next < 0; ) {
      const at = to + this.next; // the grain's place in this block
      const c = v('pitch') + (jit ? (dice.next() * 2 - 1) * jit * jit * 1200 : 0), inc = src.rate === undefined ? 2 ** (c / 1200) : 2 ** (c / 1200) * src.rate;
      const away = spray ? (dice.next() * 2 - 1) * spray * spray * long * .5 : 0;
      const back = v('rev') > 0 && dice.next() < v('rev');
      let pos;
      if (ring) pos = Math.max(0, frame + at - size * inc - (1 - v('pos')) * long - Math.abs(away)); // never ahead of what was heard
      else { pos = (v('pos') + this.off) * long + this.travel + away; pos = ((pos % long) + long) % long; }
      cloud.spawn(Math.max(0, Math.min(127, Math.floor(at))), back ? pos + size * inc : pos, back ? -inc : inc, size, gain, v('spread') ? (dice.next() * 2 - 1) * v('spread') : 0);
      // (a little uneven, so that a still cloud does not buzz)
      this.next += every * (1 + (dice.next() - .5) * Math.min(1, .25 + spray * 2));
    }
    if (!still && !ring) this.travel += (to - from) * speed * (src.rate ?? 1);
    if (!this.tl) { this.tl = new Float32Array(128); this.tr = new Float32Array(128); }
    const { tl, tr } = this;
    tl.fill(0); tr.fill(0);
    // the grains know their start inside this whole block: rendered from its beginning, added from `from` on
    for (let i = 0; i < cloud.n; i++) if (cloud.at[i] === 0 && cloud.wait[i]) cloud.wait[i] = Math.max(0, cloud.wait[i] - from);
    cloud.render(tl, tr, to - from, src);
    const up = 1 / Math.max(1, v('a') * sampleRate), dn = Math.exp(-3 / Math.max(1, v('d') * sampleRate)), rel = Math.exp(-4 / Math.max(1, v('r') * sampleRate)), sus = v('s');
    let e = this.env;
    for (let i = 0, k = from; k < to; i++, k++) {
      if (this.stage === 1) { e += up; if (e >= 1) { e = 1; this.stage = 2; } } else if (this.stage === 2) e = sus + (e - sus) * dn; else e *= rel;
      const g = e * this.vel;
      l[k] += tl[i] * g; r[k] += tr[i] * g;
    }
    this.env = e;
    if (this.stage === 3 && e < 2e-5) { this.stage = 0; this.env = 0; cloud.clear(); }
  }
}
const make = ({ l, r, rate }) => ({ l, r: r ?? l, size: l.length, rate: rate / sampleRate });
registerProcessor('gb-grain', GrainVoice);

/**
 * The effects. a, b, c: the three controls, 0..1 (or a number); step: seconds of a 16th; beat: the time of a line of
 * the song's grid; on: counts up when the effect is switched on. The wet sound comes out alone (sync, delay) or mixed (c).
 */
class GrainFx extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [K('a', 0, 0, 100), K('b', 0, 0, 100), K('c', 0, 0, 100), K('step', .12, .01, 2), { name: 'beat', defaultValue: 0, automationRate: 'k-rate' }, { name: 'on', defaultValue: 0, automationRate: 'k-rate' }];
  }
  constructor(o) {
    super();
    this.mode = o.processorOptions.mode;
    const size = Math.round(sampleRate * (this.mode === 'delay' ? 8.5 : 4.2));
    this.ring = { l: new Float32Array(size), r: new Float32Array(size), size };
    this.cloud = new Cloud(40); this.dice = new Dice(o.processorOptions.seed ?? 1);
    this.next = 0; this.on = 0; this.held = null; this.mix = 0; this.tick = -1; this.alive = true;
    this.wl = new Float32Array(128); this.wr = new Float32Array(128);
    this.port.onmessage = () => { this.alive = false; };
  }
  process(inputs, outputs, P) {
    const a = inputs[0]?.[0], b = inputs[0]?.[1] ?? a, [l, r] = outputs[0], N = l.length;
    const { ring, cloud, dice, wl, wr } = this, { size } = ring, A = P.a[0], B = P.b[0], C = P.c[0], f0 = currentFrame;
    wl.fill(0); wr.fill(0);
    let w = f0 % size;
    if (this.mode === 'delay') {
      // read first: what comes back is written with the input. TIME a (16ths), PITCH b (half tones, +12), FEEDBACK c
      const inc = 2 ** ((B - 12) / 12), back = Math.min(size / 2, Math.max(.02, A * P.step[0]) * sampleRate), long = Math.min(.09 * sampleRate, (back - 128) / Math.max(1, inc));
      this.spawnEvery(N, long / 4, (at) => cloud.spawn(at, f0 + at - back - dice.next() * long * .12 - Math.max(0, inc - 1) * 2, inc, long, .52, (dice.next() - .5) * .5));
      cloud.render(wl, wr, N, ring);
      const fb = C * .86;
      for (let k = 0; k < N; k++) { ring.l[w] = (a ? a[k] : 0) + wl[k] * fb; ring.r[w] = (b ? b[k] : 0) + wr[k] * fb; w = w + 1 === size ? 0 : w + 1; }
      for (let k = 0; k < N; k++) { l[k] = (a ? a[k] : 0) + wl[k] * .8; if (r) r[k] = (b ? b[k] : 0) + wr[k] * .8; }
      return this.alive;
    }
    const hold = this.mode === 'hold', full = hold && this.held && this.held.full;
    if (!full) for (let k = 0; k < N; k++) { ring.l[w] = a ? a[k] : 0; ring.r[w] = b ? b[k] : 0; w = w + 1 === size ? 0 : w + 1; }
    let wet = 1, dry = 0;
    if (this.mode === 'cloud') {
      // SIZE a, SCATTER b (how far back, how wide, from the middle on other octaves), MIX c
      const long = .02 * 25 ** A * sampleRate;
      this.spawnEvery(N, long / 5, (at) => {
        const jump = B > .5 && dice.next() < (B - .5) * .8 ? (dice.next() < .6 ? 2 : .5) : 1;
        cloud.spawn(at, f0 + at - long * jump - dice.next() * B * B * 2.4 * sampleRate, jump, long, .47, (dice.next() * 2 - 1) * B);
      });
      cloud.render(wl, wr, N, ring);
      wet = C; dry = Math.cos(C * Math.PI / 2) ** .6;
    } else if (hold) {
      // LENGTH a (what is held), MOTION b, MIX c. From the moment it is switched on it listens that long, then holds
      if (P.on[0] !== this.on) { this.on = P.on[0]; cloud.clear(); this.held = this.on ? { from: f0, full: false } : null; }
      const h = this.held, long = Math.round(.04 * 40 ** A * sampleRate);
      if (h && !h.full && f0 + N - h.from >= long) Object.assign(h, { full: true, long, base: h.from });
      if (h?.full) {
        const g = Math.min(h.long * .9, .14 * sampleRate);
        this.spawnEvery(N, g / 4, (at) => cloud.spawn(at, h.base + (h.long - g) * (.5 + (dice.next() - .5) * (.25 + .75 * B)), 2 ** ((dice.next() - .5) * B * 40 / 1200), g, .55, (dice.next() * 2 - 1) * B * .8));
        cloud.render(wl, wr, N, ring);
      }
      this.mix += ((h?.full ? 1 : 0) - this.mix) * .12; // (it comes in over the end of what it heard)
      wet = this.mix * C; dry = 1 - this.mix * Math.sin(C * Math.PI / 2);
    } else {
      // sync: RATE a (16ths), SIZE b, VARY c: a grain on every line of the grid, now and then from another one
      const per = Math.max(.02, A * P.step[0]) * sampleRate, beat = P.beat[0] * sampleRate;
      const n = Math.ceil((f0 - beat) / per - 1e-6), at = Math.round(beat + n * per - f0);
      if (n !== this.tick && at < N) {
        this.tick = n;
        const other = dice.next() < C, back = other ? 1 + Math.floor(dice.next() * Math.min(8, (3.5 * sampleRate) / per - 1)) : 0;
        const x = other && dice.next() < C * .55 ? [2, .5, 1.4983, -1][Math.floor(dice.next() * 4)] : 1, long = per * (.12 + .88 * B) + 1;
        // (reading faster than it comes in is only possible from further back)
        const pos = f0 + at - Math.max(back, x > 1 ? 1 : 0) * per * (x > 1 ? Math.max(1, x - 1) : 1);
        cloud.spawn(Math.max(0, at), x < 0 ? pos : pos, x, long, 1.25, other ? (dice.next() * 2 - 1) * .7 * C : 0);
      }
      cloud.render(wl, wr, N, ring);
    }
    for (let k = 0; k < N; k++) { l[k] = (a ? a[k] : 0) * dry + wl[k] * wet; if (r) r[k] = (b ? b[k] : 0) * dry + wr[k] * wet; }
    return this.alive;
  }
  /** make(place in this block) every `every` frames, a little uneven. */
  spawnEvery(N, every, make) {
    for (this.next -= N; this.next < 0;) { make(Math.max(0, Math.min(N - 1, Math.floor(N + this.next)))); this.next += Math.max(64, every) * (.75 + .5 * this.dice.next()); }
  }
}
registerProcessor('gb-grainfx', GrainFx);
