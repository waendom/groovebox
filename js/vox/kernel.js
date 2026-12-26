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
  return one;
}
/** Weights as the training wrote them (tools/voice/g/export.py): parts [rows, cols] of whole numbers with a scale for each column, or [0, n] of plain numbers. */
export function weights({ parts, data, scales }) {
  const raw = bytesOf(data), whole = new Int8Array(raw.buffer), sc = new Float32Array(bytesOf(scales).buffer); let n = 0; for (const [r, c] of parts) n += (r || 1) * c;
  const out = new Float32Array(n); let o = 0, w = 0, s = 0;
  for (const [r, c] of parts) if (!r) { for (let j = 0; j < c; j++) out[o++] = sc[s++]; } else { for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out[o++] = whole[w++] * sc[s + j]; s += c; }
  return out;
}
