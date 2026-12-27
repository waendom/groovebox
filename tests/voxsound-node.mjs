// How the singer sounds, in numbers: offset, balance and top end, tone against hiss, breath and moods, an s, held vowels that
// live, aliasing, knobs. The bounds come from held vowels of trained singers recorded in a studio (VocalSet, the six the voices
// are named after; tools/voice/g/held.py): they catch a fault, they do not say that it is beautiful.
import assert from 'node:assert/strict';
import { controlsOf } from '../js/vox/express.js';
import { START, Voice } from '../js/vox/core.js';
import { prepareWords } from '../js/vox/words.js';
import { renderLine } from '../js/vox/perform.js';
import { SINGERS } from '../js/vox/singers.js';

const t0 = performance.now(), sr = 48000, EDGES = [0, 1000, 2000, 4000, 8000, 11000, 20000], N = 4096, still = { vib: 0, scoop: 0, drift: 0 }, half = [0.8 * sr, 2 * sr], said = [];
/** Power spectrum, Hann windows of 4096, mean over samples a to b. */
function spectrum(x, a = 0, b = x.length) {
  const out = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N); let c = 0;
  for (let o = a | 0; o + N <= b; o += N / 2, c++) {
    for (let i = 0, j = 0; i < N; i++) { re[j] = x[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[j] = 0; let m = N >> 1; while (m && j & m) { j ^= m; m >>= 1; } j |= m; }
    for (let m = 1; m < N; m *= 2) for (let k = 0; k < m; k++) { const co = Math.cos(Math.PI * k / m), s = -Math.sin(Math.PI * k / m); for (let i = k; i < N; i += 2 * m) { const j = i + m, p = re[j] * co - im[j] * s, q = re[j] * s + im[j] * co; re[j] = re[i] - p; im[j] = im[i] - q; re[i] += p; im[i] += q; } }
    for (let k = 0; k < N / 2; k++) out[k] += re[k] ** 2 + im[k] ** 2;
  }
  return out.map((v) => v / Math.max(1, c));
}
const bands = (x, a, b) => { const p = spectrum(x, a, b); return EDGES.slice(1).map((hi, i) => { let s = 0; for (let k = Math.ceil(EDGES[i] * N / sr); k < hi * N / sr; k++) s += p[k]; return s; }); };
const db = (a, b) => 10 * Math.log10((a + 1e-20) / (b + 1e-20)), round = (a) => Array.from(a, (x) => Math.round(x));
async function sing(s, text, { own = {}, up = 0, step = 2, mood = 0, seed = 3, note = SINGERS[s].note + up } = {}) { const w = await prepareWords({ text, voice: s }), v = new Voice(sr, { seed, singer: s }); Object.assign(v.c, controlsOf(s, { mood }), still, own); return renderLine(v, w.pieces, [{ t: 0.3, note, syl: 0, off: 0.3 + step }], { sr, end: 0.7 + step }); }
/** How much of a held tone comes back after a whole number of periods: 0 dB = as much hiss as tone. */
const periodic = (x, note, a, b) => { const P = sr / (440 * 2 ** ((note - 69) / 12)); let best = -99; for (let q = P * 0.985; q < P * 1.015; q += P / 1500) { let e = 0, d = 0; for (let i = a | 0; i < b; i++) { const at = i + q, k = at | 0, u = at - k, y = x[k] + (x[k + 1] - x[k]) * u; e += x[i] ** 2; d += (x[i] - y) ** 2; } best = Math.max(best, db(2 * e, d)); } return best; };

