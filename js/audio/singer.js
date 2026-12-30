// SINGER: the main-thread side of one track x singer (js/vox/processor.js makes the sound). The same interface as every
// other voice, so the player, the commands, the MODS, curves and macros need nothing new. A note says a syllable (SING, and
// RHYTHM with FLOW NOTES) or a whole line (SPEAK, RHYTHM); which one is told by the player (opts.syl, opts.line,
// sequencer/lyrics.js), a note from the keyboard takes the next. perform.js works out when the mouth has to begin.
import { conv, lowpassHz, lowpassQ, SINGER_KNOBS } from '../state/schema.js';
import { sourceGain } from '../state/levels.js';
import { limitKey } from '../state/acoustic.js';
import { ModBank } from './mods.js';
import { LineParam, SMOOTH } from './smooth.js';
import { Performer } from '../vox/perform.js';
import { lastWords, prepareSinger, preparedWords } from '../vox/prepare.js';
import { habitsOf } from '../vox/express.js';
import { speak } from '../vox/speech.js';
import { flowOf } from '../vox/flow.js';
import { castOf } from '../vox/singers.js';

const TRIG_WRAP = 1 << 20, EVENTS = ['trig', 'kind', 'syl', 'beat', 'vel', 'room', 'many'], PAUSE = 3, CHORD = 0.07; // s of silence after which the keyboard begins again
const noise = (seed) => { let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 2147483648 - 1; };

// The words of a node, by number: whole only the first time in this audio context, 3 MB for a short line; the nodes share them
// (vox/processor.js). `all`: once more, because it was asked for. A render cannot wait for that: with more texts than are kept there, whole each time.
const numbers = new WeakMap(), sent = new WeakMap(); let lastNumber = 0;
function told(ctx, w, all = false) {
  const lines = w.cast ?? w.pieces; let id = numbers.get(lines); if (!id) numbers.set(lines, id = ++lastNumber);
  let there = sent.get(ctx); if (!there) sent.set(ctx, there = new Set()); if (there.has(id) && !all && !('length' in ctx && there.size > 12)) return { id }; there.add(id); return { id, lines };
}

/** Which syllable a choir is at when keys are played: one count for all notes of a chord. */
const choirs = new WeakMap();

export class SingerVoice {
  constructor(engine, inst, sends, { track = 0, slot = 0 } = {}) {
    Object.assign(this, { track, chordSlot: slot, e: engine, ctx: engine.ctx, inst, sends, count: 0, turn: 0, lineTurn: 0, lastT: -9, said: 0 });
    this.build();
  }

  get words() { return preparedWords(this.inst, this.e.p?.say) ?? lastWords(this.inst); }

