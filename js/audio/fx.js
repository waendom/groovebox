// Effects for the channel slots. createFx(env, type, values) returns
// { input, output, set(i, byte), trigger?(), retime(), resync(), dispose() }.
// The output carries the whole signal (each effect does its own dry/wet).
// env: { ctx, stepDur(), phase(periodSteps, t), gridTime(periodSteps, t), worklet }
import { conv } from '../state/schema.js';
import {
  fxConv, DELAY_STEPS, LOOP_STEPS, LFO_STEPS, SLICES, SLICER_STEPS, TAPESTOP_STEPS, BACKSPIN_STEPS,
  REVERSE_STEPS, STUTTER_STEPS,
} from '../state/fxdefs.js';
import { driveCurve, noiseBuffer } from './drums.js';

/* ---------- shared curves and buffers ---------- */
const curves = new Map();
function curve(key, fn, n = 2048) {
  if (curves.has(key)) return curves.get(key);
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1);
  curves.set(key, c);
  return c;
}
const bitCurve = (bits) => curve(`bits${bits}`, (x) => { const q = 2 ** (bits - 1); return Math.round(x * q) / q; }, 8192);
const tanhCurve = (k) => curve(`tanh${Math.round(k * 10)}`, (x) => Math.tanh(x * k) / Math.tanh(k));
const hardCurve = (k) => curve(`hard${Math.round(k)}`, (x) => Math.max(-1, Math.min(1, x * k)) * 0.8);
const asymCurve = (k) => curve(`asym${Math.round(k * 10)}`, (x) => (x >= 0 ? Math.tanh(x * k) : Math.tanh(x * k * 0.6) / 0.85) * 0.9);
const absCurve = () => curve('abs', (x) => Math.abs(x));

const irCache = new Map();
function makeIR(ctx, seconds, gated = false) {
  const key = `${ctx.sampleRate}:${seconds.toFixed(2)}:${gated}`;
  if (irCache.has(key)) return irCache.get(key);
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const x = i / len;
      const env = gated ? (x < 0.9 ? 0.6 + 0.4 * (1 - x) : (1 - x) * 10 * 0.64) : (1 - x) ** 3;
      d[i] = (Math.random() * 2 - 1) * env;
    }
  }
  irCache.set(key, ir);
  return ir;
}

let crackle = null;
function crackleBuffer(ctx) {
  if (crackle && crackle.sampleRate === ctx.sampleRate) return crackle;
  const len = ctx.sampleRate * 4;
  crackle = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = crackle.getChannelData(0);
  let hold = 0;
  for (let i = 0; i < len; i++) {
    if (Math.random() < 0.00035) hold = (Math.random() ** 3) * (Math.random() < 0.5 ? -1 : 1) * 0.9;
    d[i] = hold + (Math.random() * 2 - 1) * 0.012;
    hold *= 0.82;
  }
  return crackle;
}

// sv: glide a parameter to a new value in a few ms, so knob turns and motion steps do not click.
// svAt: while a tracker command or motion step is applied, the audio time it belongs to (set by
// fx.set(i, v, at)); everything a setter schedules then starts exactly there, not when the timer ran
let svCtx = null;
let svAt = null;
const tNow = () => (svAt !== null && svAt > svCtx.currentTime ? svAt : svCtx.currentTime);
const sv = (param, v, tau = 0.012) => {
  if (!Number.isFinite(v)) return;
  const t = tNow();
  param.cancelScheduledValues(t);
  param.setTargetAtTime(v, t, tau);
};

/* ---------- building kit ---------- */
function kit(env) {
  const ctx = env.ctx;
  const nodes = [];
  const timers = [];
  const envTimers = [];
  const k = {
    ctx, env,
    n(x) { nodes.push(x); return x; },
    g(v = 1) { const x = k.n(ctx.createGain()); x.gain.value = v; return x; },
    biq(type, f = 1000, q = 0.7, gain = 0) {
      const x = k.n(ctx.createBiquadFilter());
      x.type = type; x.frequency.value = Math.min(f, ctx.sampleRate / 2 - 100); x.Q.value = q; x.gain.value = gain;
      return x;
    },
    delay(max, t = 0) { const x = k.n(ctx.createDelay(max)); x.delayTime.value = t; return x; },
    shaper(c, over = 'none') { const x = k.n(ctx.createWaveShaper()); x.curve = c; x.oversample = over; return x; },
    osc(type, f) { const o = k.n(ctx.createOscillator()); o.type = type; o.frequency.value = f; o.start(); return o; },
    cs(v = 0) { const c = k.n(ctx.createConstantSource()); c.offset.value = v; c.start(); return c; },
    // an offline render (render.js) runs the timers with its own clock: env.addTimer
    timer(fn, ms) { if (env.addTimer) { env.addTimer(fn); envTimers.push(fn); return null; } const id = setInterval(fn, ms); timers.push(id); return id; },
    // a sound the effect makes by itself (tape hiss, vinyl crackle) only runs while the song plays
    gates: [],
    selfNoise() { const x = k.g(env.running?.() ? 1 : 0); k.gates.push(x); return x; },
    dispose() {
      timers.forEach(clearInterval);
      envTimers.forEach((fn) => env.removeTimer?.(fn));
      for (const x of nodes) { try { x.stop?.(); } catch { /* ok */ } try { x.disconnect(); } catch { /* ok */ } }
    },
  };
  k.input = k.g();
  k.output = k.g();
  /**
   * Two of a kind, a and b, for what cannot change without a click (a delay's time, an impulse response): the
   * silent one gets the new value and takes over. make(): { in, out, set(value, t), rest?() }. Returns { in,
   * out, set(value) }; several values for times that are not reached yet make one change, to the last.
   */
  k.pair = (make, tau = 0.005) => {
    const into = k.g(), out = k.g(), two = [0, 1].map(() => { const x = make(), g = k.g(0); into.connect(x.in); x.out.connect(g).connect(out); return { ...x, g: g.gain }; });
    let on = -1, now = null, due = 0;
    return { in: into, out, set(v) {
      if (v === now) return;
      now = v;
      if (on < 0) { on = 0; two[0].set(v, ctx.currentTime); two[0].g.value = 1; return; }
      const t = Math.max(tNow(), ctx.currentTime);
      if (due > ctx.currentTime && t - due < 6 * tau) { two[on].set(v, due); return; }
      const old = two[on], next = two[on ^= 1];
      due = t;
      next.set(v, t);
      for (const [g, to] of [[old.g, 0], [next.g, 1]]) { g.cancelScheduledValues(t); g.setTargetAtTime(to, t, tau); }
      if (old.rest && !env.addTimer) setTimeout(() => { if (two[on] === next) old.rest(); }, (t - ctx.currentTime + 10 * tau) * 1000);
    } };
  };
  k.jumpDelay = (max) => k.pair(() => { const d = k.delay(max); return { in: d, out: d, set: (v, t) => d.delayTime.setValueAtTime(v, t) }; });
  k.verb = () => k.pair(() => { const c = k.n(ctx.createConvolver()); return { in: c, out: c, set: (v) => { c.buffer = v; }, rest: () => { c.buffer = null; } }; }, 0.02);
  /** dry + wet into the output; returns setMix(0..1) */
  k.dryWet = (wetNode, curvePow = 1) => {
    const dry = k.g(), wet = k.g(0);
    k.input.connect(dry).connect(k.output);
    wetNode.connect(wet).connect(k.output);
    return (m) => { sv(dry.gain, Math.cos((m ** curvePow) * Math.PI / 2) ** 0.6); sv(wet.gain, m); };
  };
  return k;
}

