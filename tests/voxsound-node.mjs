// How the singer sounds, in numbers: tone against hiss, the shape of a pulse, offset, aliasing, balance and top end, hiss by
// sound, breath and moods, even loudness. The bounds come from 65 vowels of trained singers recorded in a studio (VocalSet; see
// tools/voice/README.md): they catch a fault, they do not say that it is beautiful. The parts of the signal: tools/voice/stages.mjs.
import assert from 'node:assert/strict';
import { load, render } from '../tools/voice/stages.mjs';
import { BANDS, GRID, Tract, loudness, pulses } from '../js/vox/tract.js';
import { HISS_BANDS } from '../js/vox/mouth.js';

const vox = await load(new URL('..', import.meta.url).pathname), t0 = performance.now(), sr = 48000, NAMES = vox.SINGERS.map((s) => s.name), said = [];
const EDGES = [0, 1000, 2000, 4000, 8000, 11000, 20000];
/** Energy in the six bands of samples a to b (Hann windows of 4096). */
function bands(x, a = 0, b = x.length) {
  const n = 4096, out = new Float64Array(6), re = new Float64Array(n), im = new Float64Array(n);
  for (let o = a | 0; o + n <= b; o += n / 2) {
    for (let i = 0, j = 0; i < n; i++) { re[j] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); im[j] = 0; let m = n >> 1; while (m && j & m) { j ^= m; m >>= 1; } j |= m; }
    for (let m = 1; m < n; m *= 2) for (let k = 0; k < m; k++) { const c = Math.cos(Math.PI * k / m), s = -Math.sin(Math.PI * k / m); for (let i = k; i < n; i += 2 * m) { const j = i + m, p = re[j] * c - im[j] * s, q = re[j] * s + im[j] * c; re[j] = re[i] - p; im[j] = im[i] - q; re[i] += p; im[i] += q; } }
    for (let k = 1; k < n / 2; k++) { const f = k * sr / n; let b2 = 0; while (b2 < 5 && f >= EDGES[b2 + 1]) b2++; if (f < 20000) out[b2] += re[k] ** 2 + im[k] ** 2; }
  }
  return out;
}
const db = (a, b) => 10 * Math.log10((a + 1e-20) / (b + 1e-20)), still = { vib: 0, scoop: 0, drift: 0 }, half = [0.6 * sr, 1.6 * sr], round = (a) => a.map((x) => Math.round(x));
const vowel = (s, v, o = {}) => render(vox, s, { text: `[${v}]`, tune: [0], step: 1.6, own: { ...still, ...o.own }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'own')) });
const against = async (s, v, o) => { const f = bands(await vowel(s, v, { ...o, stage: 'folds' }), ...half), a = bands(await vowel(s, v, { ...o, stage: 'air' }), ...half); return Array.from(f, (x, i) => db(x, a[i])); };

// a held vowel is tone: what hisses lies far below it at the bottom and comes up to it only at the top, in every voice
for (const [s, name] of NAMES.entries()) {
  const r = await against(s, 'AA1'); said.push(`${name} ${round(r.slice(0, 5)).join('/')}`);
  if (name === "VELVET M" || name === "SMOKE M") assert.ok(r[2] > 16 && r[3] > 7, name + " excess air on held A");
  assert.ok(r[0] > 20 && r[1] > 14 && r[2] > 7 && r[3] > -8, `${name}: tone over hiss ${round(r)} dB`); assert.ok(r[0] > r[2] + 6 && r[2] > r[4], `${name}: the hiss belongs to the top ${round(r)}`);
  // no offset, and a top that goes on where the learned speech ended (11 kHz) instead of stopping there
  const x = await vowel(s, 'AA1'); let m = 0, e = 0; for (let i = half[0]; i < half[1]; i++) { m += x[i]; e += x[i] ** 2; } const n = half[1] - half[0]; assert.ok(Math.abs(m / n) < 0.03 * Math.sqrt(e / n), `${name}: offset`);
  const b = bands(x, ...half), all = b.reduce((p, q) => p + q); assert.ok(db(b[5], b[4]) > -16 && db(b[5], b[4]) < 6, `${name}: top end ${db(b[5], b[4]).toFixed(1)} dB`); assert.ok(db(b[3], all) > -46 && db(b[3], all) < -16 && db(b[4], all) < -26, `${name}: balance ${round(Array.from(b, (q) => db(q, all)))}`);
}
// BREATH is the way from clear to breathy and really goes it; pressing takes air away; low tones have more of it
{ const go = async (own, o = {}) => (await against(2, 'AA1', { own, ...o }))[2], [b0, b1, b2, b3] = [await go({ breath: 0 }), await go({ breath: 0.3 }), await go({ breath: 0.6 }), await go({ breath: 1 })]; assert.ok(b0 > b1 + 4 && b1 > b2 + 4 && b2 > b3 + 5, `BREATH ${round([b0, b1, b2, b3])}`); assert.ok(await go({ tension: 0.9 }) > await go({ tension: 0.1 }) + 3); assert.ok(await go({}, { up: 12 }) > await go({}, { up: -5 }) + 4); }
// the moods differ in air as well: INTIMATE has the most, EUPHORIC the least
{ const r = []; for (let mood = 0; mood < 6; mood++) r.push((await against(0, 'AA1', { mood }))[2]); assert.ok(Math.min(...r) === r[3] && r[5] > r[0], `moods ${round(r)}`); }

