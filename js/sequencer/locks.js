import { conv, ACOUSTIC_KNOBS, DRUM_PARAMS } from '../state/schema.js';
import { sourceGain } from '../state/levels.js';
import { acousticKey, acousticValue } from '../state/motion.js';
import { macrosOf } from '../state/macros.js';
import { targets, instOn, ofTrack, scoped } from '../state/steps.js';
import { between } from '../state/morph.js';
import { chOf } from '../state/fxdefs.js';

/** A step is TICKS_IN long for what a point does inside it (x.sub: [tick, value, tick, value ...], see state/steps.js). */
export const TICKS_IN = 96;
/** What a point plays on its own step: value, delta to the end, and with x.sub the way in between as sub: [[0..1, value] ...]. */
function own(x, end) {
  const out = { value: x.value, delta: end - x.value };
  if (x.sub?.length) { out.sub = []; for (let i = 0; i < x.sub.length; i += 2) out.sub.push([x.sub[i] / TICKS_IN, x.sub[i + 1]]); out.sub.push([1, end]); }
  return out;
}
/** The value a point leaves behind, and where in its step (0..1) it got there. */
const leaves = (x) => (x.sub?.length ? [x.sub.at(-1), x.sub.at(-2) / TICKS_IN] : [x.value, 0]);
/** The straight pieces of a step: [from (0..1), value, to, value]. */
export function pieces(q) {
  if (!q.sub) return [[0, q.value, 1, q.value + q.delta]];
  const out = [];
  let f = 0, v = q.value;
  for (const [t, w] of q.sub) { if (t > f) out.push([f, v, t, w]); f = t; v = w; }
  return out;
}
/** Where the knob stands f (0..1) of the way through the step. */
export function valueAt(q, f) {
  if (!q.sub) return q.value + q.delta * f;
  const [a, v, b, w] = pieces(q).find((x) => f < x[2]) ?? [0, q.sub.at(-1)[1], 1, q.sub.at(-1)[1]];
  return v + (w - v) * (f - a) / (b - a);
}

/**
 * What the points of a phrase make of its knobs on one step: scoped key -> { value, delta (over the step), sub (own) }.
 * It depends on the phrase alone, so what the editor draws is what plays, wherever playback comes from:
 *   LOCK (ONLY HERE)  counts on its own step and lies over the others
 *   HOLD (STAYS)      counts up to the next point or the end of the phrase; every pass starts normal
 *   SLIDE (GLIDES)    moves in a line to the next point, round the loop too; without one it stays
 * inst: the instrument when no step names one.
 */
export function curveValues(phrase, step, inst = null) {
  const knobs = new Map(), size = phrase?.length ?? 0; // scoped key -> its points in order
  for (let row = 0; row < size; row++) {
    const points = phrase?.[row]?.locks;
    if (!points?.length) continue;
    const owner = instOn(phrase, row, inst);
    for (const { key, mode, value, sub } of points) {
      const id = scoped(key, owner);
      if (!knobs.has(id)) knobs.set(id, []);
      knobs.get(id).push(sub ? { row, mode, value, sub } : { row, mode, value });
    }
  }
  const values = new Map();
  for (const [id, points] of knobs) {
    const here = points.find((x) => x.row === step);
    if (here?.mode === 'LOCK') { values.set(id, own(here, leaves(here)[0])); continue; }
    const from = points.findLast((x) => x.row <= step && x.mode !== 'LOCK') ?? points.findLast((x) => x.mode === 'SLIDE' && x === points.findLast((q) => q.mode !== 'LOCK'));
    if (!from) continue;
    const to = from.mode === 'SLIDE' && points.length > 1 ? points[(points.indexOf(from) + 1) % points.length] : null;
    const [left, since] = leaves(from);
    if (!to) { if (from.row <= step) values.set(id, from.row === step ? own(from, left) : { value: left, delta: 0 }); continue; }
    const span = (to.row - from.row + size) % size, gone = (step - from.row + size) % size;
    // past the point it glided to: that was ONLY HERE, so the knob is normal again
    if (gone >= span) continue;
    const delta = (to.value - left) / (span - since);
    values.set(id, gone ? { value: left + delta * (gone - since), delta } : own(from, left + delta * (1 - since)));
  }
  return values;
}

