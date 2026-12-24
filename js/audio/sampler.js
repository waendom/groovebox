import { sourceGain } from '../state/levels.js';
// Sampler voice (mono, like a tracker track): one sample, played pitched across the keys or
// cut into slices that sit on C-4 upwards. Same interface as SynthVoice so the sequencer
// and the tracker commands treat both alike.
import { conv, SLICE_COUNTS, SLICE_FREE } from '../state/schema.js';
import { cutsOf } from './onsets.js';
import { driveCurve } from './drums.js';
import { ModBank } from './mods.js';
import { SMOOTH, LineParam, EnvParam } from './smooth.js';

const bitCurves = new Map();
function bitCurve(bits) {
  if (bitCurves.has(bits)) return bitCurves.get(bits);
  const q = 2 ** (bits - 1);
  const c = new Float32Array(8192);
  for (let i = 0; i < c.length; i++) { const x = (i / (c.length - 1)) * 2 - 1; c[i] = Math.round(x * q) / q; }
  bitCurves.set(bits, c);
  return c;
}

export class SamplerVoice {
  constructor(engine, inst, sends) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.inst = inst;
    this.sends = sends;
    this.cur = null;
    this.rate = 1;
    this.build();
  }

  build() {
    this.dispose();
    const ctx = this.ctx;
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; };
    this.inG = g();
    this.crush = ctx.createWaveShaper(); this.all.push(this.crush);
    this.filter = ctx.createBiquadFilter(); this.all.push(this.filter);
    this.drive = ctx.createWaveShaper(); this.all.push(this.drive);
    this.env = g(0);
    this.vel = g(1);
    this.envP = new EnvParam(this.env.gain);
    this.velP = new LineParam(this.vel.gain, 1);
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g();
    this.modVca = g(1);
    this.inG.connect(this.crush).connect(this.filter).connect(this.drive).connect(this.env).connect(this.vel).connect(this.panner).connect(this.vol).connect(this.modVca);
    this.modVca.connect(this.sends[this.inst.p.route ?? 0] ?? this.sends[0]);
    this.update();
    this.buildMods();
  }

  buildMods() {
    this.modBank?.dispose();
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      volume: [this.modVca.gain], pitch: [], cutoff: [this.filter.detune], reso: [this.filter.Q], pan: [this.panner.pan],
    });
  }

  /** Apply parameters (cheap, called on every edit). */
  update() {
    const p = this.inst.p;
    this.crush.curve = p.degrade > 3 ? bitCurve(Math.round(16 - (p.degrade / 255) * 13)) : null;
    // (a frozen track stays as it was wave by wave: a peak of 0 dB does nothing, an all-pass turns the phases)
    const mode = [this.inst.flat ? 'peaking' : 'allpass', 'lowpass', 'highpass', 'bandpass'][p.fmode];
    this.filter.type = mode;
    this.filter.frequency.value = p.fmode === 0 ? 1000 : Math.min(conv.cutoff(p.cutoff), this.ctx.sampleRate / 2 - 100);
    this.filter.Q.value = p.fmode === 0 ? 0.0001 : (p.fmode === 3 ? 0.7 + (p.reso / 255) * 14 : (p.reso / 255) * 20);
    this.drive.curve = p.drive > 3 ? driveCurve(p.drive / 255) : null;
    this.inG.gain.value = 1 + (p.drive / 255) * 2;
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
  }

  retime() { this.modBank?.retime(); }

  /** Region of the sample (in seconds) that note n plays, and its playback rate. */
  region(buf, n) {
    const p = this.inst.p;
    const lib = this.e.samples;
    const info = lib.info(this.inst.sample);
    const dur = buf.duration;
    const s0 = (p.start / 255) * dur;
    const len = Math.max(0.005, (p.length / 255) * (dur - s0));
    const tune = (p.tune - 24) + (p.fine - 100) / 100;
    if (p.slice === SLICE_FREE) {
      // own slice points (from the hits, moved by hand): START and LENGTH do not apply
      const cuts = cutsOf(this.inst, lib) ?? [0];
      const k = n - 60;
      if (k < 0 || k >= cuts.length) return null;
      const a = cuts[k] * dur, z = (cuts[k + 1] ?? 1) * dur;
      return { start: a, len: Math.max(0.005, z - a), rate: 2 ** (tune / 12) };
    }
    const slices = SLICE_COUNTS[p.slice];
    if (slices) {
      const k = n - 60;
      if (k < 0 || k >= slices) return null;
      return { start: s0 + (k * len) / slices, len: len / slices, rate: 2 ** (tune / 12) };
    }
    return { start: s0, len, rate: 2 ** ((n - (info?.root ?? 60) + tune) / 12) };
  }

  buffer(rev) { return this.e.samples.buffer(this.ctx, this.inst.sample, rev); }

  /** offset (O command): start this far into the sample's region, 0..1. */
  noteOn(n, vel, t, { offset = 0 } = {}) {
    const p = this.inst.p;
    const rev = p.play === 1 || p.play === 3;
    const loop = p.play >= 2;
    const buf = this.buffer(rev);
    if (!buf) return;
    const r = this.region(buf, n);
    if (!r) return;
    // reverse: the reversed buffer is mirrored, so the region moves to the other end
    const start0 = rev ? buf.duration - r.start - r.len : r.start;
    const skip = Math.min(0.999, Math.max(0, offset)) * r.len;
    const start = start0 + skip;
    // Retrigger while the envelope is open: the envelope goes on from its level, the old sample
    // fades out and the new one fades in, and the velocity glides. From silence nothing changes:
    // the envelope starts at 0 with its attack (at least 2 ms), as it always did.
    const open = this.envP.at(t) > 0.001;
    this.stopCurrent(t);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(r.rate * this.rate, t);
    if (src.detune) src.detune.setValueAtTime(this.bendC ?? 0, t); // PIT, FIN, table transpose
    const fade = this.ctx.createGain();
    fade.gain.value = open ? 0 : 1;
    const fadeP = new LineParam(fade.gain, fade.gain.value);
    if (open) fadeP.rampTo(1, t, SMOOTH.xfade);
    src.connect(fade).connect(this.inG);
    if (loop) {
      src.loop = true;
      src.loopStart = start0 + (p.loopst / 255) * r.len * 0.98;
      src.loopEnd = start0 + r.len;
      src.start(t, start);
    } else src.start(t, start, r.len - skip + (this.inst.flat ? SMOOTH.xfade + 0.002 : 0)); // (frozen: bar after bar without a seam)
    this.cur = { src, fade, fadeP, base: r.rate };
    const bank = this.modBank;
    if (bank?.hasPitch && src.detune) bank.connectPitch(src.detune);
    src.onended = () => {
      try { fade.disconnect(); } catch { /* ok */ }
      if (src.detune) bank?.disconnectPitch(src.detune);
      if (this.cur?.src === src) this.cur = null;
    };
    this.modBank?.noteOn(t, n, vel);
    const a = conv.time(p.a) / 1000, d = conv.time(p.d) / 1000;
    this.envP.attack(t, Math.max(0.002, a), p.s / 255, p.d < 255 ? Math.max(0.001, d / 3) : null);
    if (open) this.velP.rampTo(vel, t, SMOOTH.xfade);
    else this.velP.set(vel, t);
  }

  /** The sounding sample fades out while the next one fades in. */
  stopCurrent(t) {
    const c = this.cur;
    if (!c) return;
    c.fadeP.rampTo(0, t, SMOOTH.xfade);
    try { c.src.stop(t + SMOOTH.xfade + 0.002); } catch { /* ok */ }
    this.cur = null;
  }

  noteOff(t) {
    this.modBank?.noteOff(t);
    const c = this.cur;
    if (!c) return;
    const r = conv.time(this.inst.p.r) / 1000;
    this.envP.release(t, Math.max(0.002, r / 3));
    try { c.src.stop(t + r * 2 + 0.05); } catch { /* ok */ }
  }

  setCutoff(byte, t) {
    if (this.inst.p.fmode === 0) return;
    this.filter.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t);
  }
  setReso(byte, t) {
    const p = this.inst.p;
    if (p.fmode === 0) return;
    this.filter.Q.setValueAtTime(p.fmode === 3 ? 0.7 + (byte / 255) * 14 : (byte / 255) * 20, t);
  }
  /** Pitch offset in cents (PIT, FIN, table transpose) for the sounding sample and the next ones. */
  setBend(cents, t) { this.bendC = cents; this.cur?.src.detune?.setValueAtTime(cents, t); }
  vibrato() {}
  pan(byte, t) { this.panner.pan.setValueAtTime((byte - 128) / 128, t); }
  slide(semis, t, dur) {
    const c = this.cur;
    if (!c) return;
    const r = c.src.playbackRate;
    r.setValueAtTime(r.value, t);
    r.linearRampToValueAtTime(r.value * 2 ** (semis / 12), t + dur);
  }

  dispose() {
    this.modBank?.dispose();
    this.modBank = null;
    if (this.cur) { try { this.cur.src.stop(); } catch { /* ok */ } }
    for (const n of this.all ?? []) { try { n.disconnect(); } catch { /* ok */ } }
    this.all = [];
    this.cur = null;
  }
}
