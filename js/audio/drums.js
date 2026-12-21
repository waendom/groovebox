import { drumGain } from '../state/levels.js';
// Drum synthesis: one-shot voices built per hit from the pad's parameters.
import { conv, DRUM_MODELS, drumAttack, drumHold, padSemis } from '../state/schema.js';

let noise = null;
export function noiseBuffer(ctx) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

const curves = new Map();
export function driveCurve(amount) {
  const key = Math.round(amount * 50);
  if (curves.has(key)) return curves.get(key);
  const k = key * 1.2;
  const c = new Float32Array(1024);
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 2 - 1;
    c[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  curves.set(key, c);
  return c;
}

function decayEnv(param, t, peak, decay, attack = 0.001, hold = 0) {
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(peak, t + attack);
  if (hold > 0) param.setValueAtTime(peak, t + attack + hold);
  param.exponentialRampToValueAtTime(0.0001, t + attack + hold + Math.max(0.005, decay));
}

function noiseSrc(ctx, t, end) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  s.loop = true;
  s.start(t, Math.random() * 1.5);
  s.stop(end);
  return s;
}

function osc(ctx, type, t, end) {
  const o = ctx.createOscillator();
  o.type = type;
  o.start(t);
  o.stop(end);
  return o;
}

function filt(ctx, type, freq, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = Math.min(freq, ctx.sampleRate / 2 - 100);
  f.Q.value = q;
  return f;
}

const WAVE_TYPES = ['sine', 'triangle', 'sawtooth', 'square'];
const DEFAULT_WAVE = { KICK: 0, SNARE: 1, TOM: 0, PERC: 1, FM: 0 };

/**
 * Play one hit. dest = the track's input for this pad's route (FX or DRY).
 * chokes = Map(group -> GainNode) on the track, so a closed hat cuts the open hat.
 * Accent: volumes above 64 (of 7F) are accented, by the ACCENT amount: louder, with more
 * filter envelope, like a bass-line synth's accent.
 */
