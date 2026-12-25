// The band without sound: node tests/ensemble-node.mjs
// A stub engine stands in for the audio; the real Player plans every step, as live and as in a WAV.
import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { emptyProject, emptyPhrase, ph, chain } from '../js/state/demo.js';
import { migrateProject } from '../js/state/migrate.js';
import { DEMOS } from '../js/state/demos.js';
import { kitPreset, synthPreset, fmPreset, acousticPreset } from '../js/state/presets.js';
import { bandOf, defaultPlayer, profileOf } from '../js/state/band.js';
import { euclid, maskAt, maskLine, emptyCell } from '../js/state/rhythm.js';
import { defaultMachine, defaultTuring, bindable, bindMachine } from '../js/state/turing.js';
import { cloneInstrument } from '../js/screens/common.js';
import { roll, version } from '../js/ensemble/random.js';
import { chordsAt, chordOn, mod12 } from '../js/ensemble/harmony.js';
import { alike, contour, motifOf } from '../js/ensemble/memory.js';
import { factoryProfiles, ROLES } from '../js/ensemble/profiles.js';
import { STYLES, bandSong, planBand, applyBand, roster } from '../js/ensemble/setup.js';
import { firstCall, PARTS } from '../js/ensemble/firstcall.js';
import { heardBars, planTake, applyTake, takeSong, lockOf, roomyCopy } from '../js/ensemble/take.js';
import { NOTE_OFF } from '../js/state/notes.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));

/** Play some bars; returns what sounded per track and step, and every call to the voices. */
export function play(p, bars, { opts = { mode: 'song', row: 0 }, before = null, debug = false, salt = null, ears = null, lookahead = .001, step = null } = {}) {
  const voices = new Map(), log = [];
  const e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice(tr, id, slot = 0) {
      const key = [tr, id, slot].join(':');
      if (!voices.has(key)) voices.set(key, { inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {},
        noteOn(n, v, t) { log.push({ tr, id, n, v, t }); }, noteOff(t) { log.push({ tr, id, off: true, t }); } });
      return voices.get(key);
    },
    drum(tr, id, pad, t, v) { log.push({ tr, id, pad, t, v }); },
  };
  const pl = new Player(p, e, { clock: false });
  pl.startClock = () => {}; pl.lookahead = lookahead; pl.band.debug = debug;
  if (salt !== null) { pl.band.salt = salt; pl.band.keepSalt = true; }
  if (ears) pl.band.ears = ears;
  const heard = [], tell = pl.band.heard.bind(pl.band);
  pl.band.heard = (q, tr, x) => { tell(q, tr, x); if (x.st && x.fired && !x.fired.skip && x.st.n !== null) heard.push({ at: pl.stepIndex, tr, inst: x.inst, st: x.st, gen: x.gen, n: x.fired.n, v: x.fired.vel }); };
  assert.ok(pl.start(opts));
  for (let i = 0; pl.stepIndex < bars * 16 && i < bars * 16 * 64; i++) { before?.(pl, pl.stepIndex, e); e.now = step ? e.now + step : Math.max(e.now, pl.next); pl.schedule(); }
  return { pl, e, log, heard: heard.filter((x) => x.at < bars * 16) };
}
/** Onsets (16ths) of an instrument in bars from..to, relative to the first; kit: of the pads in `pads`. */
const onsets = (r, inst, from = 0, to = 99, pads = null) => [...new Set(r.heard.filter((x) => x.inst === inst && x.st.n !== NOTE_OFF && x.at >= from * 16 && x.at < to * 16 && (!pads || [x.n, ...(x.st.notes ?? []).map((y) => y.n)].some((n) => pads.includes(n - 60)))).map((x) => x.at - from * 16))];
const notes = (r, inst, from = 0, to = 99) => r.heard.filter((x) => x.inst === inst && x.at >= from * 16 && x.at < to * 16).map((x) => [x.at, x.n, x.st.v, x.st.len ?? null, x.st.micro ?? 0, (x.st.notes ?? []).map((y) => [y.n, y.v, y.len])]);
const song = (f = (p) => p, listening = true) => { const p = migrateProject(firstCall({ listening })); f(p); return p; };
const K = [0], S = [2]; // kick and snare of the kit in FIRST CALL
const { drums, bass, keys, melody, horn } = PARTS;

/* ---------- numbers ---------- */
{
  for (let n = 1; n <= 32; n++) for (let k = 0; k <= n; k++) for (const r of [0, 1, n - 1]) {
    const e = euclid(k, n, r);
    for (let i = 0; i < n; i++) assert.equal(e[i], !!maskAt({ src: 'EUCLID', hits: k, cycle: n, rot: r }, i));
  }
  assert.equal(roll(1, 'a', 2), roll(1, 'a', 2));
  assert.notEqual(roll(1, 'a', 2), roll(2, 'a', 2));
  assert.equal(version('REPEAT', 9, 1, 1), 0);
  assert.equal(version('FREE JAM', 9, 0, 1), 9);
  const v = Array.from({ length: 30 }, (_, i) => version('EVOLVE', i, .2, 5, 'x'));
  assert.ok(v.every((x, i) => x <= i && (i === 0 || x >= v[i - 1])) && new Set(v).size > 2 && new Set(v).size < 20, 'EVOLVE keeps what it has until a pass changes it');
  ok('Masks, stable numbers and EVOLVE');
}

