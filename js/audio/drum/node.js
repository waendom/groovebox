// The simulated drums of one kit on one track, seen from the main thread: the worklet node 'gb-drums' with one
// input per pad, and the hits as packets of sound on their way in (packet.js). KitVoice owns one of these as
// soon as its kit has a simulated drum. While the module still loads, hits wait here.
import { isReal, numbersOf, damped, packet, PACKET, SET } from './packet.js';

const EARLY = PACKET - 2;   // samples from the start of a packet to the hit
const APART = PACKET + 2;   // samples between two packets of one pad: they must not lie on top of each other
const LATE = 0.12;          // seconds: a hit that waited longer for the module is not worth playing any more
const WRAP = 1 << 20;       // AudioParams are 32 bit floats: the counter stays exact

export class DrumNode {
  /** outs: the inputs of the FX and the DRY chain. pitch(param): connects the kit's pitch modulators. */
  constructor(engine, inst, outs, pitch = null) {
    Object.assign(this, { e: engine, ctx: engine.ctx, inst, outs, pitch, node: null, last: new Float64Array(16).fill(-1), count: 0, flush: 0, waiting: [], alive: true });
    if (engine.drumsReady) this.build();
    else engine.loadCore?.().then(() => {
      if (!this.alive || !engine.drumsReady || engine.ctx !== this.ctx) return;
      this.build();
      const old = this.waiting, now = this.ctx.currentTime;
      this.waiting = [];
      for (const f of old) if (f.t > now - LATE) f.go(Math.max(f.t, now));
    });
  }

  build() {
    const sr = this.ctx.sampleRate;
    try {
      this.node = new AudioWorkletNode(this.ctx, 'gb-drums', {
        numberOfInputs: 16, numberOfOutputs: 2, outputChannelCount: [2, 2],
        // the drums as they are now, so the first hit finds them set up and the wires can already rattle along
        processorOptions: { pads: Array.from({ length: 16 }, (_, i) => { const p = this.inst.pads?.[i]; return isReal(p) ? numbersOf(p, 0.8, { kit: this.inst, sr, what: SET }) : null; }) },
      });
    } catch { this.node = null; return; }
    this.outs.forEach((o, i) => this.node.connect(o, i));
    this.pitch?.(this.node.parameters.get('pitch'));
  }

  hit(i, pad, t, vel, bend = 0) {
    if (!this.node) { if (!this.e.drumsReady) this.waiting.push({ t, go: (at) => this.hit(i, pad, at, vel, bend) }); return; }
    // (the number of the hit since the start of the pass: no two sound the same, and an export sounds like the playing)
    const seed = 1 + (this.count++ * 7 + i * 131) % 8191;
    this.send(i, t, numbersOf(pad, vel, { kit: this.inst, seed, cents: bend, sr: this.ctx.sampleRate }));
  }
  /** A hand on pad i: another drum of its choke group is hit. */
  damp(i, t, seconds = 0.03) { if (this.node) this.send(i, t, damped(seconds)); }

  send(i, t, numbers) {
    const { ctx } = this, sr = ctx.sampleRate, now = Math.ceil(ctx.currentTime * sr);
    const at = Math.max(Math.round(t * sr) - EARLY, now, this.last[i] + APART);
    this.last[i] = at;
    const s = ctx.createBufferSource();
    s.buffer = packet(ctx, numbers);
    s.connect(this.node, 0, i);
    s.start(Math.max(0, (at - 0.5) / sr)); // (browsers round up: exactly sample at)
  }

  endPass(t) {
    this.count = 0;
    // (a sample early, so it always comes before the first hit of the next pass)
    if (this.node) this.node.parameters.get('flush').setValueAtTime(this.flush = (this.flush + 1) % WRAP, Math.max(0, t - 1.5 / this.ctx.sampleRate));
    else this.waiting = this.waiting.filter((x) => x.t >= t);
  }

  dispose() {
    this.alive = false; this.waiting = [];
    if (!this.node) return;
    try { this.node.port.postMessage('end'); this.node.disconnect(); } catch { /* ok */ }
    this.node = null;
  }
}
