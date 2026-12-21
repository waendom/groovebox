import { sourceGain } from '../state/levels.js';
// FM SYNTH voice: four sine operators wired by ALGO. A modulator's output goes, scaled by its
// LEVEL (the modulation index) and the shared modulator envelope, into the frequency of the
// operator it modulates; the carriers are summed into the amp envelope (ADSR). Every note starts
// its own operators in phase (key sync); a note with glide slides the sounding ones.
// Pitch is a cents offset into every operator's detune, so glide, slide and vibrato move all of
// them together; because the detune also scales the frequency modulation, the index (and so the
// timbre) stays the same across the keyboard.
import { conv, FM_WIRING, FM_RATIOS, lowpassHz, lowpassQ } from '../state/schema.js';
import { ModBank } from './mods.js';
import { SMOOTH, LineParam, EnvParam } from './smooth.js';
import { F0 } from './macry.js';

const index = (b) => (b / 255) ** 1.5 * 8; // modulation index of a modulator at LEVEL b

/*
 * FEEDBACK: operator 4 modulates itself, y = sin(phase + beta * y). Web Audio lets a signal loop
 * only through a delay of at least one block (128 samples), too slow for this. But the result is a
 * fixed wave shape for each beta, whatever the pitch: it is worked out once (one period, 2048
 * points, then its first 64 harmonics) and given to the oscillator as a PeriodicWave.
 */
export const fbBeta = (b) => (b / 255) * 1.5;
const fbWaves = new WeakMap(); // context → Map(byte → PeriodicWave)
export function feedbackShape(beta, n = 2048) {
  const y = new Float32Array(n);
  let prev = 0;
  for (let pass = 0; pass < 4; pass++) for (let k = 0; k < n; k++) { prev = Math.sin((2 * Math.PI * k) / n + beta * prev); y[k] = prev; }
  return y;
}
function feedbackWave(ctx, b) {
  let m = fbWaves.get(ctx);
  if (!m) fbWaves.set(ctx, (m = new Map()));
  if (!m.has(b)) {
    const y = feedbackShape(fbBeta(b)), n = y.length, H = 64;
    const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
    for (let h = 1; h <= H; h++) {
      let c = 0, s = 0;
      for (let k = 0; k < n; k++) { const w = (2 * Math.PI * h * k) / n; c += y[k] * Math.cos(w); s += y[k] * Math.sin(w); }
      re[h] = (2 * c) / n; im[h] = (2 * s) / n;
    }
    m.set(b, ctx.createPeriodicWave(re, im, { disableNormalization: true }));
  }
  return m.get(b);
}

