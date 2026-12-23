// The audio worklet 'gb-drums': one per kit and track. A hit comes in as sound: sixteen samples on the pad's own input that
// carry its numbers (packet.js). So it lands on its very sample, live and in an export, on every browser,
// without messages that could come too late. Outputs: FX and DRY.
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
import { Kit, F, FIELDS } from './kit.js';

const PADS = 16;
class Drums extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'pitch', defaultValue: 0, minValue: -1e5, maxValue: 1e5, automationRate: 'k-rate' }, { name: 'flush', defaultValue: 0, minValue: 0, maxValue: 1 << 20, automationRate: 'a-rate' }];
  }
  constructor(options) {
    super();
    this.kit = new Kit(sampleRate);
    (options?.processorOptions?.pads ?? []).forEach((n, i) => { if (n) this.kit.message(i, n); });
    this.got = Array.from({ length: PADS }, () => ({ n: -1, v: new Float64Array(32) }));
    this.when = new Int32Array(PADS); // (this block: the sample at which the pad's message is complete)
    this.last = 0; this.ended = false;
    this.port.onmessage = (e) => { if (e.data === 'end') this.ended = true; };
  }
  process(inputs, outputs, P) {
    if (this.ended) return false;
    const { kit, got, when } = this, n = outputs[0][0]?.length ?? 128, flush = P.flush;
    kit.cents = P.pitch[0];
    let busy = false;
    for (let i = 0; i < PADS; i++) {
      when[i] = -1;
      const ch = inputs[i], g = got[i];
      if (!ch || ch.length < 4) { g.n = -1; continue; }
      const [a, b, c, d] = ch;
      for (let k = 0; k < n; k++) {
        if (g.n < 0) { if (a[k] < 0.5) continue; g.n = 0; }
        if (!(g.n & 1)) { const s = g.n * 2; g.v[s] = a[k]; g.v[s + 1] = b[k]; g.v[s + 2] = c[k]; g.v[s + 3] = d[k]; }
        if (g.n === 14) {
          let sum = 0, all = 0; // (two packets on top of each other: ON would be 2)
          for (let q = 0; q < FIELDS - 1; q++) { sum += g.v[q]; all += Math.abs(g.v[q]); }
          if (g.v[F.on] > 0.99 && g.v[F.on] < 1.01 && Math.abs(sum - g.v[F.check]) < 1e-5 * (1 + all)) { when[i] = k; busy = true; }
        }
        g.n = g.n >= 15 ? -1 : g.n + 1;
      }
    }
    let cut = -1;
    if (flush.length > 1) { for (let k = 0; k < n; k++) if (flush[k] !== this.last) { cut = k; this.last = flush[k]; break; } } else if (flush[0] !== this.last) { cut = 0; this.last = flush[0]; }
    if (!busy && cut < 0 && !kit.awake) return true;
    let from = 0;
    const run = (to) => { if (to > from) { kit.render(outputs, from, to); from = to; } };
    if (busy || cut >= 0) for (let k = 0; k < n; k++) {
      if (k === cut) { run(k); kit.flush(); }
      if (busy) for (let i = 0; i < PADS; i++) if (when[i] === k) { run(k); kit.message(i, got[i].v); }
    }
    run(n);
    return true;
  }
}
registerProcessor('gb-drums', Drums);
