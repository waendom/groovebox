// The SINGER's AudioWorklet 'gb-vox': one voice (core.js) per node, or the singers of a choir (singers.js CHOIRS). What it has
// to do comes as AudioParams, so that a song sounds the same live and in an export: 'trig' changes with every command,
// 'kind', 'syl', 'beat', 'vel', 'room' and 'many' say which (see perform.js), 'note' is the tone to reach, 'bend' what the
// commands, vibrato and modulators add (cents), the rest are the knobs of the instrument under their own names (express.js
// makes the controls of the voice from them). The words come once, when the node is made, or as a message when somebody edits
// them while it plays. In a choir everybody gets the same orders, each a little later than the one before.
/* global AudioWorkletProcessor, registerProcessor, sampleRate, currentTime */
import { CONTROL_KEYS, END, Voice, ready } from './core.js';
import { REACH, controlsInto } from './express.js';

const TOLD = ['trig', 'kind', 'syl', 'beat', 'vel', 'room', 'many', 'note', 'bend', 'accent'], N = TOLD.length, LONG = 64; // blocks remembered for those who are late
const [TRIG, KIND, SYL, BEAT, VEL, ROOM, MANY, NOTE, BEND, ACCENT] = TOLD.map((_, i) => i), SIZE = CONTROL_KEYS.indexOf('size'), BREATH = CONTROL_KEYS.indexOf('breath');

ready(sampleRate);
// The words, by number: 3 MB for a short line, so they come once for all nodes that sing them (audio/singer.js `told`), with the
// first of them. The newest are kept; who finds a number that is not here asks for it
const WORDS = new Map(), KEPT = 12;
function wordsOf({ id, lines } = {}) {
  if (lines) { WORDS.delete(id); WORDS.set(id, lines); while (WORDS.size > KEPT) WORDS.delete(WORDS.keys().next().value); }
  return WORDS.get(id) ?? null;
}

class VoxProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const k = (name, defaultValue, minValue = -1e9, maxValue = 1e9) => ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' });
    return [k('trig', 0), k('kind', 0), k('syl', 0), k('beat', 0), k('vel', 0.8, 0, 2), k('room', 1, 0, 1), k('many', 9, 0, 16), k('note', 60), k('bend', 0), k('accent', 1, 0, 4),
      k('voice', 0, 0, 15), k('mood', 0, 0, 15), k('second', 0, 0, 15), k('mix', 0, 0, 1), k('much', 0.65, 0, 1), k('air', -1, -1, 1), ...CONTROL_KEYS.map((n) => k(n, REACH[n][1] ? 0.5 : 0, 0, 1))];
  }
  constructor({ processorOptions: o = {} } = {}) {
    super();
    const cast = this.cast = o.cast ?? null, mine = (l, i) => (cast ? l?.[i] : l) ?? [], words = wordsOf(o.words); if (o.words && !words) this.port.postMessage({ need: o.words.id });
    this.voices = (cast ?? [null]).map((who, i) => { const v = new Voice(sampleRate, { seed: (o.seed ?? 1) + i * 7919, singer: who?.voice ?? o.singer ?? 0 }); v.words(mine(words, i)); return v; });
    this.parts = (cast ?? [null]).map((who, i) => { const a = ((who?.pan ?? 0) + 1) * Math.PI / 4, g = 1 / Math.sqrt(cast?.length ?? 1);
      return { who, trig: 0, late: Math.min(LONG - 1, Math.round((who?.late ?? 0) * sampleRate / 128)), up: (who?.up ?? 0) + (who?.cents ?? 0) / 100, size: who?.size ?? 0, l: Math.SQRT2 * Math.cos(a) * g, r: Math.SQRT2 * Math.sin(a) * g, g: 1 }; });
    this.told = new Float64Array(LONG * N); this.w = 0; this.one = cast ? new Float32Array(128) : null; this.ended = false;
    this.knob = new Float64Array(CONTROL_KEYS.length); this.now = new Float64Array(CONTROL_KEYS.length);
    this.port.onmessage = ({ data }) => { if (data === 'end') { this.ended = true; for (const v of this.voices) v.free(); } else if (data.words) { const w = wordsOf(data.words); if (w) this.voices.forEach((v, i) => v.words(mine(w, i))); else this.port.postMessage({ need: data.words.id }); } };
  }
  process(_, outputs, p) {
    if (this.ended) return false;
    const out = outputs[0], { told, voices, parts, knob, now, cast } = this; if (!out[0]) return true;
    const w = this.w = (this.w + 1) % LONG; for (let i = 0; i < N; i++) told[w * N + i] = p[TOLD[i]][0];
    let ready = false;
    for (let n = 0; n < voices.length; n++) {
      const voice = voices[n], part = parts[n], a = ((w - part.late + LONG) % LONG) * N, late = part.late * 128 / sampleRate;
      if (told[a + TRIG] !== part.trig) {
        part.trig = told[a + TRIG];
        // (in a chord only the first ones of a choir sing each note; the others end what they had)
        if (part.trig > 0) { if (n < told[a + MANY]) { part.g = told[a + MANY] < voices.length ? 1.25 : 1; voice.command(told[a + KIND] | 0, told[a + SYL] | 0, currentTime, told[a + BEAT] + late, told[a + VEL], told[a + ROOM]); } else if (!voice.idle && voice.kind !== END) voice.command(END, voice.syl, currentTime, currentTime, voice.vel, 1); }
      }
      if (voice.idle && !(voice.tail > 0)) continue;
      if (!ready) { ready = true; for (let i = 0; i < knob.length; i++) knob[i] = p[CONTROL_KEYS[i]][0]; }
      if (!cast) voice.singer = p.voice[0] | 0;
      controlsInto(now, voice.singer, p.mood[0] | 0, p.second[0] | 0, p.mix[0], p.much[0], knob); if (p.air[0] >= 0) now[BREATH] = p.air[0]; if (part.size) now[SIZE] = Math.min(1, Math.max(0, now[SIZE] + part.size));
      const c = voice.c; for (let i = 0; i < now.length; i++) c[CONTROL_KEYS[i]] += (now[i] - c[CONTROL_KEYS[i]]) * 0.2;
      if (!cast) { voice.process(out[0], out[0].length, currentTime, told[a + NOTE], told[a + BEND], told[a + ACCENT]); continue; }
      const x = this.one, l = out[0], r = out[1] ?? out[0], gl = part.l * part.g, gr = part.r * part.g; voice.process(x, l.length, currentTime, told[a + NOTE] + part.up, told[a + BEND], told[a + ACCENT]);
      for (let i = 0; i < l.length; i++) { l[i] += x[i] * gl; if (r !== l) r[i] += x[i] * gr; }
    }
    return true;
  }
}
registerProcessor('gb-vox', VoxProcessor);
