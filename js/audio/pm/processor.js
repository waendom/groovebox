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
import { ARTICULATORS } from './articulators.js';
import { MODELS } from './models.js';
import { hzOf } from './dsp.js';

const QUIET = 3e-6; // about -110 dBFS: a slot this quiet for a whole block goes to sleep
const FADE_S = 0.005; // a stolen note fades out in 5 ms
const KNOBS = 8;
const KNOB_NAMES = Array.from({ length: KNOBS }, (_, i) => `m${i}`);
const IDLE = 0, ON = 1, FADING = 2;

class PmProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const a = (name, defaultValue, minValue, maxValue) => ({ name, defaultValue, minValue, maxValue, automationRate: 'a-rate' });
    const knobs = Array.from({ length: KNOBS }, (_, i) => ({ name: `m${i}`, defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' }));
    return [a('trig', 0, -1e9, 1e9), a('vel', 0.8, 0, 1), a('gate', 0, 0, 1), a('flush', 0, 0, 1<<20), a('pitch', 0, -1e5, 1e5), ...knobs, a('palm', 0, 0, 1), a('breath', -1, -1, 1),
      {name:'balance',defaultValue:-1,minValue:-1,maxValue:1,automationRate:'k-rate'},
      { name: 'cast', defaultValue: 0, minValue: 0, maxValue: 5, automationRate: 'k-rate' },
      ...['voice', 'vowel'].map(name => ({ name, defaultValue: 0, minValue: 0, maxValue: 4, automationRate: 'k-rate' })),
      ...ARTICULATORS.map(([name,,def]) =>
        ({name, defaultValue:def/255, minValue:0, maxValue:1, automationRate:'k-rate'})),
      { name: 'pedal', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }];
  }

  constructor(options) {
    super();
    const o = options?.processorOptions ?? {};
    this.choir = o.choir === true;
    this.model = MODELS[o.model] ?? MODELS.test;
    this.protectPeaks = this.model === MODELS.trumpet || this.model === MODELS.piano || this.model === MODELS.marimba || this.model === MODELS.vibes ||
      this.model === MODELS.kalimba || this.model === MODELS.gong ||
      ['bass','harp','handpan','celesta','sitar','sax','harmonica','duduk'].includes(o.model);
    this.pool = Math.max(1, Math.min(16, o.pool ?? 6));
    // two slots more than the pool: a stolen note fades out in one of them while the new one starts
    this.slots = Array.from({ length: this.pool + 2 }, () => ({
      st: this.model.alloc(sampleRate, o.choir === true), state: IDLE, age: 0, fade: 0, peak: 0, rng: new Uint32Array(1),
    }));
    this.fadeLen = Math.max(1, Math.round(sampleRate * FADE_S));
    this.scratch = new Float32Array(128);
    // Keep stereo optional for offline mono use and for the other models.
    this.side = this.model === MODELS.vocal ? new Float32Array(128) : null;
    this.k = {};
    this.ctl = new Float64Array(KNOBS);
    this.seed = (o.seed ?? 22222) >>> 0;
    this.notes = 0;
    this.lastTrig = 0;
    this.flush = 0;
    this.gate = 0;
    this.cur = null; // the slot the pitch moves (the newest note)
    this.ended = false;
    this.port.onmessage = (e) => { if (e.data === 'end') this.ended = true; };
  }

  start(cents, vel) {
    const slots = this.slots;
    // the key of the note before is let go by this one (the track plays one note at a time)
    const previous = this.cur && this.cur.state === ON && this.gate >= 0.5 ? this.cur : null;
    if (previous) this.model.release(previous.st, this.k);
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
    if (previous && previous !== slot && this.model.connect) this.model.connect(slot.st, previous.st);
    slot.reference = slot.recent = slot.samples = 0;
    this.cur = slot;
  }

  /** Every sounding slot adds its samples from..to-1 into out. */
  mix(out, from, to, stereo) {
    const buf = this.scratch;
    for (const s of this.slots) {
      if (s.state === IDLE) continue;
      if (s.st.pedalled && !this.k.pedal) this.model.release(s.st, this.k);
      // Only the most recent note follows a later command. An older
      // release in the pool keeps the settings it had on key up.
      this.k.follow = s === this.cur;
      this.model.render(s.st, buf, from, to, stereo && this.side);
      let peakSide = 0;
      if (stereo) {
        for (let i=from; i<to; i++) {
          const g = s.state === FADING ? Math.max(0, s.fade - (i-from)) / this.fadeLen : 1;
          const side = g * this.side[i];
          stereo[i] += side;
          peakSide = Math.max(peakSide, Math.abs(side));
        }
      }
      let peak = Math.max(peakSide, s.peak);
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
      if (s === this.cur && this.model.legato) {
        // A quiet sounding board or a little pick noise must not keep an
        // exhausted string in legato. Follow the peaks over several cycles.
        s.samples += to - from;
        s.recent = Math.max(peak, s.recent * Math.exp((from - to) / (.018 * sampleRate)));
        s.reference = Math.max(s.reference, peak);
      }
    }
  }

  process(inputs, outputs, P) {
    if (this.ended) return false;
    const out = outputs[0][0];
    if (!out) return true;
    const n = out.length;
    out.fill(0);
    const stereo = this.side && outputs[0][1];
    if (stereo) stereo.fill(0);
    for (let j = 0; j < KNOBS; j++) this.ctl[j] = P[KNOB_NAMES[j]][0];
    if (this.model === MODELS.vocal) {
      for(let j=0;j<ARTICULATORS.length;j++) {
        const d=ARTICULATORS[j];
        this.k[d[0]]=P[d[0]]?.[0] ?? d[2]/255;
      }
      this.k.balance=this.choir ? P.balance?.[0] ?? .5 : -1;
      this.k.cast = Math.round(P.cast?.[0] ?? 0);
      this.k.voice = Math.round(P.voice?.[0] ?? 0);
      this.k.vowel = Math.round(P.vowel?.[0] ?? 0);
    }
    this.k.palm = P.palm;
    this.k.breathLane = P.breath;
    this.k.pedal = (P.pedal?.[0] ?? 0) >= 0.5;
    this.model.control(this.k, this.ctl);
    const flush = P.flush;
    const tr = P.trig, ve = P.vel, ga = P.gate, pi = P.pitch;
    // the newest note follows the pitch (glide, PIT, vibrato, MODS), once per block
    if (tr[0] === this.lastTrig && this.cur && this.cur.state === ON) {
      // A sustained bow or reed can change strength during a slide.
      // Ease into the new velocity without restarting the attack.
      const s = this.cur.st;
      if (s.held && typeof s.vel === 'number' && s.vel !== ve[0]) {
        s.vel += (ve[0] - s.vel) * (1 - Math.exp(-n / (.010 * sampleRate)));
      }
      this.model.pitch(s, hzOf(pi[0]), this.k);
    }
    for (const s of this.slots) s.peak = 0;
    let from = 0;
    for (let i = 0; i < n; i++) {
      if (flush && (flush.length > 1 ? flush[i] : flush[0]) !== this.flush) {
        if (i > from) { this.mix(out, from, i, stereo); from = i; }
        this.flush = flush.length > 1 ? flush[i] : flush[0];
        for (const s of this.slots) if (s.state === ON) {
          s.state = FADING;
          s.fade = this.fadeLen;
        }
        this.cur = null;
        this.gate = 0;
      }
      const t = tr.length > 1 ? tr[i] : tr[0];
      const g = ga.length > 1 ? ga[i] : ga[0];
      if (t !== this.lastTrig) {
        if (i > from) { this.mix(out, from, i, stereo); from = i; }
        this.lastTrig = t;
        const velocity = ve.length > 1 ? ve[i] : ve[0];
        // A zero-length pick (KIL00) must not leave a ringing string.
        if (this.model.legato && g < .5) {
          if (this.gate >= .5 && this.cur?.state === ON) this.model.release(this.cur.st, this.k);
          this.gate = g;
          continue;
        }
        const current = this.cur;
        const slide = t < 0 && this.model.legato && this.gate >= .5 && current?.state === ON;
        const alive = slide && (current.samples < .035 * sampleRate ||
          current.recent > Math.max(.060 * velocity, .20 * current.reference));
        if (alive) {
          this.model.legato(current.st, velocity);
        } else {
          // A fresh excitation follows the same pitch ramp. Fade just the
          // exhausted slot, even if its damper was closed by a table.
          if (slide) { current.state = FADING; current.fade = this.fadeLen; }
          this.k.at = i;
          this.start(pi.length > 1 ? pi[i] : pi[0], velocity);
        }
      }
      if (g < 0.5 && this.gate >= 0.5 && this.cur?.state === ON) {
        if (i > from) { this.mix(out, from, i, stereo); from = i; }
        this.model.release(this.cur.st, this.k);
      }
      this.gate = g;
    }
    if (n > from) this.mix(out, from, n, stereo);
    // Fast retriggers, overlapping strikes and loud brass attacks.
    // Unity below the knee, continuous slope at the join, no lookahead.
    if (this.protectPeaks) for (let i = 0; i < n; i++) {
      const excess = Math.abs(out[i]) - .78;
      if (excess > 0) out[i] = Math.sign(out[i]) * (.78 + .2 * Math.tanh(5 * excess));
    }
    if (stereo) {
      // The centre matches Web Audio's equal-power mono pan. Summing
      // left and right cancels the side signal without phase effects.
      for (let i=0; i<n; i++) {
        const mid = out[i], side = stereo[i];
        out[i] = Math.SQRT1_2 * (mid - side);
        stereo[i] = Math.SQRT1_2 * (mid + side);
      }
    }
    // slots that have gone quiet sleep (they cost nothing until a note wakes them)
    for (const s of this.slots) if (s.state === ON && s.peak < QUIET && !this.model.busy(s.st)) s.state = IDLE;
    return true;
  }
}

registerProcessor('gb-pm', PmProcessor);
