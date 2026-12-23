// LANES (state/lanes.js), WANDER (state/wander.js) and how the player plays them: repeatable, bounded, on the pads they name,
// with the conditions they claim, kept by HOLD and by a take.
import assert from 'node:assert/strict';
import { LaneRun, lanesForKit, lanesForLine, sanitizeLanes, sanitizeLane, emptyLane, LANES } from '../js/state/lanes.js';
import { wandered, slow } from '../js/state/wander.js';
import { kitParts, partOfPad } from '../js/ensemble/drums.js';
import { kitPreset, synthPreset, KIT_PRESETS } from '../js/state/presets.js';
import { emptyProject, chain, ph } from '../js/state/demo.js';
import { migrateProject } from '../js/state/migrate.js';
import { defaultMachine } from '../js/state/turing.js';
import { sanitizeStep } from '../js/state/steps.js';
import { Player } from '../js/sequencer/player.js';
import { planTake, applyTake, heardBars } from '../js/ensemble/take.js';

const ok = (n) => console.log('ok', n);
const kit = kitPreset('STUDIO'), parts = kitParts(kit), ctx = { seed: 5, inst: 1, part: (p) => partOfPad(parts, p) };
const machine = (lanes, more = {}) => { const m = { lanes: Array.from({ length: LANES }, (_, i) => ({ ...emptyLane(i), ...(lanes[i] ?? {}) })), form: 0, ...more }; sanitizeLanes(m); return m; };
const line = (run, m, lane, bars, from = 0) => Array.from({ length: bars }, (_, b) => run.bar(m, from + b).map((h) => (h.some((x) => x.lane === lane) ? 'x' : '.')).join('')).join('');
const L = (x) => ({ on: 1, drift: 0, ...x });

