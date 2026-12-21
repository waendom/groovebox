import { sourceGain } from '../state/levels.js';
// MacrySyn voice: a macro oscillator in the spirit of Mutable Instruments Plaits. One model at a
// time (VA, FOLD, FM, FORMANT, HARMONIC, CHORD, SWARM, NOISE), each played with the same three
// knobs HARMONICS, TIMBRE and MORPH; then DEGRADE (fewer bits) and a low pass gate: COLOR 0 is a
// plain VCA, turned up the gate also closes like a filter as the note decays (DECAY).
// Same interface as the other voices (noteOn, noteOff, setCutoff, vibrato, pan, slide, mods).
import { conv, MACRY_MODELS, lowpassQ } from '../state/schema.js';
import { ModBank } from './mods.js';
import { SMOOTH, LineParam, EnvParam } from './smooth.js';
import { noiseBuffer } from './drums.js';
import { planSleep, wake } from './idle.js';

export const F0 = 440 * 2 ** (-9 / 12); // C-4 (note 60): every oscillator is tuned from here in cents
const H = 64; // harmonics of the computed waves

const bitCurves = new Map();
function bitCurve(bits) {
  if (bitCurves.has(bits)) return bitCurves.get(bits);
  const q = 2 ** (bits - 1);
  const c = new Float32Array(8192);
  for (let i = 0; i < c.length; i++) { const x = (i / (c.length - 1)) * 2 - 1; c[i] = Math.round(x * q) / q; }
  bitCurves.set(bits, c);
  return c;
}
let foldCurve = null;
/** The wavefolder: the input stands for drive × signal / 8, folded back up to four times. */
function fold() {
  if (foldCurve) return foldCurve;
  foldCurve = new Float32Array(4096);
  for (let i = 0; i < foldCurve.length; i++) foldCurve[i] = Math.sin(4 * Math.PI * ((i / (foldCurve.length - 1)) * 2 - 1));
  return foldCurve;
}

/** A wave from harmonic amplitudes amp(k) (k = 1..H), sine phase. */
function wave(ctx, amp) {
  const re = new Float32Array(H + 1), im = new Float32Array(H + 1);
  for (let k = 1; k <= H; k++) im[k] = amp(k);
  return ctx.createPeriodicWave(re, im, { disableNormalization: false });
}
const saw = (k) => ((k % 2 ? 1 : -1) * 2) / (Math.PI * k);
const pulse = (w) => (k) => (2 / (Math.PI * k)) * Math.sin(Math.PI * k * w);
const tri = (k) => (k % 2 ? (8 / (Math.PI * Math.PI * k * k)) * ((k - 1) / 2 % 2 ? -1 : 1) : 0);
// chords as semitones above the root (four voices)
const CHORD_NOTES = [[0, 12, 24, 36], [0, 7, 12, 19], [0, 5, 7, 12], [0, 3, 7, 12], [0, 4, 7, 12], [0, 3, 7, 10], [0, 4, 7, 11], [0, 4, 7, 10], [0, 3, 10, 14], [0, 4, 9, 14]];
const FM_RATIO = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8];

