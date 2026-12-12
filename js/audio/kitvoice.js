// A drum kit playing on one track: its hits pass through a small bus (filter, pan, level) so the
// kit's modulators (MODS page) can move them, like a synth's. Pitch modulation reaches every
// oscillator of each hit.
import { playDrum } from './drums.js';
import { ModBank } from './mods.js';

export class KitVoice {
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
    const mods = this.inst.mods ?? [];
    const needsFilter = mods.some((m) => m.type !== 'off' && (m.dest === 'cutoff' || m.dest === 'reso'));
    this.all = [];
    // one chain per route (FX, DRY): [filter] -> pan -> modulated level -> the track's input
    this.chains = [0, 1].map((r) => {
      const input = ctx.createGain();
      let node = input;
      let filter = null;
      if (needsFilter) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = Math.min(18000, ctx.sampleRate / 2 - 100);
        filter.Q.value = 0.7;
        node.connect(filter);
        node = filter;
      }
      const pan = ctx.createStereoPanner();
      const vca = ctx.createGain();
      node.connect(pan).connect(vca).connect(this.sends[r] ?? this.sends[0]);
      this.all.push(input, pan, vca, ...(filter ? [filter] : []));
      return { input, filter, pan, vca };
    });
    const ch = this.chains;
    this.modBank = new ModBank(this.e, mods, this, {
      volume: ch.map((c) => c.vca.gain),
      pitch: [],
      cutoff: ch.filter((c) => c.filter).map((c) => c.filter.detune),
      reso: ch.filter((c) => c.filter).map((c) => c.filter.Q),
      pan: ch.map((c) => c.pan.pan),
    });
  }

  hit(padIdx, t, vel, chokes) {
    const pad = this.inst.pads?.[padIdx];
    if (!pad) return;
    const bank = this.modBank;
    this.modBank.noteOn(t, 60 + padIdx, vel);
    playDrum(this.ctx, this.chains[pad.route ?? 0].input, pad, t, vel, chokes,
      bank.hasPitch ? (param, end) => bank.connectPitch(param, end) : null);
  }

  noteOn() {}
  noteOff(t) { this.modBank?.noteOff(t); }
  update() {}
  retime() { this.modBank?.retime(); }

  dispose() {
    this.modBank?.dispose();
    this.modBank = null;
    for (const n of this.all ?? []) { try { n.disconnect(); } catch { /* ok */ } }
    this.all = [];
  }
}