export class FmVoice {
  constructor(engine, inst, sends) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.inst = inst;
    this.sends = sends;
    this.build();
  }

  build() {
    this.dispose();
    const ctx = this.ctx;
    const p = this.inst.p;
    this.algo = p.algo;
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; };
    const src = (x) => { this.all.push(x); this.sources.push(x); x.start(); return x; };
    this.pitch = src(ctx.createConstantSource()); this.pitch.offset.value = 0;
    // PIT, FIN and the table's transpose: cents on top of the note
    this.bendSrc = src(ctx.createConstantSource()); this.bendSrc.offset.value = this.bendC ?? 0; this.bendSrc.connect(this.pitch.offset);
    this.vib = src(ctx.createOscillator()); this.vib.frequency.value = 5.5;
    this.vibGain = g(0); this.vib.connect(this.vibGain);
    // the modulators' envelope: one constant source whose level opens every modulation path
    this.menv = src(ctx.createConstantSource()); this.menv.offset.value = 0; this.menvP = new EnvParam(this.menv.offset);
    this.mix = g(1);
    this.env = g(0); this.envP = new EnvParam(this.env.gain);
    this.vel = g(1); this.velP = new LineParam(this.vel.gain, 1);
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g(); this.modVca = g(1);
    // a low pass after the operators (CUTOFF, RESO; open by default), moved by F and the MODS
    this.filter = ctx.createBiquadFilter(); this.all.push(this.filter); this.filter.type = 'lowpass';
    this.mix.connect(this.filter).connect(this.env).connect(this.vel).connect(this.panner).connect(this.vol).connect(this.modVca);
    this.modVca.connect(this.sends[p.route ?? 0] ?? this.sends[0]);
    this.cur = null;
    this.update();
    this.buildMods();
  }

  /**
   * The four operators for one note, started together at t (key sync, like the classic FM synths):
   * every note begins with the operators in phase, so a patch sounds the same on every key and
   * every hit. Modulator k -> envelope gate -> one depth gain per wire -> frequency of the target.
   */
  makeOps(t, cents = 0) {
    const ctx = this.ctx;
    const nodes = [];
    const g = (v = 0) => { const x = ctx.createGain(); x.gain.value = v; nodes.push(x); return x; };
    const wiring = FM_WIRING[this.algo] ?? FM_WIRING[0];
    const ops = [1, 2, 3, 4].map(() => {
      const o = ctx.createOscillator();
      nodes.push(o);
      this.pitch.connect(o.detune); this.vibGain.connect(o.detune);
      if (this.modBank?.hasPitch) this.modBank.connectPitch(o.detune);
      return o;
    });
    const wires = [];
    const gates = {};
    for (const [m, to] of wiring.mods) {
      if (!gates[m]) { gates[m] = g(0); this.menv.connect(gates[m].gain); ops[m - 1].connect(gates[m]); }
      const depth = g(0);
      gates[m].connect(depth).connect(ops[to - 1].frequency);
      wires.push({ m, depth });
    }
    // When the operators start decides how the note sounds, so every hit is the same (key sync):
    // the note itself begins on a render block boundary (see noteOn); a modulated operator and a
    // carrier start right there, in phase. An operator nobody modulates starts a quarter of its
    // period earlier, so the modulation sets in at its peak: then frequency modulation leaves no
    // lasting phase drift and acts like the phase modulation of the classic FM synths.
    const sum = g(0);
    const carriers = wiring.car.map((c) => { const lv = g(0); ops[c - 1].connect(lv).connect(sum); return { c, lv }; });
    sum.connect(this.mix);
    const modulated = new Set(wiring.mods.map(([, to]) => to));
    const modulators = new Set(wiring.mods.map(([m]) => m));
    const p = this.inst.p;
    ops.forEach((o, i) => {
      if (modulated.has(i + 1) || !modulators.has(i + 1)) { o.start(t); return; }
      const f = F0 * (FM_RATIOS[p[`r${i + 1}`]] ?? 1) * 2 ** (cents / 1200);
      o.start(Math.max(ctx.currentTime, t - 1 / (4 * f)));
    });
    sum.gain.setValueAtTime(0, t);
    sum.gain.linearRampToValueAtTime(1, t + 0.004);
    this.cur = { ops, wires, carriers, sum, nodes };
    this.update();
    return this.cur;
  }

  /** One set of operators fades out and stops (a new note took over, or the voice goes quiet). */
  dropOps(c, t, fade = 0.004) {
    if (!c) return;
    c.sum.gain.cancelScheduledValues(t);
    c.sum.gain.setValueAtTime(c.sum.gain.value, t);
    c.sum.gain.setTargetAtTime(0, t, fade);
    const end = t + fade * 8;
    for (const o of c.ops) { try { o.stop(end); } catch { /* ok */ } }
    const ms = Math.max(0, (end - this.ctx.currentTime) * 1000) + 200;
    setTimeout(() => {
      for (const o of c.ops) this.modBank?.disconnectPitch(o.detune);
      for (const x of c.nodes) { try { x.disconnect(); } catch { /* ok */ } }
    }, ms);
  }

  buildMods() {
    this.modBank?.dispose();
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      volume: [this.modVca.gain], pitch: [], cutoff: [this.filter.detune], reso: [this.filter.Q], pan: [this.panner.pan],
    });
  }

  /** Knob values into the sound; a new ALGO rewires the operators. */
  update() {
    const p = this.inst.p;
    if (p.algo !== this.algo) { this.build(); return; }
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
    this.filter.frequency.value = Math.min(lowpassHz(p.cutoff ?? 255), this.ctx.sampleRate / 2 - 100);
    this.filter.Q.value = lowpassQ(p.reso ?? 0);
    const c = this.cur;
    if (!c) return;
    const ratio = (k) => FM_RATIOS[p[`r${k}`]] ?? 1;
    c.ops.forEach((o, i) => { o.frequency.value = F0 * ratio(i + 1); });
    if ((p.fb ?? 0) !== c.fb) { c.fb = p.fb ?? 0; if (c.fb) c.ops[3].setPeriodicWave(feedbackWave(this.ctx, c.fb)); else c.ops[3].type = 'sine'; }
    // depth in Hz at C-4 = index × modulator frequency; the target's detune scales it with the note
    for (const w of c.wires) w.depth.gain.value = index(p[`l${w.m}`]) * F0 * ratio(w.m);
    const n = c.carriers.length;
    for (const x of c.carriers) x.lv.gain.value = ((p[`l${x.c}`] / 255) * 0.55) / Math.sqrt(n);
  }

  retime() { this.modBank?.retime(); }

  noteOn(n, vel, t, { glide = null } = {}) {
    const p = this.inst.p;
    // the note starts on the nearest render block boundary (at most 1.3 ms off): Chrome misplaces
    // the modulation of an oscillator that starts inside a block, by an amount that depends on
    // where in the block, and a patch would sound a little different on every hit
    const block = 128 / this.ctx.sampleRate;
    t = Math.max(this.ctx.currentTime, Math.round(t / block) * block);
    const cents = (n - 60 + (p.tune - 24)) * 100;
    const gl = glide ?? (p.glide * 4) / 1000;
    const pr = this.pitch.offset;
    pr.cancelScheduledValues(t);
    // with glide a sounding note slides on (same operators); otherwise a new set starts in phase
    const legato = gl > 0.001 && this.gateOn && this.cur;
    if (legato) pr.setTargetAtTime(cents, t, gl / 3);
    else {
      pr.setValueAtTime(cents, t);
      this.dropOps(this.cur, t);
      this.makeOps(t, cents);
    }
    this.cents = cents;
    this.gateOn = true;
    const a = conv.time(p.a) / 1000, d = conv.time(p.d) / 1000;
    this.envP.attack(t, Math.max(0.002, a), p.s / 255, p.d < 255 ? Math.max(0.001, d / 3) : null);
    // the modulators' envelope: up at once, then down to MOD SUST in MOD DECAY
    this.menvP.attack(t, 0.001, p.msus / 255, Math.max(0.002, (conv.time(p.mdec) * 2) / 1000 / 3));
    this.velP.rampTo(vel, t, SMOOTH.vel);
    this.modBank?.noteOn(t, n, vel);
    this.started = true;
  }

  noteOff(t) {
    const r = conv.time(this.inst.p.r) / 1000;
    const tau = Math.max(0.002, r / 3);
    this.envP.release(t, tau);
    this.menvP.release(t, tau);
    this.modBank?.noteOff(t);
    this.gateOn = false;
    // once the release has died away the operators stop (a new note brings new ones)
    const c = this.cur;
    if (c) { const end = t + tau * 9; setTimeout(() => { if (this.cur === c && !this.gateOn) { this.dropOps(c, Math.max(end, this.ctx.currentTime)); this.cur = null; } }, Math.max(0, (end - this.ctx.currentTime) * 1000)); }
  }

  setCutoff(byte, t) { this.filter.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t); }
  setReso(byte, t) { this.filter?.Q.setValueAtTime(lowpassQ(byte), t); }
  setBend(cents, t) { this.bendC = cents; this.bendSrc?.offset.setValueAtTime(cents, t); }
  vibrato(depth, t) { this.vibGain?.gain.setValueAtTime(depth * 2, t); }
  pan(byte, t) { this.panner?.pan.setValueAtTime((byte - 128) / 128, t); }
  slide(semis, t, dur) {
    const pr = this.pitch.offset;
    pr.setValueAtTime(this.cents ?? 0, t);
    this.cents = (this.cents ?? 0) + semis * 100;
    pr.linearRampToValueAtTime(this.cents, t + dur);
  }

  dispose() {
    this.modBank?.dispose();
    this.modBank = null;
    for (const s of this.sources ?? []) { try { s.stop(); } catch { /* ok */ } }
    for (const o of this.cur?.ops ?? []) { try { o.stop(); } catch { /* ok */ } }
    for (const x of [...(this.all ?? []), ...(this.cur?.nodes ?? [])]) { try { x.disconnect(); } catch { /* ok */ } }
    this.all = []; this.sources = []; this.cur = null;
  }
}
