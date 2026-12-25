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
const plain = (v) => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' || v === null;

/** A copy of the plain values of an object, to compare with. */
class Shadow {
  constructor(obj) { this.keys = []; this.vals = []; this.take(obj); }
  take(obj) {
    this.obj = obj;
    this.keys.length = this.vals.length = 0;
    for (const k in obj) if (!SKIP.has(k) && plain(obj[k])) { this.keys.push(k); this.vals.push(obj[k]); }
  }
  /** tell(name, was, now) for every value that is another one. */
  look(obj, tell) {
    this.obj = obj;
    const { keys, vals } = this;
    let n = 0;
    for (let i = 0; i < keys.length; i++) { const now = obj[keys[i]]; if (now !== vals[i] && (plain(now) || now === undefined)) { tell(keys[i], vals[i], now); vals[i] = now; n++; } }
    // (a value that was not there before: a default that became one of its own)
    let c = 0;
    for (const k in obj) if (!SKIP.has(k) && plain(obj[k])) c++;
    if (c !== keys.length) { for (const k in obj) if (!SKIP.has(k) && plain(obj[k]) && !keys.includes(k)) { tell(k, undefined, obj[k]); n++; } this.take(obj); }
    return n;
  }
}

export class Watch {
  constructor() { this.shadows = new Map(); this.quiet = true; this.keys = new Set(); } // keys: the parts of the song (tape.js stateOf) in which the last look found something
  /** Another song, an undo, a take: what is different now was not turned by a hand. */
  forget() { this.quiet = true; }
  /** What an effect channel stands at was set by the song itself. */
  acceptFx(p, c) { p.fx[c]?.slots.forEach((slot, s) => { this.shadows.get(`x${c}.${s}`)?.take({ type: slot.type, on: slot.on }); this.shadows.get(`x${c}.${s}.p`)?.take(slotValues(slot)); }); }
  /** A value of this object was put back. */
  acceptOf(obj, key, value) { for (const s of this.shadows.values()) if (s.obj === obj) { const i = s.keys.indexOf(String(key)); if (i >= 0) s.vals[i] = value; } }
  /** One value was set by the song itself. */
  accept(id, key, value) { const s = this.shadows.get(id), i = s ? s.keys.indexOf(key) : -1; if (i >= 0) s.vals[i] = value; }