/* ---------- rhythm on its own ---------- */
{
  const base = () => {
    const p = emptyProject();
    p.key = { root: 0, scale: 2 };
    p.phrases[0] = ph({ 0: 'C-4 70 01', 4: 'C-4 70 01', 8: 'C-4 70 01', 12: 'C-4 70 01' });
    p.phrases[1] = ph({ 0: '--- -- 02' });
    p.chains = { 0: chain(0), 1: chain(1) };
    p.song[0] = [0, 1, ...Array(6).fill(null)];
    p.machines = { 2: { ...defaultMachine(2), mode: 1, src: 'EUCLID', hits: 5, cycle: 16, knob: 0, rnd: 100, low: 36 } };
    return migrateProject(p);
  };
  const steps = (p, bars) => { const r = play(p, bars), out = Array.from({ length: bars }, () => []), ns = []; for (const x of r.log.filter((y) => y.tr === 1 && y.n)) { const s = Math.round((x.t - .08) / (15 / p.bpm)); out[s >> 4].push(s & 15); ns.push(x.n); } return [out, ns]; };
  const [a, na] = steps(base(), 8);
  a.forEach((bar) => assert.deepEqual(bar, [0, 3, 6, 9, 12]));
  assert.ok(new Set(na).size > 3, 'the notes do change');
  const q = base(); q.machines[2].rot = 2;
  const [b, nb] = steps(q, 8);
  b.forEach((bar) => assert.deepEqual(bar, [2, 5, 8, 11, 14]));
  assert.deepEqual(na, nb, 'ROTATE leaves the melody alone');
  const c = base(); Object.assign(c.machines[2], { cycle: 15, hits: 4 });
  const [d] = steps(c, 16);
  const flat = d.flatMap((bar, i) => bar.map((s) => i * 16 + s));
  assert.notDeepEqual(d[0], d[1]);
  assert.deepEqual(d[15], d[0], 'after 240 steps a cycle of 15 meets the phrase of 16 again');
  assert.ok(flat.every((s) => (s - flat[0]) % 15 === flat.filter((x) => x < 15).find((x) => x % 15 === s % 15) - flat[0]));
  // CUSTOM: accent, length, chance, time, and a rest that is kept free
  const u = base();
  Object.assign(u.machines[2], { src: 'CUSTOM', cycle: 8, cells: Array.from({ length: 8 }, emptyCell) });
  Object.assign(u.machines[2].cells[0], { on: 1, acc: 1, len: 2 });
  Object.assign(u.machines[2].cells[3], { on: 1, mic: 24 });
  Object.assign(u.machines[2].cells[5], { on: 1, cha: 0 });
  const r = play(migrateProject(u), 2), hits = r.log.filter((x) => x.tr === 1 && x.n);
  assert.equal(hits.length, 8);
  assert.ok(hits[0].v > hits[1].v);
  assert.ok(Math.abs(hits[1].t - (.08 + 3.25 * 15 / u.bpm)) < 1e-9);
  // the same instrument on two tracks runs in step; a copy goes its own way
  const w = base(); w.song[0][2] = 1;
  const z = play(w, 4), on = (tr) => z.log.filter((x) => x.tr === tr && x.n).map((x) => [x.t, x.n]);
  assert.deepEqual(on(1), on(2));
  const n = cloneInstrument(w, 2);
  w.phrases[2] = ph({ 0: `--- -- ${n.toString(16).padStart(2, '0')}` }); w.chains[2] = chain(2); w.song[0][2] = 2;
  w.machines[n].hits = 3;
  const y = play(w, 4), tracks = [1, 2].map((tr) => y.log.filter((x) => x.tr === tr && x.n).length);
  assert.deepEqual(tracks, [20, 12]);
  // written notes and OFF come first
  const h = base(); h.phrases[1] = ph({ 0: '--- -- 02', 3: 'C-3 70 02', 5: 'OFF', 9: '--- -- 02' });
  const wr = play(h, 1).log.filter((x) => x.tr === 1 && x.n).map((x) => [Math.round((x.t - .08) / (15 / h.bpm)), x.n]);
  assert.deepEqual(wr.map((x) => x[0]), [0, 3]);
  assert.equal(wr[1][1], 48);
  ok('EUCLID, ROTATE, CYCLE against 16 steps, CUSTOM, shared and copied machines');
}

