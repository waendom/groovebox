// A drum kit playing on one track: its hits pass through a small bus (filter, pan, level) so the
// kit's modulators (MODS page) can move them, like a synth's. Pitch modulation reaches every
// oscillator of each hit.
import { playDrum } from './drums.js';
import { ModBank } from './mods.js';
import { lowpassHz } from '../state/schema.js';

// the kit's own filter (INST, row FILTER): FF = 18 kHz, the open filter it always had
const kitQ = (b) => 0.7 + (b / 255) * 19.3;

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
    const f = this.inst.p ?? {};
    // a filter only when something uses it: the kit's FILTER row or a CUTOFF/RESO modulator
    const needsFilter = (f.cutoff ?? 255) < 255 || (f.reso ?? 0) > 0 || mods.some((m) => m.type !== 'off' && (m.dest === 'cutoff' || m.dest === 'reso'));
    this.hasFilter = needsFilter;
    this.all = [];
    // one chain per route (FX, DRY): [filter] -> pan -> modulated level -> the track's input
    this.chains = [0, 1].map((r) => {
      const input = ctx.createGain();
      let node = input;
      let filter = null;
      if (needsFilter) {
        filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = Math.min(lowpassHz(f.cutoff ?? 255), ctx.sampleRate / 2 - 100);
        filter.Q.value = kitQ(f.reso ?? 0);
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
      bank.hasPitch ? (param, end) => bank.connectPitch(param, end) : null, this.e.samples);
  }

  noteOn() {}
  noteOff(t) { this.modBank?.noteOff(t); }
  /** The kit's FILTER row changed: new values, or a new bus when the filter comes or goes. */
  update() {
    const f = this.inst.p ?? {};
    const needs = (f.cutoff ?? 255) < 255 || (f.reso ?? 0) > 0 || (this.inst.mods ?? []).some((m) => m.type !== 'off' && (m.dest === 'cutoff' || m.dest === 'reso'));
    if (needs !== this.hasFilter) { this.build(); return; }
    const t = this.ctx.currentTime;
    for (const c of this.chains) {
      if (!c.filter) continue;
      c.filter.frequency.setTargetAtTime(Math.min(lowpassHz(f.cutoff ?? 255), this.ctx.sampleRate / 2 - 100), t, 0.01);
      c.filter.Q.setTargetAtTime(kitQ(f.reso ?? 0), t, 0.01);
    }
  }
  retime() { this.modBank?.retime(); }

  dispose() {
    this.modBank?.dispose();
    this.modBank = null;
    for (const n of this.all ?? []) { try { n.disconnect(); } catch { /* ok */ } }
    this.all = [];
  }
}
