// The simulated drums (js/audio/drum) without a browser: they stay calm at every setting, come to rest, sound the same in any
// block size and at both sample rates, react to where and how hard they are hit as a drum does, every factory sound
// has the loudness its kind needs in a mix, no kick scratches in its kit, and every make still sounds like the recording it was measured on (drum-prints.json holds
// what was heard there: how loud 14 half octaves are in ten stretches of time). Physics, level and likeness, not taste.
import assert from 'node:assert/strict';
import { Kit, F, FIELDS, HIT, SET } from '../js/audio/drum/kit.js';
import { numbersOf, damped, packet, PACKET } from '../js/audio/drum/packet.js';
import { bessel } from '../js/audio/drum/struck.js';
import { KINDS, makeNames, makeInfo, makeOf } from '../js/audio/drum/makes.js';
import { halfOctave, bandAt, NB } from '../js/audio/drum/dense.js';
import { oneHit } from '../js/audio/drum/one.js';
import { readFileSync } from 'node:fs';
import { REAL_LIST, REAL_KITS, MACHINE_KITS, rv, realPad, realStart, takeMake, isMachine, toReal } from '../js/state/realdrums.js';
import { bakedKit } from '../js/state/bakedkits.js';
import { KIT_PRESETS, VOICE_PRESETS } from '../js/state/presets.js';
import { DRUM_PARAMS, DRUM_REAL, DRUM_MODELS, DRUM_NAMES, DRUM_ORDER, drumLayout, drumParam, nextDrum, defaults } from '../js/state/schema.js';
import { migrateProject } from '../js/state/migrate.js';
import { emptyProject } from '../js/state/demo.js';
import { kitParts } from '../js/ensemble/drums.js';

const ok = (name) => console.log('ok', name);
const base = defaults(DRUM_PARAMS), realModels = DRUM_MODELS.map((_, i) => i).filter((i) => i >= DRUM_REAL);
const padOf = (model, p = {}) => ({ name: 'X', model, route: 0, choke: 0, p: { ...base, ...realStart(model), ...p } });
const hit = (pad, vel = 0.8, { sr = 48000, s = 1, seed = 1 } = {}) => oneHit(numbersOf(pad, vel, { sr, seed }), sr, Math.round(sr * s));
const peak = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const energy = (x, a = 0, b = x.length) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return e; };
/** Energy between two frequencies (Goertzel-free: a plain DFT on a decimated grid is enough here). */
function band(x, sr, lo, hi) {
  const N = 8192, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = (x[i] ?? 0) * (0.5 + 0.5 * Math.cos((Math.PI * i) / N));
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
    const w = (-2 * Math.PI * k) / len, c = Math.cos(w), s = Math.sin(w), a = i + k, b = a + len / 2, xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
    re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
  }
  let e = 0; for (let k = Math.ceil((lo * N) / sr); k < (hi * N) / sr && k < N / 2; k++) e += re[k] ** 2 + im[k] ** 2;
  return e;
}
const db = (a, b) => 10 * Math.log10(a / b);

