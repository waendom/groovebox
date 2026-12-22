import { conv, ACOUSTIC_KNOBS, DRUM_PARAMS } from '../state/schema.js';
import { sourceGain } from '../state/levels.js';
import { acousticKey, acousticValue } from '../state/motion.js';
import { macrosOf } from '../state/macros.js';
import { targets } from '../state/steps.js';

// One state per track, never stored on a shared instrument or phrase.
// LOCK temporarily masks HOLD. SLIDE is a held value interpolated toward
// the next matching point in this phrase, wrapping at the local length.
export class Locks {
  constructor() {
    this.held = new Map();
    this.restore = [];
    this.pad = null;
  }

  release(time) {
    for (const reset of this.restore) reset(time);
    this.restore.length = 0;
    this.pad = null;
  }

  begin(phrase, step, len, time) {
    this.release(time);
    const points = phrase?.[step]?.locks;
    this.values = null;
    if (!points?.length && !this.held.size) return;
    const values = new Map();
    for (const point of points ?? []) {
      const { key, mode, value } = point;
      if (mode === 'LOCK') { values.set(key, { value, delta: 0 }); continue; }
      let end = value, span = 1;
      if (mode === 'SLIDE') for (let d = 1; d < len; d++) {
        const next = phrase[(step + d) % len]?.locks?.find(x => x.key === key);
        if (next) { end = next.value; span = d; break; }
      }
      this.held.set(key, { value, delta: (end - value) / span, remaining: span });
    }
    for (const [k, h] of this.held) {
      if (!values.has(k)) values.set(k, { value: h.value, delta: h.delta });
      if (h.remaining > 0) {
        h.value += h.delta;
        if (--h.remaining === 0) h.delta = 0;
      }
    }
    this.values = values;
    for (const d of DRUM_PARAMS) {
      const h = values.get('pad.' + d.k);
      if (!h) continue;
      this.pad ??= {};
      this.pad[d.k] = Math.min(d.max, Math.max(0, Math.round(h.value)));
    }
  }

  // Write after commands and motion. Restore before the next row processes
  // its commands. FX values here go to DSP only, never slot.params.
  apply(player, tr, voices, time, duration, motion, step) {
    if (!this.values) return;
    const { p, e } = player;
    // The unlocked value is read when the lock ends: a knob turned meanwhile keeps its new value.
    const unlocked = (def, id) => (def.moved ? null : targets(p, tr, id).find(d => d.key === def.key)?.base) ?? def.base;
    const apply = (def, set, id = null) => {
      const data = this.values.get(def.key);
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
      const { value, delta } = this.values.get(def.key);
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
      if (!this.values.has(d.key)) continue;
      const [, i, type, k] = d.key.split('.');
      const slot = e.ch?.[tr]?.slots[i];
      if (!slot?.fx || slot.type !== type || e.motionHold?.(tr, +i, +k)) continue;
      const fx = slot.fx;
      apply(d, (v, t) => { if (slot.fx === fx) fx.set(+k, v, t); });
    }
    for (const voice of voices) {
      const inst = voice.inst, id = voice.instId;
      if (!inst || inst.type === 'kit' || voice.asleep) continue;
      for (const d of targets(p, tr, voice.instId)) {
        const k = d.key;
        if (k.startsWith('fx.') || !this.values.has(k)) continue;
        const name = k.startsWith('pm.') ? k.slice(3) : k;
        const knob = inst.type === 'acoustic' ? macrosOf(inst)?.findIndex(m => m.path === 'p.' + name) : -1;
        if (knob >= 0) {
          const key = acousticKey(voice.instId, voice.model, knob);
          if (e.acousticHold?.(tr, key)) continue;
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
