// The SINGER's AudioWorklet 'gb-vox': one voice (core.js) per node. What it has to do comes as AudioParams, so that a
// song sounds the same live and in an export: 'trig' changes with every command, 'kind', 'syl', 'beat', 'vel' and 'room'
// say which (see perform.js), 'note' is the tone to reach, 'bend' what the commands, vibrato and modulators add (cents),
// the rest are the knobs of the instrument under their own names (express.js makes the controls of the voice from them).
// The words come once, when the node is made, or as a message when somebody edits them while it plays.
/* global AudioWorkletProcessor, registerProcessor, sampleRate, currentTime */
import { CONTROL_KEYS, Voice } from './core.js';
import { REACH, controlsInto } from './express.js';

class VoxProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const k = (name, defaultValue, minValue = -1e9, maxValue = 1e9) => ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' });
    return [k('trig', 0), k('kind', 0), k('syl', 0), k('beat', 0), k('vel', 0.8, 0, 2), k('room', 1, 0, 1), k('note', 60), k('bend', 0), k('accent', 1, 0, 4),
      k('voice', 0, 0, 15), k('mood', 0, 0, 15), k('second', 0, 0, 15), k('mix', 0, 0, 1), k('much', 0.65, 0, 1), k('air', -1, -1, 1), ...CONTROL_KEYS.map((n) => k(n, REACH[n][1] ? 0.5 : 0, 0, 1))];
  }
  constructor({ processorOptions: o = {} } = {}) {
    super();
    this.voice = new Voice(sampleRate, { seed: o.seed ?? 1, singer: o.singer ?? 0 }); this.voice.words(o.lines ?? []); this.trig = 0; this.ended = false;
    this.knob = new Float64Array(CONTROL_KEYS.length); this.now = new Float64Array(CONTROL_KEYS.length); this.breath = CONTROL_KEYS.indexOf('breath');
    this.port.onmessage = ({ data }) => { if (data === 'end') { this.ended = true; this.voice.free(); } else if (data.lines) this.voice.words(data.lines); };
  }
  process(_, outputs, p) {
    if (this.ended) return false;
    const { voice } = this, out = outputs[0][0]; if (!out) return true;
    if (p.trig[0] !== this.trig) { this.trig = p.trig[0]; if (this.trig > 0) voice.command(p.kind[0] | 0, p.syl[0] | 0, currentTime, p.beat[0], p.vel[0], p.room[0]); }
    if (voice.idle && !(voice.tail > 0)) return true;
    voice.singer = p.voice[0] | 0; const c = voice.c, { knob, now } = this; for (let i = 0; i < knob.length; i++) knob[i] = p[CONTROL_KEYS[i]][0];
    controlsInto(now, p.voice[0] | 0, p.mood[0] | 0, p.second[0] | 0, p.mix[0], p.much[0], knob); if (p.air[0] >= 0) now[this.breath] = p.air[0];
    for (let i = 0; i < now.length; i++) c[CONTROL_KEYS[i]] += (now[i] - c[CONTROL_KEYS[i]]) * 0.2;
    voice.process(out, out.length, currentTime, p.note[0], p.bend[0], p.accent[0]);
    return true;
  }
}
registerProcessor('gb-vox', VoxProcessor);