{ // the sources
  let m = machine([L({ hits: 5, cycle: 16 }), L({ from: 'DIVIDE', hits: 3, cycle: 8 }), L({ from: 'PLACES', pad: 2, hits: 2 }), L({ from: 'COINS', hits: 4, cycle: 7 })]);
  const r = new LaneRun(ctx);
  assert.equal(line(r, m, 0, 1), 'x..x..x..x..x...');
  assert.equal(line(new LaneRun(ctx), m, 1, 1), 'x..x..x.x..x..x.');
  assert.equal(line(new LaneRun(ctx), m, 2, 1), '....x.......x...'); // a snare is hit on 2 and 4
  const coins = line(new LaneRun(ctx), m, 3, 7); // 7 steps against 16: the same again after 112
  assert.equal(coins, coins.slice(0, 7).repeat(16)); assert.ok(coins.includes('x'));
  m = machine([L({ hits: 1 }), L({ from: 'LANE', with: 0, shift: 3, hits: 3 })]);
  assert.equal(line(new LaneRun(ctx), m, 1, 1), '...x..x..x......');
  m = machine([L({ hits: 4, shift: 2 })]); assert.equal(line(new LaneRun(ctx), m, 0, 1), '..x...x...x...x.');
  ok('sources, cycles of their own, SHIFT, echoes');
}
{ // conditions
  const two = (logic) => machine([L({ hits: 4 }), L({ hits: 8, logic, with: 0 })]), get = (logic) => line(new LaneRun(ctx), two(logic), 1, 1);
  assert.equal(get('ALWAYS'), 'x.x.x.x.x.x.x.x.'); assert.equal(get('AND'), 'x...x...x...x...'); assert.equal(get('NOT'), '..x...x...x...x.');
  assert.equal(line(new LaneRun(ctx), machine([L({ hits: 4 }), L({ hits: 1, logic: 'OR', with: 0 })]), 1, 1), 'x...x...x...x...');
  assert.equal(line(new LaneRun(ctx), machine([L({ hits: 4 }), L({ hits: 2, logic: 'XOR', with: 0 })]), 1, 1), '....x.......x...');
  ok('AND NOT OR XOR');
}
{ // it develops, comes back, and is the same every time
  const m = machine([L({ from: 'PLACES', pad: 0, hits: 5, drift: 40 })]), a = line(new LaneRun(ctx), m, 0, 64), b = line(new LaneRun(ctx), m, 0, 64);
  assert.equal(a, b);
  const bars = a.match(/.{16}/g), first = bars[0], same = (x, y) => [...x].filter((c, i) => c === y[i]).length;
  assert.ok(new Set(bars).size > 20, `${new Set(bars).size} different bars`);
  assert.ok(bars.every((x) => { const n = [...x].filter((c) => c === 'x').length; return n >= 2 && n <= 8; }), 'the density stays near HITS');
  assert.ok(bars.reduce((s, x) => s + same(x, first), 0) / 64 > 10, 'it stays related to where it came from');
  assert.equal(new Set(line(new LaneRun(ctx), machine([L({ from: 'PLACES', hits: 5 })]), 0, 16).match(/.{16}/g)).size, 1); // DRIFT 0: a loop
  // jumping ahead ends where playing through ends; a jump back starts over
  const run = new LaneRun(ctx); run.bar(m, 0); for (let i = 1; i <= 40; i++) run.bar(m, i);
  const jump = new LaneRun(ctx); assert.deepEqual(jump.bar(m, 40), run.bar(m, 40)); assert.deepEqual(run.bar(m, 3), new LaneRun(ctx).bar(m, 3));
  // a knob turned inside a bar changes this bar, and only from the state before it
  const turned = JSON.parse(JSON.stringify(m)); turned.lanes[0].cha = 50; const live = new LaneRun(ctx); live.bar(m, 7); const x = live.bar(turned, 7); assert.deepEqual(live.bar(turned, 7), x); assert.deepEqual(live.bar(m, 7), new LaneRun(ctx).bar(m, 7));
  // other dice, another pattern
  assert.notEqual(line(new LaneRun(ctx), { ...machine([L({ from: 'COINS', hits: 6 })]), dice: 1 }, 0, 1), line(new LaneRun(ctx), machine([L({ from: 'COINS', hits: 6 })]), 0, 1));
  ok(`DRIFT: ${new Set(bars).size} different bars of 64, still the same rhythm`);
}
{ // HOLD
  const m = machine([L({ from: 'COINS', hits: 6, drift: 80, cha: 60, burst: 30 }), L({ from: 'LANE', with: 0, shift: 2 })], { form: 60 }), run = new LaneRun(ctx);
  for (let b = 0; b < 9; b++) run.bar(m, b);
  const held = { ...m, held: run.hold(m) }; sanitizeLanes(held);
  assert.ok(held.held[0].length === 16 && held.held[1] === null);
  const fresh = new LaneRun(ctx), bars = Array.from({ length: 6 }, (_, b) => JSON.stringify(fresh.bar(held, b).map((h) => h.filter((x) => x.lane === 0).map((x) => [x.v, x.rep ?? 1]))));
  assert.equal(new Set(bars).size, 1);
  ok('HOLD keeps places, chances, loudness and bursts');
}
{ // FORM breathes
  const m = machine([L({}), L({ from: 'EUCLID', pad: 5, hits: 12 })], { form: 100, span: 8 }), n = line(new LaneRun(ctx), m, 1, 64).match(/.{16}/g).map((x) => [...x].filter((c) => c === 'x').length);
  assert.ok(Math.min(...n) <= 4 && Math.max(...n) >= 12, `${Math.min(...n)} to ${Math.max(...n)}`);
  ok(`FORM: ${Math.min(...n)} to ${Math.max(...n)} hits a bar`);
}
{ // broken data
  const m = { lanes: [{ from: 'X', hits: 99, cycle: 0, with: 0, cha: 'a' }, null, 7], form: NaN, span: 3, held: [1] }; sanitizeLanes(m);
  assert.equal(m.lanes.length, 8); assert.ok(m.lanes.every((l, i) => l.with !== i && l.hits <= l.cycle && l.cycle >= 1 && Number.isFinite(l.cha))); assert.equal(m.held, undefined); assert.equal(m.span, 8);
  assert.deepEqual(sanitizeLane(sanitizeLane({ hits: 3 })), sanitizeLane({ hits: 3 }));
  for (const f of KIT_PRESETS) { const k = f(), l = lanesForKit(kitParts(k)); assert.ok(l.filter((x) => x.on).length >= 3 && l.every((x) => k.pads[x.pad]), k.name); }
  assert.equal(lanesForLine().filter((l) => l.on).length, 2);
  ok('broken lanes, a first patch for every kit');
}
{ // WANDER
  const pad = kit.pads[0], at = (n, w = 255) => wandered({ ...pad, p: { ...pad.p, wander: w } }, null, { seed: 3, inst: 1, i: 0, at: n });
  assert.equal(wandered({ ...pad, p: { ...pad.p, wander: 0 } }, null), null);
  assert.deepEqual(at(17), at(17)); assert.notDeepEqual(at(17), at(18));
  let far = 0, near = 0; for (let i = 0; i < 400; i++) { far = Math.max(far, Math.abs(at(i).spot - pad.p.spot)); near = Math.max(near, Math.abs(at(i, 26).spot - pad.p.spot)); for (const v of Object.values(at(i))) assert.ok(Number.isInteger(v) && v >= 0 && v <= 255); }
  assert.ok(far > 60 && near > 1 && near < 14, `${near} ${far}`);
  assert.equal(at(5).level, undefined); // loudness is not its business
  assert.equal(wandered(pad, { spot: 200 }, { at: 1, i: 0 }).spot > 180, true); // on top of a curve
  assert.ok(Math.abs(slow(3.0, 8, 1) - slow(3.001, 8, 1)) < 0.01);
  ok(`WANDER: up to ${near} at 10%, ${far} at 100%`);
}