export class MacryVoice {
  constructor(engine, inst, sends) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.inst = inst;
    this.sends = sends;
    this.note = 60;
    this.build();
  }

  build() {
    this.dispose();
    const ctx = this.ctx;
    const p = this.inst.p;
    this.model = p.model;
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; };
    const src = (x) => { this.all.push(x); this.sources.push(x); x.start(); return x; };
    // pitch in cents (note, tune, glide, slide) and vibrato go into every oscillator's detune
    this.pitch = src(ctx.createConstantSource()); this.pitch.offset.value = 0;
    // PIT, FIN and the table's transpose: cents on top of the note
    this.bendSrc = src(ctx.createConstantSource()); this.bendSrc.offset.value = this.bendC ?? 0; this.bendSrc.connect(this.pitch.offset);
    this.vib = src(ctx.createOscillator()); this.vib.frequency.value = 5.5;
    this.vibGain = g(0); this.vib.connect(this.vibGain);
    this.out = g(1); // the model's sound
    this.crush = ctx.createWaveShaper(); this.all.push(this.crush);
    this.lpg = ctx.createBiquadFilter(); this.all.push(this.lpg); this.lpg.type = 'lowpass';
    this.env = g(0); this.envP = new EnvParam(this.env.gain);
    // the same envelope opens the filter of the gate (COLOR sets by how much)
    this.fenv = src(ctx.createConstantSource()); this.fenv.offset.value = 0; this.fenvP = new EnvParam(this.fenv.offset);
    this.fenvAmt = g(0); this.fenv.connect(this.fenvAmt).connect(this.lpg.detune);
    this.vel = g(1); this.velP = new LineParam(this.vel.gain, 1);
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g(); this.modVca = g(1);
    this.out.connect(this.crush).connect(this.lpg).connect(this.env).connect(this.vel).connect(this.panner).connect(this.vol).connect(this.modVca);
    this.modVca.connect(this.sends[p.route ?? 0] ?? this.sends[0]);
    this.detunes = [];
    this.buildModel(g, src);
    for (const d of this.detunes) { this.pitch.connect(d); this.vibGain.connect(d); }
    this.update();
    this.buildMods();
    planSleep(this, ctx.currentTime + 0.5); // built but not playing yet
  }

  /** The oscillators of the model; they run all the time, a note only moves pitch and envelope. */
  buildModel(g, src) {
    const ctx = this.ctx;
    const osc = (ratio = 1) => { const o = src(ctx.createOscillator()); o.frequency.value = F0 * ratio; this.detunes.push(o.detune); return o; };
    const m = MACRY_MODELS[this.model] ?? 'VA';
    this.parts = {};
    const P = this.parts;
    if (m === 'VA') {
      P.a = osc(); P.b = osc(); P.ga = g(0.45); P.gb = g(0.45);
      P.a.connect(P.ga).connect(this.out); P.b.connect(P.gb).connect(this.out);
    } else if (m === 'FOLD') {
      P.a = osc(); P.drive = g(0.125); P.bias = src(ctx.createConstantSource()); P.biasG = g(0);
      P.sh = ctx.createWaveShaper(); this.all.push(P.sh); P.sh.curve = fold();
      P.lvl = g(0.6);
      P.a.connect(P.drive).connect(P.sh).connect(P.lvl).connect(this.out);
      P.bias.connect(P.biasG).connect(P.sh);
    } else if (m === 'FM') {
      P.car = osc(); P.mod = osc(); P.depth = g(0); P.lvl = g(0.7);
      P.mod.connect(P.depth).connect(P.car.frequency);
      P.car.connect(P.lvl).connect(this.out);
    } else if (m === 'FORMANT' || m === 'HARMONIC') {
      P.a = osc(); P.lvl = g(0.8);
      P.a.connect(P.lvl).connect(this.out);
    } else if (m === 'CHORD') {
      P.v = [0, 1, 2, 3].map(() => osc()); P.lvl = g(0.3);
      P.v.forEach((o) => o.connect(P.lvl));
      P.lvl.connect(this.out);
    } else if (m === 'SWARM') {
      P.v = [0, 1, 2, 3, 4, 5].map(() => osc()); P.gv = P.v.map((o) => { const x = g(0.2); o.connect(x).connect(this.out); return x; });
    } else if (m === 'NOISE') {
      P.n = src(ctx.createBufferSource()); P.n.buffer = noiseBuffer(ctx); P.n.loop = true;
      P.bp = ctx.createBiquadFilter(); this.all.push(P.bp); P.bp.type = 'bandpass';
      P.wet = g(1); P.raw = g(0); P.lvl = g(0.9);
      P.n.connect(P.bp).connect(P.wet).connect(P.lvl);
      P.n.connect(P.raw).connect(P.lvl);
      P.lvl.connect(this.out);
      this.detunes.push(P.bp.detune);
    }
  }

  buildMods() {
    this.modBank?.dispose();
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      volume: [this.modVca.gain], pitch: this.detunes, cutoff: [this.lpg.detune], reso: [this.lpg.Q], pan: [this.panner.pan],
    });
  }

  /** Knob values into the sound (cheap; a new MODEL builds the voice again). */
  update() {
    const p = this.inst.p;
    if (p.model !== this.model) { this.build(); return; }
    const ctx = this.ctx;
    const h = p.harm / 255, t = p.timbre / 255, mo = p.morph / 255;
    const P = this.parts;
    const m = MACRY_MODELS[this.model] ?? 'VA';
    if (m === 'VA') {
      const w = wave(ctx, (k) => (1 - mo) * saw(k) + mo * pulse(0.5 - t * 0.45)(k));
      P.a.setPeriodicWave(w); P.b.setPeriodicWave(w);
      P.b.frequency.value = F0 * 2 ** ((0.07 + h * 11.93) / 12);
    } else if (m === 'FOLD') {
      P.a.setPeriodicWave(wave(ctx, (k) => (k === 1 ? 1 - mo : 0) + mo * tri(k)));
      P.drive.gain.value = (1 + t * 7) / 8 * 0.5;
      P.biasG.gain.value = h * 0.12;
    } else if (m === 'FM') {
      const r = FM_RATIO[Math.min(FM_RATIO.length - 1, Math.floor(h * FM_RATIO.length))];
      P.mod.frequency.value = F0 * r;
      P.mod.setPeriodicWave(wave(ctx, (k) => (k === 1 ? 1 : mo * 0.6 * saw(k) * Math.PI / 2)));
      // depth in Hz at C-4; the detune of the carrier scales it with the note, so the index holds
      P.depth.gain.value = t * t * 8 * F0 * r;
    } else if (m === 'HARMONIC') {
      const c = 1 + h * 23, wdt = 0.6 + t * 10;
      P.a.setPeriodicWave(wave(ctx, (k) => (mo > 0.5 && k % 2 === 0 ? 2 - mo * 2 : 1) * Math.exp(-(((k - c) / wdt) ** 2)) / Math.sqrt(k)));
    } else if (m === 'FORMANT') this.formantWave();
    else if (m === 'CHORD') {
      const notes = CHORD_NOTES[Math.min(CHORD_NOTES.length - 1, Math.floor(h * CHORD_NOTES.length))];
      const inv = Math.floor(t * 4.99); // inversions: the lowest voices go up an octave
      const w = wave(ctx, (k) => (1 - mo) * saw(k) + mo * pulse(0.5)(k));
      P.v.forEach((o, i) => { o.setPeriodicWave(w); o.frequency.value = F0 * 2 ** ((notes[i] + (i < inv ? 12 : 0)) / 12); });
    } else if (m === 'SWARM') {
      const w = wave(ctx, (k) => saw(k) * Math.exp(-(k - 1) * mo * 0.5));
      P.v.forEach((o, i) => {
        o.setPeriodicWave(w);
        const spread = ((i - 2.5) / 2.5) * h * 45; // cents
        const oct = i % 3 === 2 && t > 0.33 ? 12 : i % 3 === 1 && t > 0.66 ? 24 : 0;
        o.frequency.value = F0 * 2 ** ((oct * 100 + spread) / 1200);
        P.gv[i].gain.value = oct ? 0.12 + t * 0.06 : 0.2;
      });
    } else if (m === 'NOISE') {
      P.bp.frequency.value = Math.min(F0 * 2 ** ((t - 0.4) * 5), ctx.sampleRate / 4);
      P.bp.Q.value = 0.5 + h * h * 40;
      P.wet.gain.value = (1 - mo) * (1 + h * 3);
      P.raw.gain.value = mo * 0.5;
    }
    // DEGRADE: fewer bits; COLOR: how far the gate also closes like a filter (up to 6 octaves)
    this.crush.curve = p.degrade > 3 ? bitCurve(Math.round(16 - (p.degrade / 255) * 13)) : null;
    const oct = (p.color / 255) * 6;
    this.lpg.frequency.value = Math.min(16000, this.ctx.sampleRate / 2 - 100) * 2 ** -oct;
    this.lpg.Q.value = 0.5 + (p.color / 255) * 1.5;
    this.fenvAmt.gain.value = oct * 1200;
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
  }

  /** FORMANT: two vowel peaks on the harmonics of the note now playing. */
  formantWave() {
    const p = this.inst.p, P = this.parts;
    const h = p.harm / 255, t = p.timbre / 255, mo = p.morph / 255;
    const f = F0 * 2 ** ((this.note - 60 + (p.tune - 24)) / 12);
    // TIMBRE walks the vowels U O A E I; HARMONICS shifts both peaks; MORPH widens them
    const V = [[300, 870], [450, 800], [750, 1150], [500, 1750], [280, 2250]];
    const x = t * (V.length - 1), i = Math.min(V.length - 2, Math.floor(x)), fr = x - i;
    const sh = 2 ** ((h - 0.5) * 1.5);
    const f1 = (V[i][0] * (1 - fr) + V[i + 1][0] * fr) * sh, f2 = (V[i][1] * (1 - fr) + V[i + 1][1] * fr) * sh;
    const bw = 60 + mo * 400;
    P.a.setPeriodicWave(wave(this.ctx, (k) => Math.exp(-(((k * f - f1) / bw) ** 2)) + 0.6 * Math.exp(-(((k * f - f2) / (bw * 1.3)) ** 2)) + 0.05 / k));
  }

  retime() { this.modBank?.retime(); }

  noteOn(n, vel, t, { glide = null } = {}) {
    wake(this);
    const p = this.inst.p;
    const cents = (n - 60 + (p.tune - 24)) * 100;
    const gl = glide ?? (p.glide * 4) / 1000;
    const pr = this.pitch.offset;
    pr.cancelScheduledValues(t);
    if (gl > 0.001 && this.started) pr.setTargetAtTime(cents, t, gl / 3); else pr.setValueAtTime(cents, t);
    this.cents = cents;
    this.note = n;
    if (MACRY_MODELS[this.model] === 'FORMANT') this.formantWave();
    const d = p.decay >= 255 ? null : Math.max(0.005, (conv.time(p.decay) * 2) / 1000 / 3);
    this.envP.attack(t, 0.002, 0, d);
    this.fenvP.attack(t, 0.002, 0, d);
    this.velP.rampTo(vel, t, SMOOTH.vel);
    this.modBank?.noteOn(t, n, vel);
    this.started = true;
    if (d !== null) planSleep(this, t + 7 * d); // the gate closes by itself after DECAY
  }

  noteOff(t) {
    const p = this.inst.p;
    const tau = Math.max(0.004, Math.min(0.25, p.decay >= 255 ? 0.08 : (conv.time(p.decay) * 2) / 1000 / 3));
    this.envP.release(t, tau);
    this.fenvP.release(t, tau);
    this.modBank?.noteOff(t);
    planSleep(this, t + 7 * tau);
  }

  setCutoff(byte, t) { this.lpg.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t); }
  setReso(byte, t) { this.lpg?.Q.setValueAtTime(lowpassQ(byte), t); }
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
    for (const x of this.all ?? []) { try { x.disconnect(); } catch { /* ok */ } }
    this.all = []; this.sources = []; this.detunes = [];
  }
}
