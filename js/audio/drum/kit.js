// A kit of simulated drums: sixteen places, each with one instrument that goes on swinging between hits, its way
// out (drive, filter, level, pan), the room all of them stand in and the air between them: a kick makes the
// snare wires rattle. Used by the audio worklet (processor.js) and, sample for sample the same, to draw a hit
// (js/audio/drumview.js) and in tests. Nothing here knows the project; everything comes in one list of numbers per hit.
import { Struck } from './struck.js';
import { Room } from './room.js';
import { makeOf, KINDS } from './makes.js';

/** The list of numbers (packet.js writes it). */
export const F = Object.fromEntries(['what', 'model', 'vel', 'hz', 'spot', 'hard', 'ring', 'bend', 'body', 'special', 'room', 'gain', 'pan', 'route', 'drive', 'cut', 'q', 'top', 'fall', 'attack', 'seed', 'choke', 'sway', 'make', 'hold', 'on', 'check'].map((k, i) => [k, i]));
export const FIELDS = Object.keys(F).length;
/** what: a hit, only the settings (it may be ringing), or a hand on it. */
export const HIT = 1, SET = 2, DAMP = 3;
/** The kinds of drum in the order of the models from DRUM_REAL on (state/schema.js); which one of its kind: makes.js. */
export const MODELS = KINDS;
// LEVEL 200 and a strong hit: as loud as that drum sits in a mix (the makes are measured to it, makes.js)
const TRIM = 1.16;
/** Straight up to 1.8 (no single hit of a factory sound gets there), then ever flatter, never beyond 3.6. */
const full = (v) => { const a = Math.abs(v); return a <= 1.8 ? v : Math.sign(v) * (1.8 + 1.8 * (a - 1.8) / a); };
const BLOCK = 64, SLEEP = 4e-5;

class Place {
  constructor(sr) {
    const v = () => new Float64Array(BLOCK);
    Object.assign(this, { sr, body: null, old: null, model: -1, awake: false, l: v(), r: v(), sent: v(), gain: 0, now: 0, pan: 0, route: 0, room: 0, drive: 0, cut: 0, res: 0, top: 0, fall: 0, sweep: 0, z: new Float64Array(8), bent: new Float64Array(2), key: '', age: 0, attack: 0, choke: 0, q: {} });
  }
}

export class Kit {
  constructor(sr) {
    this.sr = sr;
    this.places = Array.from({ length: 16 }, () => new Place(sr));
    this.rooms = [null, null]; this.roomOn = [0, 0]; this.send = [0, 1].map(() => new Float64Array(BLOCK)); // (one room per way out, FX and DRY)
    this.air = [0, 1].map(() => new Float64Array(BLOCK)); this.mine = [0, 1].map(() => new Float64Array(BLOCK)); this.airLoud = [0, 0];
    this.sway = 0; this.cents = 0;
    const n = Math.round(sr * 0.008); this.tail = [0, 1].map(() => [new Float64Array(n), new Float64Array(n)]); this.tailAt = -1;
  }
  /** Another drum in this place: what rings of the one before dies away behind it. */
  equip(p, model, make) {
    if (p.model === model && p.make === make) return;
    if (p.body && p.awake) { p.old = p.body; p.old.damp(0.05); p.oldGain = p.now; } else p.old = null;
    p.body = new Struck(this.sr, MODELS[model] ?? 'kick'); p.model = model; p.make = make; p.set = null; p.awake = false;
  }

