// The simulated drums (js/audio/drum) without a browser: they stay calm at every setting, come to rest, sound the same in any
// block size and at both sample rates, react to where and how hard they are hit as a drum does, and every factory sound
// has the loudness its kind needs in a mix. What is measured here is physics and level, not taste.
import assert from 'node:assert/strict';
import { Kit, F, FIELDS, HIT, SET } from '../js/audio/drum/kit.js';
import { numbersOf, damped, packet, PACKET } from '../js/audio/drum/packet.js';
import { bessel } from '../js/audio/drum/head.js';
import { oneHit } from '../js/audio/drum/one.js';
import { REAL_LIST, REAL_KITS, realPad, realStart, toReal } from '../js/state/realdrums.js';
import { KIT_PRESETS, VOICE_PRESETS } from '../js/state/presets.js';
import { DRUM_PARAMS, DRUM_REAL, DRUM_MODELS, DRUM_NAMES, DRUM_ORDER, drumLayout, drumParam, defaults } from '../js/state/schema.js';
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
  assert.deepEqual([...DRUM_ORDER].sort((a, b) => a - b), DRUM_MODELS.map((_, i) => i));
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
  // the lowest tone is where TUNE says
  let best = 0, at = 0; for (let f = f0 * 0.6; f < f0 * 1.6; f += 0.5) { let c = 0, s = 0; for (let i = 2400; i < 26400; i++) { const w = (2 * Math.PI * f * i) / 48000; c += low[i] * Math.cos(w); s += low[i] * Math.sin(w); } const e = c * c + s * s; if (e > best) { best = e; at = f; } }
  assert.ok(Math.abs(1200 * Math.log2(at / f0)) < 60, `kick ${at} for ${f0}`);
  // softer is darker, not only quieter
  const sn = padOf(10), bright = (v) => { const x = hit(sn, v)[0]; return db(band(x, 48000, 3000, 16000), band(x, 48000, 100, 600)); };
  assert.ok(bright(1) > bright(0.3) + 3, `snare ${bright(0.3)} ${bright(1)}`);
  // without wires nothing hisses
  const wires = (n) => band(hit(padOf(10, { noise: n }), 0.8)[0].subarray(2400), 48000, 4000, 16000);
  assert.ok(db(wires(160), wires(0)) > 20, `wires ${db(wires(160), wires(0))}`);
  // at the rim the skin's higher shapes come out, in the middle the shape with one spoke is not moved at all
  const tom = (spot) => { const x = hit(padOf(11, { spot, noise: 0 }), 0.7)[0], f = 30 * 2 ** (realStart(11).tune / 32); return db(band(x, 48000, f * 1.45, f * 1.75), band(x, 48000, f * 0.7, f * 1.3)); };
  assert.ok(tom(240) > tom(0) + 12, `tom ${tom(0)} ${tom(240)}`);
  // BEND: a hard hit starts higher
  const crossings = (x, a, b) => { let n = 0; for (let i = a + 1; i < b; i++) if (x[i - 1] <= 0 && x[i] > 0) n++; return n / ((b - a) / 48000); };
  const bent = hit(padOf(11, { tune: 58, pitch: 255, noise: 0, spot: 0, tone: 40, decay: 220 }), 1)[0];
  assert.ok(crossings(bent, 480, 5280) > crossings(bent, 24000, 43200) * 1.06, `bend ${crossings(bent, 480, 5280)} ${crossings(bent, 24000, 43200)}`);
  ok('skins: pitch, velocity, wires, where it is hit, bend');
}
{ // plates
  const len = (p) => { const x = hit(padOf(12, p), 0.8, { s: 3 })[0], all = energy(x); let e = 0, i = 0; while (e < all * 0.99) e += x[i] * x[i++]; return i / 48; };
  const shut = len({ noise: 0 }), half = len({ noise: 90 }), open = len({ noise: 255 });
  assert.ok(shut < 60 && half > shut * 1.5 && open > half * 2, `hat ${shut} ${half} ${open}`);
  // a crash gets brighter after it was hit, and only when it is hit hard
  const crash = realPad('CRASH'), rise = (v) => { const x = hit(crash, v)[0]; return db(band(x.subarray(3000), 48000, 6000, 16000), band(x.subarray(3000), 48000, 500, 2000)); };
  assert.ok(rise(1) > rise(0.25) + 6, `crash ${rise(0.25)} ${rise(1)}`);
  ok(`hi-hat ${shut.toFixed(0)}, ${half.toFixed(0)}, ${open.toFixed(0)} ms, the crash blooms`);
}
{ // the kit: choke, a second hit on a ringing drum, the air between the drums, the end of a pass
  const run = (msgs, n, pads) => { const k = new Kit(48000), l = new Float32Array(n), r = new Float32Array(n), out = [[l, r], [new Float32Array(n), new Float32Array(n)]]; pads.forEach((p, i) => k.message(i, numbersOf(p, 0.8, { what: SET }))); let at = 0; for (const [t, i, m] of [...msgs, [n, 0, null]]) { while (at < t) { const e = Math.min(t, at + 128); k.render(out, at, e); at = e; } if (m) (typeof m === 'function' ? m(k) : k.message(i, m)); } return { l, r, k, dry: out[1][0] }; };
  const st = REAL_KITS[0]().pads.map((p) => ({ ...p, p: { ...p.p, room: 0 } })), num = (i, v = 0.8) => numbersOf(st[i], v);
  const free = run([[0, 6, num(6)]], 24000, st).l, shut = run([[0, 6, num(6)], [4800, 5, num(5)]], 24000, st).l;
  assert.ok(energy(shut, 12000) < energy(free, 12000) * 0.01, 'the closed hat stops the open one');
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
  const want = { KICK: [-27, -21], SNARE: [-33, -22], TOM: [-29, -23], HAT: [-38, -29], CYMBAL: [-33, -24], CLAP: [-33, -26], SKIN: [-33, -25], WOOD: [-36, -27], METAL: [-33, -26], SHAKER: [-37, -30] };
  for (const [name, m] of REAL_LIST) { const pad = realPad(name), x = hit(pad, 0.8, { s: 0.5 }), l = kw(x), [lo, hi] = want[m]; assert.ok(l > lo && l < hi, `${name} ${l.toFixed(1)} LUFS`); assert.ok(Math.max(peak(x[0]), peak(x[1])) < 1.3, name); }
  for (const make of REAL_KITS) { const k = make(); assert.equal(k.pads.length, 16); for (const p of k.pads) { assert.ok(p.model >= DRUM_REAL && p.name.length <= 6 && Object.entries(p.p).every(([, v]) => Number.isInteger(v) && v >= 0 && v <= 255), `${k.name} ${p.name}`); } assert.ok(kitParts(k).k.length); }
  assert.ok(VOICE_PRESETS.length > 200 && KIT_PRESETS.length > REAL_KITS.length + 8);
  ok(`${REAL_LIST.length} sounds and ${REAL_KITS.length} kits at their level`);
}
{ // songs: old pads keep model and numbers, electric kits can become real ones
  const p = emptyProject(); p.instruments[1] = KIT_PRESETS.map((f) => f()).find((k) => k.name === '808 KIT');
  const was = JSON.parse(JSON.stringify(p.instruments[1].pads)); for (const x of p.instruments[1].pads) for (const k of ['spot', 'body', 'room']) delete x.p[k];
  migrateProject(p);
  p.instruments[1].pads.forEach((x, i) => { assert.equal(x.model, was[i].model); for (const [k, v] of Object.entries(was[i].p)) assert.equal(x.p[k], v); });
  for (const make of KIT_PRESETS) { const k = make(), r = k.pads.map(toReal); r.forEach((x, i) => { assert.ok(x.model >= DRUM_REAL && x.name === k.pads[i].name && x.choke === k.pads[i].choke && x.route === k.pads[i].route); assert.ok(Object.values(x.p).every((v) => Number.isInteger(v) && v >= 0 && v <= 255), JSON.stringify(x)); }); }
  const sample = { name: 'S', model: 8, sample: 'F01', p: {} }; assert.equal(toReal(sample), sample);
  ok('old songs as they were, electric kits converted');
}