/* ---------- older songs ---------- */
{
  const voicesOf = (p, bars) => play(p, bars).log;
  for (const d of DEMOS) {
    const p = migrateProject(d.make());
    assert.equal(JSON.stringify(migrateProject(copy(p))), JSON.stringify(p), `${d.name}: migrating again changes nothing`);
    assert.equal(p.band, undefined);
  }
  const make = (tm, f = () => {}) => {
    const p = emptyProject();
    p.key = { root: 9, scale: 2 };
    p.instruments[3] = synthPreset('PLUCK');
    p.phrases[0] = ph({ 0: 'C-4 70 02', 3: 'E-4 60 02', 6: 'G-4 60 02 CHA80', 11: 'C-4 50 02 RND33' });
    p.phrases[1] = ph({ 0: 'A-3 70 03 CHA60', 8: 'A-3 60 03' });
    p.chains = { 0: chain(0), 1: chain(1) };
    p.song[0] = [0, 1, ...Array(6).fill(null)];
    p.turing = Array.from({ length: 8 }, (_, i) => defaultTuring(i));
    Object.assign(p.turing[0], { mode: 1, knob: 40, rnd: 60, recv: 2 }, tm);
    f(p);
    return p;
  };
  // the old path, by hand: the machine stays with the track
  const old = (p) => { const x = migrateProject(copy(p)); if (x.machines) { for (const [id, m] of Object.entries(x.machines)) { const { src, hits, cycle, rot, count, harm, old: o, ...t } = m; x.turing[0] = { ...t, recv: Number(id) }; } delete x.machines; } return x; };
  const p = make({}), moved = migrateProject(copy(p));
  assert.ok(moved.machines?.[2]?.old && !moved.turing[0].mode, 'a machine beyond doubt goes to its instrument');
  assert.deepEqual(voicesOf(moved, 12), voicesOf(old(p), 12), 'and plays the same notes, with the same chances around it');
  for (const [why, tm, f] of [
    ['FREE', { mode: 2 }, undefined], ['two sounds in the phrase', {}, (q) => { q.phrases[0][8] = { ...q.phrases[1][0], n: 57, i: 3 }; }],
    ['the instrument on another track', {}, (q) => { q.phrases[1][4] = { ...q.phrases[0][0] }; }], ['two machines for it', {}, (q) => { Object.assign(q.turing[1], { mode: 1, recv: 2 }); }],
  ]) {
    const q = make(tm, f), m = migrateProject(copy(q));
    assert.ok(m.turing[0].mode && !m.machines, `${why}: stays with the track`);
    assert.ok(bindable(m, 0).why);
    assert.equal(bindMachine(m, 0), null);
  }
  ok('Older songs keep their notes, their chances and, where in doubt, their machines');
}

/* ---------- bars 1-4: kick and bass ---------- */
{
  const at = (kick, amt, seed = 11) => { const p = song((q) => { q.band.seed = seed; q.phrases[0] = ph({ 0: 'C-4 74 01', [kick]: 'C-4 5C 01', 10: 'C-4 68 01' }); q.band.links.find((l) => l.a === drums && l.b === bass).amt = amt; }); return play(p, 4); };
  let followed = 0, tried = 0;
  for (let seed = 1; seed <= 12; seed++) for (const [from, to] of [[7, 6], [7, 5], [6, 3]]) {
    const a = onsets(at(from, 90, seed), bass, 0, 3), b = onsets(at(to, 90, seed), bass, 0, 3);
    for (let bar = 0; bar < 3; bar++) { tried++; if (a.includes(bar * 16 + from) && b.includes(bar * 16 + to) && !b.includes(bar * 16 + from)) followed++; }
    assert.deepEqual(notes(at(from, 0, seed), bass, 0, 4), notes(at(to, 0, seed), bass, 0, 4), 'at 0 the bass does not care where the kick is');
  }
  assert.ok(followed / tried > .85, `the bass goes along with the moved kick (${followed} of ${tried})`);
  // a machine part and a hand part lead alike: an instrument without any player is heard as well
  const p = song((q) => { delete q.band.players[drums]; });
  assert.ok(onsets(play(p, 2), bass, 0, 2).includes(7));
  ok(`Kick and bass (${followed} of ${tried} moved kicks taken along), strength 0 changes nothing`);
}

