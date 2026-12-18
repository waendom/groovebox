// The ACOUSTIC engine's AudioWorklet processor 'gb-pm': one per voice (a track × instrument, or a
// chord voice of CHD). It holds a fixed pool of slots so struck and plucked notes ring on while the
// next note plays (the track itself stays monophonic), and the model (models.js) makes each slot sound.
//
// Notes come in as AudioParams, not messages: 'trig' changes on every new note (a counter), 'vel'
// and 'pitch' (cents from C-4) hold its values at that moment, 'gate' falls when the key is let go.
// AudioParams are sample-accurate, work the same in an OfflineAudioContext (export, tests), and two
// renders of the same notes are identical. m0..m7 are the model's knobs (0..1, read once per block).
//
// Real-time rules: every buffer exists from the start (model.alloc), nothing is allocated in
// process(); slots that have gone quiet cost nothing; a note taken from a slot fades in 5 ms.
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
import { MODELS } from './models.js';
import { hzOf } from './dsp.js';

const QUIET = 3e-6; // about -110 dBFS: a slot this quiet for a whole block goes to sleep
const FADE_S = 0.005; // a stolen note fades out in 5 ms
const KNOBS = 8;
const IDLE = 0, ON = 1, FADING = 2;

class PmProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const a = (name, defaultValue, minValue, maxValue) => ({ name, defaultValue, minValue, maxValue, automationRate: 'a-rate' });
    const knobs = Array.from({ length: KNOBS }, (_, i) => ({ name: `m${i}`, defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' }));
    return [a('trig', 0, -1e9, 1e9), a('vel', 0.8, 0, 1), a('gate', 0, 0, 1), a('pitch', 0, -1e5, 1e5), ...knobs];
  }

  constructor(options) {
    super();
    const o = options?.processorOptions ?? {};
    this.model = MODELS[o.model] ?? MODELS.test;
    this.pool = Math.max(1, Math.min(16, o.pool ?? 6));
    // two slots more than the pool: a stolen note fades out in one of them while the new one starts
    this.slots = Array.from({ length: this.pool + 2 }, () => ({
      st: this.model.alloc(sampleRate), state: IDLE, age: 0, fade: 0, peak: 0, rng: new Uint32Array(1),
    }));
    this.fadeLen = Math.max(1, Math.round(sampleRate * FADE_S));
    this.scratch = new Float32Array(128);
    this.k = {};
    this.ctl = new Float64Array(KNOBS);
    this.seed = (o.seed ?? 22222) >>> 0;
    this.notes = 0;
    this.lastTrig = 0;
    this.gate = 0;
    this.cur = null; // the slot the pitch moves (the newest note)
    this.ended = false;
    this.port.onmessage = (e) => { if (e.data === 'end') this.ended = true; };
  }

  start(cents, vel) {
    const slots = this.slots;
    // the key of the note before is let go by this one (the track plays one note at a time)
    if (this.cur && this.cur.state === ON && this.gate >= 0.5) this.model.release(this.cur.st, this.k);
    let on = 0, oldest = null;
    for (const s of slots) if (s.state === ON) { on++; if (!oldest || s.age < oldest.age) oldest = s; }
    if (on >= this.pool) { oldest.state = FADING; oldest.fade = this.fadeLen; }
    let slot = null;
    for (const s of slots) if (s.state === IDLE) { slot = s; break; }
    if (!slot) {
      // every slot busy fading (notes faster than 5 ms apart): take the one nearest silence
      for (const s of slots) if (s.state === FADING && (!slot || s.fade < slot.fade)) slot = s;
    }
    slot.state = ON;
    slot.age = ++this.notes;
    slot.fade = 0;
    slot.rng[0] = (this.seed ^ Math.imul(this.notes, 2654435761)) >>> 0;
    this.model.start(slot.st, hzOf(cents), vel, this.k, slot.rng);
    this.cur = slot;
  }

  /** Every sounding slot adds its samples from..to-1 into out. */
  mix(out, from, to) {
    const buf = this.scratch;
    for (const s of this.slots) {
      if (s.state === IDLE) continue;
      this.model.render(s.st, buf, from, to);
      let peak = s.peak;
      if (s.state === FADING) {
        for (let i = from; i < to; i++) {
          const g = s.fade > 0 ? s.fade-- / this.fadeLen : 0;
          const v = buf[i] * g;
          out[i] += v;
          if (v > peak) peak = v; else if (-v > peak) peak = -v;
        }
        if (s.fade <= 0) s.state = IDLE;
      } else {
        for (let i = from; i < to; i++) {
          const v = buf[i];
          out[i] += v;
          if (v > peak) peak = v; else if (-v > peak) peak = -v;
        }
      }
      s.peak = peak;
    }
  }

  process(inputs, outputs, P) {
    if (this.ended) return false;
    const out = outputs[0][0];
    if (!out) return true;
    const n = out.length;
    out.fill(0);
    for (let j = 0; j < KNOBS; j++) this.ctl[j] = P[`m${j}`][0];
    this.model.control(this.k, this.ctl);
    const tr = P.trig, ve = P.vel, ga = P.gate, pi = P.pitch;
    // the newest note follows the pitch (glide, PIT, vibrato, MODS), once per block
    if (this.cur && this.cur.state === ON) this.model.pitch(this.cur.st, hzOf(pi[0]), this.k);
    for (const s of this.slots) s.peak = 0;
    let from = 0;
    for (let i = 0; i < n; i++) {
      const t = tr.length > 1 ? tr[i] : tr[0];
      const g = ga.length > 1 ? ga[i] : ga[0];
      if (t !== this.lastTrig) {
        if (i > from) { this.mix(out, from, i); from = i; }
        this.lastTrig = t;
        this.start(pi.length > 1 ? pi[i] : pi[0], ve.length > 1 ? ve[i] : ve[0]);
      }
      if (g < 0.5 && this.gate >= 0.5 && this.cur?.state === ON) {
        if (i > from) { this.mix(out, from, i); from = i; }
        this.model.release(this.cur.st, this.k);
      }
      this.gate = g;
    }
    if (n > from) this.mix(out, from, n);
    // slots that have gone quiet sleep (they cost nothing until a note wakes them)
    for (const s of this.slots) if (s.state === ON && s.peak < QUIET && !this.model.busy(s.st)) s.state = IDLE;
    return true;
  }
}

registerProcessor('gb-pm', PmProcessor);