// A value that jumps from one step to the next would click. So the knob goes there in a moment instead, the
// longer the further it has to go (JUMP: time constants in s), and starts so much earlier that it has all but
// arrived when the step's note begins. The old note hears the last few ms of that, the new one its own value.
const JUMP = (part) => 0.002 + 0.005 * part, LEAD = 2.5, SETTLED = 8; // in time constants: before the step, till it is there
const FX_LEAD = 0.014; // effects glide by themselves (12 ms, fx.js sv): they only start earlier

/** One audio parameter under a curve. to: the knob's byte as the parameter's unit. */
class Line {
  constructor(param, max, now) { Object.assign(this, { param, max, now, end: null, ramp: null, was: null }); }

  /** What is planned from t on is dropped; the ramp under way ends at t, where it stands then. */
  cut(t) {
    const { param, to, ramp } = this, left = ramp ? ramp.start + ramp.long - t : 0;
    const over = ramp && Math.abs(left) < 1e-4; // it ends right here: its last event stays
    param.cancelScheduledValues(over ? t + 1e-4 : t);
    if (!over && left > 0 && t > ramp.start) param.linearRampToValueAtTime(to(ramp.value + ramp.delta * (t - ramp.start) / ramp.long), t);
    this.ramp = null;
  }
  /**
   * Go part of the knob's way so that it is there at start. aim(on): the value (the parameter's unit) at on, the
   * time it has settled, at the latest until. Returns when it left.
   */
  jump(aim, start, part, until = Infinity) {
    const { param } = this, tau = JUMP(part);
    if (start < LEAD * tau) { // the first step of an export: nothing sounds before it, so it can just stand there
      param.cancelScheduledValues(0);
      param.setValueAtTime(aim(start), 0);
      this.ramp = null;
      return 0;
    }
    const early = Math.min(start, Math.max(0, this.now(), start - LEAD * tau));
    const on = Math.min(until, early + SETTLED * tau), value = aim(on);
    this.cut(early);
    param.setTargetAtTime(value, early, tau);
    param.setValueAtTime(value, on);
    return early;
  }

  /** From start on at value (a byte), over long seconds by delta. from: where the knob stands without a curve. */
  go(value, start, from, delta, long) {
    const { param, to, was } = this;
    if (was) { // it had left the curve for this step already: as if it had not
      param.cancelScheduledValues(was.early);
      if (was.ramp) param.linearRampToValueAtTime(to(was.ramp.value + was.ramp.delta), was.ramp.start + was.ramp.long);
      Object.assign(this, { end: was.end, ramp: was.ramp, was: null });
    }
    const part = Math.abs(value - (this.end ?? from)) / this.max;
    if (part < 0.012) { // it goes on where it was
      this.cut(start);
      param.setValueAtTime(to(value), start);
    } else {
      // (a glide has gone on by then: to where it is at that moment)
      this.jump((on) => to(value + (delta ? delta * Math.max(0, on - start) / long : 0)), start, part, delta ? start + long / 2 : Infinity);
    }
    if (delta) { param.linearRampToValueAtTime(to(value + delta), start + long); this.ramp = { value, delta, start, long }; }
    this.end = value + delta;
  }
  /** The curve ends: back to the knob's own value, base (a byte) or aim (the parameter's unit). */
  leave(start, base, aim) {
    const { end, ramp } = this, early = this.jump(() => aim, start, Math.abs((end ?? base) - base) / this.max);
    Object.assign(this, { was: { end, ramp, early }, end: null });
  }
}

// The curves of one track while it plays, never stored on a shared instrument or phrase.
export class Locks {
  constructor() {
    this.restore = [];
    this.lines = new Map(); // audio parameter -> its Line, while a curve moves it and one step after
    this.pads = null;
    this.values = null; // this step: scoped key -> { value, delta (over the step) }
  }