/* ---------- bars 5-8: melody and room ---------- */
{
  let less = 0, shorter = 0, answers = 0, like = 0, changed = 0;
  const seeds = [1, 2, 3, 5, 8, 11, 13, 21];
  for (const seed of seeds) {
    const f = (q) => { q.band.seed = seed; };
    const A = play(song(f, false), 8), B = play(song(f), 8);
    const count = (r) => onsets(r, keys, 4, 5).length + onsets(r, keys, 6, 7).length;
    const len = (r) => { const l = r.heard.filter((x) => x.inst === keys && x.at >= 64 && x.at < 128).map((x) => x.st.len); return l.reduce((a, b) => a + b, 0) / Math.max(1, l.length); };
    if (count(B) < count(A)) less++;
    if (len(B) <= len(A)) shorter++;
    // the horn answers inside the gap of bar 6 with the rhythm of the call
    const reply = onsets(B, horn, 5, 7).filter((s) => s >= 8), call = [0, 3, 4, 6];
    if (reply.length >= 2) { answers++; const rel = reply.slice(0, 4).map((s) => s - reply[0]); if (alike(rel, call.slice(0, rel.length)) >= .75) like++; }
    assert.equal(onsets(B, horn, 4, 6).filter((s) => s < 16 + 7).length, 0, 'nobody answers before the call is over');
    // another call, another answer
    const other = play(song((q) => { f(q); q.phrases[0x31] = ph({ 0: 'D-5 68 04', 2: 'A-4 70 04', 5: 'D-5 64 04', 8: 'OFF' }); }), 8);
    if (JSON.stringify(onsets(other, horn, 5, 7)) !== JSON.stringify(onsets(B, horn, 5, 7))) changed++;
  }
  assert.equal(less, seeds.length, 'a full melody leaves less room for the keys');
  assert.ok(answers >= seeds.length - 1 && like >= seeds.length - 1, `answers ${answers}, alike ${like}`);
  assert.ok(changed >= seeds.length - 1);
  // a call that is played live is answered as well, from the next beat on
  const live = play(song((q) => { q.phrases[0x31] = emptyPhrase(); q.phrases[0x30] = emptyPhrase(); }), 8, { lookahead: .05, step: .02,
    before(pl, _, e) { for (const [s, n] of [[64, 62], [67, 65], [68, 64], [70, 60]]) { const t = .08 + s * 15 / pl.p.bpm; if (e.now >= t && !(pl.done ??= new Set()).has(s)) { pl.done.add(s); pl.band.liveEnd(pl.band.live(pl, melody, n, .8, t), t + .1); } } } });
  const back = onsets(live, horn, 4, 6);
  assert.ok(back.length >= 2 && back[0] >= 8, `a live call is answered (${back})`);
  assert.ok(alike(back.slice(0, 4).map((x) => x - back[0]), [0, 3, 4, 6].slice(0, back.length)) >= .75);
  // an OFF in the horn's own phrase is a rest nobody fills
  const off = play(song((q) => { q.phrases[0x40] = ph({ 0: 'OFF' }); }), 8);
  assert.equal(notes(off, horn).filter((x) => x[1] !== NOTE_OFF).length, 0);
  ok(`Melody and room: keys give way ${less}/${seeds.length}, answers alike ${like}/${seeds.length}, live call, protected rest`);
}

/* ---------- bars 9-12: harmony and each other ---------- */
{
  const B = play(song(), 12);
  const chords = [[2, 'MIN7'], [7, 'DOM7'], [0, 'MAJ7'], [0, 'MAJ7']];
  chords.forEach(([r, n], i) => {
    const c = chordOn(r, n, { root: 0, scale: 1 }), first = B.heard.find((x) => x.inst === bass && x.at >= (8 + i) * 16);
    assert.ok(c.tones.includes(mod12(first.n)), `bar ${9 + i}: the bass lands on the chord (${first.n})`);
    for (const x of B.heard.filter((y) => y.inst === keys && y.at >= (8 + i) * 16 && y.at < (9 + i) * 16 - 1)) for (const m of [x.n, ...(x.st.notes ?? []).map((y) => y.n)]) assert.ok(c.tones.includes(mod12(m)) || c.scale.includes(mod12(m)), 'keys stay with the chord');
  });
  // voice leading: the hand moves little from chord to chord
  const hands = B.heard.filter((x) => x.inst === keys).map((x) => [x.n, ...(x.st.notes ?? []).map((y) => y.n)]);
  const moves = hands.slice(1).map((h, i) => h.reduce((s, n) => s + Math.min(...hands[i].map((m) => Math.abs(m - n))), 0) / h.length);
  assert.ok(moves.reduce((a, b) => a + b, 0) / moves.length < 2.5);
  assert.ok(hands.every((h) => h[0] >= 48), 'the low root is left to the bass');
  // an excluded player does not notice another key
  const key = (r) => (q) => { q.band.players[keys].harm = 'OWN KEY'; q.band.links = []; for (const c of Object.values(q.band.chords)) for (const x of c.list) x.r = (x.r + r) % 12; };
  assert.deepEqual(notes(play(song(key(0)), 12), keys), notes(play(song(key(3)), 12), keys));
  // only the end of a bass bar changes: the drummer's next bar does, and nothing before it
  const end = (text, amt = 80) => song((q) => {
    q.phrases[0x11] = ph({ 0: 'G-2 70 02', 6: 'D-2 60 02', ...text });
    q.phrases[0x12] = ph({ 0: 'C-2 70 02', 8: 'G-2 60 02' });
    q.chains[0x13] = chain(0x10, 0x11, 0x12, 0x12); q.song[2][1] = 0x13;
    q.band.players[bass].auto = 0; q.band.links.find((l) => l.a === bass && l.b === drums).amt = amt;
  });
  let heardIt = 0;
  for (const seed of [1, 4, 11, 17, 23]) {
    const x = end({ 12: 'D-2 70 02', 14: 'F-2 70 02' }), y = end({ 11: 'D-2 70 02', 13: 'E-2 70 02', 14: 'F-2 70 02' });
    x.band.seed = y.band.seed = seed;
    const a = play(x, 12), b = play(y, 12);
    assert.deepEqual(notes(a, drums, 0, 10), notes(b, drums, 0, 10));
    if (JSON.stringify(notes(a, drums, 10, 12)) !== JSON.stringify(notes(b, drums, 10, 12))) heardIt++;
  }
  assert.ok(heardIt >= 4, `the drummer hears how the bass ended (${heardIt} of 5)`);
  const s = [end({ 12: 'D-2 70 02' }, 0), end({ 13: 'D-2 70 02' }, 0)].map((q) => { q.band.links = q.band.links.filter((l) => l.b !== drums); return notes(play(q, 12), drums); });
  assert.deepEqual(s[0], s[1], 'without a connection the drummer plays the same');
  ok(`Harmony, voice leading, own key, bass ending answered by the drums (${heardIt} of 5)`);
}