  /**
   * Compare with the last look. ctx: { track (the user's), inst, at(tr) (where on the tape that is), move(who, from, to), event(x) }.
   */
  look(p, ctx) {
    const quiet = this.quiet, next = this.shadows, found = [];
    this.quiet = false;
    const see = (id, obj, tell) => {
      if (!obj) return;
      const s = next.get(id);
      if (!s) { next.set(id, new Shadow(obj)); return; }
      if (quiet) { s.take(obj); return; }
      s.look(obj, tell);
    };
    const add = (tr, inst, key, from, to) => found.push({ tr, inst, key, from, to });
    // the mixer: tracks, groups, master, tempo and swing
    p.tracks.forEach((t, tr) => see(`t${tr}`, t, (k, a, b) => add(tr, null, `mix.${k}`, a, b)));
    p.groups?.forEach((g, i) => see(`g${i}`, g, (k, a, b) => add(null, null, `grp.${i}.${k}`, a, b)));
    see('master', p.master, (k, a, b) => add(null, null, `mst.${k}`, a, b));
    this.root ??= {};
    Object.assign(this.root, { bpm: p.bpm, swing: p.swing, root: p.key?.root, scale: p.key?.scale });
    see('song', this.root, (k, a, b) => add(null, null, `song.${k}`, a, b));
    // effects: a track's belong to it, the others to nobody
    p.fx.forEach((c, ch) => {
      const own = trackOf(ch), tr = own !== null && own < p.tracks.length ? own : null;
      c.slots.forEach((slot, s) => {
        const pre = tr !== null ? `fx.${s}` : `cfx.${ch}.${s}`, was = next.get(`x${ch}.${s}`)?.vals[0];
        see(`x${ch}.${s}`, { type: slot.type, on: slot.on }, (k, a, b) => add(tr, null, `${pre}.${k}`, a, b));
        if (was !== undefined && was !== slot.type) next.delete(`x${ch}.${s}.p`); // (another effect: its knobs were not turned)
        see(`x${ch}.${s}.p`, slot.params[slot.type], (k, a, b) => add(tr, null, `${pre}.${slot.type}.${k}`, a, b));
      });
    });
    p.morphs?.forEach((l, tr) => l?.forEach((m, k) => { if (m) see(`m${tr}.${k}`, m, (key, a, b) => { if (key === 'v') add(tr, null, `mac.${k}`, a, b); }); }));
    // sounds
    for (const id in p.instruments) {
      const x = p.instruments[id], i = Number(id), say = (key) => (k, a, b) => add(undefined, i, key(k), a, b);
      if (!x) continue;
      const sound = `i${id}`, was = next.get(sound)?.vals[0];
      see(sound, { type: `${x.type} ${x.name}` }, (k, a, b) => add(undefined, i, 'sound', a, b));
      if (was !== undefined && was !== `${x.type} ${x.name}`) { for (const k of [...next.keys()]) if (k.startsWith(`${sound}.`)) next.delete(k); } // (another preset is one switch)
      see(`${sound}.p`, x.p, say((k) => (['vol', 'cutoff', 'pan', 'reso'].includes(k) ? k : ['grain', 'acoustic', 'choir'].includes(x.type) ? `pm.${k}` : `par.${k}`)));
      x.modules?.forEach((m) => see(`${sound}.m${m.id}`, m.p, say((k) => ((m.type === 'filter' && ['cutoff', 'reso'].includes(k)) || (m.type === 'output' && ['vol', 'pan'].includes(k)) ? k : `mod.${m.id}.${k}`))));
      x.mods?.forEach((m, n) => { if (!m) return; see(`${sound}.l${n}`, m, say((k) => `lfo.${n}.${k}`)); see(`${sound}.l${n}.p`, m.p, say((k) => `lfo.${n}.${k}`)); });
      x.pads?.forEach((d, n) => { if (d) see(`${sound}.d${n}`, d.p, say((k) => `pad.${n}.${k}`)); });
    }
    // the band and the machines
    const b = p.band;
    if (b) {
      see('b', b, (k, a, c) => add(null, null, `band.${k}`, a, c));
      see('bj', b.jam, (k, a, c) => add(null, null, `jam.${k}`, a, c));
      see('bc', b.cond, (k, a, c) => add(null, null, `cond.${k}`, a, c));
      for (const id in b.players) see(`bp${id}`, b.players[id], (k, a, c) => add(undefined, Number(id), `plr.${k}`, a, c));
      b.links?.forEach?.((l, n) => { if (l && typeof l === 'object') see(`bl${n}`, l, (k, a, c) => add(null, null, `link.${n}.${k}`, a, c)); });
      for (const r in b.form ?? {}) see(`bf${r}`, b.form[r], (k, a, c) => add(null, null, `form.${r}.${k}`, a, c));
    }
    for (const id in p.machines ?? {}) {
      const m = p.machines[id];
      see(`k${id}`, m, (k, a, c) => add(undefined, Number(id), `mch.${k}`, a, c));
      m?.lanes?.forEach((l, n) => { if (l && typeof l === 'object') see(`k${id}.${n}`, l, (k, a, c) => add(undefined, Number(id), `lane.${n}.${k}`, a, c)); });
    }
    p.turing?.forEach((t, tr) => { if (t) see(`u${tr}`, t, (k, a, c) => add(tr, null, `trg.${k}`, a, c)); });
    this.keys.clear();
    if (quiet || !found.length) return 0;

    // a macro's knobs went along with it
    const macs = found.filter((x) => x.key.startsWith('mac.'));
    if (macs.length) this.mac = { at: ctx.wall, list: macs.map((x) => ({ tr: x.tr, key: x.key, t: p.morphs[x.tr][Number(x.key.slice(4))].t })) };
    const lead = this.mac && ctx.wall - this.mac.at < 120 ? this.mac.list : [];
    for (const x of found) {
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
