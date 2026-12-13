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