/* ---------- bars 13-16: form ---------- */
{
  const p = song(), B = play(p, 16);
  const quiet = (inst) => onsets(B, inst, 13, 14).filter((s) => s >= 8);
  for (const i of [bass, keys, horn]) assert.deepEqual(quiet(i), [], 'the break is a break');
  assert.ok(onsets(B, drums, 13, 14).filter((s) => s >= 8).length >= 2, 'one leads out of it');
  for (const i of [drums, bass]) assert.ok(onsets(B, i, 14, 15).includes(0), 'everybody comes in together');
  assert.ok(onsets(B, horn, 14, 16).length >= 2, 'the call is back and is answered again');
  assert.equal(p.band.cond.on, 0);
  // with a conductor: it moves at sections only, and what FORM says still comes first
  const led = (change, seed = 11) => { const q = song((x) => { Object.assign(x.band.cond, { on: 1, change }); x.band.seed = seed; }); return notes(play(q, 16), keys); };
  assert.deepEqual(led(80), led(80));
  assert.notDeepEqual(led(80), led(0));
  ok('Break, one fill, joint entry, motif back, conductor');
}

/* ---------- who may change what ---------- */
{
  // AUTONOMY 0: note for note the song without a band, its chances included
  const p = song((q) => { for (const x of Object.values(q.band.players)) x.auto = 0; q.phrases[0][3] = { ...q.phrases[0][0], fx: [{ c: 'CHA', a: 0x80 }, null, null] }; });
  const none = song((q) => { q.phrases[0][3] = { ...q.phrases[0][0], fx: [{ c: 'CHA', a: 0x80 }, null, null] }; delete q.band; });
  assert.deepEqual(play(p, 16).log, play(none, 16).log);
  // up to 33 only touch and time: every written note is there and nothing else
  const t = play(song((q) => { q.band.players[melody].auto = 30; }), 8), w = play(song(), 8);
  assert.deepEqual(t.heard.filter((x) => x.inst === melody).map((x) => [x.at, x.n]), w.heard.filter((x) => x.inst === melody).map((x) => [x.at, x.n]));
  assert.ok(t.heard.some((x) => x.inst === melody && (x.st.micro || 0) !== 0));
  // free: written notes are all still played (WRITTEN: STAYS), more notes come between them
  const f = play(song((q) => { q.band.players[melody].auto = 95; }), 8);
  const kept = new Set(f.heard.filter((x) => x.inst === melody).map((x) => x.at + ':' + x.n));
  for (const x of w.heard.filter((y) => y.inst === melody)) assert.ok(kept.has(x.at + ':' + x.n));
  // the phrases themselves are never touched
  const q = song(), was = JSON.stringify(q.phrases);
  play(q, 16);
  assert.equal(JSON.stringify(q.phrases), was);
  // the kick that is written stays the only kick; other hands may join it
  assert.deepEqual(onsets(play(song(), 3), drums, 0, 3, K), [0, 7, 10, 16, 23, 26, 32, 39, 42]);
  // an empty phrase is silent until somebody has the track, a phrase of somebody else's stays theirs
  const e = song((x) => { x.band.home[2] = null; });
  assert.equal(play(e, 4).heard.filter((x) => x.inst === keys).length, 0);
  const o = song((x) => { x.phrases[0x20] = ph({ 0: 'C-4 50 05' }); });
  assert.equal(play(o, 4).heard.filter((x) => x.inst === keys).length, 0);
  // two sounds in one phrase: each player only where its own is in effect
  const two = song((x) => { x.phrases[0x20] = ph({ 0: '--- -- 03', 8: '--- -- 05' }); });
  for (const x of play(two, 4).heard.filter((y) => y.tr === 2)) assert.equal(x.inst, (x.at & 15) < 8 ? keys : horn);
  ok('AUTONOMY in stages, written notes first, empty phrases, two sounds in a phrase');
}

