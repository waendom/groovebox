import { sourceGain } from '../state/levels.js';
import { acousticKey, acousticValue } from '../state/motion.js';
import { macrosOf } from '../state/macros.js';
import { ARTICULATORS } from './pm/articulators.js';
import { limitKey, pluckedStrings, expressiveReed } from '../state/acoustic.js';
// ACOUSTIC voice (physical modelling): the main-thread side of one track × instrument. It owns the
// AudioWorkletNode 'gb-pm' (js/audio/pm/processor.js), where the model makes the sound, and keeps the
// same interface as every other voice, so the player, the commands and the MODS need nothing new.
//
// A note is three AudioParams set at its time: 'trig' (a counter, so every note is a new strike),
// 'vel', and the pitch. The pitch is a cents offset (from C-4) built like the FM SYNTH's: the note, PIT
// and FIN (bendSrc), the VIB oscillator and the MODS pitch all add into the processor's 'pitch'.
// After the processor: CUTOFF/RESO low pass (moved by CUT, RES and the MODS), pan, volume.
import { VOCAL_MODEL, conv, lowpassHz, lowpassQ, ACOUSTIC_MODEL_IDS, ACOUSTIC_KNOBS } from '../state/schema.js';
import { ModBank } from './mods.js';
import { LineParam, SMOOTH } from './smooth.js';

const POOL = 6; // notes that may ring on at once in one voice (measured in the tests; see CODEMAP)
const TRIG_WRAP = 1 << 20; // AudioParams are 32-bit floats: keep the note counter exact

export class PmVoice {
  constructor(engine, inst, sends) {
    this.e = engine;
    this.ctx = engine.ctx;
    this.inst = inst;
    this.sends = sends;
    this.count = 0;
    this.flush = 0;
    this.gateOn = false;
    this.alive = true;
    this.build();
  }

