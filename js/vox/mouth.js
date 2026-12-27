// How a mouth moves: a network that learned from four hours of people singing English which sound of the voice belongs to
// which moment (tools/voice/g/ac.py). It is told, every 5 ms, the sound, the three before and after it, how far in it we
// are, how long it and its neighbours last, and who sings; and it hears 250 ms around it itself. So every sound already
// leans towards the ones to come and still carries the last. What comes out are its last hidden numbers: the tone and the
// hiss are one product away (core.js), and there the pitch and the effort of the moment come in, live.
import { kernel, weights } from './kernel.js';

const TAU = [1, 3, 8, 20, 60], CTX = 3;
export class Mouth {
  constructor(v) {
    this.v = v; this.k = kernel(); this.stays = new Map(); const { W, EM, SE, NZ, tokens, singers } = v, w = weights(v.net), T = tokens.length, S = singers.length;
    this.no = new Map(tokens.map((t, i) => [t, i])); this.em = w.slice(0, T * EM); this.sp = w.slice(T * EM, T * EM + S * SE); this.w = this.k.floats(w.subarray(T * EM + S * SE)); this.dil = this.k.room(4 * v.dil.length); this.k.i32(this.dil, v.dil.length).set(v.dil);
    this.nin = EM * (2 * CTX + 1) + 2 * TAU.length + 6 + SE + NZ;
  }
  /**
   * tok: [{ t: sound, n: frames of 5 ms }], who: [[singer, share], …], seed → Float32Array of frames × W, frames from `from` to `to`.
   */
  frames(tok, who, seed = 1, from = 0, to = -1) {
    const { v, k, nin, em, sp } = this, { W, H, EM, SE, NZ } = v, len = tok.map((x) => x.n), n = len.reduce((a, b) => a + b, 0), id = tok.map((x) => this.no.get(x.t) ?? 0), mark = k.ex.mark(); if (to < 0) to = n;
    const pi = k.room(4 * n * nin), ps = k.room(4 * SE), po = k.room(4 * n * W), pt = k.room(4 * (2 * n * W + 2 * H + 64)), x = k.f32(pi, n * nin), L = (i) => Math.log1p(Math.min(400, len[i] ?? 60)) / 4; x.fill(0);
    const s = k.f32(ps, SE); s.fill(0); for (const [name, share] of who) { const r = v.singers.indexOf(name) * SE; for (let e = 0; e < SE; e++) s[e] += share * sp[r + e]; }
    let q = seed >>> 0 || 1; const rnd = () => { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; return (q >>> 0) / 4294967296; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
    const N2 = NZ / 2, slow = new Float32Array((n + 24) * N2).map(gauss), win = Float32Array.from({ length: 25 }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / 24)), g = 1 / Math.sqrt(win.reduce((a, b) => a + b * b, 0));
    for (let i = 0, f = 0; i < tok.length; i++) for (let p = 0; p < len[i]; p++, f++) {
      let o = f * nin; for (let c = -CTX; c <= CTX; c++) { const r = (id[i + c] ?? 0) * EM; for (let e = 0; e < EM; e++) x[o++] = em[r + e]; }
      const e = len[i] - 1 - p; for (const t of TAU) x[o++] = Math.exp(-p / t); for (const t of TAU) x[o++] = Math.exp(-e / t);
      x[o++] = (p + 0.5) / len[i]; x[o++] = L(i); x[o++] = L(i - 1); x[o++] = L(i + 1); x[o++] = L(i - 2); x[o++] = L(i + 2); for (let j = 0; j < SE; j++) x[o++] = s[j];
      for (let j = 0; j < N2; j++) x[o++] = gauss() * v.lively; for (let j = 0; j < N2; j++) { let y = 0; for (let a = 0; a < 25; a++) y += slow[(f + a) * N2 + j] * win[a]; x[o++] = y * g * v.lively; }
    }
    k.ex.mouth(n, nin, W, H, v.dil.length, SE, this.dil, this.w, pi, ps, po, pt); const out = k.f32(po + 4 * from * W, (to - from) * W).slice(); k.ex.back(mark); return out;
  }
}