/* ---------- independence ---------- */
{
  const p = song(), base = play(p, 16);
  // tracks change places, their musicians with them
  const swap = [3, 0, 4, 1, 2, 5, 6, 7], q = song((x) => {
    x.song = x.song.map((row) => swap.map((t) => row[t])); x.tracks = swap.map((t) => x.tracks[t]); x.band.home = swap.map((t) => x.band.home[t]);
  }), moved = play(q, 16);
  for (const i of Object.values(PARTS)) assert.deepEqual(notes(moved, i), notes(base, i), `instrument ${i} plays the same on another track`);
  // a new player nobody is connected to
  const n = play(song((x) => { x.instruments[9] = fmPreset('GLASS'); x.phrases[0x50] = emptyPhrase(); x.chains[0x50] = chain(0x50); x.song.slice(0, 5).forEach((r) => { r[6] = 0x50; }); x.band.home[6] = 9; x.band.players[9] = defaultPlayer('ARP', 9); }), 16);
  assert.ok(notes(n, 9).length > 20);
  for (const i of Object.values(PARTS)) assert.deepEqual(notes(n, i), notes(base, i));
  // a player without connections does not notice the switch
  const alone = (listening) => song((x) => { x.band.links = x.band.links.filter((l) => l.b !== bass); }, listening);
  assert.deepEqual(notes(play(alone(true), 16), bass), notes(play(alone(false), 16), bass));
  // looking at it, planning further ahead or in other portions decides nothing
  for (const o of [{ lookahead: .3, step: .013 }, { lookahead: 1.2, step: .4 }]) {
    const r = play(song(), 16, { ...o, before: (pl) => { pl.band.shown(pl.p, 0x20); heardBars(pl.band); } });
    for (const i of Object.values(PARTS)) assert.deepEqual(notes(r, i), notes(base, i));
  }
  // the song's own chances do not move when the band plays
  const chance = (on) => { const x = song((y) => { y.phrases[0x60] = ph({ 0: 'C-5 70 07 CHA80', 4: 'E-5 70 07 CHA80', 8: 'G-5 70 07 RND55', 12: 'C-5 70 07 CHA80' }); y.instruments[7] = fmPreset('PLUCK'); y.chains[0x60] = chain(0x60); y.song[0][7] = 0x60; y.band.on = on; }); return play(x, 4).log.filter((y) => y.tr === 7); };
  assert.deepEqual(chance(1), chance(0));
  // a muted player is not heard by the others, but its stem is: ears stay those of the mix
  const mute = (x) => { x.tracks[3].mute = true; };
  const M = play(song(mute), 8);
  assert.equal(onsets(M, horn, 5, 7).filter((s) => s >= 8 && s < 16).length, 0, 'nobody answers a muted call');
  const ears = song(mute).tracks, stem = play(song(), 8, { ears });
  for (const i of [drums, bass, keys, horn]) assert.deepEqual(notes(stem, i), notes(M, i));
  ok('Swapped tracks, new players, look-ahead, the song\'s own chances, mutes and stems');
}

/* ---------- every pass ---------- */
{
  const loop = (mode, bars, salt = 5, f = () => {}) => { const p = song((q) => { q.band.mode = mode; q.song = q.song.map((r, i) => (i === 1 ? r : Array(8).fill(null))); f(q); }); return play(p, bars, { opts: { mode: 'song', row: 1 }, salt }); };
  const pass = (r, i, n) => JSON.stringify(notes(r, i, n * 4, n * 4 + 4).map(([at, ...x]) => [at - n * 64, ...x]));
  const R = loop('REPEAT', 16), E = loop('EVOLVE', 32), F = loop('FREE JAM', 16), G = loop('FREE JAM', 16, 99);
  for (const i of [drums, bass, keys, horn]) for (let n = 1; n < 4; n++) assert.equal(pass(R, i, n), pass(R, i, 0), 'REPEAT is the same every time round');
  const differ = (r, i, a, b) => { const A = JSON.parse(pass(r, i, a)).map((x) => x[0] + ':' + x[1]), B = JSON.parse(pass(r, i, b)).map((x) => x[0] + ':' + x[1]); const both = A.filter((x) => B.includes(x)).length; return 1 - both / Math.max(1, A.length + B.length - both); };
  const near = [bass, keys].reduce((s, i) => s + [0, 1, 2, 3, 4, 5].reduce((t, n) => t + differ(E, i, n, n + 1), 0) / 6, 0) / 2, far = [bass, keys].reduce((s, i) => s + differ(E, i, 0, 7), 0) / 2;
  const wild = [bass, keys].reduce((s, i) => s + [0, 1, 2].reduce((t, n) => t + differ(F, i, n, n + 1), 0) / 3, 0) / 2;
  assert.ok(near > 0 && near < far && near < wild, `EVOLVE drifts: ${near.toFixed(2)} from pass to pass, ${far.toFixed(2)} after eight, FREE JAM ${wild.toFixed(2)}`);
  assert.notEqual(JSON.stringify(notes(F, bass)), JSON.stringify(notes(G, bass)));
  assert.deepEqual(notes(loop('FREE JAM', 16), bass), notes(F, bass), 'one run can be played again by its number');
  ok(`REPEAT, EVOLVE (${near.toFixed(2)} a pass, ${far.toFixed(2)} after eight), FREE JAM (${wild.toFixed(2)})`);
}

