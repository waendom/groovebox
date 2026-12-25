// Sees which knobs and switches were moved, wherever in the app: it compares the song with what it was at the last look.
// Looked at once per drawing, and only after something changed while the song plays, so no page has to tell it anything
// and none can be forgotten. What it finds goes on the tape: a number as a move (tape.move), everything else as a switch.
//   HAND   turned by hand             MACRO   a knob that went along with a macro (of: 'mac.0')
//   what a curve, a musician or a modulator does is not in the song's own knobs and is never seen here
import { trackOf, chOf, slotValues } from '../state/fxdefs.js';

/** Names that are no knobs: what the machines write by themselves, names, wiring and data. */
const SKIP = new Set(['reg', 'name', 'tag', 'id', 'uid', 'sample', 'cutsFor', 'text', 'note', 'trimDb', 'color', 'home', 'x', 'y', 'v0', 'base', 'macros']);
const SWITCH = new Set(['on', 'mute', 'solo']);
/** The part of the state a knob stands in. */
function keyOf({ key, inst, tr }) {
  const [kind, n] = key.split('.');
  switch (kind) {
    case 'mix': return 'tracks';
    case 'grp': return 'groups';
    case 'mst': return 'master';
    case 'mac': return 'morphs';
    case 'fx': return `x${chOf(tr)}`;
    case 'cfx': return `x${n}`;
    case 'trg': return 'turing';
    case 'mch': case 'lane': return 'machines';
    case 'song': return n === 'bpm' || n === 'swing' ? n : 'key';
    case 'band': case 'jam': case 'cond': case 'plr': case 'link': case 'form': return 'band';
    default: return `i${inst}`;
  }
}
const GRP = [0, 1, 2, 3].map((i) => `grp.${i}.`), FX = [0, 1, 2, 3].map((i) => `fx.${i}.`), MAC = [0, 1, 2, 3].map((i) => `mac.${i}`), LFO = Array.from({ length: 8 }, (_, i) => `lfo.${i}.`), PAD = Array.from({ length: 16 }, (_, i) => `pad.${i}.`);
const plain = (v) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' || v === null;

/** A copy of the plain values of an object, to compare with. */
class Shadow {
  constructor(obj) { this.keys = []; this.vals = []; this.take(obj); }
  take(obj) {
    this.keys.length = this.vals.length = 0;
    this.size = 0;
    for (const k in obj) { this.size++; if (!SKIP.has(k) && plain(obj[k])) { this.keys.push(k); this.vals.push(obj[k]); } }
  }
}

// names of the knobs of an instrument, as curves know them (state/steps.js targets)
const BARE = new Set(['vol', 'cutoff', 'pan', 'reso']), PM = new Set(['grain', 'acoustic', 'choir']);
const bare = (k) => (BARE.has(k) ? k : `par.${k}`), pm = (k) => (BARE.has(k) ? k : `pm.${k}`);
const filter = (k, pre) => (k === 'cutoff' || k === 'reso' ? k : pre + k), output = (k, pre) => (k === 'vol' || k === 'pan' ? k : pre + k);

export class Watch {
  constructor() {
    this.shadows = new WeakMap(); // object -> Shadow: an object that was not there before is another sound or effect, not a turned knob
    this.sounds = new Map();      // instrument -> what it is
    this.quiet = true;
    this.keys = new Set();        // the parts of the song (tape.js stateOf) in which the last look found something
    this.found = [];
    this.root = {};               // the plain values of the song itself
  }
  /** Another song, an undo, a take: what is different now was not turned by a hand. */
  forget() { this.quiet = true; }
  /** What an effect channel stands at was set by the song itself. */
  acceptFx(p, c) { p.fx[c]?.slots.forEach((slot) => { this.shadows.get(slot)?.take(slot); const x = slotValues(slot); this.shadows.get(x)?.take(x); }); }
  /** A value of this object was put back, or set by the song itself. */
  acceptOf(obj, key, value) { const s = this.shadows.get(obj), i = s ? s.keys.indexOf(String(key)) : -1; if (i >= 0) s.vals[i] = value; }
  accept(key, value) { this.acceptOf(this.root, key, value); }

  /** Every value of obj that is another one than at the last look: key = pre + its name, or name(its name, pre). */
  see(obj, tr, inst, pre, name = null) {
    if (!obj) return;
    const s = this.shadows.get(obj);
    if (!s) { this.shadows.set(obj, new Shadow(obj)); return; }
    if (this.quiet) { s.take(obj); return; }
    const { keys, vals, size } = s;
    for (let i = 0; i < keys.length; i++) {
      const now = obj[keys[i]];
      if (now === vals[i] || !(plain(now) || now === undefined)) continue;
      this.found.push({ tr, inst, key: name ? name(keys[i], pre) : pre + keys[i], from: vals[i], to: now });
      vals[i] = now;
    }
    // (a value that was not there before: a default that became one of its own)
    let n = 0;
    for (const k in obj) n++; // eslint-disable-line no-unused-vars
    if (n === size) return;
    for (const k in obj) if (!SKIP.has(k) && plain(obj[k]) && !keys.includes(k)) this.found.push({ tr, inst, key: name ? name(k, pre) : pre + k, from: undefined, to: obj[k] });
    s.take(obj);
  }

