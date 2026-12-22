import { conv, ACOUSTIC_KNOBS, DRUM_PARAMS } from '../state/schema.js';
import { sourceGain } from '../state/levels.js';
import { acousticKey, acousticValue } from '../state/motion.js';
import { macrosOf } from '../state/macros.js';
import { targets, instOn, ofTrack, scoped } from '../state/steps.js';
import { between } from '../state/morph.js';

/**
 * What the points of a phrase make of its knobs on one step: scoped key -> { value, delta (over the step) }.
 * It depends on the phrase alone, so what the editor draws is what plays, wherever playback comes from:
 *   LOCK (ONLY HERE)  counts on its own step and lies over the others
 *   HOLD (STAYS)      counts up to the next point or the end of the phrase; every pass starts normal
 *   SLIDE (GLIDES)    moves in a line to the next point, round the loop too; without one it stays
 * inst: the instrument when no step names one.
 */
export function curveValues(phrase, step, inst = null) {
  const knobs = new Map(); // scoped key -> its points in order
  for (let row = 0; row < 16; row++) {
    const points = phrase?.[row]?.locks;
    if (!points?.length) continue;
    const owner = instOn(phrase, row, inst);
    for (const { key, mode, value } of points) {
      const id = scoped(key, owner);
      if (!knobs.has(id)) knobs.set(id, []);
      knobs.get(id).push({ row, mode, value });
    }
  }
  const values = new Map();
  for (const [id, points] of knobs) {
    const here = points.find((x) => x.row === step);
    if (here?.mode === 'LOCK') { values.set(id, { value: here.value, delta: 0 }); continue; }
    const from = points.findLast((x) => x.row <= step && x.mode !== 'LOCK') ?? points.findLast((x) => x.mode === 'SLIDE' && x === points.findLast((q) => q.mode !== 'LOCK'));
    if (!from) continue;
    const to = from.mode === 'SLIDE' && points.length > 1 ? points[(points.indexOf(from) + 1) % points.length] : null;
    if (!to) { if (from.row <= step) values.set(id, { value: from.value, delta: 0 }); continue; }
    const span = (to.row - from.row + 16) % 16, gone = (step - from.row + 16) % 16;
    // past the point it glided to: that was ONLY HERE, so the knob is normal again
    if (gone >= span) continue;
    const delta = (to.value - from.value) / span;
    values.set(id, { value: from.value + delta * gone, delta });
  }
  return values;
}

// The curves of one track while it plays, never stored on a shared instrument or phrase.
export class Locks {
  constructor() {
    this.restore = [];
    this.pads = null;
    this.values = null; // this step: scoped key -> { value, delta (over the step) }
  }

  release(time) {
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
        if (!values.has(id)) values.set(id, { value: between(t, at.value), delta: (t.b - t.a) * at.delta / 255 });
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
      const count = data.delta ? Math.min(96, Math.max(2, Math.ceil(duration * 400))) : 1;
      for (let i = 0; i < count; i++) {
        set(Math.min(def.max, Math.max(0, Math.round(data.value + data.delta * i / count))), time + duration * i / count);
      }
      this.restore.push(t => set(unlocked(def, id), t));
    };
    // Continuous Web Audio parameters ramp on the audio thread, including
    // between tracker ticks. FX setters use their own smoothing and clock.
    const ramp = (def, param, convert, id, lead = 0, base = () => convert(unlocked(def, id))) => {
      if (!param) return;
      const { value, delta } = at(def.key, id);
      const start = Math.max(0, time - lead);
      const to = v => convert(Math.max(0, Math.min(def.max, v)));
      param.setValueAtTime(to(value), start);
      if (delta) param.linearRampToValueAtTime(to(value+delta), start + duration);
      this.restore.push(t => {
        const at = Math.max(0, t - lead);
        if (delta && at < start + duration - .000001) {
          param.cancelScheduledValues(at);
          if (at > start) param.linearRampToValueAtTime(to(value + delta * (at-start) / duration), at);
        }
        param.setValueAtTime(base(), at);
      });
    };
    for (const d of targets(p, tr, null)) {
      if (d.group === 'MACRO' || !at(d.key, null)) continue;
      const [, i, type, k] = d.key.split('.');
      const slot = e.ch?.[tr]?.slots[i];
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
