// The voice itself, without an audio context: the compiled part, the mouth's pieces, vowels on the beat, tone, melisma,
// joins, rests, breath, moods, level, speed. Measured numbers, no judgement of beauty. --wav DIR writes the test phrases.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PLAIN, SIMD } from '../js/vox/wasm.js';
import { bytesOf, kernel, packed, weights } from '../js/vox/kernel.js';
import { CONTROL_KEYS, POINTS, Voice } from '../js/vox/core.js';
import { TONE } from '../js/vox/tone-data.js';
import { controlsOf } from '../js/vox/express.js';
import { leadOf, renderLine } from '../js/vox/perform.js';
import { prepareWords } from '../js/vox/words.js';
import { SINGERS } from '../js/vox/singers.js';
import { speak } from '../js/vox/speech.js';
import { flowOf } from '../js/vox/flow.js';

const sr = 48000, dir = process.argv.includes('--wav') ? process.argv[process.argv.indexOf('--wav') + 1] : null, t0 = performance.now();
const rms = (x, a, b) => { let s = 0; for (let i = a * sr | 0; i < (b * sr | 0); i++) s += x[i] ** 2; return Math.sqrt(s / Math.max(1, (b - a) * sr)); }, db = (v) => 20 * Math.log10(v + 1e-9);
/** Tone in semitones around time t: autocorrelation near what is expected. */
function tone(x, t, near) { const f = 440 * 2 ** ((near - 69) / 12), lo = Math.floor(sr / f / 1.35), hi = Math.ceil(sr / f * 1.35), n = Math.round(sr * 0.03), at = Math.round(t * sr) - n / 2 | 0; let best = [-1, lo]; const r = (l) => { let s = 0, a = 0, b = 0; for (let i = 0; i < n; i++) { const p = x[at + i], q = x[at + i + l] ?? 0; s += p * q; a += p * p; b += q * q; } return s / Math.sqrt(a * b + 1e-12); }; for (let l = lo; l <= hi; l++) { const v = r(l); if (v > best[0]) best = [v, l]; } const l = best[1], a = r(l - 1), b = best[0], c = r(l + 1), d = (a - c) / (2 * (a - 2 * b + c) || 1); return 69 + 12 * Math.log2(sr / (l + (Math.abs(d) < 1 ? d : 0)) / 440); }
const voiceOf = (singer, o = {}, own = {}, seed = 3) => { const v = new Voice(sr, { seed, singer }); Object.assign(v.c, controlsOf(singer, o), own); return v; };
const wav = (name, x) => { if (!dir) return; mkdirSync(dir, { recursive: true }); let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); const b = Buffer.alloc(44 + 2 * x.length); b.write('RIFF'); b.writeUInt32LE(36 + 2 * x.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(2 * sr, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * x.length, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v / m * 0.8)) * 32767), 44 + 2 * i)); writeFileSync(`${dir}/${name}.wav`, b); };

// the compiled part: with and without SIMD, and with either way of laying its weights, it says what the plain numbers say
{ const no = 641, h = Float32Array.from({ length: TONE.W }, (_, i) => Math.sin(i * 1.3) * 0.4), q = Float32Array.of(1, 0.3, -0.4, 0.2), w = weights(TONE.out); assert.equal(w.length, (TONE.W + 1) * (8 * POINTS + 1)); assert.equal(no, 8 * POINTS + 1);
  const sum = Float64Array.from({ length: no }, (_, j) => { let a = w[TONE.W * no + j]; for (let i = 0; i < TONE.W; i++) a += h[i] * w[i * no + j]; return a; }), want = Array.from({ length: 161 }, (_, j) => (j === 160 ? sum[640] : sum[j] + q[1] * sum[160 + j] + q[2] * sum[320 + j] + q[3] * sum[480 + j]));
  const go = (code, pairs) => { const ex = new WebAssembly.Instance(new WebAssembly.Module(bytesOf(code))).exports, f = (p, n) => new Float32Array(ex.memory.buffer, p, n), put = (a) => { const p = ex.alloc(4 * a.length); f(p, a.length).set(a); return p; }; ex.layout(pairs); const p = [put(h), put(packed(TONE.out, { pairs })), put(q)], o = ex.alloc(4 * 164); ex.mouthout(...p, o, TONE.W, no); return f(o, 161).slice(); };
  const all = [[SIMD, 0], [SIMD, 1], [PLAIN, 0], [PLAIN, 1]].map((x) => go(...x)); assert.ok(want.some((v) => Math.abs(v) > 0.1)); for (const a of all) assert.ok(a.every((v, j) => Math.abs(v - want[j]) < 2e-3 && Math.abs(v - all[0][j]) < 1e-5), 'SIMD, plain and both layouts agree'); assert.equal(kernel(), kernel()); assert.ok([0, 1].includes(kernel().pairs)); }

