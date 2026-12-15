// Modulators of one playing voice (one instrument on one track): envelopes, LFOs, a trigger
// envelope fired by another track's notes, and note/velocity tracking. Each one feeds a depth
// stage and an amount into the destination's AudioParams, added to their own values.
// targets: { volume: [], pitch: [], cutoff: [], reso: [], pan: [] } (AudioParams, cents for pitch/cutoff)
import { conv } from '../state/schema.js';
import { MOD_SCALE, BIPOLAR_DESTS, MOD_RATES, amtOf } from '../state/mods.js';

const TAU = Math.PI * 2;
/** One cycle of each LFO shape, phase 0..1 -> -1..1. Random shapes are made from buffers instead. */
const SHAPE = [
  (x) => 1 - 4 * Math.abs(((x + 0.25) % 1) - 0.5),     // TRI, starting at 0 going up
  (x) => Math.sin(TAU * x),                             // SIN
  (x) => 2 * x - 1,                                     // RAMP UP
  (x) => 1 - 2 * x,                                     // RAMP DN
  (x) => (x < 0.5 ? 1 : -1),                            // SQUARE
  (x) => 2 * Math.exp(-5 * x) - 1,                      // EXP DN
];
const RANDOM = 6, DRUNK = 7;
const H = 40;
const coeffCache = new Map();
function coeffs(shape) {
  if (coeffCache.has(shape)) return coeffCache.get(shape);
  const N = 512, f = SHAPE[shape];
  const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
  for (let n = 1; n <= H; n++) {
    let a = 0, b = 0;
    for (let i = 0; i < N; i++) { const v = f(i / N); a += v * Math.cos((TAU * n * i) / N); b += v * Math.sin((TAU * n * i) / N); }
    re[n] = (2 * a) / N; im[n] = (2 * b) / N;
  }
  coeffCache.set(shape, [re, im]);
  return [re, im];
}
function wave(ctx, shape, phase = 0) {
  const [re0, im0] = coeffs(shape);
  const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
  for (let n = 1; n <= H; n++) {
    const d = TAU * n * phase;
    re[n] = re0[n] * Math.cos(d) + im0[n] * Math.sin(d);
    im[n] = -re0[n] * Math.sin(d) + im0[n] * Math.cos(d);
  }
  return ctx.createPeriodicWave(re, im, { disableNormalization: true });
}
const randomBuffers = new Map();
function randomBuffer(ctx, drunk) {
  const key = `${ctx.sampleRate}:${drunk}`;
  if (randomBuffers.has(key)) return randomBuffers.get(key);
  const steps = 64, per = 64;
  const b = ctx.createBuffer(1, steps * per, ctx.sampleRate);
  const d = b.getChannelData(0);
  const vals = [];
  let w = 0;
  for (let i = 0; i < steps; i++) { w = drunk ? Math.max(-1, Math.min(1, w + (Math.random() * 2 - 1) * 0.5)) : Math.random() * 2 - 1; vals.push(w); }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < per; j++) {
      const t = j / per;
      d[i * per + j] = drunk ? vals[i] + (vals[(i + 1) % steps] - vals[i]) * (0.5 - 0.5 * Math.cos(Math.PI * t)) : vals[i];
    }
  }
  randomBuffers.set(key, b);
  return b;
}
const secs = (b) => conv.time(b) / 1000;