  build() {
    this.dispose();
    this.alive = true; this.pending = []; this.cast = castOf(this.inst.p.voice);
    const { ctx } = this, revision = this.revision, g = (v = 1) => { const x = ctx.createGain(); x.gain.value = v; this.all.push(x); return x; }, src = (x) => { this.all.push(x); this.sources.push(x); x.start(); return x; };
    this.bendSrc = src(ctx.createConstantSource()); this.bendSrc.offset.value = this.bendC ?? 0;
    this.tune = src(ctx.createConstantSource()); this.tune.offset.value = 0;
    this.vib = src(ctx.createOscillator()); this.vib.frequency.value = 5.5; this.vibGain = g(0); this.vib.connect(this.vibGain);
    this.filter = ctx.createBiquadFilter(); this.all.push(this.filter); this.filter.type = 'lowpass';
    this.panner = ctx.createStereoPanner(); this.all.push(this.panner);
    this.vol = g(); this.modVca = g(1); const level = g(1); this.velP = new LineParam(level.gain, 1);
    this.filter.connect(this.panner).connect(this.vol).connect(level).connect(this.modVca);
    this.modVca.connect(this.sends[this.inst.p.route ?? 0] ?? this.sends[0]);
    this.node = null; const w = this.words;
    if (this.e.voxes && w) {
      try { this.node = new AudioWorkletNode(ctx, 'gb-vox', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [this.cast ? 2 : 1], processorOptions: { words: told(ctx, w), cast: this.cast, seed: 1 + this.track * 97 + this.chordSlot * 13, singer: this.inst.p.voice } }); this.has = w; this.node.port.onmessage = ({ data }) => { if (data?.need && this.alive && this.node && this.has) this.node.port.postMessage({ words: told(ctx, this.has, true) }); }; this.node.onprocessorerror = () => { if (this.alive) this.build(); }; } catch { this.node = null; }
    } else {
      // the module, the voice or the words are still on their way: built again once they are there, with the notes that came meanwhile
      Promise.all([this.e.loadVox(), prepareSinger(this.inst, this.e.p?.say)]).then(() => {
        if (!this.alive || this.revision !== revision || this.node || !this.e.voxes || !this.words) return;
        const notes = this.pending; this.build(); const now = ctx.currentTime; let first = notes.findIndex((x) => x.t >= now); if (first < 0) first = notes.length;
        if (first > 0 && notes[first - 1].n !== undefined) first--;
        for (const x of notes.slice(first)) if (x.n === undefined) this.noteOff(Math.max(now, x.t)); else this.noteOn(x.n, x.vel, Math.max(now, x.t), x.opts);
      }).catch((e) => this.e.onSpeechError?.(e));
    }
    this.perform = new Performer((c) => this.send(c), (from) => { for (const k of EVENTS) this.prm(k)?.cancelScheduledValues(from); });
    if (this.node) {
      this.perform.words(this.has.pieces);
      this.bendSrc.connect(this.prm('bend')); this.tune.connect(this.prm('bend')); this.vibGain.connect(this.prm('bend')); this.node.connect(this.filter);
    }
    this.update(); this.buildMods();
  }
  prm(k) { return this.node?.parameters.get(k); }
  send({ t, kind, syl, beat, vel, room }) {
    this.count = (this.count % TRIG_WRAP) + 1;
    for (const [k, v] of [['kind', kind], ['syl', syl], ['beat', beat], ['vel', vel], ['room', room], ['many', this.many ?? 9], ['trig', this.count]]) this.prm(k).setValueAtTime(v, t);
  }

  /** Knobs into the sound; new words, a new singer or another mode need new pieces. */
  update() {
    const p = this.inst.p;
    if (this.node && this.cast !== castOf(p.voice)) { this.build(); return; } // from one singer to a choir or back: other singers, not another knob
    this.panner.pan.value = (p.pan - 128) / 128;
    this.vol.gain.value = conv.level(p.vol) * sourceGain(this.inst);
    this.filter.frequency.value = Math.min(lowpassHz(p.cutoff ?? 255), this.ctx.sampleRate / 2 - 100); this.filter.Q.value = lowpassQ(p.reso ?? 0);
    if (!this.node) return;
    for (const k of SINGER_KNOBS) this.prm(k).value = p[k] / 255;
    for (const k of ['voice', 'mood', 'second']) this.prm(k).value = p[k];
    this.refresh();
  }
  /** New words, once they are ready, while the voice goes on. */
  refresh() {
    const take = (w) => { if (!w || w === this.has || !this.node) return; this.has = w; this.perform.words(w.pieces); this.node.port.postMessage({ words: told(this.ctx, w) }); };
    const w = preparedWords(this.inst, this.e.p?.say); if (w) take(w);
    else prepareSinger(this.inst, this.e.p?.say).then((x) => { if (this.alive && x === preparedWords(this.inst, this.e.p?.say)) take(x); }).catch((e) => this.e.onSpeechError?.(e));
  }

  retime() { this.modBank?.retime(); }

  /** opts: glide (s), syl (number of the syllable), tied (the one before goes on), line, next (s until the next note after a rest). */
  noteOn(n, vel, t, opts = {}) {
    const now = this.ctx.currentTime, p = this.inst.p; t = Math.max(now, t);
    if (this.velP.at(t) !== 1 || this.velP.t1 > t) this.velP.rampTo(1, t, SMOOTH.vel);
    this.modBank?.noteOn(t, n, vel);
    if (!this.node) { if (this.pending.length >= 32) this.pending.shift(); this.pending.push({ n, vel, t, opts }); return; }
    const w = this.has, count = w.syl.length; if (!count) return;
    const h = habitsOf(p.mood, p.second, p.mix / 255, p.much / 255), note = limitKey(this.inst, n) + p.tune - 24, loose = (p.human / 255) * 0.016;
    if (t - this.lastT > PAUSE) { this.turn = this.lineTurn = 0; this.airT = null; } this.lastT = t; this.airT ??= t;
    const at = Math.max(now, t + h.lag + loose * noise(++this.said));
    const loud = Math.max(0.05, 0.75 + (vel - 0.75) * (1 + h.range));
    this.stopLine(at);
    this.long = undefined; this.many = this.cast && !(opts.alone ?? !this.chordSlot) ? 2 : 9;
    if (this.cast && opts.syl === undefined && !opts.tied && opts.line === undefined) { // the notes of a chord sing the same syllable
      const c = choirs.get(this.inst) ?? { turn: 0, line: 0, t: -9 }; choirs.set(this.inst, c); if (t - c.t > PAUSE || t < c.t - PAUSE) c.turn = c.line = 0; if (Math.abs(t - c.t) > CHORD) { this.turn = c.turn++; this.lineTurn = c.line++; c.t = t; } else { this.turn = c.turn - 1; this.lineTurn = c.line - 1; }
    }
    if (p.mode === 2 || (p.mode === 1 && p.flow === 0)) {
      const tied = !!opts.tied && opts.syl === undefined, syl = tied ? this.perform.syl : (opts.syl ?? this.turn) % count; if (!tied) this.turn = syl + 1;
      const s = w.syl[Math.max(0, syl)], begin = this.perform.on(at, Math.max(0, syl), loud, now, tied || !!opts.tied);
      this.gainAt(p.mode === 2 ? (s.weak ? 0.9 : 1) : 0.8 + 0.4 * (s.stress >= 1 ? p.accent / 255 : 0), begin);
      this.tone(note, this.perform.joined ? Math.max(now, at - 0.035) : begin, opts.glide);
      if (p.mode === 1) this.fall(at, s, p); else if (this.spoke) { this.tune.offset.setValueAtTime(0, begin); this.spoke = false; }
      return;
    }
    const line = w.lines[(opts.line ?? this.lineTurn) % w.lines.length]; if (opts.line === undefined) this.lineTurn++;
    this.sayLine(line, note, loud, at, now, p);
  }
  /** A line from here on: every syllable at its time, and the melody of the sentence on top of the note. */
  sayLine([from, to], note, vel, at, now, p) {
    const syl = this.has.syl.slice(from, to), stepS = this.e.stepDur?.() ?? 0.125, rate = 2 ** ((p.speed - 128) / 128); let beats, melody = [];
    if (p.mode === 0) { const s = speak(syl, { rate, lively: 0.4 + 0.012 * p.accent / 2.55 }); beats = s.beats.map((b) => ({ ...b, t: b.t - s.beats[0].t })); melody = s.melody.map((x, i) => (i % 2 ? x : x - s.beats[0].t)); }
    else {
      const f = flowOf(syl, { flow: p.flow, density: 1 + p.density / 85, stepS }), swing = p.swing / 255, late = f.late, lift = p.accent / 255;
      beats = f.at.map((k, i) => { const s = syl[i], odd = Math.abs(k % 2 - 1) < 0.01 ? 1 : 0, last = i === syl.length - 1 || s.punct;
        return { t: (k + odd * swing * 0.5) * stepS + late + (p.human / 255) * 0.03 * noise(this.said * 31 + i), syl: i, gain: s.stress >= 1 ? 0.85 + 0.5 * lift : s.weak ? 0.7 - 0.2 * lift : 0.78 - 0.1 * lift, off: last ? (k + Math.min(3, ((f.at[i + 1] ?? k + 4) - k) * 0.6)) * stepS : null }; });
      beats.forEach((b, i) => { const s = syl[i], up = s.stress >= 1 ? 2.4 * lift + 0.3 : -0.5; melody.push(b.t - 0.02, up, b.t + 0.09, up - 0.7); if (b.off) melody.push(b.off, up - 2.6); });
    }
    this.tone(note, at, 0); this.spoke = true; const o = this.tune.offset; o.cancelScheduledValues(at); o.setValueAtTime(melody.length ? melody[1] * 100 : 0, at);
    for (let i = 0; i + 1 < melody.length; i += 2) if (melody[i] > 0) o.linearRampToValueAtTime(melody[i + 1] * 100, at + melody[i]);
    for (const b of beats) { const begin = this.perform.on(at + b.t, from + b.syl, vel, now); this.gainAt(b.gain, begin); if (b.off) this.perform.release(at + b.off, now); }
    this.lineEnd = at + (beats.at(-1).off ?? beats.at(-1).t) + 0.5; this.long = this.lineEnd - at;
  }
  /** What a line still had to say is taken back; the syllable that sounds goes on into the next note. */
  stopLine(t) { if (!(this.lineEnd > t)) return; for (const k of [...EVENTS, 'accent']) this.prm(k).cancelScheduledValues(t); this.tune.offset.cancelScheduledValues(t); this.perform.stop(t); this.lineEnd = 0; }
  gainAt(v, t) { this.prm('accent').setValueAtTime(v, t); }
  tone(note, t, glide) { const x = this.prm('note'); if (glide > 0.001 && this.perform.joined) x.setTargetAtTime(note, t, glide / 3); else { x.cancelScheduledValues(t); x.setValueAtTime(note, t); } this.cents = note * 100; }
  /** Rhythmic speech, a note per syllable: every syllable sinks a little, stressed ones begin higher. */
  fall(t, s, p) { const o = this.tune.offset, up = (s.stress >= 1 ? 2.4 * p.accent / 255 + 0.3 : -0.4) * 100; o.cancelScheduledValues(t - 0.02); o.setValueAtTime(up, Math.max(this.ctx.currentTime, t - 0.02)); o.linearRampToValueAtTime(up - 160, t + 0.22); this.spoke = true; }

  noteOff(t, opts = {}) {
    const now = this.ctx.currentTime; t = Math.max(now, t); this.modBank?.noteOff(t); this.lastT = t;
    if (!this.node) { if (this.pending.length >= 32) this.pending.shift(); this.pending.push({ t }); return; }
    this.stopLine(t); this.perform.release(t, now);
    // a breath before the next phrase, if there is time for one; it never moves a note. The more air the notes since the
    // last one took (longer, louder), the deeper it is; after a short word there is none
    const { breaths, power } = this.inst.p; if (!breaths || !(this.has.pieces.length > this.has.syl.length)) return;
    const next = opts.next ?? this.e.nextNote?.(this.track, t), used = (t - (this.airT ?? t)) * (0.7 + 0.6 * power / 255); if (!(next > 0.45) || used < 0.4) return;
    this.perform.breathe(this.has.syl.length, t + next - 0.16, now, (breaths === 1 ? 0.3 : 0.9) * Math.min(1, 0.4 + used / 6)); this.airT = null;
  }
  endPass(t) { this.noteOff(t); }

  setBreath(byte, t) { this.prm('air')?.setValueAtTime(byte == null ? -1 : byte / 255, Math.max(this.ctx.currentTime, t)); }
  setCutoff(byte, t) { this.filter.frequency.setValueAtTime(Math.min(conv.cutoff(byte), this.ctx.sampleRate / 2 - 100), t); }
  setReso(byte, t) { this.filter.Q.setValueAtTime(lowpassQ(byte), t); }
  setBend(cents, t) { this.bendC = cents; this.bendSrc.offset.setValueAtTime(cents, t); }
  vibrato(depth, t) { this.vibGain.gain.setValueAtTime(depth * 2, t); }
  pan(byte, t) { this.panner.pan.setValueAtTime((byte - 128) / 128, t); }
  slide(semis, t, dur) { const o = this.bendSrc.offset, from = this.bendC ?? 0; this.bendC = from + semis * 100; o.setValueAtTime(from, t); o.linearRampToValueAtTime(this.bendC, t + dur * 0.99); }

  buildMods() {
    this.modBank?.dispose(); const prm = (k) => (this.node ? [this.prm(k)] : []);
    this.modBank = new ModBank(this.e, this.inst.mods, this, { volume: [this.modVca.gain], pitch: prm('bend'), cutoff: [this.filter.detune], reso: [this.filter.Q], pan: [this.panner.pan], ...Object.fromEntries(['tension', 'breath', 'bright', 'size', 'rough', 'vib'].map((k) => [k, prm(k)])) });
  }
  dispose() {
    this.alive = false; this.revision = (this.revision ?? 0) + 1; this.pending = []; this.lineEnd = 0;
    this.modBank?.dispose(); this.modBank = null;
    try { this.node?.port.postMessage('end'); this.node?.disconnect(); } catch { /* gone */ } this.node = null;
    for (const s of this.sources ?? []) { try { s.stop(); } catch { /* ok */ } } for (const x of this.all ?? []) { try { x.disconnect(); } catch { /* ok */ } }
    this.all = []; this.sources = [];
  }
}