/* ---------- TAKE ---------- */
{
  for (const mode of ['EVOLVE', 'FREE JAM']) {
    const p = song((q) => { q.band.mode = mode; q.song = q.song.map((r, i) => (i === 1 ? r : Array(8).fill(null))); q.phrases[0x30][5] = { n: 74, v: 0x60, i: 4, fx: [{ c: 'CHA', a: 0x80 }, { c: 'RND', a: 0x34 }, null] }; });
    const r = play(p, 17, { opts: { mode: 'song', row: 1 }, salt: 3 });
    const kept = heardBars(r.pl.band);
    assert.deepEqual(kept.map((w) => w.bar), [15, 14], 'the last two whole bars, newest first');
    const w = kept[1], tracks = [0, 1, 2, 3, 4].filter((t) => w.tracks[t]), before = JSON.stringify(p);
    const plan = planTake(p, [w], tracks);
    assert.ok(!plan.error, plan.error);
    assert.equal(JSON.stringify(p), before, 'planning writes nothing');
    const q = copy(p);
    applyTake(q, plan);
    for (const [id, x] of Object.entries(p.phrases)) assert.deepEqual(q.phrases[id], x, 'the old phrases stay');
    for (const id of plan.fixed) for (const st of q.phrases[id]) assert.ok(st.gen === undefined && !st.fx.some((f) => f && ['CHA', 'RND', 'NTH', 'HOP'].includes(f.c)));
    // the bar inside the song again, saved and loaded: the same sounds at the same times
    const again = play(migrateProject(copy(q)), 3, { opts: { mode: 'song', row: 1 } }), sd = 15 / p.bpm;
    const cut = (log, bar, tr) => log.filter((x) => x.tr === tr && !x.off && x.t >= .08 + (bar * 16 - .5) * sd && x.t < .08 + (bar * 16 + 15.5) * sd).map((x) => [x.t - .08 - bar * 16 * sd, x.n ?? x.pad, Math.round(x.v * 1000)]).sort((a, b) => Math.round((a[0] - b[0]) * 1e5) || a[1] - b[1]);
    const same = (a, b, text) => { assert.deepEqual(a.map((x) => x.slice(1)), b.map((x) => x.slice(1)), text); a.forEach((x, i) => assert.ok(Math.abs(x[0] - b[i][0]) < 1e-6, text)); };
    for (const tr of tracks) same(cut(again.log, 2, tr), cut(r.log, 14, tr), `track ${tr + 1} sounds the same`);
    // and as a song of its own, for listening
    const one = play(takeSong(p, [w], tracks), 1);
    for (const tr of tracks) assert.equal(cut(one.log, 0, tr).length, cut(r.log, 14, tr).length);
    // the others go on reacting to a part that was taken
    const alone = copy(p); applyTake(alone, planTake(p, [w], [1]));
    assert.ok(alone.band.players[bass] && notes(play(alone, 4, { opts: { mode: 'song', row: 1 } }), drums).length);
  }
  // two bars of a loop of one bar: a chain with both
  const p = song((q) => { q.band.mode = 'EVOLVE'; q.chains = { 0: chain(0), 1: chain(0x10) }; q.song = q.song.map((_, i) => (i ? Array(8).fill(null) : [0, 1, null, null, null, null, null, null])); });
  const r = play(p, 9), both = [...heardBars(r.pl.band)].reverse(), plan = planTake(p, both, [0, 1]);
  assert.ok(!plan.error && plan.chains.every((c) => c.rows.length === 2));
  // a lock repeats what was played
  const lock = lockOf(both, 1, bass);
  assert.equal(lock.bars.length, 2);
  const l = copy(p); l.band.players[bass].lock = lock;
  const L = play(migrateProject(l), 6), bars = (x, n) => x.heard.filter((y) => y.inst === bass && y.at >> 4 === n).map((y) => [y.at & 15, y.n, y.st.v]);
  assert.deepEqual(bars(L, 0), bars(r, both[0].bar)); assert.deepEqual(bars(L, 3), bars(r, both[1].bar)); assert.deepEqual(bars(L, 5), bars(L, 1));
  // no room: said before anything is written, and a copy without unused phrases has some
  const full = copy(p); for (let i = 0; i < 256; i++) full.phrases[i] ??= emptyPhrase();
  const no = planTake(full, both, [0, 1]);
  assert.ok(no.error && no.copy);
  assert.ok(!planTake(roomyCopy(full), both, [0, 1]).error);
  ok('TAKE: same sounds after saving, old phrases stay, two bars, lock, no room');
}