{ // the mathematics under the skin
  assert.ok(Math.abs(bessel(0, 1) - 0.7651976866) < 1e-9 && Math.abs(bessel(1, 2) - 0.5767248078) < 1e-9 && Math.abs(bessel(5, 10) + 0.2340615282) < 1e-7);
  assert.ok(Math.abs(bessel(0, 2.404825558)) < 1e-8 && Math.abs(bessel(3, 13.01520072)) < 1e-8);
  ok('Bessel functions');
}
{ // the model lists belong together
  assert.equal(DRUM_MODELS.length, DRUM_NAMES.length);
  assert.deepEqual([...DRUM_ORDER].sort((a, b) => a - b), DRUM_MODELS.map((_, i) => i).filter((i) => i > 7)); // the old electric ones are only in old songs
  assert.equal(nextDrum(3, 1), 9); assert.equal(nextDrum(9, 1), 10); assert.equal(nextDrum(8, 1), 9);
  assert.equal(DRUM_MODELS[8], 'SAMPLE');
  assert.ok(DRUM_NAMES.every((n) => n.length <= 5));
  for (const m of realModels) { assert.equal(drumLayout(m).flat().length, 8); for (const k of drumLayout(m).flat()) { const d = drumParam(m, k); assert.ok(d.label.length <= 6, d.label); for (const b of [0, 1, 60, 128, 254, 255]) assert.ok(String(d.fmt(b)).length <= 8, `${d.label} ${d.fmt(b)}`); } }
  ok('models, names, eight knobs each');
}
{ // no setting blows up, everything comes to rest
  let r = 77; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) | 0; return r / 4294967296 + 0.5; }, ex = () => { const q = rnd(); return q < 0.3 ? 0 : q < 0.6 ? 255 : Math.floor(rnd() * 256); };
  let top = 0;
  for (const sr of [44100, 48000]) for (let t = 0; t < 160; t++) {
    const p = {}; for (const k of ['tune', 'pitch', 'tone', 'noise', 'spot', 'body', 'room', 'cutoff', 'reso', 'envmod', 'fdecay', 'drive', 'attack', 'accent', 'pan']) if (rnd() < 0.6) p[k] = ex();
    p.decay = Math.floor(rnd() * 200); p.level = 215;
    const pad = padOf(DRUM_REAL + (t % 10), p), kit = new Kit(sr), n = Math.round(sr * 0.4), l = new Float32Array(n), q = new Float32Array(n), gap = Math.round(sr * [0.003, 0.02, 0.1][t % 3]);
    for (let at = 0, h = 0; at < n; h++) { kit.message(0, numbersOf(pad, [1, 0.2, 0.8][h % 3], { sr, seed: h + t })); const e = Math.min(n, at + gap); for (; at < e; at = Math.min(e, at + 128)) kit.render([[l, q], [l, q]], at, Math.min(e, at + 128)); }
    const m = Math.max(peak(l), peak(q)); assert.ok(m < 12, `${DRUM_MODELS[pad.model]} ${m} ${JSON.stringify(p)}`); top = Math.max(top, m);
    const a = new Float32Array(128), b = new Float32Array(128); let s = 0; while (kit.awake && s < 20 * sr) { kit.render([[a, b], [a, b]], 0, 128); s += 128; }
    assert.ok(s < 20 * sr, `${DRUM_MODELS[pad.model]} never rests ${JSON.stringify(p)}`);
  }
  ok(`320 extreme settings at 44.1 and 48 kHz, loudest sample ${top.toFixed(1)}`);
}
{ // a whole kit at once: drums that move each other through the air must not feed each other
  let r = 5; const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) | 0; return r / 4294967296 + 0.5; };
  for (let t = 0; t < 12; t++) {
    const models = [9, 10, 11, 11, 11, 10, 9, 15, 13, 12, 11, 16, 17, 18, 14, 11], pads = models.map((m) => padOf(m, { tune: Math.floor(rnd() * 140), decay: 200 + Math.floor(rnd() * 56), body: Math.floor(rnd() * 256), noise: Math.floor(rnd() * 256), spot: Math.floor(rnd() * 256), room: 40, level: 160 }));
    const kit = new Kit(48000), l = new Float32Array(128), q = new Float32Array(128); let top = 0, late = 0;
    pads.forEach((p, i) => kit.message(i, numbersOf(p, 0.8, { kit: { p: { air: 255 } }, what: SET })));
    for (let b = 0; b < 375 * 5; b++) {
      if (b < 375 && b % 24 === 0) for (let i = 0; i < 16; i++) if (rnd() < 0.4) kit.message(i, numbersOf(pads[i], rnd(), { kit: { p: { air: 255 } }, seed: b + i }));
      l.fill(0); q.fill(0); kit.render([[l, q], [l, q]], 0, 128);
      const m = Math.max(peak(l), peak(q)); if (m > top) top = m; if (b > 375 * 4.8) late = Math.max(late, m);
    }
    assert.ok(top < 30 && late < top * 0.2, `kit ${t}: ${top} then ${late}`);
  }
  ok('twelve odd kits, everybody moves the air');
}
{ // the same sound in every block size, and never anything out of nothing
  for (const m of realModels) {
    const pad = padOf(m), n = 12000, numbers = numbersOf(pad, 0.8, { seed: 5 }), a = oneHit(numbers, 48000, n)[0], kit = new Kit(48000), l = new Float32Array(n), r = new Float32Array(n);
    kit.message(0, numbers);
    for (let i = 0; i < n; i += 64) kit.render([[l, r], [l, r]], i, Math.min(n, i + 64));
    assert.deepEqual(l, a);
  }
  const k = new Kit(48000), l = new Float32Array(4800), out = [[l, l], [l, l]];
  REAL_KITS[0]().pads.forEach((p, i) => k.message(i, numbersOf(p, 0.8, { what: SET })));
  k.render(out, 0, 4800);
  assert.equal(peak(l), 0); assert.equal(k.awake, false);
  ok('same in every block size, silent until hit');
}
{ // a skin behaves like a skin
  const kick = padOf(9, { noise: 0, room: 0, pitch: 0 }), low = hit(kick, 0.6)[0];
  const f0 = 30 * 2 ** (kick.p.tune / 32);
  // TUNE moves all of it: half an octave up is half an octave up
  const lowest = (x, f0) => { let best = 0, at = 0; for (let f = f0 * 0.6; f < f0 * 1.7; f *= 1.004) { let c = 0, s = 0; for (let i = 960; i < 26400; i++) { const w = (2 * Math.PI * f * i) / 48000; c += x[i] * Math.cos(w); s += x[i] * Math.sin(w); } const e = c * c + s * s; if (e > best) { best = e; at = f; } } return at; };
  const up = hit({ ...kick, p: { ...kick.p, tune: kick.p.tune + 16 } }, 0.6)[0], a0 = lowest(low, f0), a1 = lowest(up, f0 * Math.SQRT2);
  assert.ok(Math.abs(1200 * Math.log2(a1 / a0) - 600) < 25, `kick ${a0} and ${a1}`);
  // a tom hit softly is darker, not only quieter. A snare is not: four recorded ones keep their colour, its wires always hiss
  const bright = (pad, v) => { const x = hit(pad, v)[0]; return db(band(x, 48000, 3000, 16000), band(x, 48000, 60, 600)); };
  const tomPad = padOf(11), sn = padOf(10);
  assert.ok(bright(tomPad, 1) > bright(tomPad, 0.3) + 6, `tom ${bright(tomPad, 0.3)} ${bright(tomPad, 1)}`);
  assert.ok(Math.abs(bright(sn, 1) - bright(sn, 0.3)) < 7, `snare ${bright(sn, 0.3)} ${bright(sn, 1)}`);
  // without wires nothing hisses
  const wires = (n) => band(hit(padOf(10, { noise: n }), 0.8)[0].subarray(2400), 48000, 4000, 16000);
  assert.ok(db(wires(160), wires(0)) > 12, `wires ${db(wires(160), wires(0))}`);
  // at the rim the skin's higher shapes come out, in the middle the shape with one spoke is not moved at all
  const at = (spot) => { const x = hit(padOf(11, { spot, noise: 0 }), 0.7)[0], f = 30 * 2 ** (realStart(11).tune / 32); return db(band(x, 48000, f * 1.45, f * 1.75), band(x, 48000, f * 0.7, f * 1.3)); };
  assert.ok(at(240) > at(0) + 8, `tom ${at(0)} ${at(240)}`);
  // BEND: a hard hit starts higher
  const crossings = (x, a, b) => { let n = 0; for (let i = a + 1; i < b; i++) if (x[i - 1] <= 0 && x[i] > 0) n++; return n / ((b - a) / 48000); };
  const bent = hit(padOf(11, { tune: 58, pitch: 255, noise: 0, spot: 0, tone: 40, decay: 220 }), 1)[0];
  assert.ok(crossings(bent, 480, 5280) > crossings(bent, 24000, 43200) * 1.06, `bend ${crossings(bent, 480, 5280)} ${crossings(bent, 24000, 43200)}`);
  // HOLD keeps the body up, the pitch falls all the same
  const boom = (hold) => { const p = realPad('808 KICK'); p.p.hold = hold; return hit(p, 0.8)[0]; }, short = boom(0), long = boom(215);
  assert.ok(energy(long, 9600, 19200) > energy(short, 9600, 19200) * 4 && peak(long) < peak(short) * 1.3, 'hold');
  assert.ok(Math.abs(crossings(long, 14400, 24000) / crossings(short, 14400, 24000) - 1) < 0.06, 'hold and pitch');
  ok('skins: pitch, velocity, wires, where it is hit, bend, hold');
}
{ // plates
  const len = (p) => { const x = hit(padOf(12, p), 0.8, { s: 3 })[0], all = energy(x); let e = 0, i = 0; while (e < all * 0.99) e += x[i] * x[i++]; return i / 48; };
  const shut = len({ noise: 0 }), half = len({ noise: 90 }), open = len({ noise: 255 });
  assert.ok(shut < 200 && half > shut * 1.5 && open > half * 2, `hat ${shut} ${half} ${open}`);
  // a crash gets brighter after it was hit, and only when it is hit hard
  const crash = realPad('CRASH'), rise = (v) => { const x = hit(crash, v)[0]; return db(band(x.subarray(3000), 48000, 6000, 16000), band(x.subarray(3000), 48000, 500, 2000)); };
  assert.ok(rise(1) > rise(0.25) + 6, `crash ${rise(0.25)} ${rise(1)}`);
  ok(`hi-hat ${shut.toFixed(0)}, ${half.toFixed(0)}, ${open.toFixed(0)} ms, the crash blooms`);
}
{ // the kit: choke, a second hit on a ringing drum, the air between the drums, the end of a pass
  const run = (msgs, n, pads) => { const k = new Kit(48000), l = new Float32Array(n), r = new Float32Array(n), out = [[l, r], [new Float32Array(n), new Float32Array(n)]]; pads.forEach((p, i) => k.message(i, numbersOf(p, 0.8, { what: SET }))); let at = 0; for (const [t, i, m] of [...msgs, [n, 0, null]]) { while (at < t) { const e = Math.min(t, at + 128); k.render(out, at, e); at = e; } if (m) (typeof m === 'function' ? m(k) : k.message(i, m)); } return { l, r, k, dry: out[1][0] }; };
  const st = REAL_KITS[0]().pads.map((p) => ({ ...p, p: { ...p.p, room: 0 } })), num = (i, v = 0.8) => numbersOf(st[i], v);
  const free = run([[0, 6, num(6)]], 24000, st).l, shut = run([[0, 6, num(6)], [4800, 5, num(5)]], 24000, st).l;
  assert.ok(energy(shut, 12000) < energy(free, 12000) * 0.05, 'the closed hat stops the open one'); // (what is left is the closed one)
  const cut = run([[0, 7, num(7)], [4800, 7, damped(0.03)]], 24000, st).l;
  assert.ok(energy(cut, 9600) < 1e-6);
  // a kick makes the snare's wires speak
  const alone = run([[0, 0, num(0, 1)]], 9600, [st[0]]).l, near = run([[0, 0, num(0, 1)]], 9600, st.slice(0, 3)).l;
  const diff = alone.map((v, i) => near[i] - v); assert.ok(peak(diff) > 1e-4 && peak(diff) < 0.2, `sympathy ${peak(diff)}`);
  // flush: silent after 8 ms, and a hit on that very sample plays as on a fresh kit
  const a = run([[0, 7, num(7)], [4800, 7, (k) => { k.flush(); k.message(0, num(0)); }]], 14400, st).l, fresh = run([[0, 0, num(0)]], 9600, st).l;
  for (let i = 400; i < 9600; i++) assert.ok(Math.abs(a[4800 + i] - fresh[i]) < 1e-6, String(i));
  // DRY goes its own way
  const dry = run([[0, 0, numbersOf({ ...st[0], route: 1 }, 0.8)]], 4800, [st[0]]); assert.ok(peak(dry.dry) > 0.05 && peak(dry.l) === 0);
  ok('choke, hand, sympathy, end of a pass, FX and DRY');
}
{ // a hit as a packet of sound
  const ctx = { sampleRate: 48000, createBuffer: (c, n) => { const d = Array.from({ length: c }, () => new Float32Array(n)); return { getChannelData: (i) => d[i] }; } };
  const n = numbersOf(realPad('STUDIO SNR'), 0.7, { seed: 9 }), b = packet(ctx, n);
  for (let i = 0; i < FIELDS; i++) { const d = b.getChannelData(i & 3), k = i >> 2; assert.equal(d[2 * k], n[i]); assert.equal(d[2 * k + 1], n[i]); }
  assert.equal(PACKET, 16); assert.equal(n[F.what], HIT); assert.ok(FIELDS <= 32);
  ok('packets');
}
{ // factory sounds: whole, named, and as loud as their kind should be
  const kw = ([L, R]) => { let e = 0; for (const x of [L, R]) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0; for (let i = 0; i < 19200; i++) { const v = x[i], u = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2; a2 = a1; a1 = v; b2 = b1; b1 = u; const w = u - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2; c2 = c1; c1 = u; d2 = d1; d1 = w; e += w * w; } } return -0.691 + 10 * Math.log10(e / 19200 + 1e-12); };
  const want = { KICK: [-27, -21], SNARE: [-34, -22], TOM: [-29, -23], HAT: [-38, -26], CYMBAL: [-33, -24], CLAP: [-33, -26], SKIN: [-33, -24.5], WOOD: [-36, -27], METAL: [-33, -26], SHAKER: [-37, -30] };
  for (const [name, m] of REAL_LIST) { const pad = realPad(name), x = hit(pad, 0.8, { s: 0.5 }), l = kw(x), [lo, hi] = want[m]; assert.ok((l > lo && l < hi) || name === 'VINYL', `${name} ${l.toFixed(1)} LUFS`); assert.ok(Math.max(peak(x[0]), peak(x[1])) < 1.3, name); }
  for (const make of [...REAL_KITS, ...MACHINE_KITS]) { const k = make(); assert.equal(k.pads.length, 16); for (const p of k.pads) { assert.ok(p.model >= DRUM_REAL && p.name.length <= 6 && Object.entries(p.p).every(([, v]) => Number.isInteger(v) && v >= 0 && v <= 255), `${k.name} ${p.name}`); } assert.ok(kitParts(k).k.length); }
  assert.equal(VOICE_PRESETS.length, REAL_LIST.length); assert.equal(KIT_PRESETS.length, REAL_KITS.length + MACHINE_KITS.length);
  for (const f of KIT_PRESETS) assert.ok(f().pads.every((p) => p.model >= DRUM_REAL), 'no pad of the old electric models in a preset');
  ok(`${REAL_LIST.length} sounds and ${KIT_PRESETS.length} kits at their level`);
}
{ // the makes: every kind has real ones and machines, every name fits under its knob, each has a sound of its own in the list
  KINDS.forEach((kind, m) => {
    const names = makeNames(m), own = REAL_LIST.filter((r) => r[1].toLowerCase() === kind).map((r) => r[2]);
    assert.equal(new Set(names).size, names.length); assert.ok(names.every((n) => n.length <= 7 && own.includes(n)), kind);
    assert.ok(names.some((_, i) => makeInfo(m, i).mach) && names.some((_, i) => !makeInfo(m, i).mach), kind);
    names.forEach((n, i) => { const k = makeOf(m, i); assert.ok(k.hz > 20 && k.ring > 0.01 && k.f.length <= 64 && k.st.every((q) => [q.a, q.t, q.a1, q.t1, q.a2, q.ta, q.t2].every((x) => x.every(Number.isFinite)) && q.a.length === k.f.length && q.a1.length === NB), n); });
  });
  for (const [name, m, make] of REAL_LIST) assert.ok(makeNames(KINDS.indexOf(m.toLowerCase())).includes(make), `${name}: ${make}`);
  // another make brings its own pitch and ring, what was turned stays turned
  const pad = realPad('STUDIO SNR'), at = makeNames(1).indexOf('STEEL12'), was = { ...pad.p }, now = takeMake(pad, at), own = realPad('STEEL SNR').p;
  assert.equal(now.make, at); assert.equal(now.tune, own.tune); assert.equal(now.decay, own.decay); assert.equal(now.level, was.level);
  pad.p.tune += 9; assert.equal(takeMake(pad, at).tune, own.tune + 9);
  assert.ok(isMachine(realPad('808 KICK')) && !isMachine(realPad('STUDIO KIK')) && isMachine({ model: 0, p: {} }));
  ok(`${KINDS.reduce((a, _, m) => a + makeNames(m).length, 0)} makes`);
}
{ // likeness: what each make does against what was heard on its recording
  const prints = JSON.parse(readFileSync(new URL('./drum-prints.json', import.meta.url))), EDGE = prints.edge;
  // how much the half octave lets through in its middle
  const through = ([a1, a2, b1, b2], f) => { const w = 2 * Math.PI * f, abs = (p, q) => Math.hypot(1 - p * Math.cos(w) + q * Math.cos(2 * w), p * Math.sin(w) - q * Math.sin(2 * w)); return (2 - 2 * Math.cos(2 * w)) / (abs(a1, a2) * abs(b1, b2)); };
  const bands = (x, sr) => Array.from({ length: NB }, (_, b) => {
    const [a1, a2, b1, b2] = halfOctave(bandAt(b), sr, new Float64Array(5)), g = 1 / through([a1, a2, b1, b2], bandAt(b) / sr), out = [];
    let z0 = 0, z1 = 0, z2 = 0, z3 = 0, k = 0;
    for (let q = 0; q + 1 < EDGE.length; q++) { let e = 0; const n = Math.round(EDGE[q + 1] * sr) - k; for (let i = 0; i < n; i++, k++) { const u = x[k] ?? 0, o = u + z0; z0 = a1 * o + z1; z1 = -u - a2 * o; const p = o + z2; z2 = b1 * p + z3; z3 = -o - b2 * p; e += p * p; } out.push(10 * Math.log10(e / n * g * g + 1e-12)); }
    return out;
  });
  let sum = 0, count = 0, worst = [0, ''];
  for (const [key, want] of Object.entries(prints.makes)) {
    const [kind, name, on] = key.split(':'), m = KINDS.indexOf(kind), at = makeNames(m).indexOf(name), info = makeInfo(m, at);
    assert.ok(at >= 0, key);
    const u = { make: at, hz: info.hz, ring: info.ring, spot: info.spot, bend: info.bend, alive: 0, body: ['hat', 'cymbal'].includes(kind) ? 0 : 0.5, x: kind === 'snare' ? 0.6 : kind === 'clap' ? 0 : 0.5 };
    if (info.ax) u[info.ax === 'open' ? 'x' : 'spot'] = +on;
    const pad = { name: 'X', model: DRUM_REAL + m, route: 0, choke: 0, p: { ...base, ...rv(DRUM_REAL + m, u) } }, long = want[0].length;
    const of = [1, 2, 3].map((seed) => { const [l, r] = hit(pad, 0.8, { s: EDGE[long] + 0.01, seed }); return bands(l.map((v, i) => (v + r[i]) / 2), 48000); });
    const now = want.map((row, b) => row.map((_, q) => 10 * Math.log10(of.reduce((a, o) => a + 10 ** (o[b][q] / 10), 0) / 3)));
    const top = Math.max(...want.flat()), floor = top - 42; let off = 0, n = 0;
    want.forEach((row, b) => row.forEach((w, q) => { const v = now[b][q]; if (w < floor && v < floor) return; off += Math.abs(Math.max(v, floor) - Math.max(w, floor)); n++; }));
    off /= n; sum += off; count++; if (off > worst[0]) worst = [off, key];
    assert.ok(off < (kind === 'kick' && !info.mach ? 7.5 : 6.5), `${key} is ${off.toFixed(1)} dB away from its recording`); // (kicks are cleaner than their recordings, on purpose)
  }
  assert.ok(sum / count < 2.6, `on average ${(sum / count).toFixed(2)} dB`);
  ok(`${count} makes against their recordings: ${(sum / count).toFixed(1)} dB apart on average in half octaves over time, ${worst[1]} the furthest with ${worst[0].toFixed(1)}`);
}
{ // clear: what makes a kick scratch is noise in its body, a rhythm of the 64 samples a block has, drums that rattle along too loudly, or a top that is cut off
  const real = [...REAL_KITS, ...MACHINE_KITS].map((m) => m()), kicks = REAL_LIST.filter(([, m]) => m === 'KICK').map(([n]) => n);
  // in a whole kit, each drum hit twice, somewhere within a block: how much more happens at one place of a block than at the others (1: nothing)
  const inKit = (kit, pad, { all = true, vel = 0.9, n = 24000, second = 9600 } = {}) => {
    const k = new Kit(48000), l = new Float32Array(n), r = new Float32Array(n), out = [[l, r], [l, r]];
    kit.pads.forEach((p, i) => { if (all || i === pad) k.message(i, numbersOf(p, 0.8, { what: SET, kit })); });
    for (const [at, to] of [[37, second + 37], [second + 37, n]]) { if (at === 37) k.render(out, 0, 37); k.message(pad, numbersOf(kit.pads[pad], vel, { seed: 3 + at, kit })); for (let i = at; i < to; i += 128) k.render(out, i, Math.min(to, i + 128)); }
    return l.map((v, i) => v + r[i]);
  };
  // (rendering starts at 0, then at 37: the blocks of 64 are counted from there)
  const rough = (x, from, to) => { const S = new Float64Array(64); let c = 0, top = 0; for (let i = from; i + 64 <= to; i += 64) top = Math.max(top, energy(x, i, i + 64)); for (let i = from + 640; i + 64 <= to; i += 64) { if (energy(x, i, i + 64) < 1e-6 * top) continue; const y = Array.from({ length: 64 }, (_, k) => (x[i + k] - 3 * x[i + k - 1] + 3 * x[i + k - 2] - x[i + k - 3]) ** 2), e = y.reduce((a, v) => a + v, 1e-16); c++; for (let k = 0; k < 64; k++) S[k] += y[k] / e * 64; } return c > 40 ? Math.max(...S) / c : 1; };
  let worst = [0, ''], along = [-99, ''];
  for (const kit of real) kit.pads.forEach((p, i) => {
    if (![DRUM_REAL, DRUM_REAL + 1, DRUM_REAL + 2].includes(p.model)) return;
    const x = inKit(kit, i), v = Math.max(rough(x, 37, 9637), rough(x, 9637, 24000));
    if (v > worst[0]) worst = [v, `${kit.name} ${p.name}`];
    if (p.model === DRUM_REAL && i === 0) {
      const a = inKit(kit, i, { all: false }), d = x.map((q, k) => q - a[k]), loud = db(band(d.subarray(960), 48000, 25, 12000) + 1e-12, band(a.subarray(960), 48000, 25, 12000));
      if (loud > along[0]) along = [loud, kit.name];
      if (kit.pads.every((q) => isMachine(q) || q.model > DRUM_REAL + 2)) assert.ok(loud < -90, `${kit.name}: a machine has no skins that swing along, ${loud.toFixed(0)}`);
    }
  });
  assert.ok(worst[0] < 4, `${worst[1]}: ${worst[0].toFixed(1)} times as much at one place of a block`);
  assert.ok(along[0] < -14, `${along[1]}: the rest of the kit ${along[0].toFixed(0)} dB under its kick`);
  let hiss = [-99, ''], top = [0, ''], click = [0, ''];
  for (const name of kicks) {
    const pad = { ...realPad(name), route: 0 }; let e = 0, low = 0;
    for (const seed of [1, 2, 3]) { const x = hit(pad, 0.8, { seed, s: 0.3 })[0].slice(1200); for (let i = 0; i < 960; i++) x[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / 960); e += band(x, 48000, 900, 6000); low += band(x, 48000, 25, 200); const m = Math.max(...hit(pad, 1, { seed, s: 0.2 }).map(peak)); if (m > top[0]) top = [m, name]; }
    if (!isMachine(pad) && db(e, low) > hiss[0]) hiss = [db(e, low), name];
    // a second hit while it still rings is as clean as the first: no jump where it lands
    const kit = { pads: [pad] }, x = inKit(kit, 0, { vel: 0.8, second: 4800 }), jump = (at) => { let m = 0; for (let i = at; i < at + 24; i++) m = Math.max(m, Math.abs(x[i] - 3 * (x[i - 1] ?? 0) + 3 * (x[i - 2] ?? 0) - (x[i - 3] ?? 0))); return m; }, j = jump(4837) < 0.001 * peak(x) ? 0 : jump(4837) / jump(37); // (sixty dB under its loudest nobody hears it)
    if (j > click[0]) click = [j, name];
  }
  assert.ok(hiss[0] < -36, `${hiss[1]}: 30 ms after the beater its hiss is ${hiss[0].toFixed(0)} dB under its body`);
  assert.ok(top[0] < 0.95, `${top[1]} reaches ${top[0].toFixed(2)}`);
  assert.ok(click[0] < 2, `${click[1]}: the second hit jumps ${click[0].toFixed(1)} times as much as the first`);
  ok(`clear kicks: at most ${top[0].toFixed(2)} at full force, hiss ${hiss[0].toFixed(0)} dB, the rest of a kit ${along[0].toFixed(0)} dB, block rhythm ${worst[0].toFixed(1)}, second hits as clean as first ones`);
}
{ // songs: old pads keep model and numbers, electric kits can become real ones
  const p = emptyProject(); p.instruments[1] = bakedKit('808 KIT');
  const was = JSON.parse(JSON.stringify(p.instruments[1].pads)); for (const x of p.instruments[1].pads) for (const k of ['spot', 'body', 'room', 'make']) delete x.p[k];
  migrateProject(p);
  p.instruments[1].pads.forEach((x, i) => { assert.equal(x.model, was[i].model); for (const [k, v] of Object.entries(was[i].p)) assert.equal(x.p[k], v); });
  for (const k of ['808 KIT', 'JUNGLE', 'LOFI KIT'].map(bakedKit)) { const r = k.pads.map(toReal); r.forEach((x, i) => { assert.ok(x.model >= DRUM_REAL && !isMachine(x) && x.name === k.pads[i].name && x.choke === k.pads[i].choke && x.route === k.pads[i].route); assert.ok(Object.values(x.p).every((v) => Number.isInteger(v) && v >= 0 && v <= 255), JSON.stringify(x)); }); }
  // songs of version 6 hold kicks from before they were measured again: the same drum, and the clean sound where nobody had turned it
  const kickWas = {tune: 40, pitch: 88, ptime: 40, wave: 0, cutoff: 255, reso: 0, envmod: 0, fdecay: 110, decay: 128, accent: 89, drive: 41, level: 148, noise: 163, tone: 158, pan: 128, attack: 0, hold: 0, spot: 26, body: 128, room: 41, wander: 26, make: 6}, tomWas = {tune: 72, pitch: 61, ptime: 40, wave: 0, cutoff: 255, reso: 0, envmod: 0, fdecay: 110, decay: 148, accent: 89, drive: 0, level: 200, noise: 128, tone: 128, pan: 128, attack: 0, hold: 0, spot: 64, body: 128, room: 0, wander: 26, make: 10};
  const song = (v, ...pads) => { const q = emptyProject(); q.v = v; q.instruments[1] = { ...REAL_KITS[0](), pads: pads.map(([model, p]) => ({ name: 'X', model, route: 0, choke: 0, p: { ...p } })) }; migrateProject(q); return q.instruments[1].pads.map((x) => x.p); };
  const near = (a, b) => Object.keys(b).filter((k) => Math.abs(a[k] - b[k]) > 1), own = { ...kickWas, drive: 90 };
  const [k6, t6, o6] = song(6, [9, kickWas], [11, tomWas], [9, own]), [k7, o7] = song(7, [9, kickWas], [9, own]);
  assert.deepEqual(near(k6, realPad('BREAK KICK').p), []); assert.deepEqual(near(t6, realPad('BIG TOM 18').p), []);
  assert.ok(o6.drive === 90 && o6.noise === own.noise && o6.level === own.level && o6.tune === k6.tune); assert.deepEqual([k7, o7], [kickWas, own]);
  const sample = { name: 'S', model: 8, sample: 'F01', p: {} }; assert.equal(toReal(sample), sample);
  ok('old songs as they were, electric kits converted, kicks from before the new measuring follow');
}
