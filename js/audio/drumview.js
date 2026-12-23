// What a drum pad sounds like, as numbers to draw (DRUM SYNTH's picture, js/screens/drumgraph.js). The hit is
// rendered offline by the very code that plays it (playDrum), so every knob shows what it does to the sound,
// filter, drive and noise included. One render at a time, the newest settings next; what was heard last stays
// on the screen until then. A pad is some milliseconds of work, off the audio thread.
// A simulated drum is worked out by the code of its worklet (drum/one.js) in a worker of its own.
import { playDrum } from './drums.js';
import { isReal, numbersOf } from './drum/packet.js';
import { makeInfo, makeHeard } from './drum/makes.js';
import { conv, DRUM_SAMPLE, DRUM_REAL, padSemis, drumRing, drumAttack, drumHold } from '../state/schema.js';

const MAX = 3.2; // seconds at most
let shown = null, busy = false, want = null, failed = null, last = -1e9, timer = 0;

/** Seconds a hit of this pad lasts (its envelope; DECAY at FF on a SAMPLE pad: the whole sample). */
export function hitSeconds(pad, lib, env) {
  if (pad.model === DRUM_SAMPLE && pad.p.decay >= 250) {
    const e = lib?.info?.(pad.sample);
    if (e?.ch) return e.ch[0].length / e.sr / 2 ** (padSemis(pad.p.tune) / 12);
  }
  if (isReal(pad)) return drumAttack(pad.p) + drumHold(pad.p) + ringOf(pad.model, pad.p) + (pad.p.room > 2 ? 0.12 : 0);
  return env.atk + env.hold + env.dec;
}
/** How long a simulated drum is heard: as measured, longer or shorter with RING, a hi-hat by how far it is open. */
export function ringOf(model, p) {
  const m = model - DRUM_REAL, at = p.make ?? 0, make = makeInfo(m, at), long = drumRing(model, p.decay) / make.ring;
  return 0.02 + makeHeard(m, at, (make.ax === 'open' ? p.noise ?? 0 : p.spot ?? 0) / 255) * Math.max(0.05, long) ** 0.9;
}

class Hit {
  constructor(key, left, right, sr, p, vel) {
    Object.assign(this, { key, ch: [left, right], sr, cache: new Map() });
    // how loud this sound gets with LEVEL all the way up and no accent, so the picture fits every pad
    const gain = conv.level(p.level) * (1 + Math.max(0, Math.min(1, (vel - 0.79) / 0.21)) * ((p.accent ?? 0) / 255) * 0.8);
    const peak = this.peaks(left.length / sr, 1).reduce((a, [b]) => Math.max(a, b), 0);
    this.peak = peak || 1;
    this.full = gain > 1e-4 && peak > 1e-5 ? (peak / gain) * conv.level(255) : 1;
  }

  /** The loudest sample of each of n columns over the first `seconds`, left and right. */
  peaks(seconds, n) {
    const id = `${seconds}:${n}`;
    if (this.cache.has(id)) return this.cache.get(id);
    const step = (seconds * this.sr) / n;
    const out = this.ch.map((d) => Array.from({ length: n }, (_, i) => {
      let m = 0;
      for (let k = Math.floor(i * step), end = Math.min(d.length, Math.floor((i + 1) * step)); k < end; k++) { const v = Math.abs(d[k]); if (v > m) m = v; }
      return m;
    }));
    this.cache.set(id, out);
    return out;
  }

  /** A few cycles from time t on, starting where the wave goes up through zero: [low, high] of each of n columns, -1 to 1 (the loudest is 1). */
  cycles(t, seconds, n) {
    const id = `c${t.toFixed(4)}:${seconds.toFixed(5)}:${n}`;
    if (this.cache.has(id)) return this.cache.get(id);
    const [a, b] = this.ch, at = (k) => ((a[k] ?? 0) + (b[k] ?? 0)) / 2, len = seconds * this.sr;
    let from = Math.floor(t * this.sr);
    for (let k = from; k < from + len / 2; k++) if (at(k) <= 0 && at(k + 1) > 0) { from = k; break; }
    let top = 1e-4;
    for (let k = 0; k < len; k++) top = Math.max(top, Math.abs(at(from + k)));
    const step = len / n;
    const out = Array.from({ length: n }, (_, i) => {
      let lo = Infinity, hi = -Infinity;
      for (let k = Math.floor(i * step); k <= Math.floor((i + 1) * step); k++) { const v = at(from + k) / top; if (v < lo) lo = v; if (v > hi) hi = v; }
      return [lo, hi];
    });
    this.cache.set(id, out);
    return out;
  }