/**
 * Tempo-locked LFO: a periodic wave started with the phase that the song grid has right now,
 * so it stays in time without waiting for the next bar. shape: 'sine' | 'tri' | 'square' | Float32Array (one cycle, 0..1).
 */
function syncLfo(k, shape, steps) {
  const out = k.g(1);
  const lfo = { out, steps, osc: null, coeffs: null };
  const H = 48;
  function baseCoeffs() {
    const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
    if (shape === 'sine') im[1] = 1;
    else if (shape === 'tri') for (let n = 1; n <= H; n += 2) im[n] = (8 / (Math.PI * Math.PI)) * ((n - 1) / 2 % 2 ? -1 : 1) / (n * n);
    else if (shape === 'square') for (let n = 1; n <= H; n += 2) im[n] = 4 / (Math.PI * n);
    else {
      const N = shape.length;
      for (let n = 1; n <= H; n++) {
        let a = 0, b = 0;
        for (let i = 0; i < N; i++) { const th = (2 * Math.PI * n * i) / N; a += shape[i] * Math.cos(th); b += shape[i] * Math.sin(th); }
        re[n] = (2 * a) / N; im[n] = (2 * b) / N;
      }
    }
    return [re, im];
  }
  lfo.coeffs = baseCoeffs();
  lfo.start = () => {
    const ctx = k.ctx;
    const t = ctx.currentTime + 0.01;
    const period = lfo.steps * k.env.stepDur();
    const ph = k.env.phase(lfo.steps, t);
    const [re0, im0] = lfo.coeffs;
    const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
    for (let n = 1; n <= H; n++) {
      const d = 2 * Math.PI * n * ph;
      re[n] = re0[n] * Math.cos(d) + im0[n] * Math.sin(d);
      im[n] = -re0[n] * Math.sin(d) + im0[n] * Math.cos(d);
    }
    const o = k.n(ctx.createOscillator());
    o.setPeriodicWave(ctx.createPeriodicWave(re, im));
    o.frequency.value = 1 / period;
    o.connect(out);
    o.start(t);
    if (lfo.osc) { try { lfo.osc.stop(t); } catch { /* ok */ } }
    lfo.osc = o;
  };
  lfo.setSteps = (s) => { if (s !== lfo.steps) { lfo.steps = s; lfo.start(); } };
  lfo.start();
  return lfo;
}

/** Gate pattern as one cycle sampled at 512 points (soft edges keep the harmonics tame). */
function gateShape(pattern) {
  const N = 512, out = new Float32Array(N), per = N / pattern.length, edge = per * 0.08;
  for (let i = 0; i < N; i++) {
    const s = Math.floor(i / per), pos = i - s * per;
    const on = pattern[s] === 'x';
    const nextOn = pattern[(s + 1) % pattern.length] === 'x';
    let v = on ? 1 : 0;
    if (on && !nextOn && pos > per - edge) v = (per - pos) / edge;
    if (!on && nextOn && pos > per - edge) v = 1 - (per - pos) / edge;
    out[i] = v;
  }
  return out;
}

// one cycle of the pitch shifter's movement: position (0..1) and opening of its two read heads, half a cycle apart
const CYCLE = 2048, cycles = new Map();
function cycleBuffer(ctx) {
  if (!cycles.has(ctx.sampleRate)) {
    const b = ctx.createBuffer(4, CYCLE, ctx.sampleRate);
    for (let ch = 0; ch < 4; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < CYCLE; i++) { const at = (i / CYCLE + (ch > 1 ? 0.5 : 0)) % 1; d[i] = ch % 2 ? Math.sin(Math.PI * at) ** 2 : at; }
    }
    cycles.set(ctx.sampleRate, b);
  }
  return cycles.get(ctx.sampleRate);
}
/**
 * Delay-line pitch shifter: two read heads that move along the delay and jump back while they are silent.
 * ratio 1 = unchanged, 0.5 = octave down, 2 = octave up, -1 = backwards. The movement comes from a looped
 * buffer: an oscillator's sawtooth has ripples that shake the heads, heard as a rasp.
 */