  /**
   * Compare with the last look. ctx: { wall, trackOf(inst), move(who, from, to), event(x) }. Returns how much was another.
   */
  look(p, ctx) {
    const { found, root } = this;
    found.length = 0;
    // the mixer: tracks, groups, master, tempo and swing
    p.tracks.forEach((t, tr) => this.see(t, tr, null, 'mix.'));
    p.groups?.forEach((g, i) => this.see(g, null, null, GRP[i]));
    this.see(p.master, null, null, 'mst.');
    root.bpm = p.bpm; root.swing = p.swing; root.root = p.key?.root; root.scale = p.key?.scale;
    this.see(root, null, null, 'song.');
    // effects: a track's belong to it, the others to nobody
    for (let ch = 0; ch < p.fx.length; ch++) {
      const own = trackOf(ch), tr = own !== null && own < p.tracks.length ? own : null, { slots } = p.fx[ch];
      for (let s = 0; s < slots.length; s++) { const slot = slots[s], pre = tr !== null ? FX[s] : `cfx.${ch}.${s}.`; this.see(slot, tr, null, pre); const x = slot.params[slot.type]; if (x) this.see(x, tr, null, `${pre}${slot.type}.`); }
    }
    p.morphs?.forEach((l, tr) => l?.forEach((m, k) => this.see(m, tr, null, MAC[k], (n, pre) => (n === 'v' ? pre : null))));
    // sounds
    for (const id in p.instruments) {
      const x = p.instruments[id], i = Number(id);
      if (!x) continue;
      const what = `${x.type} ${x.name}`, was = this.sounds.get(id);
      if (was !== what) {
        // another preset is one switch, not all its knobs
        this.sounds.set(id, what);
        for (const o of [x.p, ...(x.modules ?? []).map((m) => m.p), ...(x.mods ?? []).flatMap((m) => [m, m?.p]), ...(x.pads ?? []).map((d) => d?.p)]) if (o) this.shadows.get(o)?.take(o);
        if (was !== undefined && !this.quiet) found.push({ tr: undefined, inst: i, key: 'sound', from: was, to: what });
      }
      this.see(x.p, undefined, i, '', PM.has(x.type) ? pm : bare);
      x.modules?.forEach((m) => this.see(m.p, undefined, i, `mod.${m.id}.`, m.type === 'filter' ? filter : m.type === 'output' ? output : null));
      x.mods?.forEach((m, n) => { if (m) { this.see(m, undefined, i, LFO[n]); this.see(m.p, undefined, i, LFO[n]); } });
      x.pads?.forEach((d, n) => { if (d) this.see(d.p, undefined, i, PAD[n]); });
    }
    // the band and the machines
    const b = p.band;
    if (b) {
      this.see(b, null, null, 'band.');
      this.see(b.jam, null, null, 'jam.');
      this.see(b.cond, null, null, 'cond.');
      for (const id in b.players) this.see(b.players[id], undefined, Number(id), 'plr.');
      b.links?.forEach?.((l, n) => { if (l && typeof l === 'object') this.see(l, null, null, `link.${n}.`); });
      for (const r in b.form ?? {}) this.see(b.form[r], null, null, `form.${r}.`);
    }
    for (const id in p.machines ?? {}) {
      const m = p.machines[id];
      this.see(m, undefined, Number(id), 'mch.');
      m?.lanes?.forEach((l, n) => { if (l && typeof l === 'object') this.see(l, undefined, Number(id), `lane.${n}.`); });
    }
    p.turing?.forEach((t, tr) => this.see(t, tr, null, 'trg.'));
    const quiet = this.quiet;
    this.quiet = false;
    this.keys.clear();
    if (quiet || !found.length) return 0;

    // a macro's knobs went along with it
    const macs = found.filter((x) => x.key?.startsWith('mac.'));
    if (macs.length) this.mac = { at: ctx.wall, list: macs.map((x) => ({ tr: x.tr, key: x.key, t: p.morphs[x.tr][Number(x.key.slice(4))].t })) };
    const lead = this.mac && ctx.wall - this.mac.at < 120 ? this.mac.list : [];
    for (const x of found) {
      if (x.key === null) continue;
      if (x.tr === undefined) x.tr = ctx.trackOf(x.inst);
      const m = !x.key.startsWith('mac.') && lead.find((l) => (x.inst != null || l.tr === x.tr) && l.t.some((t) => t.key === x.key && (t.i ?? null) === (x.inst ?? null))); // (an effect knob is one of its own track)
      const name = x.key.slice(x.key.lastIndexOf('.') + 1);
      this.keys.add(keyOf(x)).add('morphs'); // (a macro at 0% or 100% goes along with its knobs)
      const who = { tr: x.tr ?? null, key: x.key, inst: x.inst ?? null, src: m ? 'MACRO' : 'HAND', ...(m ? { of: m.key } : {}) };
      if (typeof x.from === 'number' && typeof x.to === 'number' && !SWITCH.has(name)) ctx.move({ ...who, max: 255 }, x.from, x.to);
      else ctx.event({ ...who, from: x.from ?? null, to: x.to ?? null });
    }
    return found.length;
  }
}