// opening the app fetches none of the voice: that comes with the first SINGER in a song
{ const seen = new Set(), walk = (u) => { if (seen.has(u.href)) return; seen.add(u.href); for (const m of readFileSync(u, 'utf8').matchAll(/^\s*(?:import|export)\b[^;'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) walk(new URL(m[1] ?? m[2], u)); }; walk(new URL('../js/main.js', import.meta.url)); const vox = [...seen].filter((u) => u.includes('/js/vox/')); assert.ok(seen.size > 80 && vox.length > 3); assert.deepEqual(vox.filter((u) => /-data\.js|wasm\.js|core\.js/.test(u)), [], 'the page fetches the voice at the start'); }

// another VOICE in the middle of a long tone: not every singer has as many of them, and an error here would end the voice for good
{ const SR = 48000, w = await prepareWords({ text: 'oh', voice: 0 }), out = new Float32Array(128); let peak = 0;
  for (let seed = 1; seed <= 24; seed++) { const v = new Voice(SR, { seed: Math.imul(seed, 0x9e3779b9) >>> 0, singer: seed % SINGERS.length }); v.words(w.pieces); v.command(1, 0, 0, 0.05, 0.8, 1); for (let i = 0; i < 700; i++) { if (i > 250 && i % 40 === 0) v.singer = (i / 40 | 0) % SINGERS.length; v.process(out, 128, i * 128 / SR, 60); for (const x of out) { assert.ok(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); } } v.free(); } assert.ok(peak > 0.01); }

const line = 'Take me somewhere I have never been.', song = await prepareWords({ text: line, voice: 0 }), N = song.syl.length;
// every piece is whole: finite, begins and ends where the next takes over, no gaps in the mouth's way, short enough to play live
const WIDE = TONE.W; for (const [i, p] of song.pieces.entries()) for (const k of ['start', 'end', 'join', 'again']) { const x = p[k]; if (!x) continue; assert.ok(x.H.every(Number.isFinite), `${i} ${k}`); assert.equal(x.H.length, x.n * WIDE); assert.ok(x.D.length === x.n && x.W.length === x.n && x.kind.length === x.n); assert.ok(x.beat < x.n && (k === 'end' || i === N || x.beat >= 0)); if (k !== 'end' && i < N) assert.ok(x.stay.length > 200 * WIDE && x.stay.every(Number.isFinite), 'a held vowel goes on moving'); }
for (let i = 0; i + 1 < N; i++) { const a = song.pieces[i].join, b = i + 2 < N ? song.pieces[i + 1].join : song.pieces[i + 1].end; for (let j = 0; j < WIDE; j++) assert.equal(a.H[(a.n - 1) * WIDE + j], b.H[j], `held vowel ${i} is the same from both sides`); }

// a scale: the tone, the vowel on the beat, nothing between the notes, silence before and after, the same twice
const beat = 0.5, scale = [60, 62, 64, 65, 67, 65, 64, 62, 60], notes = scale.map((note, i) => ({ t: 0.5 + i * beat, note, syl: i })); notes.at(-1).off = 0.5 + 9 * beat;
const quiet = { vib: 0, scoop: 0, drift: 0, fall: 0 }, sing = (own = quiet, o = {}, singer = 0, n = notes, s = song) => renderLine(voiceOf(singer, o, own), s.pieces, n, { sr, end: n.at(-1).off + 0.8 }), x = sing();
wav('scale', x); assert.deepEqual(x, sing(), 'the same notes give the same samples');
assert.ok(rms(x, 0, 0.2) < 1e-6 && rms(x, notes.at(-1).off + 0.55, notes.at(-1).off + 0.75) < 1e-5, 'silence around it'); assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) < 2));
notes.forEach((q, i) => { const st = tone(x, q.t + 0.27, q.note); assert.ok(Math.abs(st - q.note) < 0.12, `note ${i}: ${st.toFixed(2)} for ${q.note}`); });
{ // where the loudness of a vowel arrives, measured below 1 kHz on syllables that begin with a stop or a hiss
  const low = x.slice(); for (let k = 0; k < 3; k++) for (let i = 1; i < low.length; i++) low[i] = low[i - 1] + 0.12 * (low[i] - low[i - 1]);
  const onset = (t) => { const e = (a) => rms(low, a, a + 0.012), top = Math.max(...[0.08, 0.12, 0.16].map((d) => e(t + d))); for (let d = -0.09; d < 0.12; d += 0.003) if ([0, 1, 2, 3].every((k) => e(t + d + k * 0.012) > 0.5 * top)) return d; return 1; };
  const s = song.syl, late = notes.filter((q) => ['T', 'S'].includes(s[q.syl].on[0])).map((q) => onset(q.t)); assert.ok(late.length >= 2 && late.every((d) => Math.abs(d) < 0.035), `vowel on the beat: ${late.map((d) => Math.round(d * 1000))} ms`); }
assert.ok(song.pieces.slice(0, N).every((p) => leadOf(p.start) < 0.3), 'no syllable needs to begin more than 0.3 s before its beat');

// a new note moves the goal, not the voice: inside a phrase the pitch never leaps, whatever is held, scooped or shaken when the next syllable comes
{ const at = song.syl.map((_, i) => 0.4 + i * 0.4 + (i > 4 ? 0.9 : 0)); for (const own of [{}, { scoop: 1, vib: 1, vibdelay: 0, port: 0.2 }, { port: 1, drift: 1 }, quiet]) for (const s of [0, 3]) { const v = voiceOf(s, {}, own, 5), f = []; const go = v.sing.bind(v); v.sing = (n, b) => { go(n, b); f.push([v.now_, 12 * Math.log2(v.f0)]); }; renderLine(v, song.pieces, at.map((t, i) => ({ t, note: SINGERS[s].note + scale[i] - 60 + (i % 2 ? 7 : 0), syl: i, ...(i === N - 1 ? { off: t + 0.5 } : {}) })), { sr, end: at.at(-1) + 0.5 }); const step = f.slice(1).map((q, i) => (q[0] > 0.4 ? Math.abs(q[1] - f[i][1]) : 0)), top = Math.max(...step); assert.ok(top < 1.5 && step.filter((x) => x > 1).length < 6, `the pitch leaps by ${top.toFixed(2)} semitones in 5 ms, ${JSON.stringify(own)}, voice ${s}`); } }

// melisma: one syllable, four tones: no consonant, no gap, the tone arrives; retrigger says it again
{ const held = [{ t: 0.4, note: 60, syl: 0 }, { t: 0.9, note: 64, syl: 0, tied: true }, { t: 1.4, note: 67, syl: 0, tied: true }, { t: 1.9, note: 62, syl: 0, tied: true, off: 2.6 }], y = sing(quiet, {}, 0, held); wav('melisma', y); held.forEach((q) => assert.ok(Math.abs(tone(y, q.t + 0.3, q.note) - q.note) < 0.12)); const l = Array.from({ length: 95 }, (_, i) => db(rms(y, 0.55 + i * 0.02, 0.59 + i * 0.02))); assert.ok(Math.max(...l) - Math.min(...l) < 9, `held through: ${(Math.max(...l) - Math.min(...l)).toFixed(1)} dB`);
  const again = held.map((q) => ({ ...q, tied: false })), z = sing(quiet, {}, 0, again), m = Array.from({ length: 95 }, (_, i) => db(rms(z, 0.55 + i * 0.02, 0.59 + i * 0.02))); assert.ok(Math.max(...m) - Math.min(...m) > 12, 'said again: the T closes the mouth'); }
// fast notes stay in order and in time, and no step is a click
{ const fast = Array.from({ length: 24 }, (_, i) => ({ t: 0.4 + i * 0.09, note: 60 + (i % 5), syl: i % N })); fast.at(-1).off = 0.4 + 24 * 0.09; const y = sing(quiet, {}, 0, fast); wav('fast', y); assert.ok(y.every(Number.isFinite) && rms(y, 0.4, 2.4) > 0.3 * rms(x, 0.5, 4));
  const jump = (z) => { let m = 0; for (let i = 2; i < z.length; i++) m = Math.max(m, Math.abs(z[i] - 2 * z[i - 1] + z[i - 2])); return m; }; assert.ok(jump(y) < 2.2 * jump(x), `no clicks: ${(jump(y) / jump(x)).toFixed(2)}`); }

// what the hands and moods do, measured: scoop, vibrato, fall, breath, tension, power, size
{ const one = [{ t: 0.4, note: 60, syl: 2, off: 2.4 }], play = (own, o) => sing({ ...quiet, ...own }, o, 0, one), tones = (y, a, b, n = 24) => Array.from({ length: n }, (_, i) => tone(y, a + (b - a) * i / (n - 1), 60));
  assert.ok(tone(play({ scoop: 1 }), 0.45, 59) < 59.2 && Math.abs(tone(play({ scoop: 1 }), 1.2, 60) - 60) < 0.12, 'SCOOP begins below'); const v = tones(play({ vib: 1, vibdelay: 0.3 }), 1.2, 2.3, 60); assert.ok(Math.max(...v) - Math.min(...v) > 1.2, 'VIBRATO swings'); const still = tones(play({ vib: 1, vibdelay: 0.6 }), 0.6, 0.85); assert.ok(Math.max(...still) - Math.min(...still) < 0.25, 'and waits'); assert.ok(tone(play({ fall: 1 }), 2.38, 58) < 59, 'FALL drops at the end');
  const high = (y) => { let a = 0, b = 0, z = 0; for (let i = 0.8 * sr | 0; i < 2 * sr; i++) { z += (y[i] - z) * 0.25; a += (y[i] - z) ** 2; b += z * z; } return a / b; }, hiss = (y) => { const l = Math.round(sr / 261.63); let a = 0, b = 0; for (let i = 0.8 * sr | 0; i < 2 * sr; i++) { a += (y[i] - y[i - l]) ** 2; b += y[i] ** 2; } return a / b; };
  assert.ok(hiss(play({ breath: 0.9 })) > 2 * hiss(play({ breath: 0.1 })), 'BREATH is air'); assert.ok(high(play({ tension: 1 })) > 1.3 * high(play({ tension: 0 })), 'TENSION is edge'); assert.ok(rms(play({ power: 1 }), 0.8, 2) > 1.2 * rms(play({ power: 0.2 }), 0.8, 2)); assert.ok(high(play({ bright: 1 })) > 1.4 * high(play({ bright: 0 }))); assert.notDeepEqual(play({ size: 0.9 }).slice(sr, sr + 99), play({}).slice(sr, sr + 99));
  const sound = [0, 1, 2, 3, 4, 5].map((mood) => sing({}, { mood }, 0, one)); for (let a = 0; a < 6; a++) for (let b = 0; b < a; b++) assert.ok(rms(sound[a].map((q, i) => q - sound[b][i]), 0.4, 2.4) > 0.3 * rms(sound[a], 0.4, 2.4), `moods ${a} and ${b} differ`);
  // a high note keeps its body: the first resonance goes along
  const top = sing(quiet, {}, 0, [{ t: 0.4, note: 81, syl: 1, off: 1.8 }]), low = sing(quiet, {}, 0, [{ t: 0.4, note: 60, syl: 1, off: 1.8 }]); assert.ok(db(rms(top, 0.8, 1.6)) > db(rms(low, 0.8, 1.6)) - 9 && Math.abs(tone(top, 1.2, 81) - 81) < 0.15); }

// the thirteen phrases of the brief, spoken, in rhythm and sung, by all six
const PHRASES = ['Hello, how are you today?', 'I feel alive.', 'Under the midnight sky.', 'Let the rhythm carry me.', 'Take me somewhere I have never been.', 'The world keeps moving, even when I stand still.', 'Through the rain and through the fire.', 'Supercalifragilisticexpialidocious.', 'Zoravellian.', 'Moonshimmer.', 'Aaaaaah.', 'Ooooooh.', 'Sha-ba-da-doo.'];
let made = 0; const levels = [];
for (const [s, who] of SINGERS.entries()) for (const [i, text] of PHRASES.entries()) {
  if (!dir && (i + s) % 3) continue; // (every phrase and every singer, a third of the pairs; --wav all)
  const say = await prepareWords({ text, voice: s, sung: false }), sp = speak(say.syl), f = flowOf(say.syl, { flow: 1 + (i % 6), density: 2, stepS: 0.125 }), sg = await prepareWords({ text, voice: s }), up = [0, 2, 4, 5, 7, 5, 4, 2, 0, -1, 0, 2, 4, 0], home = who.note;
  const spoken = renderLine(voiceOf(s, {}, { vib: 0, scoop: 0 }), say.pieces, sp.beats.map((b) => ({ ...b, note: home - 5 })), { sr, end: sp.end, melody: sp.melody }), rap = renderLine(voiceOf(s, { mood: 4, much: 0.4 }, { vib: 0 }), say.pieces, f.at.map((k, j) => ({ t: 0.4 + k * 0.125, note: home - 3, syl: j, gain: say.syl[j].stress >= 1 ? 1.1 : 0.8, off: j === f.at.length - 1 ? 0.4 + (k + 3) * 0.125 : null })), { sr, end: 0.8 + (f.at.at(-1) + 3) * 0.125 }), ns = sg.syl.map((_, j) => ({ t: 0.5 + j * 0.45, note: home + up[j % 14], syl: j })); ns.at(-1).off = 0.5 + ns.length * 0.45 + 0.5; const sung = renderLine(voiceOf(s, { mood: 1 }), sg.pieces, ns, { sr, end: ns.at(-1).off + 0.6 });
  for (const [k, y] of Object.entries({ spoken, rap, sung })) { const l = db(rms(y, 0.3, y.length / sr - 0.4)); assert.ok(y.every(Number.isFinite) && l > -50 && l < -6, `${who.name} ${k} "${text}" ${l.toFixed(1)} dB`); if (k === 'sung') levels.push(l); made += y.length / sr; wav(`${who.name.replace(' ', '')}_${String(i).padStart(2, '0')}_${k}`, y); }
}
assert.ok(Math.max(...levels) - Math.min(...levels) < 14, `levels of the singers: ${Math.min(...levels).toFixed(1)} to ${Math.max(...levels).toFixed(1)} dB`);
// a voice that is given up leaves its memory to the next one, which then sings as if it had its own
{ const a = voiceOf(0), b = renderLine(a, song.pieces, notes, { sr, end: 2 }); a.free(); a.free(); const c = voiceOf(0); assert.equal(c.p, a.p); assert.deepEqual(renderLine(c, song.pieces, notes, { sr, end: 2 }), b); assert.notEqual(voiceOf(0).p, c.p); }
// another voice made while this one sounds (a third track, a chord) lets the memory grow: not a sample may change. Once it read
// nothing from there to the next frame, and one value that is no number silenced the whole song for good
{ const run = (more) => { const v = new Voice(sr, { seed: 5 }), y = new Float32Array(128 * 300), all = []; v.words(song.pieces); v.command(1, 0, 0, 0.05, 0.8); let grown = 0, buf = v.buf; for (let i = 0; i < 300; i++) { if (more && i % 20 === 13) { all.push(new Voice(sr, { seed: 90 + i })); if (all.at(-1).buf !== buf) { grown++; buf = all.at(-1).buf; } } v.process(y.subarray(i * 128, i * 128 + 128), 128, i * 128 / sr, 60); } if (more) assert.ok(grown > 3, 'the memory grew while it sang'); return y; };
  const x = run(false), y = run(true); assert.ok(y.every(Number.isFinite), 'another voice does not break this one'); assert.deepEqual(y, x); }
// many times faster than it sounds, and no garbage: the audio thread must never wait
{ const v = voiceOf(0), out = new Float32Array(128); v.words(song.pieces); v.command(1, 0, 0, 0.1, 0.8); for (let i = 0; i < 400; i++) v.process(out, 128, i * 128 / sr, 60); const a = performance.now(); for (let i = 400; i < 400 + 3 * 375; i++) v.process(out, 128, i * 128 / sr, 60); const ms = performance.now() - a; assert.ok(ms < 900, `3 s of voice in ${ms.toFixed(0)} ms`); console.log(`One voice: ${(100 * ms / 3000).toFixed(1)} % of real time on one core here`); }
console.log(`Pulse, mouth, beat, tone, melisma, joins, moods and ${made.toFixed(0)} s of the test phrases passed in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