function shifter(k, input, window) {
  const move = k.n(k.ctx.createBufferSource()), split = k.n(k.ctx.createChannelSplitter(4));
  move.buffer = cycleBuffer(k.ctx);
  move.loop = true;
  move.connect(split);
  move.start();
  const taps = [0, 2].map((ch) => {
    const scale = k.g(window);
    const d = k.delay(4, 0.003);
    const vca = k.g(0);
    split.connect(scale, ch).connect(d.delayTime);
    split.connect(vca.gain, ch + 1);
    input.connect(d).connect(vca);
    return { d, scale, vca };
  });
  const out = k.g();
  taps.forEach((t) => t.vca.connect(out));
  const sh = { out, window, ratio: 1 };
  const freqFor = (r) => Math.max(1e-4, Math.abs(1 - r) / sh.window) * CYCLE / k.ctx.sampleRate; // as a playback rate
  sh.setRatio = (r, t = k.ctx.currentTime, glide = 0) => {
    sh.ratio = r;
    const up = r > 1, way = `${up} ${sh.window}`;
    if (way !== sh.way) {
      // up and down read in opposite directions: silent for a moment while that turns round
      const turn = sh.way === undefined ? t : t + 0.007;
      if (turn > t) { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.0015); out.gain.setTargetAtTime(1, turn, 0.003); }
      taps.forEach((x) => {
        x.scale.gain.setValueAtTime(up ? -sh.window : sh.window, turn);
        x.d.delayTime.setValueAtTime(up ? 0.003 + sh.window : 0.003, turn);
      });
      sh.way = way;
    }
    const f = freqFor(r), rate = move.playbackRate;
    rate.cancelScheduledValues(t);
    if (glide > 0) { rate.setValueAtTime(rate.value, t); rate.linearRampToValueAtTime(f, t + glide); }
    else rate.setValueAtTime(f, t);
  };
  return sh;
}

/**
 * An effect made of grains: one processor with three controls (a, b, c) that knows the song's grid. Until the module
 * is there the track goes through as it is; the engine builds the effect again then.
 */
function grains(k, mode, apply) {
  if (!k.env.grains) { k.input.connect(k.output); return () => {}; }
  const node = k.grain = k.n(new AudioWorkletNode(k.ctx, 'gb-grainfx', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { mode } }));
  node.stop = () => node.port.postMessage('end'); // (what the kit calls when the effect goes)
  k.input.connect(node).connect(k.output);
  const prm = (x) => node.parameters.get(x), at = () => tNow();
  const to = Object.fromEntries(['a', 'b', 'c'].map((x) => [x, (v) => prm(x).setValueAtTime(v, at())]));
  k.resync = () => { const t = k.ctx.currentTime; prm('step').setValueAtTime(k.env.stepDur(), t); prm('beat').setValueAtTime(k.env.gridTime(16, t), t); };
  k.resync();
  return (v) => apply(v, to);
}

/* ---------- the effects ---------- */