  /** The numbers of one message for place i. */
  message(i, n) {
    const p = this.places[i];
    if (!p) return;
    if (n[F.what] === DAMP) { p.body?.damp(n[F.ring]); return; }
    this.equip(p, n[F.model], n[F.make]);
    const q = p.q, b = p.body;
    q.make = makeOf(p.model, p.make);
    for (const k of ['vel', 'hz', 'spot', 'hard', 'ring', 'bend', 'body', 'special', 'room', 'hold', 'seed']) q[k] = n[F[k]];
    if (!b.skin) q.hz *= 2 ** (this.cents / 1200);
    // the drum itself is only set up again when something about it has changed
    const s = p.set, place = q.make.ax === 'spot' ? q.spot : 0, same = s && s[0] === q.hz && s[1] === q.ring && s[2] === q.body && s[3] === q.special && s[4] === place && s[5] === q.hard;
    if (!same) { b.tune(q); p.set = [q.hz, q.ring, q.body, q.special, place, q.hard]; }
    this.sway = n[F.sway];
    Object.assign(p, { pan: n[F.pan], route: n[F.route], room: n[F.room], drive: n[F.drive], choke: n[F.choke], gain: n[F.gain] * TRIM });
    p.cut = n[F.cut]; p.res = n[F.q]; p.top = n[F.top]; p.fall = Math.exp(-1 / (Math.max(0.002, n[F.fall] / 3) * this.sr));
    if (n[F.what] === SET) { if (!p.awake) p.now = p.gain; return; }
    if (p.choke) for (const o of this.places) if (o !== p && o.choke === p.choke && o.awake) o.body.damp(o.body.kind === 'hat' ? 0.09 : 0.03);
    if (!p.awake) { p.now = p.gain; p.z.fill(0); p.bent.fill(0); }
    p.attack = n[F.attack] * this.sr; p.age = 0; p.sweep = 1;
    b.strike(q);
    p.awake = true; p.still = 0;
  }
  /**
   * Everything that rings fades out in 8 ms and starts from rest (the end of a pass, STOP). The fading part is
   * worked out ahead and kept, so a hit on this very sample already plays on a drum at rest.
   */
  flush() {
    if (!this.awake) return;
    const n = this.tail[0][0].length;
    for (const o of this.tail) for (const c of o) c.fill(0);
    this.tailAt = -1;
    this.render(this.tail, 0, n);
    for (const o of this.tail) for (const c of o) for (let i = 0; i < n; i++) c[i] *= 1 - i / n;
    for (const p of this.places) if (p.body) { p.body.reset(); p.old = null; p.awake = false; }
    for (const o of this.rooms) o?.reset();
    this.roomOn.fill(0); this.airLoud.fill(0);
    this.tailAt = 0;
  }
  get awake() { return this.roomOn[0] > 0 || this.roomOn[1] > 0 || this.tailAt >= 0 || this.places.some((p) => p.awake); }

  /** Adds from..to-1 into outs = [[left, right] of FX, [left, right] of DRY]. */
  render(outs, from, to) {
    for (let at = from; at < to; at += BLOCK) this.block(outs, at, Math.min(BLOCK, to - at));
  }
  block(outs, at, n) {
    const { air, mine } = this;
    let any = false;
    this.send[0].fill(0); this.send[1].fill(0); mine[0].fill(0); mine[1].fill(0);
    for (const p of this.places) {
      const b = p.body;
      if (!b) continue;
      // the air goes one way only, from big to small: kicks move the toms, both move the snare. In a circle it would
      // feed itself (drums that hear each other howl like a microphone in front of its speaker)
      const from = p.q.make?.mach ? 0 : p.model === 2 ? 1 : p.model === 1 ? 2 : 0, wind = from && p.set && this.sway > 0.004 ? Math.max(this.airLoud[0], from > 1 ? this.airLoud[1] : 0) : 0, feels = wind > 1e-4;
      if (!p.awake && wind * this.sway <= 0.004) continue;
      if (!p.awake) { p.awake = true; p.now = p.gain; p.age = 1e9; p.sweep = 0; p.still = 0; p.z.fill(0); }
      const { l, r } = p;
      l.fill(0); r.fill(0);
      if (b.skin) {
        b.detune = 2 ** (this.cents / 1200);
        if (feels) for (let k = 0; k < n; k++) p.sent[k] = (air[0][k] + (from > 1 ? air[1][k] * 0.45 : 0)) * this.sway;
      }
      let loud = b.render(l, r, 0, n, feels ? p.sent : null);
      if (p.old) loud = this.fade(p, l, r, n, loud);
      if (loud < SLEEP && b.quiet()) { if (++p.still > 8) { p.awake = false; b.reset(); continue; } } else p.still = 0;
      any = true;
      const blow = p.model === 0 ? mine[0] : p.model === 2 ? mine[1] : null;
      if (blow) for (let k = 0; k < n; k++) blow[k] += (l[k] + r[k]) * 0.5;
      this.out(p, n, p.drive > 0.012 || p.cut > 0 ? 1e9 : loud);
      const way = p.route ? 1 : 0, o = outs[way] ?? outs[0], send = this.send[way], pan = p.pan, x = (pan <= 0 ? pan + 1 : pan) * Math.PI / 2, co = Math.cos(x), si = Math.sin(x), rm = p.room ** 1.4 * 0.5, dry = 1 - 0.25 * p.room, L = o[0], R = o[1];
      for (let k = 0; k < n; k++) {
        const a = l[k], c = r[k];
        send[k] += (a + c) * rm;
        if (pan <= 0) { L[at + k] += (a + c * co) * dry; R[at + k] += c * si * dry; } else { L[at + k] += a * co * dry; R[at + k] += (c + a * si) * dry; }
      }
      if (rm > 0.0005) this.roomOn[way] = Math.round(this.sr * 0.7);
    }
    for (let a = 0; a < 2; a++) { let top = 0; const to = air[a], of = mine[a]; for (let k = 0; k < n; k++) { const v = to[k] = of[k], q = v < 0 ? -v : v; if (q > top) top = q; } this.airLoud[a] = top; }
    for (let w = 0; w < 2; w++) if (this.roomOn[w] > 0) {
      const o = outs[w] ?? outs[0], room = this.rooms[w] ??= new Room(this.sr);
      room.render(this.send[w], o[0], o[1], n, at);
      if ((this.roomOn[w] -= n) <= 0) room.reset();
      any = true;
    }
    if (this.tailAt >= 0) {
      const from = this.tailAt, m = Math.min(n, this.tail[0][0].length - from);
      this.tail.forEach((o, i) => { const to = outs[i] ?? outs[0]; for (let k = 0; k < m; k++) { to[0][at + k] += o[0][from + k]; to[1][at + k] += o[1][from + k]; } });
      this.tailAt = from + n < this.tail[0][0].length ? from + n : -1;
    }
    return any;
  }