  build() {
    this.dispose();
    this.alive = true;
    this.gateOn = false;
    this.pending = [];
    const revision = this.revision;
    const ctx = this.ctx;
    const p = this.inst.p;
    this.model = p.model;
    this.knobValues = Array(6).fill(null);
    this.strings = pluckedStrings(p.model);
    this.struck = [0,3,4,8,12,13,15,19].includes(p.model);
    this.reed = expressiveReed(p.model);
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; };
    const src = (x) => { this.all.push(x); this.sources.push(x); x.start(); return x; };
    this.pitch = src(ctx.createConstantSource()); this.pitch.offset.value = 0;
    this.bendSrc = src(ctx.createConstantSource()); this.bendSrc.offset.value = this.bendC ?? 0; this.bendSrc.connect(this.pitch.offset);
    this.vib = src(ctx.createOscillator()); this.vib.frequency.value = 5.5;
    this.vibGain = g(0); this.vib.connect(this.vibGain);
    this.filter = ctx.createBiquadFilter(); this.all.push(this.filter); this.filter.type = 'lowpass';
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g(); this.modVca = g(1);
    // Velocity excites the physical model. VOL on a held note, VSL and
    // table levels change only the output, independently of the MODS.
    this.velocityInModel = true;
    const level = g(1);
    this.velP = new LineParam(level.gain, 1);
    this.filter.connect(this.panner).connect(this.vol).connect(level).connect(this.modVca);
    this.modVca.connect(this.sends[p.route ?? 0] ?? this.sends[0]);
    this.node = null;
    const recorded = p.model === VOCAL_MODEL, here = () => this.e.pm && (!recorded || this.e.vocals !== false);
    if (here()) {
      try {
        this.node = new AudioWorkletNode(ctx, 'gb-pm', {
          numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [p.model === VOCAL_MODEL ? 2 : 1],
          processorOptions: { choir: this.inst.type === 'choir', model: ACOUSTIC_MODEL_IDS[p.model] ?? 'test', pool: POOL },
        });
        this.node.onprocessorerror = () => { if (this.alive) this.build(); };
      } catch { this.node = null; }
    } else {
      // the module is still loading (the first tap) or failed: build again once it is there
      (recorded && this.e.loadVocal ? this.e.loadVocal() : this.e.loadWorklet?.(true))?.then(() => {
        if (!this.alive || this.revision !== revision || this.node || !here()) return;
        const events = this.pending;
        this.build();
        if (!this.node || !events.length) return;
        // First tap/preset while the worklet is loading. Keep future notes and
        // the most recent still-held note instead of dropping the attack.
        const now = this.ctx.currentTime;
        let first = events.findIndex(ev => ev.t >= now);
        if (first < 0) first = events.length;
        let held = first - 1;
        while (held >= 0 && (events[held].damping !== undefined || events[held].breath !== undefined || events[held].knob !== undefined)) held--;
        if (held >= 0 && events[held].n !== undefined) first = held;
        // Restore the last control scheduled before the first retained note.
        for (let j = first - 1; j >= 0; j--) if (events[j].damping !== undefined) {
          this.setDamping(events[j].damping, now);
          break;
        }
        for (let j = 0; j < first; j++) {
          const ev = events[j];
          if (ev.knob !== undefined) this.setKnob(ev.knob, ev.byte, now);
        }
        for (const ev of events.slice(first)) {
          if (ev.knob !== undefined) this.setKnob(ev.knob, ev.byte, Math.max(now, ev.t));
          else if (ev.breath !== undefined) this.setBreath(ev.breath, Math.max(now, ev.t));
          else if (ev.flush) this.endPass(Math.max(now, ev.t));
          else if (ev.damping !== undefined) this.setDamping(ev.damping, Math.max(now, ev.t));
          else if (ev.n === undefined) this.noteOff(Math.max(now, ev.t));
          else this.noteOn(ev.n, ev.vel, Math.max(now, ev.t), ev.opts);
        }
      });
    }
    if (this.node) {
      const prm = (k) => this.node.parameters.get(k);
      this.palm = this.strings ? prm('palm') : null;
      this.trig = prm('trig'); this.velPrm = prm('vel'); this.gate = prm('gate');
      this.pitch.connect(prm('pitch'));
      this.vibGain.connect(prm('pitch'));
      this.node.connect(this.filter);
    }
    this.update();
    this.buildMods();
  }

  /** Knob values into the sound; a new MODEL needs a new processor. */
  update() {
    const p = this.inst.p;
    if (p.model !== this.model) { this.build(); return; }
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
    this.filter.frequency.value = Math.min(lowpassHz(p.cutoff ?? 255), this.ctx.sampleRate / 2 - 100);
    this.filter.Q.value = lowpassQ(p.reso ?? 0);
    if (this.node) {
      for (const key of ['pedal','voice','vowel','cast']) {
        const param = this.node.parameters.get(key);
        if (param) param.value = p[key] ?? 0;
      }
    }
    if (this.node && this.inst.type === 'choir') {
      const balance = this.node.parameters.get('balance');
      if (balance) balance.value = p.balance === 128 ? .5 : p.balance / 255;
    }
    if (this.node && p.model===VOCAL_MODEL) for (const [key,,def] of ARTICULATORS) {
      this.node.parameters.get(key).value=this.inst.type==='choir' && key==='direct' ? 1 : (p[key] ?? def) / 255;
    }
    if (this.node) ACOUSTIC_KNOBS.forEach((k, i) => { this.node.parameters.get(`m${i}`).value = (p[k] ?? 128) / 255; });
  }

  // Keep the instrument data immutable. A second track or a keyboard
  // preview may be using the same instrument with different automation.
  knobStep(lanes, step, t) {
    if (this.inst.type !== 'acoustic' || !this.alive) return;
    if (!lanes && !this.knobValues.some(v => v !== null)) return;
    for (let k = 0; k < 6; k++) {
      const key = acousticKey(this.instId, this.model, k);
      const byte = acousticValue(lanes?.[key], step);
      if (this.e.acousticHold?.(this.track, key)) continue;
      this.setKnob(k, byte, t);
    }
  }

  setKnob(k, byte, t, live = false) {
    const m = macrosOf(this.inst)?.[k];
    if (!m || this.inst.type !== 'acoustic' || (!live && byte === this.knobValues[k])) return;
    this.knobValues[k] = byte;
    if (!this.node) {
      if (this.pending.length >= 64) this.pending.shift();
      this.pending.push({knob:k, byte, t});
      return;
    }
    const name = m.path.slice(2);
    const raw = byte === null ? this.inst.p[name] : Math.round(m.lo + (m.hi - m.lo) * byte / 255);
    const now = this.ctx.currentTime;
    let param, value;
    if (name === 'cutoff') {
      param = this.filter.frequency;
      value = Math.min(lowpassHz(raw), this.ctx.sampleRate / 2 - 100);
    } else if (name === 'vol') {
      param = this.vol.gain;
      value = conv.level(raw) * sourceGain(this.inst);
    } else {
      const i = ACOUSTIC_KNOBS.indexOf(name);
      param = this.node.parameters.get(i < 0 ? name : 'm' + i);
      value = name === 'vowel' ? raw : raw / 255;
      // K-rate controls are sampled at the beginning of a render block.
      // Set them one block early so a pick/hammer sees the new setting.
      t -= 128 / this.ctx.sampleRate;
    }
    if (!param) return;
    t = Math.max(now, t);
    if (live) param.cancelScheduledValues(t);
    if (name === 'cutoff' || name === 'vol') param.setTargetAtTime(value, t, .005);
    else param.setValueAtTime(value, t);
  }

  retime() { this.modBank?.retime(); }

  noteOn(n, vel, t, { glide = null } = {}) {
    const p = this.inst.p;
    t = Math.max(this.ctx.currentTime, t);
    if (this.velP.at(t) !== 1 || this.velP.t1 > t) this.velP.rampTo(1, t, SMOOTH.vel);
    const cents = (limitKey(this.inst, n) - 60 + (p.tune - 24)) * 100;
    const gl = glide ?? (p.glide * 4) / 1000;
    const pr = this.pitch.offset;
    // Keep an incoming pitch ramp audible up to this attack, including
    // a PUP/PDN ending on exactly the same grid line.
    if (pr.cancelAndHoldAtTime) pr.cancelAndHoldAtTime(t);
    else pr.cancelScheduledValues(t);
    this.modBank?.noteOn(t, n, vel);
    if (!this.node) {
      this.cents = cents;
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ n, vel, t, opts: { glide } });
      return;
    }
    // with glide a sounding note slides on; otherwise a new note is struck
    if (gl > 0.001 && this.gateOn) {
      pr.setTargetAtTime(cents, t, gl / 3);
      this.velPrm.setValueAtTime(Math.max(0, Math.min(1, vel)), t);
      if (this.strings || this.struck) {
        // Negative IDs continue a vibrating string. A silent string still
        // needs a new excitation, which only the processor can detect.
        this.count = (this.count + 1) % TRIG_WRAP;
        this.trig.setValueAtTime(this.strings ? -this.count - 1 : this.count, t);
      }
      this.cents = cents;
      return;
    }
    pr.setValueAtTime(cents, t);
    this.cents = cents;
    this.count = (this.count + 1) % TRIG_WRAP;
    this.velPrm.setValueAtTime(Math.max(0, Math.min(1, vel)), t);
    this.trig.setValueAtTime(this.count, t);
    this.gate.setValueAtTime(1, t);
    this.gateOn = true;
  }

  noteOff(t) {
    t = Math.max(this.ctx.currentTime, t);
    this.modBank?.noteOff(t);
    this.gateOn = false;
    if (!this.node) {
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ t });
    }
    this.gate?.setValueAtTime(0, t);
  }

  endPass(t) {
    if (!this.node) {
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ flush:true, t });
      return;
    }
    // A gate alone cannot stop a pedalled chord. Use a separate edge
    // because a new TRIG/GATE can arrive on this very same sample.
    this.flush = (this.flush + 1) % TRIG_WRAP;
    this.node.parameters.get('flush')?.setValueAtTime(this.flush, Math.max(this.ctx.currentTime, t));
  }

  setBreath(byte, t) {
    if (!this.reed) return;
    if (this.node) this.node.parameters.get('breath').setValueAtTime(byte == null ? -1 : byte/255, Math.max(this.ctx.currentTime,t));
    else {
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ breath: byte, t });
    }
  }

  setDamping(byte, t) {
    if (!this.strings) return;
    if (this.palm) this.palm.setValueAtTime(byte / 255, Math.max(this.ctx.currentTime, t));
    else if (!this.node) {
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ damping: byte, t });
    }
  }

  setCutoff(byte, t) { this.filter.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t); }
  setReso(byte, t) { this.filter.Q.setValueAtTime(lowpassQ(byte), t); }
  setBend(cents, t) { this.bendC = cents; this.bendSrc.offset.setValueAtTime(cents, t); }
  vibrato(depth, t) { this.vibGain.gain.setValueAtTime(depth * 2, t); }
  pan(byte, t) { this.panner.pan.setValueAtTime((byte - 128) / 128, t); }
  slide(semis, t, dur) {
    const pr = this.pitch.offset;
    pr.setValueAtTime(this.cents ?? 0, t);
    this.cents = (this.cents ?? 0) + semis * 100;
    pr.linearRampToValueAtTime(this.cents, t + dur - Math.min(dur * .01, 1 / this.ctx.sampleRate));
  }

  buildMods() {
    this.modBank?.dispose();
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      ...Object.fromEntries(ARTICULATORS.map(([key]) =>
        [key, this.node && this.model===VOCAL_MODEL && !(this.inst.type==='choir' && key==='direct') ? [this.node.parameters.get(key)] : []])),
      pressure: this.node ? [this.node.parameters.get('m5')] : [],
      body: this.node ? [this.node.parameters.get('m4')] : [],
      volume: [this.modVca.gain], pitch: this.node ? [this.node.parameters.get('pitch')] : [],
      cutoff: [this.filter.detune], reso: [this.filter.Q], pan: [this.panner.pan],
    });
  }

  dispose() {
    this.alive = false;
    this.revision = (this.revision ?? 0) + 1;
    this.pending = [];
    this.modBank?.dispose();
    this.modBank = null;
    try { this.node?.port.postMessage('end'); } catch { /* closed */ }
    try { this.node?.disconnect(); } catch { /* ok */ }
    this.node = this.palm = null;
    for (const s of this.sources ?? []) { try { s.stop(); } catch { /* ok */ } }
    for (const x of this.all ?? []) { try { x.disconnect(); } catch { /* ok */ } }
    this.all = []; this.sources = [];
  }
}
