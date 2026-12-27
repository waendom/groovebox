// GRAIN voice: the main-thread side of one track x granular instrument (js/audio/grain/processor.js makes the sound).
// The same interface as every other voice, so the player, the commands and the MODS need nothing new. What it plays
// is a sample, or what a track of the song has just played (SOURCE T1..): then the engine keeps an ear on that track,
// and a note takes up the last moment of it. The player knows which note that was, so the grains land on the note played.
import { conv, lowpassHz, lowpassQ, GRAIN_KNOBS } from '../state/schema.js';
import { sourceGain } from '../state/levels.js';
import { ModBank } from './mods.js';
import { LineParam, SMOOTH } from './smooth.js';

const TRIG_WRAP = 1 << 20;

export class GrainVoice {
  constructor(engine, inst, sends) {
    Object.assign(this, { e: engine, ctx: engine.ctx, inst, sends, count: 0 });
    this.build();
  }

  build() {
    this.dispose();
    this.alive = true;
    this.pending = [];
    const { ctx } = this, revision = this.revision;
    const g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; };
    const src = (x) => { this.all.push(x); this.sources.push(x); x.start(); return x; };
    this.pitch = src(ctx.createConstantSource()); this.pitch.offset.value = 0;
    this.bendSrc = src(ctx.createConstantSource()); this.bendSrc.offset.value = this.bendC ?? 0; this.bendSrc.connect(this.pitch.offset);
    this.vib = src(ctx.createOscillator()); this.vib.frequency.value = 5.5;
    this.vibGain = g(0); this.vib.connect(this.vibGain);
    this.filter = ctx.createBiquadFilter(); this.all.push(this.filter); this.filter.type = 'lowpass';
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g(); this.modVca = g(1);
    const level = g(1);
    this.velP = new LineParam(level.gain, 1);
    this.filter.connect(this.panner).connect(this.vol).connect(level).connect(this.modVca);
    this.modVca.connect(this.sends[this.inst.p.route ?? 0] ?? this.sends[0]);
    this.node = null;
    this.source = null;
    const from = this.from();
    if (this.e.grains && from) {
      try {
        this.node = new AudioWorkletNode(ctx, 'gb-grain', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: from });
        this.source = from.key ?? from.track;
        this.node.onprocessorerror = () => { if (this.alive) this.build(); };
      } catch { this.node = null; }
    } else {
      // the module or the sample is still loading: built again once it is there, with the notes that came meanwhile
      Promise.all([this.e.loadGrain(), this.inst.p.src ? null : this.e.samples.ensure(this.inst.sample)]).then(() => {
        if (!this.alive || this.revision !== revision || this.node || !this.e.grains || !this.from()) return;
        const notes = this.pending;
        this.build();
        const now = ctx.currentTime;
        let first = notes.findIndex((x) => x.t >= now);
        if (first < 0) first = notes.length;
        if (first > 0 && notes[first - 1].n !== undefined) first--;
        for (const x of notes.slice(first)) if (x.n === undefined) this.noteOff(Math.max(now, x.t)); else this.noteOn(x.n, x.vel, Math.max(now, x.t), x.opts);
      });
    }
    if (this.node) {
      const prm = (k) => this.node.parameters.get(k);
      this.trig = prm('trig'); this.velPrm = prm('vel'); this.gate = prm('gate'); this.off = prm('off');
      this.pitch.connect(prm('pitch'));
      this.vibGain.connect(prm('pitch'));
      this.node.connect(this.filter);
    }
    this.update();
    this.buildMods();
  }

  /** What the processor reads: { track } or { key, sound (only the first time a context needs it) }; null while it loads. */
  from() {
    const { p, sample } = this.inst;
    if (p.src) { this.e.ear(p.src - 1); return { track: p.src - 1 }; }
    return this.e.grainSound(sample);
  }

  update() {
    const p = this.inst.p;
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
    this.filter.frequency.value = Math.min(lowpassHz(p.cutoff ?? 255), this.ctx.sampleRate / 2 - 100);
    this.filter.Q.value = lowpassQ(p.reso ?? 0);
    if (!this.node) return;
    const from = this.from();
    if (from && (from.key ?? from.track) !== this.source) { this.source = from.key ?? from.track; this.node.port.postMessage(from); }
    for (const k of GRAIN_KNOBS) this.node.parameters.get(k).value = k === 'freeze' ? p[k] : (p[k] ?? 0) / 255;
    for (const k of ['a', 'd', 'r']) this.node.parameters.get(k).value = Math.max(.003, conv.time(p[k]) / 1000);
    this.node.parameters.get('s').value = p.s / 255;
  }

  retime() { this.modBank?.retime(); }

  /** offset (OFS): this far on from POSITION. A track as the source was playing a note (engine.rootOf, set by the player). */
  noteOn(n, vel, t, opts = {}) {
    const { glide = null, offset = 0 } = opts, p = this.inst.p;
    t = Math.max(this.ctx.currentTime, t);
    if (this.velP.at(t) !== 1 || this.velP.t1 > t) this.velP.rampTo(1, t, SMOOTH.vel);
    this.modBank?.noteOn(t, n, vel);
    if (!this.node) {
      if (this.pending.length >= 32) this.pending.shift();
      this.pending.push({ n, vel, t, opts });
      return;
    }
    const base = p.src ? this.e.rootOf?.(p.src - 1, t) ?? 60 : this.e.samples.info(this.inst.sample)?.root ?? 60;
    const cents = (n - base + (p.tune - 24)) * 100, pr = this.pitch.offset;
    if (pr.cancelAndHoldAtTime) pr.cancelAndHoldAtTime(t); else pr.cancelScheduledValues(t);
    if (glide > 0.001 && this.gateOn) pr.setTargetAtTime(cents, t, glide / 3);
    else {
      // (read once per block of 128: set one block early, so the first grain has it)
      pr.setValueAtTime(cents, Math.max(this.ctx.currentTime, t - 128 / this.ctx.sampleRate));
      this.off.setValueAtTime(offset, Math.max(this.ctx.currentTime, t - 128 / this.ctx.sampleRate));
      this.count = (this.count + 1) % TRIG_WRAP;
      this.velPrm.setValueAtTime(Math.max(0, Math.min(1, vel)), Math.max(this.ctx.currentTime, t - 128 / this.ctx.sampleRate));
      this.trig.setValueAtTime(this.count, t);
      this.gate.setValueAtTime(1, t);
      this.gateOn = true;
    }
    this.cents = cents;
  }
  noteOff(t) {
    t = Math.max(this.ctx.currentTime, t);
    this.modBank?.noteOff(t);
    this.gateOn = false;
    if (!this.node) { if (this.pending.length >= 32) this.pending.shift(); this.pending.push({ t }); return; }
    this.gate.setValueAtTime(0, t);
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
    const prm = (k) => (this.node ? [this.node.parameters.get(k)] : []);
    this.modBank = new ModBank(this.e, this.inst.mods, this, {
      volume: [this.modVca.gain], pitch: prm('pitch'), cutoff: [this.filter.detune], reso: [this.filter.Q], pan: [this.panner.pan],
      pos: prm('pos'), size: prm('size'), dens: prm('dens'), spray: prm('spray'),
    });
  }

  dispose() {
    this.alive = this.gateOn = false;
    this.revision = (this.revision ?? 0) + 1;
    this.pending = [];
    this.modBank?.dispose();
    this.modBank = null;
    try { this.node?.port.postMessage({ end: true }); } catch { /* closed */ }
    try { this.node?.disconnect(); } catch { /* ok */ }
    this.node = null;
    for (const s of this.sources ?? []) { try { s.stop(); } catch { /* ok */ } }
    for (const x of this.all ?? []) { try { x.disconnect(); } catch { /* ok */ } }
    this.all = []; this.sources = [];
  }
}