/** lib: the sample library, for SAMPLE pads. */
export function playDrum(ctx, dest, pad, t, vel, chokes, onOsc = null, lib = null, kit = null) {
  const p = pad.p;
  const f = conv.drumFreq(p.tune);
  const dec = conv.drumDecay(p.decay) / 1000;
  // the pad's amp envelope: ATTACK fades the whole hit in, HOLD keeps the body up before DECAY
  const atk = drumAttack(p), hold = drumHold(p);
  const semis = (p.pitch / 255) * 48;
  const ptime = (1 + p.ptime * 0.8) / 1000;
  const tone = Math.min(18000, 200 * 2 ** (p.tone / 32));
  const nAmt = p.noise / 255;
  const model = DRUM_MODELS[pad.model];
  // SAMPLE pads: DECAY at FF plays the whole sample, else the amp envelope cuts it
  const sbuf = model === 'SAMPLE' && pad.sample && lib ? lib.buffer(ctx, pad.sample, false) : null;
  const srate = 2 ** (padSemis(p.tune) / 12);
  const whole = model === 'SAMPLE' && p.decay >= 250;
  const end = whole && sbuf ? t + atk + sbuf.duration / srate + 0.02 : t + atk + hold + dec + 0.08;
  if (model === 'SAMPLE' && !sbuf) { if (pad.sample) lib?.ensure?.(pad.sample); return; } // nothing to play (yet)
  const wave = WAVE_TYPES[p.wave ?? DEFAULT_WAVE[model] ?? 0];
  // oscillators made for this hit; onOsc lets the kit's pitch modulation reach them
  const mk = (type) => { const o = osc(ctx, type, t, end); onOsc?.(o.detune, end); return o; };
  const acc = Math.max(0, Math.min(1, (vel - 0.79) / 0.21)) * ((p.accent ?? 0) / 255);

  const out = ctx.createGain();
  out.gain.value = conv.level(p.level) * vel * (1 + acc * 0.8) * drumGain(pad, kit);
  if (atk > 0) { const lv = out.gain.value; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(lv, t + atk); }
  const pan = ctx.createStereoPanner();
  pan.pan.value = (p.pan - 128) / 128;
  out.connect(pan).connect(dest);

  // resonant low-pass with its own decay envelope (skipped when fully open and unmodulated)
  let post = out;
  const cutoff = p.cutoff ?? 255;
  const envmod = (p.envmod ?? 0) / 255;
  if (cutoff < 250 || envmod > 0.01) {
    const nyq = ctx.sampleRate / 2 - 100;
    const fc = conv.cutoff(cutoff);
    const top = Math.min(nyq, fc * 2 ** (envmod * 6 * (1 + acc * 0.5)));
    const fdec = conv.drumDecay(p.fdecay ?? 110) / 1000 * (1 - acc * 0.4);
    const f1 = filt(ctx, 'lowpass', Math.min(nyq, fc), 0.7 + ((p.reso ?? 0) / 255) * 17);
    const f2 = filt(ctx, 'lowpass', Math.min(nyq, fc), 0.6);
    for (const x of [f1, f2]) {
      x.frequency.setValueAtTime(top, t);
      x.frequency.setTargetAtTime(Math.min(nyq, fc), t + 0.001, Math.max(0.002, fdec / 3));
    }
    f1.connect(f2).connect(out);
    post = f1;
  }
  let head = post;
  if (p.drive > 3) {
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(p.drive / 255);
    sh.connect(post);
    head = sh;
  }
  const amp = ctx.createGain();
  amp.connect(head);

  const pitched = (type = wave, startMul = 2 ** (semis / 12)) => {
    const o = mk(type);
    o.frequency.setValueAtTime(f * startMul, t);
    o.frequency.exponentialRampToValueAtTime(f, t + ptime);
    return o;
  };
  // the body of the sound (amp, and noise that lasts as long) holds; short clicks do not
  const body = (peak, d, a = 0.001) => decayEnv(amp.gain, t, peak, d, a, hold);
  const noisy = (amount, decay, chain, held = false) => {
    if (amount <= 0.01) return;
    const g = ctx.createGain();
    decayEnv(g.gain, t, amount, decay, 0.001, held ? hold : 0);
    let node = noiseSrc(ctx, t, end);
    for (const c of chain) { node.connect(c); node = c; }
    node.connect(g).connect(head);
  };

  switch (model) {
    case 'SAMPLE': {
      const s = ctx.createBufferSource();
      s.buffer = sbuf;
      s.playbackRate.value = srate;
      onOsc?.(s.detune, end);
      s.connect(amp);
      s.start(t);
      s.stop(end);
      if (whole) { amp.gain.setValueAtTime(1, t); amp.gain.setValueAtTime(1, end - 0.012); amp.gain.linearRampToValueAtTime(0, end); }
      else body(1, dec);
      break;
    }
    case 'KICK': {
      pitched().connect(amp);
      body(1, dec);
      noisy(nAmt * 0.5, 0.006, [filt(ctx, 'highpass', 1500), filt(ctx, 'lowpass', tone)]);
      break;
    }
    case 'SNARE': {
      pitched().connect(amp);
      body(0.9 - nAmt * 0.4, dec * 0.5);
      noisy(nAmt, dec, [filt(ctx, 'highpass', 900), filt(ctx, 'lowpass', tone)], true);
      break;
    }
    case 'HAT': {
      const mix = ctx.createGain();
      mix.gain.value = 0.18;
      [1, 1.342, 1.2312, 1.6532, 1.9523, 2.1523].forEach((r) => {
        const o = mk('square');
        o.frequency.value = f * r;
        o.connect(mix);
      });
      const bp = filt(ctx, 'bandpass', 10000, 0.8);
      const hp = filt(ctx, 'highpass', Math.max(3000, tone * 0.6));
      mix.connect(bp).connect(hp).connect(amp);
      body(1, dec);
      noisy(nAmt * 0.6, dec, [filt(ctx, 'highpass', 6000)], true);
      break;
    }
    case 'CLAP': {
      const n = noiseSrc(ctx, t, end);
      n.connect(filt(ctx, 'bandpass', f, 1.6)).connect(filt(ctx, 'lowpass', tone)).connect(amp);
      const g = amp.gain;
      g.setValueAtTime(0, t);
      for (let k = 0; k < 3; k++) {
        const s = t + k * 0.011;
        g.setValueAtTime(1, s);
        g.exponentialRampToValueAtTime(0.12, s + 0.009);
      }
      g.setValueAtTime(0.85, t + 0.033);
      if (hold > 0) g.setValueAtTime(0.85, t + 0.033 + hold);
      g.exponentialRampToValueAtTime(0.0001, t + 0.033 + hold + dec);
      break;
    }
    case 'TOM': {
      pitched().connect(amp);
      body(1, dec);
      noisy(nAmt * 0.3, 0.02, [filt(ctx, 'bandpass', tone, 1)]);
      break;
    }
    case 'PERC': {
      pitched().connect(amp);
      body(1, dec);
      noisy(Math.max(nAmt, 0.15), 0.01, [filt(ctx, 'bandpass', tone, 1.5)]);
      break;
    }
    case 'FM': {
      const car = mk(wave);
      car.frequency.value = f;
      const m = mk('sine');
      m.frequency.value = f * 1.5;
      const idx = ctx.createGain();
      decayEnv(idx.gain, t, f * (semis / 6 + 0.5), Math.max(ptime * 4, 0.02));
      m.connect(idx).connect(car.frequency);
      car.connect(amp);
      body(1, dec);
      break;
    }
    default: { // NOISE: shakers and sweeps
      const bp = filt(ctx, 'bandpass', tone, 2.5);
      bp.frequency.setValueAtTime(Math.min(16000, tone * 2 ** (semis / 12)), t);
      bp.frequency.exponentialRampToValueAtTime(Math.max(60, tone), t + dec);
      noiseSrc(ctx, t, end).connect(bp).connect(amp);
      body(1, dec, 0.004);
    }
  }

  if (pad.choke) {
    const prev = chokes.get(pad.choke);
    if (prev) { prev.gain.cancelScheduledValues(t); prev.gain.setTargetAtTime(0, t, 0.006); }
    chokes.set(pad.choke, out);
  }
  return out;
}