const BUILD = {
  filterdrive(k) {
    const lp = k.biq('lowpass'), pre = k.g(), sh = k.shaper(driveCurve(1), '2x'), post = k.g();
    k.input.connect(lp).connect(pre).connect(sh).connect(post).connect(k.output);
    return (v) => {
      sv(lp.frequency, Math.min(conv.cutoff(v[0]), k.ctx.sampleRate / 2 - 100));
      sv(lp.Q, (v[1] / 255) * 20);
      sv(pre.gain, 0.3 + (v[2] / 255) * 6);
      sv(post.gain, 1 / (0.6 + (v[2] / 255) * 1.6));
    };
  },
  multifilter(k) {
    const f = [k.biq('lowpass'), k.biq('lowpass'), k.biq('lowpass'), k.biq('lowpass')];
    k.input.connect(f[0]).connect(f[1]).connect(f[2]).connect(f[3]).connect(k.output);
    return (v) => {
      const type = ['lowpass', 'bandpass', 'highpass'][v[0]];
      const fc = Math.min(conv.cutoff(v[1]), k.ctx.sampleRate / 2 - 100);
      // fully open it lets everything through: the last bytes take the bump at the edge away (3 dB on a kick at HP 20 Hz)
      const open = type === 'bandpass' ? 0 : Math.max(0, 1 - (type === 'lowpass' ? 255 - v[1] : v[1]) / 24);
      const q = (dB) => dB + (-2.7 - dB) * open;
      f.forEach((x, i) => {
        x.type = type; sv(x.frequency, fc);
        sv(x.Q, i === 0 ? (type === 'bandpass' ? 1 + (v[2] / 255) * 12 : q(0.5 + (v[2] / 255) * 14)) : (type === 'bandpass' ? 1 : q(0.54)));
      });
      sv(k.output.gain, type === 'bandpass' ? 2 : 1);
    };
  },
  wobble(k) {
    const f1 = k.biq('lowpass', 900), f2 = k.biq('lowpass', 900);
    k.input.connect(f1).connect(f2).connect(k.output);
    const lfo = syncLfo(k, 'sine', 4);
    const dep = k.g(0);
    lfo.out.connect(dep); dep.connect(f1.detune); dep.connect(f2.detune);
    k.resync = () => lfo.start();
    return (v) => {
      lfo.setSteps(LFO_STEPS[v[0]]);
      sv(dep.gain, (v[1] / 255) * 2600);
      sv(f1.Q, 0.5 + (v[2] / 255) * 14); sv(f2.Q, 0.6);
    };
  },
  isolator(k) {
    const lo = k.biq('lowshelf', 250), mid = k.biq('peaking', 1000, 0.8), hi = k.biq('highshelf', 4000);
    k.input.connect(lo).connect(mid).connect(hi).connect(k.output);
    return (v) => { sv(lo.gain, fxConv.isoDb(v[0])); sv(mid.gain, fxConv.isoDb(v[1])); sv(hi.gain, fxConv.isoDb(v[2])); };
  },
  eq(k) {
    const lo = k.biq('lowshelf', 120), mid = k.biq('peaking', 1000, 0.8), hi = k.biq('highshelf', 6000);
    k.input.connect(lo).connect(mid).connect(hi).connect(k.output);
    return (v) => { sv(lo.gain, fxConv.eqDb(v[0])); sv(mid.gain, fxConv.eqDb(v[1])); sv(hi.gain, fxConv.eqDb(v[2])); };
  },
  touchwah(k) {
    const bp = k.biq('bandpass', 400, 5);
    const follow = k.shaper(absCurve()), smooth = k.biq('lowpass', 9, 0.5), sens = k.g();
    k.input.connect(follow).connect(smooth).connect(sens).connect(bp.detune);
    const wet = k.g(1.8), dry = k.g(0.3);
    k.input.connect(bp).connect(wet).connect(k.output);
    k.input.connect(dry).connect(k.output);
    return (v) => {
      sv(sens.gain, (v[0] / 255) * 14000);
      sv(bp.frequency, fxConv.wahFreq(v[1]));
      sv(bp.Q, 1 + (v[2] / 255) * 14);
    };
  },
  saturator(k) {
    const pre = k.g(), sh = k.shaper(tanhCurve(2), '2x'), lp = k.biq('lowpass'), post = k.g();
    k.input.connect(pre).connect(sh).connect(lp).connect(post);
    const setMix = k.dryWet(post);
    return (v) => {
      sv(pre.gain, 0.5 + (v[0] / 255) * 5);
      sv(post.gain, 1 / (0.7 + (v[0] / 255) * 1.3));
      sv(lp.frequency, Math.min(conv.cutoff(v[1]), k.ctx.sampleRate / 2 - 100));
      setMix(v[2] / 255);
    };
  },
  overdrive(k) {
    const hp = k.biq('highpass', 80), pre = k.g(), sh = k.shaper(asymCurve(3), '2x'), mid = k.biq('peaking', 800, 0.7, 4), lp = k.biq('lowpass'), lvl = k.g();
    k.input.connect(hp).connect(pre).connect(sh).connect(mid).connect(lp).connect(lvl).connect(k.output);
    return (v) => {
      sv(pre.gain, 1 + (v[0] / 255) * 12);
      sv(lp.frequency, 800 * 2 ** ((v[1] / 255) * 4.3));
      sv(lvl.gain, conv.level(v[2]) * 0.8);
    };
  },
  distortion(k) {
    const hp = k.biq('highpass', 120), pre = k.g(), sh = k.shaper(hardCurve(1)), lp = k.biq('lowpass'), lvl = k.g();
    k.input.connect(hp).connect(pre).connect(sh).connect(lp).connect(lvl).connect(k.output);
    return (v) => {
      sv(pre.gain, 2 + (v[0] / 255) * 60);
      sv(lp.frequency, 600 * 2 ** ((v[1] / 255) * 4.5));
      sv(lvl.gain, conv.level(v[2]) * 0.7);
    };
  },
  crusher(k) {
    let node, setBits;
    if (k.env.worklet) {
      node = k.n(new AudioWorkletNode(k.ctx, 'gb-crush', { outputChannelCount: [2] }));
      setBits = (step, bits) => { const t = tNow(); sv(node.parameters.get('step'), step); node.parameters.get('bits').setValueAtTime(bits, t); };
    } else {
      node = k.shaper(bitCurve(8));
      setBits = (step, bits) => { node.curve = bitCurve(bits); };
    }
    const lp = k.biq('lowpass', 16000);
    k.input.connect(node).connect(lp);
    const setMix = k.dryWet(lp);
    return (v) => {
      const step = fxConv.crushStep(v[0]);
      setBits(step, fxConv.bits(v[1]));
      sv(lp.frequency, Math.min(k.ctx.sampleRate / 2 - 100, (k.ctx.sampleRate / step) * 0.9 + 400));
      setMix(v[2] / 255);
    };
  },
  lofi(k) {
    const hp = k.biq('highpass', 140), sh = k.shaper(bitCurve(8)), lp = k.biq('lowpass'), lp2 = k.biq('lowpass');
    k.input.connect(hp).connect(sh).connect(lp).connect(lp2);
    const setMix = k.dryWet(lp2);
    return (v) => {
      sh.curve = bitCurve(fxConv.bits(v[0]));
      const fc = Math.min(conv.cutoff(v[1]), k.ctx.sampleRate / 2 - 100);
      sv(lp.frequency, fc); sv(lp2.frequency, fc);
      setMix(v[2] / 255);
    };
  },
  vinyl(k) {
    const hp = k.biq('highpass', 70), lp = k.biq('lowpass'), d = k.delay(0.05, 0.006);
    const rpm = k.osc('sine', 0.55), wow = k.g(0);
    rpm.connect(wow).connect(d.delayTime);
    k.input.connect(hp).connect(lp).connect(d).connect(k.output);
    const cr = k.n(k.ctx.createBufferSource());
    cr.buffer = crackleBuffer(k.ctx); cr.loop = true; cr.start();
    const crG = k.g(0), crLp = k.biq('lowpass', 7000);
    cr.connect(crLp).connect(crG).connect(k.selfNoise()).connect(k.output);
    return (v) => {
      sv(lp.frequency, 1500 * 2 ** ((v[0] / 255) * 3.5));
      sv(crG.gain, (v[1] / 255) * 0.35);
      sv(wow.gain, (v[2] / 255) * 0.0022);
    };
  },
  cassette(k) {
    const pre = k.g(1.3), sh = k.shaper(tanhCurve(1.5)), lp = k.biq('lowpass'), hp = k.biq('highpass', 55), d = k.delay(0.05, 0.008);
    const wowO = k.osc('sine', 0.4), flutO = k.osc('sine', 9), wow = k.g(0), flut = k.g(0);
    wowO.connect(wow).connect(d.delayTime); flutO.connect(flut).connect(d.delayTime);
    k.input.connect(pre).connect(sh).connect(lp).connect(hp).connect(d).connect(k.output);
    const hiss = k.n(k.ctx.createBufferSource());
    hiss.buffer = noiseBuffer(k.ctx); hiss.loop = true; hiss.start();
    const hissF = k.biq('bandpass', 6000, 0.4), hissG = k.g(0);
    hiss.connect(hissF).connect(hissG).connect(k.selfNoise()).connect(k.output);
    return (v) => {
      sv(lp.frequency, 2500 * 2 ** ((v[0] / 255) * 2.6));
      sv(hissG.gain, (v[1] / 255) * 0.05);
      sv(wow.gain, (v[2] / 255) * 0.003); sv(flut.gain, (v[2] / 255) * 0.00025);
    };
  },
  chorus(k) {
    const d1 = k.delay(0.05, 0.012), d2 = k.delay(0.05, 0.017);
    const lfo = k.osc('sine', 0.5), dep = k.g(), inv = k.g(-1);
    lfo.connect(dep); dep.connect(d1.delayTime); dep.connect(inv).connect(d2.delayTime);
    const m = k.n(k.ctx.createChannelMerger(2));
    k.input.connect(d1).connect(m, 0, 0); k.input.connect(d2).connect(m, 0, 1);
    const setMix = k.dryWet(m);
    return (v) => {
      sv(lfo.frequency, 0.05 + (v[0] / 255) * 4);
      sv(dep.gain, (v[1] / 255) * 0.004);
      setMix(v[2] / 255);
    };
  },
  ensemble(k) {
    const d1 = k.delay(0.05, 0.0035), d2 = k.delay(0.05, 0.0035);
    const lfo = k.osc('triangle', 0.5), dep = k.g(), inv = k.g(-1);
    lfo.connect(dep); dep.connect(d1.delayTime); dep.connect(inv).connect(d2.delayTime);
    const tone = k.biq('lowpass', 9000);
    const m = k.n(k.ctx.createChannelMerger(2));
    k.input.connect(tone); tone.connect(d1).connect(m, 0, 0); tone.connect(d2).connect(m, 0, 1);
    const setMix = k.dryWet(m);
    const MODES = [[0.5, 0.0018], [0.85, 0.0019], [9.5, 0.0003]];
    return (v) => {
      const [rate, depth] = MODES[v[0]];
      sv(lfo.frequency, rate);
      sv(dep.gain, depth * (0.3 + (v[1] / 255) * 0.7));
      setMix(v[2] / 255);
    };
  },
  flanger(k) {
    const d = k.delay(0.05, 0.004), fbG = k.g(0), lfo = k.osc('sine', 0.2), dep = k.g();
    lfo.connect(dep).connect(d.delayTime);
    k.input.connect(d); d.connect(fbG).connect(d);
    const wet = k.g(0.7), dry = k.g(0.7);
    k.input.connect(dry).connect(k.output); d.connect(wet).connect(k.output);
    return (v) => {
      sv(lfo.frequency, 0.03 + (v[0] / 255) * 3);
      sv(dep.gain, (v[1] / 255) * 0.0028);
      sv(fbG.gain, (v[2] / 255) * 0.9);
    };
  },
  phaser(k) {
    const freqs = [240, 480, 900, 1500, 2300, 3400];
    const stages = freqs.map((f) => k.biq('allpass', f, 0.6));
    const lfo = k.osc('sine', 0.3), dep = k.g();
    lfo.connect(dep);
    stages.forEach((s) => dep.connect(s.detune));
    let n = k.input;
    stages.forEach((s) => { n.connect(s); n = s; });
    const wet = k.g(0.7), dry = k.g(0.7);
    k.input.connect(dry).connect(k.output); n.connect(wet).connect(k.output);
    return (v) => {
      sv(lfo.frequency, 0.03 + (v[0] / 255) * 4);
      sv(dep.gain, (v[1] / 255) * 1800);
      stages.forEach((s) => { sv(s.Q, 0.4 + (v[2] / 255) * 5); });
    };
  },
  tremolo(k) {
    const vca = k.g(1), pan = k.n(k.ctx.createStereoPanner());
    k.input.connect(vca).connect(pan).connect(k.output);
    const lfo = syncLfo(k, 'tri', 2);
    const tremD = k.g(0), panD = k.g(0);
    lfo.out.connect(tremD).connect(vca.gain);
    lfo.out.connect(panD).connect(pan.pan);
    k.resync = () => lfo.start();
    return (v) => {
      lfo.setSteps(LFO_STEPS[v[1]]);
      const d = v[2] / 255;
      if (v[0] === 0) { sv(vca.gain, 1 - d / 2); sv(tremD.gain, d / 2); sv(panD.gain, 0); }
      else { sv(vca.gain, 1); sv(tremD.gain, 0); sv(panD.gain, d); }
    };
  },
  slicer(k) {
    const vca = k.g(1);
    k.input.connect(vca).connect(k.output);
    let lfo = null, last = null, pat = -1;
    const dep = k.g(0);
    dep.connect(vca.gain);
    k.resync = () => lfo?.start();
    return (v) => {
      const steps = 16 * SLICER_STEPS[v[1]];
      if (v[0] !== pat) {
        pat = v[0];
        const shape = gateShape(SLICES[pat]), old = lfo && { lfo, ...last };
        lfo = syncLfo(k, shape, steps);
        // the periodic wave drops DC and is normalised: threshold half-way between its two levels
        const m = shape.reduce((a, b) => a + b, 0) / shape.length;
        const M = Math.max(1 - m, m);
        const on = (1 - m) / M, off = -m / M, mid = (on + off) / 2, w = (on - off) * 0.18;
        const gate = k.shaper(curve(`gate${pat}`, (x) => { const t = Math.max(0, Math.min(1, (x - mid + w) / (2 * w))); return t * t * (3 - 2 * t); }));
        const fade = k.g(old ? 0 : 1);
        lfo.out.connect(gate).connect(fade).connect(dep);
        last = { fade };
        // the new pattern takes over in a few ms
        if (old) {
          const end = tNow() + 0.05;
          sv(old.fade.gain, 0, 0.004); sv(fade.gain, 1, 0.004);
          try { old.lfo.osc.stop(end); } catch { /* ok */ }
        }
      } else lfo.setSteps(steps);
      const d = v[2] / 255;
      sv(vca.gain, 1 - d); sv(dep.gain, d);
    };
  },
  ringmod(k) {
    const ring = k.g(0), o = k.osc('sine', 440);
    o.connect(ring.gain);
    k.input.connect(ring);
    const setMix = k.dryWet(ring);
    return (v) => { sv(o.frequency, fxConv.ringFreq(v[0]) * (1 + (v[1] - 128) / 1024)); setMix(v[2] / 255); };
  },
  pitch(k) {
    const sum = k.g(), fbG = k.g(0);
    k.input.connect(sum);
    const sh = shifter(k, sum, 0.07);
    sh.out.connect(fbG).connect(sum);
    const setMix = k.dryWet(sh.out);
    return (v) => { sh.setRatio(2 ** ((v[0] - 12) / 12), tNow()); sv(fbG.gain, (v[1] / 255) * 0.75); setMix(v[2] / 255); };
  },
  downer(k) {
    const sh = shifter(k, k.input, 0.08);
    const lp = k.biq('lowpass', 18000);
    sh.out.connect(lp).connect(k.output);
    const vals = [];
    k.trigger = (at = null) => {
      const t = Math.max(at ?? 0, k.ctx.currentTime + 0.01);
      const dur = fxConv.downTime(vals[1]) / 1000;
      sh.setRatio(1, t);
      sh.setRatio(2 ** (-vals[0] / 12), t, dur);
      lp.frequency.cancelScheduledValues(t);
      lp.frequency.setValueAtTime(18000, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(200, conv.cutoff(vals[2])), t + dur);
    };
    return (v) => { vals.splice(0, 3, ...v); };
  },
  reverse(k) {
    const sum = k.g(), fbG = k.g(0);
    k.input.connect(sum);
    const sh = shifter(k, sum, 0.2);
    sh.out.connect(fbG).connect(sum);
    const setMix = k.dryWet(sh.out);
    let len = 1;
    const apply = () => { sh.window = Math.min(1.9, 2 * REVERSE_STEPS[len] * k.env.stepDur()); sh.setRatio(-1, tNow()); };
    k.retime = apply;
    return (v) => { len = v[0]; apply(); sv(fbG.gain, (v[1] / 255) * 0.7); setMix(v[2] / 255); };
  },
  syncdelay(k) {
    const d = k.jumpDelay(4), fbG = k.g(), tone = k.biq('lowpass', 5000);
    k.input.connect(d.in); d.out.connect(tone).connect(fbG).connect(d.in);
    const wet = k.g(), dry = k.g();
    k.input.connect(dry).connect(k.output); tone.connect(wet).connect(k.output);
    let time = 3;
    k.retime = () => d.set(Math.min(3.9, DELAY_STEPS[time] * k.env.stepDur()));
    return (v) => { time = v[0]; k.retime(); sv(fbG.gain, (v[1] / 255) * 0.88); sv(wet.gain, v[2] / 255); };
  },
  pingpong(k) {
    const mono = k.g(0.7), dL = k.jumpDelay(4), dR = k.jumpDelay(4), fL = k.g(), fR = k.g(), tone = k.biq('lowpass', 6000);
    const m = k.n(k.ctx.createChannelMerger(2));
    k.input.connect(mono).connect(tone).connect(dL.in);
    dL.out.connect(m, 0, 0); dL.out.connect(fL).connect(dR.in);
    dR.out.connect(m, 0, 1); dR.out.connect(fR).connect(dL.in);
    const wet = k.g(), dry = k.g();
    k.input.connect(dry).connect(k.output); m.connect(wet).connect(k.output);
    let time = 3;
    k.retime = () => {
      const t = Math.min(3.9, DELAY_STEPS[time] * k.env.stepDur());
      dL.set(t); dR.set(t);
    };
    return (v) => { time = v[0]; k.retime(); sv(fL.gain, (v[1] / 255) * 0.85); sv(fR.gain, (v[1] / 255) * 0.85); sv(wet.gain, v[2] / 255); };
  },
  tapeecho(k) {
    const d = k.delay(2, 0.18), lp = k.biq('lowpass', 3200), hp = k.biq('highpass', 140), sat = k.shaper(tanhCurve(1.4)), fbG = k.g();
    const wowO = k.osc('sine', 0.7), flutO = k.osc('sine', 6.3), wow = k.g(0.0012), flut = k.g(0.00015);
    wowO.connect(wow).connect(d.delayTime); flutO.connect(flut).connect(d.delayTime);
    k.input.connect(d); d.connect(lp).connect(hp).connect(sat).connect(fbG).connect(d);
    const wet = k.g(), dry = k.g();
    k.input.connect(dry).connect(k.output); sat.connect(wet).connect(k.output);
    return (v) => {
      d.delayTime.setTargetAtTime(fxConv.echoTime(v[0]) / 1000, tNow(), 0.15);
      sv(fbG.gain, (v[1] / 255) * 1.08);
      sv(wet.gain, (v[2] / 255) * 0.9);
    };
  },
  cloud(k) {
    const RATIO = [1, 1.31, 1.73, 2.11];
    const pre = k.g(0.5);
    k.input.connect(pre);
    const m = k.n(k.ctx.createChannelMerger(2));
    const lines = RATIO.map((r, i) => {
      const d = k.delay(2, 0.1 * r), lp = k.biq('lowpass', 4200), fbG = k.g();
      const o = k.osc('sine', 0.11 + i * 0.07), dep = k.g(0.003);
      o.connect(dep).connect(d.delayTime);
      pre.connect(d); d.connect(lp);
      lp.connect(m, 0, i % 2);
      return { d, lp, fbG, r };
    });
    lines.forEach((l, i) => { l.lp.connect(l.fbG); l.fbG.connect(lines[(i + 1) % 4].d); });
    const setMix = k.dryWet(m);
    return (v) => {
      const base = 0.04 + (v[0] / 255) * 0.36;
      lines.forEach((l) => { l.d.delayTime.setTargetAtTime(base * l.r, tNow(), 0.1); sv(l.fbG.gain, (v[1] / 255) * 0.82); });
      setMix(v[2] / 255);
    };
  },
  reverb(k) {
    const cv = k.verb(), lp = k.biq('lowpass'), pre = k.delay(0.1, 0.012);
    k.input.connect(pre).connect(cv.in); cv.out.connect(lp);
    const setMix = k.dryWet(lp, 0.8);
    let size = -1;
    return (v) => {
      const q = Math.round(v[0] / 16);
      if (q !== size) { size = q; cv.set(makeIR(k.ctx, fxConv.verbLen(q * 16))); }
      sv(lp.frequency, Math.min(conv.cutoff(v[1]), k.ctx.sampleRate / 2 - 100));
      setMix(v[2] / 255);
    };
  },
  gated(k) {
    const cv = k.verb(), lp = k.biq('lowpass'), hp = k.biq('highpass', 200);
    k.input.connect(hp).connect(cv.in); cv.out.connect(lp);
    const setMix = k.dryWet(lp, 0.8);
    let len = -1;
    return (v) => {
      const q = Math.round(v[0] / 16);
      if (q !== len) { len = q; cv.set(makeIR(k.ctx, fxConv.gateLen(q * 16) / 1000, true)); }
      sv(lp.frequency, Math.min(conv.cutoff(v[1]), k.ctx.sampleRate / 2 - 100));
      setMix(v[2] / 255);
    };
  },
  resonator(k) {
    // a bank of narrow band-passes on the harmonics (no feedback loop, so any pitch works)
    const H = [[1, 1], [2, 0.7], [3, 0.5], [4, 0.4], [5, 0.3], [6, 0.25]];
    const sum = k.g(1);
    const bands = H.map(([n, a]) => { const b = k.biq('bandpass', 100 * n, 30); const g = k.g(a); k.input.connect(b).connect(g).connect(sum); return { b, n }; });
    const makeup = k.g(4);
    sum.connect(makeup);
    const setMix = k.dryWet(makeup);
    return (v) => {
      const f = fxConv.resoRoot(v[0]);
      const q = 5 + (v[1] / 255) ** 2 * 300;
      bands.forEach(({ b, n }) => { sv(b.frequency, Math.min(f * n, k.ctx.sampleRate / 2 - 100)); sv(b.Q, q); });
      sv(makeup.gain, 1.5 + Math.sqrt(q) * 0.5);
      setMix(v[2] / 255);
    };
  },
  chordreso(k) {
    const sum = k.g(1);
    const notes = [0, 7, 12];
    const bands = [];
    notes.forEach((semi, i) => [1, 2, 3].forEach((n) => {
      const b = k.biq('bandpass', 200, 40), g = k.g((i === 0 ? 1 : 0.7) / n);
      k.input.connect(b).connect(g).connect(sum);
      bands.push({ b, semi, n });
    }));
    const makeup = k.g(4);
    sum.connect(makeup);
    const setMix = k.dryWet(makeup);
    return (v) => {
      const root = 130.81 * 2 ** (v[0] / 12);
      const q = 8 + (v[1] / 255) ** 2 * 300;
      bands.forEach(({ b, semi, n }) => { sv(b.frequency, Math.min(root * 2 ** (semi / 12) * n, k.ctx.sampleRate / 2 - 100)); sv(b.Q, q); });
      sv(makeup.gain, 1 + Math.sqrt(q) * 0.4);
      setMix(v[2] / 255);
    };
  },
  graincloud: (k) => grains(k, 'cloud', (v, set) => { set.a(v[0] / 255); set.b(v[1] / 255); set.c(v[2] / 255); }),
  grainhold(k) {
    const set = grains(k, 'hold', (v, to) => { to.a(v[0] / 255); to.b(v[1] / 255); to.c(v[2] / 255); });
    // (caught from the moment it is switched on; a second time catches anew)
    let n = 0;
    k.trigger = (at = null) => { k.grain?.parameters.get('on').setValueAtTime(++n, Math.max(at ?? 0, k.ctx.currentTime)); };
    k.transport = (on, t) => { if (!on) k.grain?.parameters.get('on').setValueAtTime(0, t); };
    return set;
  },
  grainbeat: (k) => grains(k, 'sync', (v, set) => { set.a(DELAY_STEPS[v[0]]); set.b(v[1] / 255); set.c(v[2] / 255); }),
  graindelay: (k) => grains(k, 'delay', (v, set) => { set.a(DELAY_STEPS[v[0]]); set.b(v[1]); set.c(v[2] / 255); }),
  looper(k) {
    const cap = k.g(0), d = k.delay(6), fbG = k.g(0);
    k.input.connect(cap).connect(d); d.connect(fbG).connect(d);
    const setMix = k.dryWet(d);
    const vals = [2, 230, 255];
    const len = () => Math.min(5.9, LOOP_STEPS[vals[0]] * k.env.stepDur());
    k.trigger = (at = null) => {
      // start on the next step of the grid, catch one loop length, then let it circulate
      const t = k.env.gridTime(1, Math.max(at ?? 0, k.ctx.currentTime) + 0.005);
      const L = len();
      d.delayTime.setValueAtTime(L, t);
      cap.gain.cancelScheduledValues(t); fbG.gain.cancelScheduledValues(t);
      // caught with soft edges (2 ms), or every round would click
      cap.gain.setTargetAtTime(1, t, 0.0007); cap.gain.setTargetAtTime(0, t + L - 0.003, 0.0007);
      fbG.gain.setValueAtTime(0, t); fbG.gain.setValueAtTime(0.5 + (vals[1] / 255) * 0.5, t + L);
    };
    return (v) => { vals.splice(0, 3, ...v); setMix(v[2] / 255); }; // decay applies to the next catch
  },
  stutter(k) {
    const cap = k.g(0), d = k.delay(2), fbG = k.g(0), dry = k.g(1), wet = k.g(0);
    k.input.connect(dry).connect(k.output);
    k.input.connect(cap).connect(d); d.connect(fbG).connect(d); d.connect(wet).connect(k.output);
    const vals = [1, 160, 255];
    let next = 0;
    const schedule = () => {
      const now = k.ctx.currentTime;
      const sd = k.env.stepDur();
      const beat = 4 * sd;
      if (next < now) next = k.env.gridTime(4, now + 0.01);
      while (next < now + 0.25) {
        const tb = next;
        next += beat;
        if (Math.random() > vals[1] / 255) continue;
        const L = STUTTER_STEPS[vals[0]] * sd;
        const ts = tb + (Math.random() < 0.5 ? 0 : 2 * sd);
        const m = vals[2] / 255;
        d.delayTime.setValueAtTime(L, ts);
        cap.gain.setTargetAtTime(1, ts, 0.0007); cap.gain.setTargetAtTime(0, ts + L - 0.003, 0.0007);
        fbG.gain.setValueAtTime(0, ts); fbG.gain.setValueAtTime(1, ts + L); fbG.gain.setValueAtTime(0, tb + beat + 0.008);
        dry.gain.setTargetAtTime(1 - m, ts + L, 0.001); dry.gain.setTargetAtTime(1, tb + beat, 0.001);
        wet.gain.setTargetAtTime(m, ts + L, 0.001); wet.gain.setTargetAtTime(0, tb + beat, 0.001);
      }
    };
    k.timer(schedule, 40);
    k.resync = () => { next = 0; };
    return (v) => { vals.splice(0, 3, ...v); };
  },
  tapestop(k) {
    const d = k.delay(4, 0), lp = k.biq('lowpass', 20000), vca = k.g(1);
    k.input.connect(d).connect(lp).connect(vca);
    const setMix = k.dryWet(vca);
    const vals = [2, 200, 255];
    k.trigger = (at = null) => {
      const t = Math.max(at ?? 0, k.ctx.currentTime + 0.01);
      const T = Math.min(4, TAPESTOP_STEPS[vals[0]] * k.env.stepDur());
      const N = 64, c = new Float32Array(N);
      for (let i = 0; i < N; i++) { const tau = (i / (N - 1)) * T; c[i] = (tau * tau) / (2 * T); }
      d.delayTime.cancelScheduledValues(t); d.delayTime.setValueCurveAtTime(c, t, T);
      vca.gain.cancelScheduledValues(t); vca.gain.setValueAtTime(1, t); vca.gain.setValueAtTime(1, t + T * 0.8); vca.gain.linearRampToValueAtTime(0, t + T);
      lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(20000, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(150, conv.cutoff(vals[1]) / 8), t + T);
    };
    return (v) => { vals.splice(0, 3, ...v); setMix(v[2] / 255); };
  },
  backspin(k) {
    const d = k.delay(4, 0), vca = k.g(1);
    k.input.connect(d).connect(vca);
    const setMix = k.dryWet(vca);
    const vals = [1, 150, 255];
    k.trigger = (at = null) => {
      const t = Math.max(at ?? 0, k.ctx.currentTime + 0.01);
      const T = Math.min(1, BACKSPIN_STEPS[vals[0]] * k.env.stepDur());
      const S = 1 + (vals[1] / 255) * 2;
      const N = 64, c = new Float32Array(N);
      for (let i = 0; i < N; i++) { const tau = (i / (N - 1)) * T; c[i] = tau + S * (tau - (tau * tau) / (2 * T)); }
      d.delayTime.cancelScheduledValues(t); d.delayTime.setValueCurveAtTime(c, t, T);
      vca.gain.cancelScheduledValues(t); vca.gain.setValueAtTime(1, t); vca.gain.setValueAtTime(1, t + T * 0.7); vca.gain.linearRampToValueAtTime(0, t + T);
    };
    return (v) => { vals.splice(0, 3, ...v); setMix(v[2] / 255); };
  },
  sidechain(k) {
    const vca = k.g(1);
    k.input.connect(vca).connect(k.output);
    const vals = [0, 200, 70];
    k.duck = (t, level) => {
      const g = vca.gain;
      const at = Math.max(t, k.ctx.currentTime);
      const depth = (vals[1] / 255) * (0.55 + 0.45 * Math.min(1, level));
      const rel = (30 + vals[2] * 3) / 1000;
      g.cancelScheduledValues(at);
      g.setTargetAtTime(1 - depth, at, 0.002);
      g.setTargetAtTime(1, at + 0.012, rel / 3);
    };
    return (v) => { vals.splice(0, 3, ...v); };
  },
  compressor(k) {
    const c = k.n(k.ctx.createDynamicsCompressor()), make = k.g();
    sv(c.knee, 6); sv(c.attack, 0.003);
    k.input.connect(c).connect(make);
    const setMix = k.dryWet(make);
    return (v) => {
      const a = v[0] / 255;
      // (its own make-up gain follows in steps of 128 samples: slowly, or it buzzes)
      sv(c.threshold, -2 - a * 46, 0.04); sv(c.ratio, 2 + a * 14, 0.04);
      sv(c.release, (20 + v[1] * 3) / 1000);
      sv(make.gain, 1 + a * 2.5, 0.04);
      setMix(v[2] / 255);
    };
  },
};

export const FX_TRIGGERED = ['looper', 'downer', 'tapestop', 'backspin', 'grainhold'];

export function createFx(env, type, values) {
  svCtx = env.ctx;
  const k = kit(env);
  const build = BUILD[type];
  const set = build ? build(k) : (k.input.connect(k.output), () => {});
  const vals = [...values];
  const fx = {
    type,
    input: k.input,
    output: k.output,
    values: vals,
    /** at: the audio time the new value belongs to (a tracker command or motion step); none = now. */
    set(i, v, at = null) { vals[i] = v; svCtx = env.ctx; svAt = at; try { set(vals); } finally { svAt = null; } },
    trigger: k.trigger,
    duck: k.duck,
    retime() { svCtx = env.ctx; k.retime?.(); k.resync?.(); set(vals); },
    resync() { k.resync?.(); },
    /** The song starts or stops: its own noise fades in or out. */
    transport(on, t) { k.transport?.(on, t); for (const x of k.gates) { x.gain.cancelScheduledValues(t); x.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.05 : 0.06); } },
    dispose: k.dispose,
  };
  set(vals);
  return fx;
}
