// Offline driver for the production worklet. No DOM or audio hardware required.
import { ARTICULATORS } from '../js/audio/pm/articulators.js';
import { ACOUSTIC_KNOBS } from '../js/state/schema.js';
let Processor;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } };
globalThis.registerProcessor = (_, Class) => { Processor = Class; };
await import('../js/audio/pm/processor.js');
await import('../js/audio/pm/vocal-module.js');

export function render(inst, { sr = 48000, note = inst.note, duration = 2, velocity = .82,
  gate = 1.53, stereo = false, seed = 22222, change = null, repeat = 0 } = {}) {
  globalThis.sampleRate = sr;
  const processor = new Processor({processorOptions: {choir:inst.type==='choir', model: 'vocal', pool: 6, seed}});
  const out = new Float32Array(Math.round(duration * sr));
  const right = stereo ? new Float32Array(out.length) : null;
  const params = { balance:[inst.type==='choir' ? (inst.p.balance===128 ? .5 : inst.p.balance/255) : -1], cast:[inst.p.cast ?? 0], voice: [inst.p.voice], vowel: [inst.p.vowel], vel: [velocity],
    gate: [1], trig: [1], pitch: [(note - 60) * 100] };
  for (const [key,,def] of ARTICULATORS) params[key]=[(inst.p[key] ?? def)/255];
  ACOUSTIC_KNOBS.forEach((name, i) => { params['m' + i] = [inst.p[name] / 255]; });
  for (let i = 0; i < out.length; i += 128) {
    const time = i / sr;
    if (time >= gate) params.gate[0] = 0;
    if (repeat && time < gate) params.trig[0] = 1 + Math.floor(time / repeat);
    if (change) change(time, params, processor);
    const channels = [out.subarray(i, i + 128)];
    if (right) channels.push(right.subarray(i,i+128));
    processor.process([], [channels], params);
  }
  return { out, right, processor };
}