  release(time) {
    for (const [param, line] of this.lines) if (line.was) this.lines.delete(param);
    for (const reset of this.restore) reset(time);
    this.restore.length = 0;
    this.pads = null;
  }

  /** inst: the instrument in effect; morphs: the track's macros; hold(key, inst): { v } while a hand is on that knob. */
  begin(phrase, step, time, { inst = null, morphs = null, hold = null } = {}) {
    this.release(time);
    this.values = null;
    if (!phrase?.some((st) => st.locks?.length)) return;
    const values = curveValues(phrase, step, inst);
    if (hold) for (const id of [...values.keys()]) {
      const cut = id.indexOf(':');
      const hand = cut < 0 ? hold(id, null) : hold(id.slice(cut + 1), Number(id.slice(0, cut)));
      if (hand?.v != null) values.set(id, { value: hand.v, delta: 0 }); else if (hand) values.delete(id);
    }
    // a macro's curve moves its knobs, except those with a curve of their own
    morphs?.forEach((m, k) => {
      const at = values.get('mac.' + k);
      if (at) for (const t of m?.t ?? []) {
        const id = scoped(t.key, t.i);
        if (!values.has(id)) values.set(id, { value: between(t, at.value), delta: (t.b - t.a) * at.delta / 255, ...(at.sub ? { sub: at.sub.map(([f, v]) => [f, between(t, v)]) } : {}) });
      }
    });
    if (!values.size) return;
    this.values = values;
    for (const [id, h] of values) {
      const [, owner, k] = /^(\w+:pad\.\d+)\.(\w+)$/.exec(id) ?? [];
      if (!owner) continue;
      this.pads ??= new Map();
      if (!this.pads.has(owner)) this.pads.set(owner, {});
      const max = DRUM_PARAMS.find(d => d.k === k)?.max ?? 255;
      this.pads.get(owner)[k] = Math.min(max, Math.max(0, Math.round(h.value)));
    }
  }

  /** What the curves make of one drum pad on this step, or null. */
  padOf(inst, pad) { return this.pads?.get(inst + ':pad.' + pad) ?? null; }