// where a sound hisses: s only hiss, z and v tone below and hiss above, m, l and vowels none of their own; nothing switches
{ const w = await vox.prepareWords({ text: 'He says the music is over my seven zero shoes.', voice: 0 }), seen = {}; let step = 0;
  for (const p of w.pieces.slice(0, -1)) for (const x of [p.join ?? p.end]) for (let f = 0; f < x.n; f++) { const id = x.ids[x.who[f]], edge = x.who[f - 2] !== x.who[f] || x.who[f + 2] !== x.who[f]; if (!edge) (seen[id] ??= []).push([x.V[f], ...x.A.slice(f * HISS_BANDS, (f + 1) * HISS_BANDS)]); if (f) for (let b = 0; b < HISS_BANDS; b++) step = Math.max(step, Math.abs(x.A[f * HISS_BANDS + b] - x.A[(f - 1) * HISS_BANDS + b])); }
  const mean = (id, k) => seen[id].reduce((s, r) => s + r[k], 0) / seen[id].length; for (const id of ['S', 'SH']) assert.ok(mean(id, 0) < 0.35, `${id} is unvoiced: ${mean(id, 0).toFixed(2)}`); for (const id of ['Z', 'V']) assert.ok(mean(id, 0) > 0.6 && mean(id, 1) < 0.1 && mean(id, 5) > 0.5, `${id} is both: ${[0, 1, 5].map((k) => mean(id, k).toFixed(2))}`); for (const id of ['M', 'IY', 'EH']) assert.ok(mean(id, 0) > 0.7 && mean(id, 5) < 0.05, `${id} is tone: ${[0, 1, 5].map((k) => mean(id, k).toFixed(2))}`); assert.ok(step < 0.25, `hiss changes over several frames: ${step.toFixed(2)}`); }
{ const x = bands(await render(vox, 0, { text: '[S AA1 S]', tune: [0], step: 0.9, stage: 'air' }), 0.33 * sr, 0.42 * sr), all = x.reduce((a, b) => a + b); assert.ok(db(x[0] + x[1], all) < -14 && db(x[5], all) > -14 && db(x[3], all) > -7, `an s is high and goes on above 11 kHz: ${round(Array.from(x, (q) => db(q, all)))}`); }

// the pulse: the flow swells before the folds close; a click-like answer with everything after it is what buzzed
{ const T = new Tract(sr), shape = Float64Array.from(GRID, (f) => -2 - 1.1 * Math.log2((f + 300) / 300)), h = new Float64Array(T.len), len = T.voiced(shape, 120, 1.1, 340, h), at = h.indexOf(h.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))); let before = 0, all = 0; for (let i = 0; i < len; i++) { all += h[i] ** 2; if (i < 330) before += h[i] ** 2; } assert.ok(Math.abs(at - 340) < 14, `closes where it was told: ${at}`); assert.ok(before / all > 0.12 && before / all < 0.7, `flow before the closing: ${(before / all).toFixed(2)}`); assert.ok(pulses().pha.every(Number.isFinite)); }
// between the harmonics of a clean tone there is nothing, at any height (no aliasing, no stepping)
for (const up of [-10, 0, 12, 24]) { const v = await render(vox, 0, { text: '[AA1]', tune: [up], step: 1.8, stage: 'folds', own: { ...still, rough: 0 } }), P = sr / (440 * 2 ** ((60 + up - 69) / 12)); let e = 0, d = 0; // (a comb: the sum over the period, jitter leaves about -20 dB)
  for (let i = 0.8 * sr | 0; i < 1.6 * sr; i++) { const at = i + P, k = at | 0, u = at - k, y = v[k] + (v[k + 1] - v[k]) * u; e += v[i] ** 2; d += (v[i] - y) ** 2; } assert.ok(db(d, 2 * e) < -13, `${up}: ${db(d, 2 * e).toFixed(1)} dB between the harmonics`); }
// turning a knob while a note is held makes no step
{ const w = await vox.prepareWords({ text: '[AA1]', voice: 0 }), go = (move) => { const v = new vox.Voice(sr, { seed: 3 }), out = new Float32Array(2 * sr); Object.assign(v.c, vox.controlsOf(0), still, { breath: 0 }); v.words(w.pieces); v.command(1, 0, 0, 0.1, 0.8); for (let o = 0; o < out.length; o += 128) { if (move === 2 || (move && o > sr)) { const x = move === 2 ? 1 : Math.min(1, (o - sr) / 4800); v.c.bright = 0.5 + 0.5 * x; v.c.size = 0.5 + 0.3 * x; v.c.tension = 0.42 + 0.4 * x; } v.process(out.subarray(o, o + 128), 128, o / sr, 60); } let m = 0; for (let i = sr * 0.9 | 0; i < 1.4 * sr; i++) m = Math.max(m, Math.abs(out[i] - 2 * out[i - 1] + out[i - 2])); return m; }; const a = Math.max(go(0), go(2)), b = go(1); assert.ok(b < 1.25 * a, `no step: ${(b / a).toFixed(2)}`); }
console.log(`Tone over hiss (0-1, 1-2, 2-4, 4-8, 8-11 kHz): ${said.join('  ')}`);
console.log(`Hiss by sound, breath, moods, offset, top end, pulse, harmonics and knobs passed in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