/* ---------- played ---------- */
const hits = [];
function stage(p) {
  hits.length = 0;
  const voice = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'then' ? undefined : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const e = { now: 0, ctx: { currentTime: 0 }, samples: {}, unlock() {}, resyncFx() {}, retime() {}, stepDur: () => 0.125, voice: () => voice, voices: new Map(), hit() {}, motionValue() {}, fxCommand() {}, stopSequenced() {}, click() {},
    drum: (tr, inst, pad, time, vel, locks, at) => hits.push({ tr, inst, pad, time, vel, at }) };
  const pl = new Player(p, new Proxy(e, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }));
  pl.startClock = () => {};
  pl.clock = e;
  return pl;
}
const song = (mach, phrases) => {
  const p = emptyProject(); p.instruments[1] = kitPreset('STUDIO'); p.seed = 9;
  phrases.forEach((x, i) => { p.phrases[i] = ph(x); p.chains[i] = chain(i); p.song[0][i] = i; });
  p.machines = { 1: { ...defaultMachine(1), mode: 1, src: 'LANES', ...mach } };
  return migrateProject(p);
};
const run = (p, steps = 32) => { const pl = stage(p); play(pl, steps); return pl; };
function play(pl, steps) { assert.ok(pl.start({ mode: 'song', row: 0 })); while (pl.stepIndex < steps) { pl.clock.now = pl.next; pl.schedule(); } for (let i = hits.length - 1; i >= 0; i--) if (hits[i].at >= steps) hits.splice(i, 1); }
{ // beside what is written, on every pad once, bursts inside the step, one track plays them
  const p = song(machine([L({ hits: 4 }), L({ pad: 5, hits: 8 }), L({ pad: 6, hits: 1, burst: 100 })]), [{ 0: 'C-4 70 01', 2: 'D-4 60 01' }, { 0: 'C#5 50 01' }]);
  run(p, 16);
  const of = (pad) => hits.filter((h) => h.pad === pad).map((h) => Math.floor(h.at));
  assert.deepEqual(of(0), [0, 4, 8, 12]); assert.deepEqual(of(5), [0, 2, 4, 6, 8, 10, 12, 14]); assert.deepEqual(of(2), [2]); assert.deepEqual(of(13), [0]);
  assert.ok(hits.find((h) => h.pad === 0 && h.at === 0).vel === 0x70 / 127, 'the written hit stays as it is');
  const b = hits.filter((h) => h.pad === 6); assert.ok(b.length >= 2 && b.length <= 4 && b.every((h) => h.at < 1) && b[1].time > b[0].time && b[1].at > b[0].at);
  assert.equal(new Set(hits.map((h) => h.tr + ':' + h.pad)).size, hits.length ? new Set(hits.map((h) => h.pad)).size : 0, 'no pad on two tracks');
  ok('with written hits, bursts, one track');
}
{ // the same song plays the same
  const m = lanesForKit(kitParts(kitPreset('STUDIO'))), p = song({ lanes: m, form: 40, span: 4 }, [{ 0: 'C-4 70 01' }]);
  run(p, 128); const a = JSON.stringify(hits); run(p, 128); assert.equal(JSON.stringify(hits), a);
  assert.ok(hits.length > 128);
  // a take writes what was heard, bursts too
  p.machines[1].lanes[1].burst = 100;
  const pl = run(p, 65), plan = planTake(p, heardBars(pl.band).slice(0, 1), [0], { row: 0 });
  assert.ok(!plan.error, plan.error);
  const bar = hits.filter((h) => h.at >= 48 && h.at < 64).map((h) => `${h.pad}:${(h.time - 6).toFixed(4)}:${h.vel.toFixed(3)}`).sort();
  applyTake(p, plan);
  assert.ok(plan.phrases[0].ph.some((st) => st.rep || st.notes?.some((x) => x.rep)));
  const again = song({ lanes: m }, []); delete again.machines; Object.assign(again, { phrases: { [plan.phrases[0].id]: plan.phrases[0].ph }, chains: { 0: chain(plan.phrases[0].id) } }); again.song[0][0] = 0; migrateProject(again);
  run(again, 16);
  const back = hits.map((h) => `${h.pad}:${h.time.toFixed(4)}:${h.vel.toFixed(3)}`).sort();
  assert.deepEqual(back, bar);
  ok(`repeatable, TAKE plays the same ${bar.length} hits`);
}
{ // a burst in a song's data
  const st = { n: 60, i: 1, v: 100, rep: 9, up: 5, notes: [{ n: 62, v: 90, rep: 3, up: 1 }, { n: 63, v: 90, rep: 1, up: 1 }], fx: [null, null, null] };
  sanitizeStep(st); assert.equal(st.rep, undefined); assert.equal(st.up, undefined); assert.deepEqual(st.notes, [{ n: 62, v: 90, len: 16, rep: 3, up: 1 }, { n: 63, v: 90, len: 16 }]);
  ok('bursts are checked');
}
{ // a melody: the line of the Turing machine, the chord tones
  const p = song({}, [{ 0: '--- -- 02' }]); p.instruments[2] = synthPreset('INIT');
  p.machines = { 2: { ...defaultMachine(2), mode: 1, src: 'LANES', ...machine([L({ hits: 4, pad: 0 }), L({ hits: 2, pad: 1, shift: 2 })]) } };
  p.phrases[0][0] = { ...p.phrases[0][0], i: 2, n: null };
  const seen = []; const pl = stage(migrateProject(p)); pl.onTuring = (x) => seen.push(x); play(pl, 16);
  assert.deepEqual(seen.slice(0, 6).map((x) => x.step), [0, 2, 4, 8, 10, 12]); assert.ok(seen.every((x) => x.len >= 1 && x.inst === 2));
  assert.equal(seen[1].n % 12, p.key.root); assert.equal(seen[4].n, seen[1].n);
  ok('melody lanes');
}