  // Write after commands and motion. Restore before the next row processes
  // its commands. FX values here go to DSP only, never slot.params.
  apply(player, tr, voices, time, duration, motion, step) {
    if (!this.values) return;
    const { p, e } = player;
    // The unlocked value is read when the lock ends: a knob turned meanwhile keeps its new value.
    const unlocked = (def, id) => (def.moved ? null : targets(p, tr, id).find(d => d.key === def.key)?.base) ?? def.base;
    const at = (key, id) => this.values.get(scoped(key, id));
    const apply = (def, set, id = null) => {
      const data = at(def.key, id);
      if (!data) return;
      for (const [f, v, to, w] of pieces(data)) {
        const long = duration * (to - f), count = w !== v ? Math.min(96, Math.max(2, Math.ceil(long * 400))) : 1;
        for (let i = 0; i < count; i++) {
          set(Math.min(def.max, Math.max(0, Math.round(v + (w - v) * i / count))), time + (f || i ? duration * f + long * i / count : -FX_LEAD));
        }
      }
      this.restore.push(t => set(unlocked(def, id), t - FX_LEAD));
    };
    // Continuous Web Audio parameters ramp on the audio thread, including
    // between tracker ticks. FX setters use their own smoothing and clock.
    const ramp = (def, param, convert, id, lead = 0, base = () => convert(unlocked(def, id))) => {
      if (!param) return;
      const line = this.lines.get(param) ?? new Line(param, def.max, () => e.now ?? 0);
      this.lines.set(param, line);
      line.to = v => convert(Math.max(0, Math.min(def.max, v)));
      for (const [f, v, to, w] of pieces(at(def.key, id))) line.go(v, Math.max(0, time - lead) + duration * f, unlocked(def, id), w - v, duration * (to - f));
      this.restore.push(t => line.leave(Math.max(0, t - lead), unlocked(def, id), base()));
    };
    for (const d of targets(p, tr, null)) {
      if (d.group === 'MACRO' || !at(d.key, null)) continue;
      if (d.key === 'mix.vol') {
        // the fader of the track: a muted one stays silent
        const t = p.tracks[tr], out = () => (t.mute || (!t.solo && p.tracks.some((x) => x.solo)) ? 0 : 1);
        ramp(d, e.ch?.[chOf(tr)]?.vol?.gain, (v) => conv.level(v) * out(), null);
        continue;
      }
      const [, i, type, k] = d.key.split('.');
      const slot = e.ch?.[chOf(tr)]?.slots[i];
      if (!slot?.fx || slot.type !== type) continue;
      const fx = slot.fx;
      apply(d, (v, t) => { if (slot.fx === fx) fx.set(+k, v, t); });
    }
    for (const voice of voices) {
      const inst = voice.inst, id = voice.instId;
      if (!inst || inst.type === 'kit' || voice.asleep) continue;
      for (const d of targets(p, tr, voice.instId)) {
        const k = d.key;
        if (ofTrack(k) || !at(k, id)) continue;
        const name = k.startsWith('pm.') ? k.slice(3) : k;
        const knob = inst.type === 'acoustic' ? macrosOf(inst)?.findIndex(m => m.path === 'p.' + name) : -1;
        if (knob >= 0) {
          const key = acousticKey(voice.instId, voice.model, knob);
          const val = acousticValue(motion?.[key], step);
          if (val != null) { d.base = Math.round(val * d.max / 255); d.moved = true; }
        }
        if (k === 'pan') {
          const pan = (voice.panner ?? voice.outPan)?.pan;
          if (pan) ramp(d, pan, v => (v - 128) / 128, id);
          else apply(d, (v,t) => voice.pan(v,t), id);
        }
        if (k === 'vol') ramp(d, voice.vol?.gain, v => conv.level(v) * sourceGain(inst), id);
        if (k === 'pitch') {
          const param = voice.bendSrc?.offset ?? voice.cur?.src.detune;
          ramp(d, param, v => (v - 24) * 100, id, 0, () => voice.bendC ?? 0);
        }
        if (k === 'cutoff' || k === 'reso') {
          const filters = voice.filters ?? [voice.filter ?? voice.lpg];
          const modules = inst.modules?.filter(m => m.type === 'filter');
          filters.forEach((f,i) => {
            if (!f) return;
            const preset = modules?.[Math.floor(i/2)]?.p ?? inst.p;
            const mac = inst.type === 'macry';
            if (k === 'cutoff') {
              const hz = v => Math.min(conv.cutoff(v),voice.ctx.sampleRate/2-100,
                ['fm','acoustic','choir'].includes(inst.type) ? 18000 : Infinity);
              const base = () => mac ? Math.min(16000,voice.ctx.sampleRate/2-100) * 2 ** (-6*preset.color/255)
                : hz(modules ? preset.cutoff : unlocked(d, id));
              ramp(d,f.frequency,hz,id,0,base);
            } else if (!modules || f.gbMode !== undefined) {
              const mode = modules ? preset.mode : preset.fmode;
              const q = v => modules || mode != null ? (mode === (modules ? 2 : 3) ? .7+14*v/255 : 20*v/255) : .5+19.5*v/255;
              ramp(d,f.Q,q,id,0,() => mac ? .5+1.5*preset.color/255 : q(preset.reso ?? 0));
            }
          });
        }
        if (k.startsWith('pm.')) {
          const i = ACOUSTIC_KNOBS.indexOf(name);
          const param = voice.node?.parameters.get(i < 0 ? name : 'm' + i);
          ramp(d, param, v => name === 'vowel' ? v : v / 255, id, 128 / voice.ctx.sampleRate);
        }
      }
    }
  }
}