for (const [s, { name, note }] of SINGERS.entries()) {
  const x = await sing(s, '[AA1]'), b = bands(x, ...half), all = b.reduce((p, q) => p + q); let m = 0, e = 0; for (let i = half[0]; i < half[1]; i++) { m += x[i]; e += x[i] ** 2; } const n = half[1] - half[0]; assert.ok(Math.abs(m / n) < 0.03 * Math.sqrt(e / n), `${name}: offset`);
  const r = b.map((q) => db(q, all)), h = periodic(x, note, half[0], half[0] + 0.2 * sr); said.push(`${name} ${round(r).join('/')} ${h.toFixed(0)}`);
  assert.ok(r[0] > -10 && r[2] < -1.5 && r[2] > -42 && r[3] > -62 && r[3] < -14 && r[5] > -85 && r[5] < -30, `${name}: balance ${round(r)}`); assert.ok(h > 4, `${name}: a held A is tone: ${h.toFixed(1)} dB`);
}
// a sung line is not nasal and does not push: people who sing songs have 6 dB (loud and high) to 17 dB less between 1.4 and 4.5 kHz than below (tools/voice/g/colour.py)
for (const s of [0, 1, 2, 3, 4, 5]) { const w = await prepareWords({ text: 'Under the midnight sky, let the rhythm carry me.', voice: s }), v = new Voice(sr, { seed: 7, singer: s }); Object.assign(v.c, controlsOf(s, { mood: 1 })); const ns = w.syl.map((_, i) => ({ t: 0.4 + i * 0.35, note: SINGERS[s].note + 5 + [0, 2, 4, 5, 7, 5, 4, 2, 0][i % 9], syl: i, vel: 1 })); ns.at(-1).off = 0.4 + ns.length * 0.35; const p = spectrum(renderLine(v, w.pieces, ns, { sr, end: ns.at(-1).off }), 0.4 * sr), sum = (a, b) => p.slice(a * N / sr | 0, b * N / sr | 0).reduce((x, y) => x + y), r = db(sum(1400, 4500), sum(150, 1400)); said.push(`${SINGERS[s].name} line ${r.toFixed(0)}`); assert.ok(r < (s === 5 ? -3 : -4.5) && r > -24, `${SINGERS[s].name}: 1.4 to 4.5 kHz ${r.toFixed(1)} dB against the bottom`); }
// BREATH is the way from clear to breathy and really goes it; pressing makes the top louder; the moods differ in air
{ const air = async (own, o = {}) => periodic(await sing(2, '[AA1]', { own, ...o }), SINGERS[2].note, half[0], half[0] + 0.15 * sr), [b0, b1, b2] = [await air({ breath: 0 }), await air({ breath: 0.45 }), await air({ breath: 1 })]; assert.ok(b0 > b1 + 1 && b1 > b2 + 3, `BREATH ${round([b0, b1, b2])}`); const top = async (own) => { const b = bands(await sing(0, '[AA1]', { own }), ...half); return db(b[2] + b[3], b[0]); }; assert.ok(await top({ tension: 1 }) > await top({ tension: 0 }) + 4 && await top({ bright: 1 }) > await top({ bright: 0 }) + 6); const w = async (mood) => { const x = await sing(0, '[AA1]', { mood }), b = bands(x, ...half); return db(b[4] + b[5], b[0] + b[1]); }; assert.ok(await w(3) !== await w(5)); }
// an s is high, hisses on above 11 kHz and has no tone
{ const x = await sing(0, '[S AA1 S]', { step: 1 }), a = bands(x, 0.17 * sr, 0.27 * sr), all = a.reduce((p, q) => p + q); assert.ok(db(a[0] + a[1], all) < -8 && db(a[5], all) > -16 && db(a[3], all) > -9, `s: ${round(a.map((q) => db(q, all)))}`); }
// a held vowel lives: its partials move, as much as people's do and not more
{ const x = await sing(2, '[AA1]', { step: 4, own: { drift: 0.4 } }), L = []; for (let o = 0.9 * sr; o + N < 4 * sr; o += 960) { const p = spectrum(x, o, o + N); L.push([1, 2, 3, 4, 6, 8].map((h) => { const k = Math.round(h * 440 * 2 ** ((SINGERS[2].note - 69) / 12) * N / sr); return db(p[k - 1] + p[k] + p[k + 1], 1); })); } const move = L[0].map((_, j) => { const y = L.map((r) => r[j]), m = y.reduce((a, b) => a + b) / y.length; return Math.sqrt(y.reduce((a, b) => a + (b - m) ** 2, 0) / y.length); }); assert.ok(move.every((v) => v > 0.25 && v < 7), `partials move by ${move.map((v) => v.toFixed(1))} dB`); said.push(`partials move ${move.map((v) => v.toFixed(1)).join('/')} dB`); }
// between the harmonics of a clean high tone there is nothing (no aliasing, no stepping)
for (const up of [0, 12, 24]) { const note = 60 + up, h = periodic(await sing(0, '[AA1]', { note, own: { breath: 0, rough: 0 } }), note, half[0], half[0] + 0.1 * sr); assert.ok(h > 8, `${note}: ${h.toFixed(1)} dB`); }
// turning a knob while a note is held makes no step
{ const w = await prepareWords({ text: '[AA1]', voice: 0 }), go = (move) => { const v = new Voice(sr, { seed: 3 }), out = new Float32Array(2 * sr); Object.assign(v.c, controlsOf(0), still, { breath: 0 }); v.words(w.pieces); v.command(START, 0, 0, 0.1, 0.8); for (let o = 0; o < out.length; o += 128) { if (move === 2 || (move && o > sr)) { const x = move === 2 ? 1 : Math.min(1, (o - sr) / 4800); v.c.bright = 0.5 + 0.5 * x; v.c.size = 0.5 + 0.3 * x; v.c.tension = 0.42 + 0.4 * x; } v.process(out.subarray(o, o + 128), 128, o / sr, 60); } let m = 0; for (let i = sr * 0.9 | 0; i < 1.4 * sr; i++) m = Math.max(m, Math.abs(out[i] - 2 * out[i - 1] + out[i - 2])); return m; }, a = Math.max(go(0), go(2)), b = go(1); assert.ok(b < 1.4 * a, `no step: ${(b / a).toFixed(2)}`); }
console.log(`Held A, dB in six bands (to 1, 2, 4, 8, 11, 20 kHz) and tone over the rest: ${said.join('  ')}`);
console.log(`Offset, balance, breath, moods, hiss of an s, life of a held vowel, harmonics and knobs passed in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