/* ---------- bands and profiles ---------- */
{
  for (const role of ROLES) assert.ok(factoryProfiles(role).length >= 2 || role === 'PAD', `${role} has profiles`);
  for (const role of ['DRUMS', 'BASS', 'KEYS', 'LEAD']) assert.ok(factoryProfiles(role).length >= 4);
  // the same chords, sounds and tempo: every band still plays its own way
  const prints = {};
  for (const s of STYLES) {
    const p = migrateProject(bandSong(s.id));
    assert.ok(roster(p).length >= 4 && Object.values(p.band.links).length >= 5, s.id);
    assert.equal(JSON.stringify(migrateProject(copy(p))), JSON.stringify(p));
    const r = play(p, 8);
    for (const x of roster(p)) assert.ok(notes(r, x.inst).length, `${s.id}: ${x.role} plays`);
    // drums and bass of this band over the song of another
    const q = song((y) => { y.bpm = 110; y.phrases[0] = emptyPhrase(); y.phrases[1] = emptyPhrase(); const d = s.players.find((x) => x.role === 'DRUMS'), b = s.players.find((x) => x.role === 'BASS'); if (d) y.band.players[drums].prof = d.prof; else { y.band.players[drums].role = 'PERC'; y.band.players[drums].prof = 'clave'; } y.band.players[bass].prof = b.prof; }, false);
    const z = play(q, 4), h = Array(48).fill(0);
    for (const x of z.heard) { if (x.inst === drums) { for (const n of [x.n, ...(x.st.notes ?? []).map((y) => y.n)]) h[(n === 60 ? 0 : n === 62 ? 16 : 32) + (x.at & 15)] += .25; } }
    prints[s.id] = [h, onsets(z, bass).map((x) => x & 15)];
  }
  const ids = Object.keys(prints).filter((id) => !STYLES.find((s) => s.id === id).learned); // a learned band may well sound like its style
  for (const a of ids) for (const b of ids) if (a < b) { const d = prints[a][0].reduce((t, x, i) => t + Math.abs(x - prints[b][0][i]), 0); assert.ok(d > 2.5, `${a} and ${b} drum differently (${d.toFixed(1)})`); }
  // a band set takes the parts that are there and adds the rest, the written phrases stay
  const p = migrateProject(emptyProject());
  p.phrases[0] = ph({ 0: 'C-4 70 01', 8: 'C-4 70 01' }); p.phrases[1] = ph({ 0: 'A-4 70 02', 4: 'C-5 60 02', 6: 'D-5 60 02' });
  p.chains = { 0: chain(0, 0), 1: chain(1, 1) }; p.song[0] = [0, 1, ...Array(6).fill(null)]; p.key = { root: 9, scale: 2 }; p.bpm = 97;
  const was = JSON.stringify([p.phrases[0], p.phrases[1]]), plan = planBand(p, 'FUNK', 0);
  assert.deepEqual(plan.use.map((x) => [x.player.role, x.inst]).sort(), [['DRUMS', 1], ['LEAD', 2]]);
  applyBand(p, plan);
  assert.equal(p.bpm, 97); assert.equal(JSON.stringify([p.phrases[0], p.phrases[1]]), was);
  assert.equal(p.band.chords[0].list[0].r, 9, 'the chords move into the song\'s key');
  const r = play(migrateProject(p), 8); // (they come in one after the other)
  for (const x of roster(p)) assert.ok(x.role === 'WINDS' || notes(r, x.inst).length, `${x.role} plays`);
  // no free track: some stay out, nothing breaks
  const f = migrateProject(emptyProject()); f.chains = { 0: chain(0) }; f.song[0] = Array(8).fill(0);
  assert.ok(planBand(f, 'JAZZ', 0).error || planBand(f, 'JAZZ', 0).left.length);
  // a profile of the user's own changes what is played, and only that
  const own = song((q) => { q.band.links = []; q.band.profiles.u1 = { name: 'MINE', role: 'BASS', base: 'melodic', over: { grid: '9999999999999999' } }; q.band.players[bass].prof = 'u1'; }), std = song((q) => { q.band.links = []; });
  assert.equal(profileOf(own, own.band.players[bass]).name, 'MINE');
  const O = play(migrateProject(own), 4), D = play(std, 4);
  assert.ok(notes(O, bass).length > notes(D, bass).length * 1.8);
  assert.deepEqual(notes(O, keys), notes(D, keys));
  ok(`${STYLES.length} bands, all of them different, set up over a song that is there, own profiles`);
}

/* ---------- long and loaded ---------- */
{
  const p = song((q) => { q.band.mode = 'EVOLVE'; }), r = play(p, 1200);
  assert.ok(r.pl.band.mem.size < 1500 && r.pl.band.windows.length <= 3 && r.pl.band.view.size <= 64 && r.pl.events.length <= 96, 'nothing grows');
  assert.ok(r.pl.band.states.size <= 8);
  // the clock stalled for a while: on it goes in the right bar
  const s = play(song(), 6, { before(pl, i, e) { if (i === 40 && !pl.stalled) { pl.stalled = true; e.now += 40 * 15 / pl.p.bpm; } } });
  assert.ok(s.pl.skipped && s.heard.some((x) => x.at > 85));
  void motifOf; void contour; void maskLine; void chordsAt; void bandOf; void S; void acousticPreset; void kitPreset;
  ok('1200 bars without growing, and a clock that stalls');
}
