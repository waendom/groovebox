// Audio worklet processors: sample-rate / bit reduction and a recorder tap for resampling.
/* global AudioWorkletProcessor, registerProcessor, currentTime, sampleRate */

class Crush extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'step', defaultValue: 1, minValue: 1, maxValue: 64, automationRate: 'k-rate' },
      { name: 'bits', defaultValue: 16, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
    ];
  }
  constructor() { super(); this.ph = [0, 0]; this.hold = [0, 0]; }
  process(inputs, outputs, params) {
    const inp = inputs[0];
    const out = outputs[0];
    const step = params.step[0];
    const q = 2 ** (params.bits[0] - 1);
    for (let c = 0; c < out.length; c++) {
      const i = inp[c] || inp[0];
      const o = out[c];
      if (!i) { o.fill(0); continue; }
      let ph = this.ph[c], h = this.hold[c];
      for (let n = 0; n < o.length; n++) {
        ph += 1;
        if (ph >= step) { ph -= step; h = Math.round(i[n] * q) / q; }
        o[n] = h;
      }
      this.ph[c] = ph; this.hold[c] = h;
    }
    return true;
  }
}
registerProcessor('gb-crush', Crush);

/** Sends every block (with its time) to the main thread while connected. */
class Tap extends AudioWorkletProcessor {
  process(inputs) {
    const i = inputs[0];
    if (i && i.length) this.port.postMessage({ t: currentTime, l: i[0].slice(), r: (i[1] || i[0]).slice() });
    return true;
  }
}
registerProcessor('gb-tap', Tap);

/** Skip back: keeps the last seconds of what it hears; on a 'dump' message it sends them, oldest first. */
class SkipBack extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.size = Math.round((o.processorOptions?.seconds ?? 20) * sampleRate);
    this.l = new Float32Array(this.size);
    this.r = new Float32Array(this.size);
    this.w = 0;
    this.filled = 0;
    this.port.onmessage = (e) => {
      if (e.data !== 'dump') return;
      const n = this.filled, start = (this.w - n + this.size) % this.size;
      const l = new Float32Array(n), r = new Float32Array(n);
      const first = Math.min(n, this.size - start);
      l.set(this.l.subarray(start, start + first)); r.set(this.r.subarray(start, start + first));
      if (first < n) { l.set(this.l.subarray(0, n - first), first); r.set(this.r.subarray(0, n - first), first); }
      this.port.postMessage({ l, r, sr: sampleRate }, [l.buffer, r.buffer]);
    };
  }
  process(inputs) {
    const i = inputs[0];
    if (!i || !i.length) return true;
    const a = i[0], b = i[1] || i[0];
    for (let k = 0; k < a.length; k++) {
      this.l[this.w] = a[k]; this.r[this.w] = b[k];
      this.w = this.w + 1 === this.size ? 0 : this.w + 1;
    }
    this.filled = Math.min(this.size, this.filled + a.length);
    return true;
  }
}
registerProcessor('gb-skip', SkipBack);

/**
 * Brickwall limiter with lookahead for the master. Stereo-linked: the louder channel sets the gain.
 * Per sample it works out the gain each sample needs to stay under the ceiling, takes the minimum
 * over the lookahead window, lets it recover with the release time, and smooths it with a moving
 * average of the window's length. Because every value in that average is already at or below what
 * the loudest sample in the window needs, the output never goes over the ceiling, and the gain
 * glides down over the lookahead time instead of jumping. The signal comes out `lookahead` later.
 */
class Limiter extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = o.processorOptions ?? {};
    this.ceil = p.ceiling ?? 0.891;
    const L = (this.L = Math.max(1, Math.round((p.lookahead ?? 0.003) * sampleRate)));
    const W = (this.W = L + 1);
    this.rel = Math.exp(-1 / ((p.release ?? 0.08) * sampleRate));
    this.dl = new Float32Array(L); this.dr = new Float32Array(L); this.w = 0;
    // monotonic queue (values rise from front to back) for the window minimum
    this.qv = new Float32Array(W + 1); this.qi = new Float64Array(W + 1); this.qh = 0; this.qn = 0;
    this.box = new Float64Array(W).fill(1); this.bi = 0; this.sum = W;
    this.env = 1; this.n = 0; this.minGain = 1;
    this.port.onmessage = (e) => { if (e.data === 'gain') { this.port.postMessage(this.minGain); this.minGain = 1; } };
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0];
    const il = inp?.[0], ir = inp?.[1] ?? il;
    const ol = out[0], or = out[1] ?? out[0];
    const { L, W, ceil, rel, dl, dr, qv, qi, box } = this;
    const cap = W + 1;
    let { w, qh, qn, bi, sum, env, n } = this;
    for (let k = 0; k < ol.length; k++, n++) {
      let xl = il ? il[k] : 0, xr = ir ? ir[k] : 0;
      let a = Math.max(Math.abs(xl), Math.abs(xr));
      if (!(a < 1e9)) { xl = xr = a = 0; if (!this.told) { this.told = true; this.port.postMessage('broken'); } } // no number: silence here, and the engine is told
      const req = a > ceil ? ceil / a : 1;
      // queue: drop larger values from the back, then the expired front
      while (qn && qv[(qh + qn - 1) % cap] >= req) qn--;
      const b = (qh + qn) % cap; qv[b] = req; qi[b] = n; qn++;
      while (qi[qh] <= n - W) { qh = (qh + 1) % cap; qn--; }
      const m = qv[qh];
      env = m < env ? m : m + (env - m) * rel;
      sum += env - box[bi]; box[bi] = env; bi = bi + 1 === W ? 0 : bi + 1;
      const g = Math.min(1, sum / W);
      if (g < this.minGain) this.minGain = g;
      ol[k] = dl[w] * g; if (or !== ol) or[k] = dr[w] * g;
      dl[w] = xl; dr[w] = xr; w = w + 1 === L ? 0 : w + 1;
    }
    if ((n & 0xffff) < ol.length) { sum = 0; for (let k = 0; k < W; k++) sum += box[k]; } // no drift
    Object.assign(this, { w, qh, qn, bi, sum, env, n });
    return true;
  }
}
registerProcessor('gb-limit', Limiter);