export class ModBank {
  constructor(engine, slots, voice, targets) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.slots = slots ?? [];
    this.voice = voice;
    this.targets = targets;
    this.nodes = [];
    this.units = [];
    this.pitchOuts = [];
    this.build();
  }

  n(x) { this.nodes.push(x); return x; }
  g(v = 1) { const x = this.n(this.ctx.createGain()); x.gain.value = v; return x; }
  cs(v = 0) { const c = this.n(this.ctx.createConstantSource()); c.offset.value = v; c.start(); return c; }

  build() {
    // a modulator at 0% does nothing, so it gets no nodes at all (every voice would pay for them);
    // the MODS page rebuilds the bank when an amount leaves or reaches 0%. A slot that an MA command
    // of the song sets (engine.cmdUse.mods) gets its nodes even at 0%, so the command can raise it.
    const cmd = this.e.cmdUse?.mods;
    this.units = this.slots.map((s, i) => (s && s.type !== 'off' && (s.amt !== 128 || cmd?.has(i)) ? this.make(s, i) : null));
    this.volumeChain();
    // MOD AMT: modulator i scales the depth of the next one (1 > 2 > 3 > 4 > 1)
    this.units.forEach((u, i) => {
      if (!u || this.slots[i].dest !== 'modamt') return;
      const next = this.units[(i + 1) % this.units.length];
      if (next) u.out.connect(next.depth.gain);
    });
  }

  make(s, i) {
    const ctx = this.ctx;
    const u = { s, input: this.g(1), depth: this.g(1), out: this.g(0) };
    const bip = s.type !== 'lfo' || BIPOLAR_DESTS.has(s.dest);
    if (s.type === 'lfo' && !bip) {
      // unipolar LFO: (x + 1) / 2
      const half = this.g(0.5);
      u.input.disconnect();
      u.input.connect(half).connect(u.depth);
      this.cs(0.5).connect(u.depth);
    } else u.input.connect(u.depth);
    // VOLUME shapes the sound instead of adding to it: a positive amount a gives a level of
    // (1 - a) + a * x, so at +100% the note follows the modulator all the way down to silence;
    // a negative amount ducks: 1 - |a| * x. (Added to the voice's level of 1, a modulator
    // could only make it up to 6 dB louder, which was hardly audible.)
    if (s.dest === 'volume') {
      u.bias = this.g(amtOf(s.amt) > 0 ? 1 : 0);
      this.cs(-1).connect(u.bias).connect(u.depth);
    }
    u.depth.connect(u.out);
    const scale = MOD_SCALE[s.dest] ?? 0;
    u.out.gain.value = scale * amtOf(s.amt);
    if (s.dest === 'pitch') this.pitchOuts.push(u.out);
    // VOLUME goes through volumeChain() (the modulators multiply); the rest adds to its targets
    if (s.dest !== 'modamt' && s.dest !== 'volume') for (const prm of this.targets[s.dest] ?? []) u.out.connect(prm);

    switch (s.type) {
      case 'ahd': case 'adsr': case 'drum': case 'trig': case 'track':
        u.env = this.cs(0);
        u.env.connect(u.input);
        break;
      case 'lfo':
        this.startLfo(u, ctx.currentTime + 0.005, s.p.trig === 0);
        break;
      default:
    }
    return u;
  }

  /**
   * All VOLUME modulators together set one level: each gives 1 + its output (1 - a + a*x for a
   * plus amount, 1 - |a|*x for a minus one), and these levels multiply, one gain stage after the
   * other. So two modulators at +100% shape the sound like two VCAs in a row, and nothing can
   * add up past 1 or below 0. The product replaces the target's own level of 1.
   */
  volumeChain() {
    const vol = this.units.filter((u, i) => u && this.slots[i].dest === 'volume');
    const targets = this.targets.volume ?? [];
    if (!vol.length || !targets.length) return;
    let node = this.cs(1);
    for (const u of vol) {
      const stage = this.g(1); // its gain: 1 + the modulator's output
      u.out.connect(stage.gain);
      node.connect(stage);
      node = stage;
    }
    const minusOne = this.cs(-1);
    for (const prm of targets) { node.connect(prm); minusOne.connect(prm); }
  }

  period(s) { return MOD_RATES[s.p.rate] * this.e.stepDur(); }

  /** Start (or restart) an LFO at time t. free: keep in phase with the song grid. */
  startLfo(u, t, free) {
    const ctx = this.ctx;
    const s = u.s;
    const old = u.src;
    const T = this.period(s);
    if (s.p.shape === RANDOM || s.p.shape === DRUNK) {
      const b = ctx.createBufferSource();
      b.buffer = randomBuffer(ctx, s.p.shape === DRUNK);
      b.loop = true;
      b.playbackRate.value = (64 / ctx.sampleRate) / T;
      b.start(t, Math.random() * b.buffer.duration);
      u.src = b;
    } else if (s.p.trig >= 2) {
      // ONCE / HOLD: one cycle as a curve, then hold the start (ONCE) or the end (HOLD) value
      const c = ctx.createConstantSource();
      const N = 64, curve = new Float32Array(N + 1);
      for (let k = 0; k <= N; k++) curve[k] = SHAPE[s.p.shape](k === N ? (s.p.trig === 2 ? 0 : 0.9999) : k / N);
      c.offset.value = curve[0];
      c.offset.setValueCurveAtTime(curve, t, Math.max(0.01, T));
      c.start(t);
      u.src = c;
    } else {
      const o = ctx.createOscillator();
      o.setPeriodicWave(wave(ctx, s.p.shape, free ? this.e.gridPhase(MOD_RATES[s.p.rate], t) : 0));
      o.frequency.value = 1 / T;
      o.start(t);
      u.src = o;
    }
    u.src.connect(u.input);
    if (old) {
      try { old.stop(t); } catch { /* ok */ }
      setTimeout(() => { try { old.disconnect(); } catch { /* ok */ } }, Math.max(0, (t - ctx.currentTime) * 1000) + 100);
    }
  }

  /** A note starts on this voice: every modulator starts, an amount set by MA goes back to its own. */
  noteOn(t, note, vel) {
    for (const u of this.units) {
      if (!u) continue;
      if (u.cmdAmt) { this.amount(u, u.s.amt, t); u.cmdAmt = false; }
      this.fire(u, t, note, vel);
    }
  }

  /** MA command: the amount of slot i (byte, 80 = 0%) from time t until the next note. */
  setAmount(i, byte, t) {
    const u = this.units[i];
    if (!u) return;
    this.amount(u, byte, t);
    u.cmdAmt = true;
  }
  amount(u, byte, t) {
    u.out.gain.setTargetAtTime((MOD_SCALE[u.s.dest] ?? 0) * amtOf(byte), t, 0.003);
    if (u.bias) u.bias.gain.setTargetAtTime(amtOf(byte) > 0 ? 1 : 0, t, 0.003);
  }
  /** MR command: slot i starts again at time t, as on a note (an envelope from the top, an LFO from its start). */
  restart(i, t, note = 60, vel = 1) {
    const u = this.units[i];
    if (!u) return;
    if (u.s.type === 'lfo') this.startLfo(u, t, false);
    else if (u.s.type === 'trig') {
      const o = u.env.offset, p = u.s.p;
      o.cancelScheduledValues(t);
      o.setTargetAtTime(1, t, Math.max(0.0004, secs(p.a) / 4));
      o.setTargetAtTime(0, t + secs(p.a) + secs(p.h), Math.max(0.001, secs(p.d) / 4));
    } else this.fire(u, t, note, vel);
  }

  /** One modulator starts with a note. */
  fire(u, t, note, vel) {
    {
      const s = u.s, p = s.p, o = u.env?.offset;
      switch (s.type) {
        case 'ahd':
          o.cancelScheduledValues(t);
          o.setTargetAtTime(1, t, Math.max(0.0004, secs(p.a) / 4));
          o.setTargetAtTime(0, t + secs(p.a) + secs(p.h), Math.max(0.001, secs(p.d) / 4));
          break;
        case 'adsr':
          o.cancelScheduledValues(t);
          o.setTargetAtTime(1, t, Math.max(0.0004, secs(p.a) / 4));
          o.setTargetAtTime(p.s / 255, t + secs(p.a), Math.max(0.001, secs(p.d) / 4));
          break;
        case 'drum':
          o.cancelScheduledValues(t);
          o.setTargetAtTime(1, t, 0.0005);
          o.setTargetAtTime(p.peak / 255, t + 0.004, 0.004);
          o.setTargetAtTime(0, t + 0.004 + secs(p.body), Math.max(0.001, secs(p.d) / 4));
          break;
        case 'track': {
          const src = p.tsrc === 0 ? note : Math.round(vel * 127);
          const lo = p.lo, hi = p.hi;
          const v = hi === lo ? 0 : (src - lo) / (hi - lo);
          // short glide: a key or velocity step on a sounding note would click
          o.setTargetAtTime(Math.max(0, Math.min(1, v)), t, 0.0005);
          break;
        }
        case 'lfo':
          if (p.trig !== 0) this.startLfo(u, t, false);
          break;
        default:
      }
    }
  }

  noteOff(t) {
    for (const u of this.units) {
      if (!u || u.s.type !== 'adsr') continue;
      const o = u.env.offset;
      o.cancelScheduledValues(t);
      o.setTargetAtTime(0, t, Math.max(0.001, secs(u.s.p.r) / 4));
    }
  }

  /** A note on track `track` (0-7) at time t: fires trigger envelopes that listen to it. */
  triggerFrom(track, t, own) {
    for (const u of this.units) {
      if (!u || u.s.type !== 'trig') continue;
      const src = u.s.p.src;
      if (!(src === 0 ? track === own : src - 1 === track)) continue;
      const o = u.env.offset, p = u.s.p;
      const at = Math.max(t, this.ctx.currentTime);
      o.cancelScheduledValues(at);
      o.setTargetAtTime(1, at, Math.max(0.0004, secs(p.a) / 4));
      o.setTargetAtTime(0, at + secs(p.a) + secs(p.h), Math.max(0.001, secs(p.d) / 4));
    }
  }

  /** Pitch modulation onto a parameter that exists only for one note (a sample, a drum hit). */
  connectPitch(param, until = null) {
    for (const out of this.pitchOuts) {
      out.connect(param);
      if (until !== null) setTimeout(() => { try { out.disconnect(param); } catch { /* gone */ } }, Math.max(0, (until - this.ctx.currentTime) * 1000) + 200);
    }
  }
  disconnectPitch(param) { for (const out of this.pitchOuts) { try { out.disconnect(param); } catch { /* not connected */ } } }
  get hasPitch() { return this.pitchOuts.length > 0; }

  /** Amounts and rates changed (no new nodes needed). */
  update() {
    this.units.forEach((u) => {
      if (!u) return;
      u.out.gain.setTargetAtTime((MOD_SCALE[u.s.dest] ?? 0) * amtOf(u.s.amt), this.ctx.currentTime, 0.01);
      if (u.bias) u.bias.gain.setTargetAtTime(amtOf(u.s.amt) > 0 ? 1 : 0, this.ctx.currentTime, 0.01);
      if (u.s.type === 'lfo' && u.src?.frequency) u.src.frequency.setTargetAtTime(1 / this.period(u.s), this.ctx.currentTime, 0.01);
      if (u.s.type === 'lfo' && u.src?.playbackRate) u.src.playbackRate.value = (64 / this.ctx.sampleRate) / this.period(u.s);
    });
  }

  /** Tempo changed: free LFOs keep their place in the bar. */
  retime() {
    this.units.forEach((u) => { if (u && u.s.type === 'lfo') this.startLfo(u, this.ctx.currentTime + 0.01, u.s.p.trig === 0); });
  }

  dispose() {
    for (const u of this.units) if (u?.src) { try { u.src.stop(); } catch { /* ok */ } try { u.src.disconnect(); } catch { /* ok */ } }
    for (const x of this.nodes) { try { x.stop?.(); } catch { /* ok */ } try { x.disconnect(); } catch { /* ok */ } }
    this.nodes = [];
    this.units = [];
    this.pitchOuts = [];
  }
}
