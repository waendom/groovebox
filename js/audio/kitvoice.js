// A drum kit playing on one track: its hits pass through a small bus (filter, pan, level) so the
// kit's modulators (MODS page) can move them, like a synth's. Pitch modulation reaches every
// oscillator of each hit.
import { playDrum } from './drums.js';
import { ModBank } from './mods.js';
import { lowpassHz, lowpassQ, conv } from '../state/schema.js';
import { LineParam, SMOOTH } from './smooth.js';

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
    // (or a CUT/RES command somewhere in the song: engine.cmdUse)
    const needsFilter = (f.cutoff ?? 255) < 255 || (f.reso ?? 0) > 0 || mods.some((m) => m.type !== 'off' && (m.dest === 'cutoff' || m.dest === 'reso')) || !!this.e.cmdUse?.kitFilter;
    this.hasFilter = needsFilter;
    this.all = [];
    // one chain per route (FX, DRY): [filter] -> pan -> modulated level -> level (VOL, VSL) -> the track's input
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
      const lvl = ctx.createGain();
      node.connect(pan).connect(vca).connect(lvl).connect(this.sends[r] ?? this.sends[0]);
      this.all.push(input, pan, vca, lvl, ...(filter ? [filter] : []));
      return { input, filter, pan, vca, lvl: new LineParam(lvl.gain, 1) };
    });
    // VOL and VSL move both chains' level together
    const lv = this.chains.map((c) => c.lvl);
    this.velP = { rampTo: (v, t, d) => lv.forEach((x) => x.rampTo(v, t, d)), set: (v, t) => lv.forEach((x) => x.set(v, t)), at: (t) => lv[0].at(t) };
    const ch = this.chains;
    this.modBank = new ModBank(this.e, mods, this, {
      volume: ch.map((c) => c.vca.gain),
      pitch: [],
      cutoff: ch.filter((c) => c.filter).map((c) => c.filter.detune),
      reso: ch.filter((c) => c.filter).map((c) => c.filter.Q),
      pan: ch.map((c) => c.pan.pan),
    });
  }

  hit(padIdx, t, vel, chokes, locks = null) {
    let pad = this.inst.pads?.[padIdx];
    if (!pad) return;
    if (locks) pad = { ...pad, p: { ...pad.p, ...locks } };
    const bank = this.modBank;
    this.modBank.noteOn(t, 60 + padIdx, vel);
    // a level changed by VOL or VSL goes back to full with the next hit
    if (this.velP.at(t) !== 1) this.velP.rampTo(1, t, SMOOTH.xfade);
    // PIT and FIN tune this hit's oscillators (or its sample); pitch modulation adds to that
    const bend = this.bendC ?? 0;
    const onOsc = bend || bank.hasPitch ? (param, end) => { if (bend) param.value += bend; if (bank.hasPitch) bank.connectPitch(param, end); } : null;
    const chain = this.chains[pad.route ?? 0];
    if (!chain.hits) {
      chain.hits = this.ctx.createGain();
      chain.hits.connect(chain.input);
    }
    playDrum(this.ctx, chain.hits, pad, t, vel, chokes, onOsc, this.e.samples, this.inst);
  }

  endPass(t) {
    for (const chain of this.chains) if (chain.hits) {
      chain.hits.gain.setValueAtTime(1, t);
      chain.hits.gain.linearRampToValueAtTime(0, t + SMOOTH.xfade);
      // New hits use a fresh input. Old sources stop themselves.
      chain.hits = null;
    }
  }

  noteOn() {}
  /* tracker commands on a kit: its bus (filter, pan, level) and the tuning of the next hits */
  setCutoff(byte, t) { for (const c of this.chains) c.filter?.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t); }
  setReso(byte, t) { for (const c of this.chains) c.filter?.Q.setValueAtTime(lowpassQ(byte), t); }
  pan(byte, t) { for (const c of this.chains) c.pan.pan.setValueAtTime((byte - 128) / 128, t); }
  setBend(cents) { this.bendC = cents; }
  vibrato() {}
  slide() {}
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