  /** The drum that stood here before, dying away. */
  fade(p, l, r, n, loud) {
    const { sent } = p, g = p.gain > 1e-6 ? Math.min(4, p.oldGain / p.gain) : 0, side = p.side ??= new Float64Array(BLOCK);
    sent.fill(0); side.fill(0);
    const was = p.old.render(sent, side, 0, n);
    for (let k = 0; k < n; k++) { l[k] += sent[k] * g; r[k] += side[k] * g; }
    if (was < SLEEP) p.old = null;
    return Math.max(loud, was * g);
  }
  /** From the drum to the outside: fade in, drive, the pad's filter with its envelope, level. */
  out(p, n, loud) {
    const { l, r, z } = p, sr = this.sr;
    if (p.attack > 1 && p.age < p.attack) for (let k = 0; k < n; k++) { const g = Math.min(1, (p.age + k) / p.attack); l[k] *= g; r[k] *= g; }
    p.age += n;
    if (p.drive > 0.012) {
      // squashed towards the peak of a strong hit, which stays where it is: what is quieter comes up
      // between two samples the mean of the bent curve counts (its integral over the step): so nothing folds back from above
      const q = 60 * p.drive ** 1.5, top = p.body.peak ?? 0.4, w = q / top, c = (1 + q) / (w * w), was = p.bent;
      for (let s = 0; s < 2; s++) {
        const x = s ? r : l; let v0 = was[s], u = w * Math.abs(v0), f0 = u - Math.log1p(u);
        for (let k = 0; k < n; k++) {
          const v = x[k], d = v - v0, z = w * Math.abs(v), f = z - Math.log1p(z);
          if (d > 1e-7 || d < -1e-7) x[k] = c * (f - f0) / d; else { const m = v - d / 2; x[k] = (1 + q) * m / (1 + w * Math.abs(m)); }
          v0 = v; f0 = f;
        }
        was[s] = v0;
      }
    }
    if (p.cut > 0) {
      // two low passes in a row, the first one with resonance (as the pad filter of the electric models)
      for (let k = 0; k < n;) {
        const f = Math.min(sr * 0.45, p.cut + (p.top - p.cut) * p.sweep), g = Math.tan(Math.PI * f / sr), e = Math.min(n, k + 16);
        const k1 = 1 / 10 ** (p.res / 20), a1 = 1 / (1 + g * (g + k1)), k2 = 1 / 1.07, a2 = 1 / (1 + g * (g + k2));
        for (; k < e; k++) {
          for (let c = 0; c < 2; c++) {
            const s = c ? r : l, o = c * 4;
            let v3 = s[k] - z[o + 1], v1 = a1 * (z[o] + g * v3), v2 = z[o + 1] + g * v1;
            z[o] = 2 * v1 - z[o]; z[o + 1] = 2 * v2 - z[o + 1];
            v3 = v2 - z[o + 3]; v1 = a2 * (z[o + 2] + g * v3); const w = z[o + 3] + g * v1;
            z[o + 2] = 2 * v1 - z[o + 2]; z[o + 3] = 2 * w - z[o + 3];
            s[k] = w;
          }
        }
        p.sweep *= p.fall ** 16;
      }
    }
    // a drum that is hit faster than it can calm down gets full, not endlessly loud
    if (Math.max(p.gain, p.now) * loud > 1.8) for (let k = 0; k < n; k++) { l[k] = full(l[k] * p.gain) / (p.gain || 1); r[k] = full(r[k] * p.gain) / (p.gain || 1); }
    // a level that changes glides there within the block
    const step = (p.gain - p.now) / n;
    for (let k = 0; k < n; k++) { p.now += step; l[k] *= p.now; r[k] *= p.now; }
    p.now = p.gain;
  }
}
