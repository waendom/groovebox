// Audio worklet processors: sample-rate / bit reduction and a recorder tap for resampling.
/* global AudioWorkletProcessor, registerProcessor, currentTime */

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
