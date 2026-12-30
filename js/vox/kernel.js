// The door to the compiled part (wasm.js, made from tools/voice/g/vox.c): the products of the networks and the sound itself.
// One instance per place (worker, audio thread, page), shared by all voices there. Runs without fetch or atob, which an
// audio worklet does not have, and without SIMD where a browser has none, then about three times slower.
import { PLAIN, SIMD } from './wasm.js';

const CODE = new Uint8Array(128); 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => { CODE[c.charCodeAt(0)] = i; });
export function bytesOf(s) {
  const n = s.length, out = new Uint8Array((n * 3 >> 2) - (s[n - 1] === '=') - (s[n - 2] === '=')); let o = 0;
  for (let i = 0; i < n; i += 4) { const v = CODE[s.charCodeAt(i)] << 18 | CODE[s.charCodeAt(i + 1)] << 12 | CODE[s.charCodeAt(i + 2)] << 6 | CODE[s.charCodeAt(i + 3)]; out[o++] = v >> 16; if (o < out.length) out[o++] = v >> 8; if (o < out.length) out[o++] = v; }
  return out;
}
let one = null;
/** { ex: the compiled functions, f32(p, n), i32(p, n): views into its memory (ask again after an alloc), floats(array) → its address } */
export function kernel() {
  if (one) return one;
  let ex; try { ex = new WebAssembly.Instance(new WebAssembly.Module(bytesOf(SIMD))).exports; } catch { ex = new WebAssembly.Instance(new WebAssembly.Module(bytesOf(PLAIN))).exports; }
  const room = (bytes) => { const p = ex.alloc(bytes); if (!p) throw Error('no memory for the voice'); return p; };
  one = { ex, room, f32: (p, n) => new Float32Array(ex.memory.buffer, p, n), i32: (p, n) => new Int32Array(ex.memory.buffer, p, n), f64: (p, n) => new Float64Array(ex.memory.buffer, p, n), floats: (a) => { const p = room(4 * a.length); new Float32Array(ex.memory.buffer, p, a.length).set(a); return p; } };
  one.pairs = ex.intel(0); ex.layout(one.pairs); // how the rows of `packed` lie, by what the processor does best
  return one;
}
/**
 * The same weights as vox.c `mq` walks through them, to be copied into its memory: a part of more than eight rows stays whole
 * numbers of 8 bits (scales [nc], rows, nc: columns up to a multiple of 8, the next part, its offsets, up to nc as well),
 * the others become plain numbers. skip: so many parts at the beginning are left out.
 */
export function packed({ parts, data, scales }, { skip = 0, pairs = kernel().pairs } = {}) {
  const whole = new Int8Array(bytesOf(data).buffer), sc = new Float32Array(bytesOf(scales).buffer), up = (n, k) => Math.ceil(n / k) * k, big = (i) => parts[i]?.[0] > 8; let floats = 0, w = 0, s = 0, o = 0;
  parts.forEach(([r, c], i) => { if (i < skip) return; floats += big(i) ? up(c, 8) * (1 + up(r, 2) / 4) : big(i - 1) ? up(c, 8) : (r || 1) * c; });
  const out = new Float32Array(floats), bytes = new Int8Array(out.buffer);
  parts.forEach(([r, c], i) => {
    if (i < skip) { if (r) w += r * c; s += c; return; }
    if (big(i)) { const nc = up(c, 8); out.set(sc.subarray(s, s + c), o); o += nc; for (let a = 0; a < r; a++) for (let b = 0; b < c; b++) bytes[4 * o + (pairs ? (a & ~1) * nc + 2 * b + (a & 1) : a * nc + b)] = whole[w++]; o += nc * up(r, 2) / 4; s += c; }
    else if (r) { for (let a = 0; a < r; a++) for (let b = 0; b < c; b++) out[o++] = whole[w++] * sc[s + b]; s += c; }
    else { out.set(sc.subarray(s, s + c), o); o += big(i - 1) ? up(c, 8) : c; s += c; }
  });
  return out;
}
/** Weights as the training wrote them (tools/voice/g/export.py): parts [rows, cols] of whole numbers with a scale for each column, or [0, n] of plain numbers. */
export function weights({ parts, data, scales }) {
  const raw = bytesOf(data), whole = new Int8Array(raw.buffer), sc = new Float32Array(bytesOf(scales).buffer); let n = 0; for (const [r, c] of parts) n += (r || 1) * c;
  const out = new Float32Array(n); let o = 0, w = 0, s = 0;
  for (const [r, c] of parts) if (!r) { for (let j = 0; j < c; j++) out[o++] = sc[s++]; } else { for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[o++] = whole[w++] * sc[s + j]; s += c; }
  return out;
}
