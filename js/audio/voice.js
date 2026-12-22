import { sourceGain } from '../state/levels.js';
// Modular synth voice (mono). The Web Audio graph is built from the instrument's module
// list and cable list, so re-patching a cable changes the sound for real.
// Pitch travels as cents relative to C-4; modulation inputs are AudioParams.
import { conv, LFO_STEPS, lfoDiv } from '../state/schema.js';
import { noiseBuffer, driveCurve } from './drums.js';
import { ModBank } from './mods.js';
import { SMOOTH, LineParam } from './smooth.js';
import { planSleep, wake } from './idle.js';

const C4 = 261.6256;
const WAVE = ['sine', 'triangle', 'sawtooth', 'square'];
const lvl = (b) => conv.level(b);

export class SynthVoice {
  constructor(engine, inst, sends) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.inst = inst;
    this.sends = sends;
    this.gateOn = false;
    this.cents = 0;
    this.all = [];
    this.sources = [];
    this.build();
  }

  node(n) { this.all.push(n); return n; }
  src(n) { this.all.push(n); this.sources.push(n); n.start(); return n; }
  gain(v = 1) { const g = this.node(this.ctx.createGain()); g.gain.value = v; return g; }
  cs(v = 0) { const c = this.src(this.ctx.createConstantSource()); c.offset.value = v; return c; }

  build() {
    this.dispose();
    const mods = {};
    for (const m of this.inst.modules) if (!m.off) mods[m.id] = this.make(m);
    this.mods = mods;

    for (const c of this.inst.cables) {
      if (!c) continue;
      const [fm, fp] = c.from.split('.');
      const [tm, tp] = c.to.split('.');
      const out = mods[fm]?.outs[fp];
      const inp = mods[tm]?.ins[tp];
      if (!out || !inp || tp === 'GATE') continue;
      const g = this.gain((c.amt / 127) * inp.scale);
      out.connect(g);
      inp.targets.forEach((x) => g.connect(x));
    }
    // filter key tracking follows the note pitch internally
    const note = mods.note;
    for (const m of Object.values(mods)) {
      if (m.keytrk && note) {
        const g = this.gain(0);
        note.outs.PITCH.connect(g);
        m.keytrk.targets.forEach((x) => g.connect(x));
        m.keytrk.gainNode = g;
        m.upd();
      }
    }
    this.gateEnvs = this.inst.cables
      .filter((c) => c && c.from === 'note.GATE' && c.to.endsWith('.GATE'))
      .map((c) => mods[c.to.split('.')[0]])
      .filter((m) => m && m.trigger);
    this.buildMods();
    if (!this.gateOn) planSleep(this, this.ctx.currentTime + 0.5); // built but not playing yet
  }

  /** How long the envelopes of the patch need after the key is let go (seconds, at most 4). */
  releaseTime() {
    let r = 0;
    for (const m of this.inst.modules) if (m.type === 'env' && !m.off) r = Math.max(r, conv.time(m.p.r ?? 0) / 1000);
    return Math.min(4, r * 2) + 0.05;
  }

  /** The instrument's modulators (MODS page) on this voice. */
  buildMods() {
    this.modBank?.dispose();
    const fil = Object.values(this.mods).filter((m) => m.f);
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      volume: this.modVca ? [this.modVca.gain] : [],
      pitch: this.pitch ? [this.pitch.offset] : [],
      cutoff: fil.flatMap((m) => m.f.map((f) => f.detune)),
      reso: fil.map((m) => m.f[0].Q),
      pan: this.outPan ? [this.outPan.pan] : [],
    });
  }

  make(m) {
    const ctx = this.ctx;
    const p = m.p;
    const io = (ins, outs, upd = () => {}) => { const x = { ins, outs, upd, mod: m }; upd(); return x; };
    switch (m.type) {
      case 'note': {
        const pitch = this.cs(this.cents);
        const gate = this.cs(0);
        const vel = this.cs(1);
        const vib = this.src(ctx.createOscillator());
        vib.frequency.value = 5.5;
        this.vibGain = this.gain(0);
        vib.connect(this.vibGain).connect(pitch.offset);
        // PIT, FIN and the table's transpose: an offset in cents on top of the note (and its glide)
        this.bendSrc = this.cs(this.bendC ?? 0);
        this.bendSrc.connect(pitch.offset);
        this.pitch = pitch; this.gate = gate; this.vel = vel;
        this.velP = new LineParam(vel.offset, 1);
        return io({}, { PITCH: pitch, GATE: gate, VEL: vel });
      }
      case 'osc': {
        // unison: 1, 3, 5 or 7 oscillators spread around the pitch, all sharing the inputs
        const out = this.gain();
        const n = [1, 3, 5, 7][p.uni ?? 0];
        const oscs = Array.from({ length: n }, () => { const o = this.src(ctx.createOscillator()); o.connect(out); return o; });
        const targets = oscs.map((o) => o.detune);
        return io({ PITCH: { targets, scale: 1 }, FM: { targets, scale: 1200 } }, { OUT: out }, () => {
          const spread = (p.spread / 255) * 50;
          oscs.forEach((o, i) => {
            o.type = WAVE[p.wave];
            o.frequency.value = C4 * 2 ** (p.oct - 3) * 2 ** ((p.semi - 12) / 12);
            o.detune.value = p.fine - 100 + (n === 1 ? 0 : ((i / (n - 1)) * 2 - 1) * spread);
          });
          out.gain.value = (lvl(p.level) * 0.35) / Math.sqrt(n);
        });
      }
      case 'noise': {
        const s = this.node(ctx.createBufferSource());
        s.buffer = noiseBuffer(ctx);
        s.loop = true;
        this.sources.push(s);
        s.start();
        const lp = this.node(ctx.createBiquadFilter());
        const out = this.gain();
        s.connect(lp).connect(out);
        return io({}, { OUT: out }, () => { lp.frequency.value = conv.cutoff(p.color); out.gain.value = lvl(p.level) * 0.3; });
      }
      case 'mixer': {
        const g = [this.gain(), this.gain(), this.gain()];
        const sum = this.gain();
        g.forEach((x) => x.connect(sum));
        return io({ IN1: { targets: [g[0]], scale: 1 }, IN2: { targets: [g[1]], scale: 1 }, IN3: { targets: [g[2]], scale: 1 } }, { OUT: sum },
          () => { g[0].gain.value = lvl(p.l1); g[1].gain.value = lvl(p.l2); g[2].gain.value = lvl(p.l3); });
      }
      case 'filter': {
        const inG = this.gain();
        const sh = this.node(ctx.createWaveShaper());
        const f1 = this.node(ctx.createBiquadFilter());
        const f2 = this.node(ctx.createBiquadFilter());
        const out = this.gain();
        const mode = ['lowpass', 'lowpass', 'bandpass', 'highpass'][p.mode];
        f1.type = mode;
        inG.connect(sh).connect(f1);
        if (p.mode === 0) { f2.type = 'lowpass'; f1.connect(f2).connect(out); } else f1.connect(out);
        this.filters = (this.filters ?? []).concat([f1, f2]);
        f1.gbMode = p.mode; // RES command: the Q curve of this filter's mode
        let x = null;
        x = io({ IN: { targets: [inG], scale: 1 }, CUT: { targets: [f1.detune, f2.detune], scale: 7200 } }, { OUT: out }, () => {
          const fc = Math.min(conv.cutoff(p.cutoff), ctx.sampleRate / 2 - 100);
          f1.frequency.value = fc; f2.frequency.value = fc;
          f1.Q.value = p.mode === 2 ? 0.7 + (p.reso / 255) * 14 : (p.reso / 255) * 20;
          f2.Q.value = 0;
          sh.curve = p.drive > 3 ? driveCurve(p.drive / 255) : null;
          inG.gain.value = 1 + (p.drive / 255) * 2;
          out.gain.value = 1 / (1 + (p.drive / 255) * 1.5);
          if (x?.keytrk?.gainNode) x.keytrk.gainNode.gain.value = p.keytrk / 255;
        });
        x.keytrk = { targets: [f1.detune, f2.detune] };
        x.f = [f1, f2];
        return x;
      }
      case 'amp': {
        const vca = this.gain(0);
        const post = this.gain();
        vca.connect(post);
        return io({ IN: { targets: [vca], scale: 1 }, CV: { targets: [vca.gain], scale: 1 } }, { OUT: post }, () => { post.gain.value = lvl(p.level); });
      }
      case 'lfo': {
        const o = this.src(ctx.createOscillator());
        const out = this.gain();
        o.connect(out);
        return io({}, { OUT: out }, () => {
          o.type = WAVE[p.wave];
          o.frequency.value = p.sync ? 1 / (LFO_STEPS[lfoDiv(p.rate)] * this.e.stepDur()) : conv.lfoRate(p.rate);
          out.gain.value = p.depth / 255;
        });
      }
      case 'env': {
        const c = this.cs(0);
        const x = io({ GATE: { targets: [], scale: 1 } }, { OUT: c });
        x.trigger = (t) => {
          const a = conv.time(p.a) / 1000, d = conv.time(p.d) / 1000;
          c.offset.cancelScheduledValues(t);
          c.offset.setTargetAtTime(1, t, Math.max(0.0004, a / 3));
          c.offset.setTargetAtTime(p.s / 255, t + a, Math.max(0.001, d / 3));
        };
        x.release = (t) => {
          c.offset.cancelScheduledValues(t);
          c.offset.setTargetAtTime(0, t, Math.max(0.001, conv.time(p.r) / 3000));
        };
        return x;
      }
      case 'chorus': {
        const inG = this.gain();
        const dry = this.gain();
        const d1 = this.node(ctx.createDelay(0.05));
        const d2 = this.node(ctx.createDelay(0.05));
        d1.delayTime.value = 0.012; d2.delayTime.value = 0.017;
        const lfo = this.src(ctx.createOscillator());
        const dep = this.gain();
        const inv = this.gain(-1);
        lfo.connect(dep); dep.connect(d1.delayTime); dep.connect(inv).connect(d2.delayTime);
        const w1 = this.gain(), w2 = this.gain();
        const L = this.gain(), R = this.gain();
        inG.connect(dry); dry.connect(L); dry.connect(R);
        inG.connect(d1).connect(w1).connect(L);
        inG.connect(d2).connect(w2).connect(R);
        return io({ IN: { targets: [inG], scale: 1 } }, { L, R }, () => {
          lfo.frequency.value = 0.05 + (p.rate / 255) * 4;
          dep.gain.value = (p.depth / 255) * 0.004;
          const mix = p.mix / 255;
          dry.gain.value = 1 - mix * 0.5; w1.gain.value = mix; w2.gain.value = mix;
        });
      }
      case 'output': {
        const L = this.gain(), R = this.gain();
        const merge = this.node(ctx.createChannelMerger(2));
        const pan = this.node(ctx.createStereoPanner());
        const vol = this.gain();
        L.connect(merge, 0, 0); R.connect(merge, 0, 1);
        const velG = this.gain(this.velocity ?? 1);
        this.velGainP = new LineParam(velG.gain, this.velocity ?? 1);
        const modVca = this.gain(1);
        merge.connect(pan).connect(vol).connect(velG).connect(modVca);
        this.outPan = pan;
        this.vol = vol;
        this.velGain = velG;
        this.modVca = modVca;
        const x = io({ L: { targets: [L], scale: 1 }, R: { targets: [R], scale: 1 } }, {}, () => {
          vol.gain.value = lvl(p.vol) * sourceGain(this.inst);
          pan.pan.value = (p.pan - 128) / 128;
        });
        modVca.connect(this.sends[p.route ?? 0] ?? this.sends[0]);
        return x;
      }
      default:
        return io({}, {});
    }
  }

  /** Tempo changed: tempo-synced LFOs follow. */
  retime() { for (const m of Object.values(this.mods ?? {})) if (m.mod.type === 'lfo') m.upd(); this.modBank?.retime(); }

  /** Re-apply parameters of one module (cheap); structure changes need build(). */
  update(modId) { this.mods[modId]?.upd(); }

  noteOn(n, vel, t, { glide = null } = {}) {
    wake(this);
    if (!this.pitch) return;
    const nm = this.inst.modules.find((m) => m.type === 'note');
    const cents = (n - 60) * 100;
    const gl = glide ?? (nm.p.glide * 4) / 1000;
    this.pitch.offset.cancelScheduledValues(t);
    if (gl > 0.001 && this.started) this.pitch.offset.setTargetAtTime(cents, t, gl / 3);
    else this.pitch.offset.setValueAtTime(cents, t);
    // velocity glides briefly: a jump of a gain on a sounding note would click
    this.velP?.rampTo(vel, t, SMOOTH.vel);
    this.velGainP?.rampTo(vel, t, SMOOTH.vel);
    this.velocity = vel;
    this.gate.offset.setValueAtTime(1, t);
    const legato = nm.p.mode === 1 && this.gateOn;
    if (!legato) { this.gateEnvs.forEach((e) => e.trigger(t)); this.modBank?.noteOn(t, n, vel); }
    this.gateOn = true;
    this.started = true;
    this.cents = cents;
  }

  noteOff(t) {
    if (!this.gate) return;
    this.gate.offset.setValueAtTime(0, t);
    this.gateEnvs.forEach((e) => e.release(t));
    this.modBank?.noteOff(t);
    this.gateOn = false;
    planSleep(this, t + this.releaseTime());
  }

  /* tracker effect commands */
  setCutoff(byte, t) {
    const fc = Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100);
    (this.filters ?? []).forEach((f) => f.frequency.setValueAtTime(fc, t));
  }
  setReso(byte, t) {
    for (const f of this.filters ?? []) if (f.gbMode !== undefined) f.Q.setValueAtTime(f.gbMode === 2 ? 0.7 + (byte / 255) * 14 : (byte / 255) * 20, t);
  }
  /** Pitch offset in cents (PIT, FIN, table transpose); it stays until set again. */
  setBend(cents, t) { this.bendC = cents; this.bendSrc?.offset.setValueAtTime(cents, t); }
  vibrato(depth, t) { this.vibGain?.gain.setValueAtTime(depth * 2, t); }
  pan(byte, t) { this.outPan?.pan.setValueAtTime((byte - 128) / 128, t); }
  slide(semis, t, dur) {
    if (!this.pitch) return;
    this.pitch.offset.setValueAtTime(this.cents, t);
    this.cents += semis * 100;
    this.pitch.offset.linearRampToValueAtTime(this.cents, t + dur);
  }

  dispose() {
    this.modBank?.dispose();
    this.modBank = null;
    for (const s of this.sources) { try { s.stop(); } catch { /* already stopped */ } }
    for (const n of this.all) { try { n.disconnect(); } catch { /* not connected */ } }
    this.all = []; this.sources = []; this.filters = []; this.pitch = null; this.gate = null; this.vel = null; this.velP = null; this.velGainP = null; this.vibGain = null; this.outPan = null; this.modVca = null; this.bendSrc = null;
  }
}