  /** Level in dB at n frequencies from 20 Hz to 20 kHz (log), the loudest 0. */
  spectrum(n) {
    const id = `s${n}`;
    if (this.cache.has(id)) return this.cache.get(id);
    const N = 8192, sum = new Float64Array(N / 2), d = this.ch[0], e = this.ch[1];
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let o = 0, frames = 0; o < d.length && frames < 6; o += N / 2, frames++) {
      for (let i = 0; i < N; i++) { re[i] = o + i < d.length ? ((d[o + i] + e[o + i]) / 2) * (0.5 + 0.5 * Math.cos((2 * Math.PI * (i - (frames ? N / 2 : 0))) / N * (frames ? 1 : 0.5))) : 0; im[i] = 0; }
      fft(re, im);
      for (let k = 0; k < N / 2; k++) sum[k] = Math.max(sum[k], re[k] * re[k] + im[k] * im[k]);
    }
    const bin = (f) => (f * N) / this.sr;
    const pow = Array.from({ length: n }, (_, i) => {
      const lo = bin(20 * 1000 ** (i / n)), hi = bin(20 * 1000 ** ((i + 1) / n));
      if (hi - lo < 1) { const k = Math.floor(lo), q = lo - k; return (sum[k] ?? 0) * (1 - q) + (sum[k + 1] ?? 0) * q; }
      let m = 0;
      for (let k = Math.floor(lo); k <= Math.min(N / 2 - 1, Math.floor(hi)); k++) m = Math.max(m, sum[k]);
      return m;
    });
    const out = pow.map((v) => 10 * Math.log10(v + 1e-12));
    this.cache.set(id, out);
    return out;
  }
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const c0 = Math.cos((-2 * Math.PI) / len), s0 = Math.sin((-2 * Math.PI) / len), half = len / 2;
    for (let i = 0; i < n; i += len) {
      let c = 1, s = 0;
      for (let k = i; k < i + half; k++) {
        const x = re[k + half] * c - im[k + half] * s, y = re[k + half] * s + im[k + half] * c;
        re[k + half] = re[k] - x; im[k + half] = im[k] - y; re[k] += x; im[k] += y;
        [c, s] = [c * c0 - s * s0, c * s0 + s * c0];
      }
    }
  }
}

let worker = null, asked = 0;
/** One hit of a simulated drum: [left, right], from the worker, or worked out here where there is none. */
function realHit(numbers, sr, n) {
  if (worker === null) { try { worker = typeof Worker === 'undefined' ? false : new Worker(new URL('./drum/worker.js', import.meta.url), { type: 'module' }); } catch { worker = false; } }
  const here = () => import('./drum/one.js').then((m) => m.oneHit(numbers, sr, n));
  if (!worker) return here();
  return new Promise((done, fail) => {
    const id = ++asked, end = () => { worker.removeEventListener('message', got); worker.removeEventListener('error', bad); };
    const got = (e) => { if (e.data.id === id) { end(); done([e.data.l, e.data.r]); } };
    const bad = () => { end(); worker = false; here().then(done, fail); }; // (an old browser without modules in workers)
    worker.addEventListener('message', got); worker.addEventListener('error', bad);
    worker.postMessage({ id, numbers, sr, n });
  });
}
async function render({ key, pad, kit, lib, sr, vel, seconds }) {
  if (isReal(pad)) { const [l, r] = await realHit(numbersOf(pad, vel, { kit, sr, seed: 1 }), sr, Math.ceil(Math.min(MAX, seconds + 0.03) * sr)); return new Hit(key, l, r, sr, pad.p, vel); }
  const ctx = new OfflineAudioContext(2, Math.ceil(Math.min(MAX, seconds + 0.03) * sr), sr);
  playDrum(ctx, ctx.destination, { ...pad, choke: 0 }, 0, vel, new Map(), null, lib, kit);
  const b = await ctx.startRendering();
  return new Hit(key, b.getChannelData(0), b.getChannelData(1), sr, pad.p, vel);
}

/**
 * The hit of this pad, or the one shown before while it is on its way (null: none yet). done() when a new one is there.
 * gap: ms at least between two renders (while the song plays and curves move the knobs all the time).
 */
export function drumHit(engine, pad, kit, { vel, seconds, gap = 0 }, done) {
  const lib = engine.samples, sr = engine.ctx?.sampleRate ?? 48000; // (the engine's rate: they share a noise buffer)
  if (pad.model === DRUM_SAMPLE && !lib?.info?.(pad.sample)?.ch) { if (pad.sample) lib?.ensure?.(pad.sample); return null; }
  const key = JSON.stringify([pad.model, pad.sample, pad.p, kit?.tag, vel, sr]);
  if (shown?.key === key) return shown;
  want = { key, pad: { ...pad, p: { ...pad.p } }, kit, lib, sr, vel, seconds };
  if (busy || typeof OfflineAudioContext === 'undefined') return shown;
  clearTimeout(timer);
  const wait = last + gap - performance.now();
  if (wait > 0) timer = setTimeout(() => { if (!busy) next(done); }, wait); else next(done);
  return shown;
}
function next(done) {
  const job = want;
  want = null;
  if (!job || job.key === shown?.key || job.key === failed) return;
  busy = true;
  last = performance.now();
  render(job).then((hit) => { shown = hit; }, () => { failed = job.key; }).then(() => { busy = false; done(); });
}
