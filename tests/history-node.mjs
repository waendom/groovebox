// JAM HISTORY without sound: node tests/history-node.mjs
// The real Player, tape, watcher and musicians on a clock of their own; hands are changes of the song between two drawings.
import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { migrateProject } from '../js/state/migrate.js';
import { bandSong } from '../js/ensemble/setup.js';
import { emptyProject, emptyPhrase, emptyChain, ph } from '../js/state/demo.js';
import { DEMOS } from '../js/state/demos.js';
import { defaultJam } from '../js/ensemble/jam.js';
import { editMorph, between } from '../js/state/morph.js';
import { NOTE_OFF } from '../js/state/notes.js';
import { chOf } from '../js/state/fxdefs.js';
import { Recorder } from '../js/tape/recorder.js';
import { cut, songOf, planPhrase, planChain, planHere, applyPlan, stateAt, movedKnobs, usesOf } from '../js/tape/moment.js';
import { valueAt } from '../js/sequencer/locks.js';
import { lineOf } from '../js/tape/line.js';
import { pack, unpack } from '../js/tape/store.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

/** An app without a screen: { p, pl, rec, run(bars, hands(t, at)) }. hands is called for every drawing (60 a second). */
function app(p, { track = 0, settings = null } = {}) {
  const heard = [];
  const e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, motionValue() {}, updateTracks() {}, now: 0, stepDur: () => 15 / p.bpm,
    get heard() { return this.now; },
    fxCommand(tr, c, a) { if (c === 'FXO') { p.fx[chOf(tr)].slots[a >> 4].on = !!(a & 15); rec.forget(); } heard.push({ at: at(), tr, fx: c + a }); },
    voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }), drum() {},
  };
  const pl = new Player(p, e, { clock: false });
  pl.startClock = () => {}; pl.lookahead = .1;
  const at = () => pl.stepIndex;
  const ui = { track, down: false };
  const rec = new Recorder({ player: pl, engine: e, project: () => p, song: () => p.name, track: () => ui.track, dragging: () => ui.down, say() {}, redraw() {}, keep: false, later: (f) => f() });
  pl.onTempo = () => rec.tempoSet();
  if (settings) { Object.assign(rec.settings, settings); rec.apply(); }
  const autos = [];
  const step = pl.playStep.bind(pl);
  pl.playStep = (t, sd, odd) => { step(t, sd, odd); const ev = pl.events.at(-1); autos.push(ev); };
  const tell = pl.tape.step.bind(pl.tape);
  pl.tape.step = (q, tr, x) => { tell(q, tr, x); if (x.fired && !x.fired.skip && x.fired.n !== undefined) heard.push({ at: at(), tr, inst: p.instruments[x.inst]?.name, n: x.fired.n, v: Math.round((x.fired.vel ?? 0) * 127), get len() { return x.st.len ?? 0; }, micro: x.st.micro ?? 0, more: (x.st.notes ?? []).map((y) => y.n + x.transpose).join(), loud: x.loud }); };
  let wall = 1000;
  return { p, pl, e, rec, ui, heard, autos,
    get wall() { return wall; },
    run(bars, hands = null) {
      const end = e.now + bars * 16 * e.stepDur() + (e.now ? 0 : .08);
      while (e.now < end - 1e-9) { const dt = 1 / 60; e.now += dt; wall += dt * 1000; pl.schedule(); if (hands?.(e.now, rec.tape.place(pl, e.now, null)) !== false) rec.changed(); rec.frame(wall); }
      return this;
    } };
}
/** A song with one phrase of eighths on track 1 and an effect. */
function plain() {
  const p = migrateProject(emptyProject());
  p.name = 'PLAIN'; p.bpm = 120;
  p.phrases = { 0: ph({ 0: 'C-4 60 02', 4: 'D-4 60 02', 8: 'E-4 60 02', 12: 'G-4 60 02' }), 1: ph({ 0: 'C-3 60 02' }) };
  const c = emptyChain(); c[0] = { p: 0, t: 0 }; c[1] = { p: 1, t: 0 };
  p.chains = { 0: c };
  p.song[0][0] = 0; p.song[1][0] = 0; p.song[0][1] = 0;
  return p;
}
const cutoff = (x) => (x.modules?.find((m) => m.type === 'filter')?.p ?? x.p);
/** What the curves of a phrase or song make of a knob, step by step, from the player's own events. */
const auto = (a, tr, id, from = 0) => a.autos.filter((e) => e.index >= from).map((e) => e.auto[tr]?.get(id));

/* ---------- 1: a macro turned while a phrase loops, taken afterwards ---------- */
{
  const p = plain(), a = app(p);
  const m = editMorph(p, 0, 0), knob = cutoff(p.instruments[2]);
  knob.cutoff = 40;
  m.t = [{ key: 'cutoff', i: 2, a: 40, b: 240 }];
  assert.ok(a.pl.start({ mode: 'phrase', track: 0, phraseId: 0 }));
  a.run(1);
  const before = JSON.stringify(p.phrases);
  // three passes, each with a course of its own
  const ways = [(x) => 100 + 100 * Math.sin(x * 6), (x) => 250 * x, (x) => 250 * (1 - x)];
  const t0 = a.e.now, bar = 16 * a.e.stepDur(), said = [];
  a.run(3, (t, at) => {
    const pass = Math.floor(at / 16), v = Math.round(ways[Math.min(2, Math.max(0, pass - 1))]((at / 16) % 1));
    a.ui.down = true;
    m.v = v; knob.cutoff = Math.round(between(m.t[0], v));
    said.push([at, v]);
  });
  a.ui.down = false;
  a.run(.5);
  assert.equal(JSON.stringify(p.phrases), before, 'playing changes no phrase');
  const { tape } = a.rec, moves = tape.moves;
  assert.ok(moves.every((x) => x.src === (x.key === 'mac.0' ? 'HAND' : 'MACRO')), 'the knob went along with the macro');
  assert.equal(moves.filter((x) => x.key === 'mac.0').length, 1, 'one touch over three passes is one move');
  // the pass before the last
  const pass = cut(tape, 2, 2), plan = planPhrase(p, pass, 0);
  assert.ok(!plan.error, plan.error);
  a.pl.stop();
  const { pid } = applyPlan(p, plan);
  assert.equal(JSON.stringify(Object.fromEntries([0, 1].map((k) => [k, p.phrases[k]]))), before, 'the phrase it came from is as it was');
  assert.deepEqual(p.phrases[pid].map((s) => s.n), p.phrases[0].map((s) => s.n));
  assert.ok(!p.phrases[pid].some((s) => s.locks?.some((x) => x.key === 'cutoff')), 'only the macro has a curve, not its knob as well');
  // played again it is the same course
  const b = app(migrateProject(copy(p)));
  assert.ok(b.pl.start({ mode: 'phrase', track: 0, phraseId: pid }));
  b.run(1);
  let worst = 0;
  for (const [at, v] of said) if (at >= 32.1 && at < 47.8) { const s = at - 32, q = b.autos[Math.floor(s)].auto[0].get('mac.0'); worst = Math.max(worst, Math.abs(valueAt(q, s % 1) - v)); }
  assert.ok(worst < 6, `the course comes back, at most ${worst.toFixed(1)} of 255 away`);
  assert.ok(b.autos[4].auto[0].get('2:cutoff'), 'and moves the sound');
  ok(`Macro: three passes without REC, the second taken into phrase ${pid}, at most ${worst.toFixed(1)}/255 beside the hand`);
}

/* ---------- 2: a sweep over eight bars ---------- */
{
  const p = plain(), a = app(p), knob = cutoff(p.instruments[2]);
  knob.cutoff = 26;
  a.pl.start({ mode: 'phrase', track: 0, phraseId: 0 });
  const said = [];
  a.run(9, (t, at) => { if (at < 1 || at > 127) return; a.ui.down = true; knob.cutoff = Math.round(26 + 229 * (at - 1) / 126); said.push([at, knob.cutoff]); });
  a.ui.down = false;
  a.run(.2); a.pl.stop();
  const m = cut(a.rec.tape, 0, 7), plan = planChain(p, m, 0);
  assert.equal(plan.phrases.length, 8, 'eight phrases with a part of the sweep each');
  applyPlan(p, plan);
  const back = migrateProject(copy(p)); // saved and loaded
  assert.deepEqual(back.phrases, copy(p.phrases), 'every point survives saving');
  const b = app(back);
  b.pl.start({ mode: 'chain', track: 0, chainId: plan.chains[0].id });
  b.run(8);
  let worst = 0, jump = 0, last = null;
  for (let x = 1.2; x < 127; x += .1) {
    const q = b.autos[Math.floor(x)].auto[0].get('2:cutoff'), v = valueAt(q, x % 1), want = said.findLast(([at]) => at <= x)[1];
    worst = Math.max(worst, Math.abs(v - want));
    if (last !== null) jump = Math.max(jump, Math.abs(v - last));
    last = v;
  }
  assert.ok(worst < 3 && jump < 2, `away ${worst}, jumps ${jump}`);
  // the same as one long phrase
  const long = planPhrase(p, m, 0);
  assert.equal(long.phrases[0].ph.length, 128);
  ok(`Sweep over 8 bars: 8 phrases, at most ${worst.toFixed(1)}/255 beside the hand, no step larger than ${jump.toFixed(1)}`);
}

/* ---------- 3: a whole performance as a song ---------- */
{
  const p = migrateProject(DEMOS.find((d) => d.name === 'NIGHT BUS').make()), a = app(p);
  const kit = 0, first = copy(p);
  assert.ok(a.pl.start({ mode: 'song', row: 0 }));
  a.rec.startPerformance();
  const did = {};
  const once = (k, f) => { if (!did[k]) { did[k] = 1; f(); } };
  const reverb = p.fx[0].slots[1];
  let key = null;
  a.run(14, (t, at) => {
    if (at > 20) once('mute', () => { p.tracks[1].mute = true; });
    if (at > 40) once('unmute', () => { p.tracks[1].mute = false; });
    if (at > 50) once('launch', () => { const c = p.song.flat().find((x) => x !== null && x !== p.song[0][2]); a.pl.cueChain(2, c, 1); });
    if (at > 70) once('stop', () => a.pl.cueStop(3));
    if (at > 90) once('fx', () => { reverb.on = !reverb.on; });
    if (at > 96 && at < 130) p.fx[0].slots[0].params[p.fx[0].slots[0].type][0] = Math.round(255 * (at - 96) / 34);
    if (at > 100) once('solo', () => { p.tracks[0].solo = true; });
    if (at > 110) once('unsolo', () => { p.tracks[0].solo = false; });
    if (at > 120) p.tracks[0].vol = Math.round(200 - 100 * Math.min(1, (at - 120) / 40));
    if (at > 130) once('bpm', () => { p.bpm = 96; });
    // a melody by hand, beside the sequencer
    const beat = Math.floor(at);
    if (at > 140 && at < 200 && beat % 3 === 0 && key?.beat !== beat) { a.rec.noteOff(key?.x); key = { beat, x: a.rec.noteOn(4, 96, 60 + (beat % 7), 90, true) }; }
  });
  a.rec.noteOff(key.x);
  a.pl.stop(); a.rec.frame(a.wall);
  const take = a.rec.stopPerformance();
  assert.equal(take.bars, a.rec.tape.now.no + 1);
  const made = songOf(take.moment, { title: 'LIVE' });
  assert.ok(made.song, made.error);
  assert.equal(JSON.stringify(first.phrases), JSON.stringify(p.phrases), 'the song it was played with keeps its phrases');
  const song = migrateProject(copy(made.song)), b = app(song);
  assert.ok(b.pl.start({ mode: 'song', row: 0 }));
  let slow = 0;
  b.run(take.bars, (t, at) => { if (at > 131.5 && at < 135) slow = song.bpm; });
  // every note that was heard comes at the same step, in the same order
  const until = (take.bars - 1) * 16;
  const notes = (l, loud) => l.filter((x) => x.n !== undefined && x.n !== NOTE_OFF && x.at < until && (!loud || x.loud)).map((x) => `${x.at} ${x.inst} ${x.n} ${x.v} ${x.more}`).sort();
  const was = notes(a.heard, true), is = notes(b.heard, false), set = new Set(is);
  const gone = was.filter((x) => !set.has(x));
  assert.deepEqual(gone.slice(0, 5), [], `${gone.length} of ${was.length} notes are missing`);
  const played = b.heard.filter((x) => x.inst === p.instruments[96].name && x.at >= 140 && x.at < 200 && x.n >= 60 && x.n < 67 && (x.v === 90 || x.more));
  assert.ok(played.length >= 18, `the melody is there: ${played.length}`);
  // levels and mutes as a curve of the track
  const lev = (x, tr) => { const q = b.autos[Math.floor(x)].auto[tr]?.get('mix.vol'); return q ? valueAt(q, x % 1) : song.tracks[tr].vol; };
  near(lev(30, 1), 0, 0, 'track 2 is muted'); near(lev(45, 1), p.tracks[1].vol, 0, 'and back'); near(lev(105, 1), 0, 0, 'silent beside a solo');
  near(lev(140, 0), 150, 4, 'the fader comes along');
  assert.ok(b.heard.some((x) => x.fx?.startsWith('FXO') && Math.abs(x.at - 90) <= 1), 'the effect switches where it did');
  near(slow, 96, 0, 'the tempo changes where it did');
  assert.ok(made.rows.length > 1 && song.song.filter((r) => r.some((c) => c !== null)).length === made.rows.length);
  // stored and read again it is the same moment
  const back = unpack(pack(take.moment));
  assert.deepEqual(copy(songOf(back, { title: 'LIVE' }).song), copy(made.song), 'stored and read again');
  ok(`Performance: ${take.bars} bars, ${was.length} notes in the same order as a song of ${made.rows.length} rows and ${Object.keys(song.phrases).length} phrases; ${made.said.join(', ') || 'nothing left out'}; ${(pack(take.moment).length / 1024).toFixed(0)} KB stored`);
}

/* ---------- 4: a band that improvises ---------- */
for (const mode of ['EVOLVE', 'FREE JAM']) {
  const p = migrateProject(bandSong('FUNK')); p.band.mode = mode; p.band.jam = defaultJam();
  const a = app(p), stop = (t) => a.pl.band.stopAll?.(t);
  a.pl.start({ mode: 'song', row: 0 });
  a.run(12, (t, at) => { if (at > 30) p.band.jam.density = 90; if (at > 60) p.band.jam.surprise = 95; if (at > 100) p.band.jam.energy = 20; });
  a.pl.stop();
  const m = cut(a.rec.tape, 2, 9), made = songOf(m, { title: 'JAM' });
  assert.ok(made.song, made.error);
  const sound = (l, from, to) => l.filter((x) => x.n !== undefined && x.at >= from && x.at < to).map((x) => `${x.at - from} ${x.tr} ${x.n} ${x.v} ${x.len} ${x.micro} ${x.more}`).sort();
  const was = sound(a.heard.filter((x) => x.loud), 32, 160);
  const once = app(migrateProject(copy(made.song))); once.pl.start({ mode: 'song', row: 0 }); once.run(17);
  assert.deepEqual(sound(once.heard, 0, 128), was, `${mode}: notes, velocities, lengths and timing`);
  assert.deepEqual(sound(once.heard, 128, 256), was, `${mode}: every time round the same`);
  // KEEP GENERATIVE: the musicians go on
  const free = songOf(m, { title: 'JAM', live: () => true });
  assert.ok(!Object.keys(free.song.band.fixed).length);
  const x = app(migrateProject(copy(free.song))); x.pl.start({ mode: 'song', row: 0 }); x.run(8);
  assert.ok(x.heard.length > 50 && JSON.stringify(sound(x.heard, 0, 128)) !== JSON.stringify(was));
  // HYBRID: only the drums stay as they were
  const mix = songOf(m, { title: 'JAM', live: (tr) => tr !== 0 }), y = app(migrateProject(copy(mix.song))); y.pl.start({ mode: 'song', row: 0 }); y.run(8);
  const drums = (l) => l.filter((q) => q.split(' ')[1] === '0');
  assert.deepEqual(drums(sound(y.heard, 0, 128)), drums(was));
  ok(`${mode}: ${was.length} notes of eight bars frozen, twice the same; drums alone frozen, all free`);
}

/* ---------- 5: one place only ---------- */
{
  const p = plain(), a = app(p);
  a.pl.start({ mode: 'song', row: 0 });
  const knob = cutoff(p.instruments[2]);
  a.run(5, (t, at) => { if (at > 34 && at < 46) knob.cutoff = Math.round(20 + 18 * (at - 34)); });
  a.pl.stop();
  const b2 = a.rec.tape.bars[2], t = b2.tracks[0], before = copy(p);
  assert.deepEqual([b2.row, t.p, t.cid, t.crow], [1, 0, 0, 0]);
  const plan = planPhrase(p, cut(a.rec.tape, 2, 2), 0);
  const got = applyPlan(p, plan, 'SPOT', { chain: t.cid, row: t.crow, cell: [b2.row, 0] });
  assert.equal(p.song[0][0], 0); assert.equal(p.song[0][1], 0); assert.notEqual(p.song[1][0], 0, 'this cell has a chain of its own now');
  assert.deepEqual(p.chains[0], before.chains[0]); assert.deepEqual(p.phrases[0], before.phrases[0]);
  assert.deepEqual(p.chains[got.chain].slice(0, 2), [{ p: got.pid, t: 0 }, { p: 1, t: 0 }]);
  // here: only what was moved changes, and a curve that is there is asked about
  const q = copy(before); q.phrases[0][2].locks = [{ key: 'cutoff', mode: 'HOLD', value: 200 }, { key: 'reso', mode: 'HOLD', value: 90 }];
  const m = cut(a.rec.tape, 2, 2), here = planHere(q, m, 0, 0), merge = planHere(q, m, 0, 0, { how: 'MERGE' });
  assert.deepEqual(here.clash, ['CUTOFF']);
  assert.ok(here.ph[2].locks.some((x) => x.key === 'reso') && merge.ph[2].locks.some((x) => x.key === 'reso'), 'another knob stays');
  assert.ok(merge.ph[2].locks.some((x) => x.key === 'cutoff'));
  assert.deepEqual(here.ph.map((s) => s.n), q.phrases[0].map((s) => s.n));
  ok('One place: the others keep phrase and chain; HERE changes only the knob that was moved');
}

/* ---------- who moved what ---------- */
{
  const p = plain(), a = app(p), knob = cutoff(p.instruments[2]), type = p.fx[0].slots[0].type;
  editMorph(p, 0, 0).t = [{ key: `fx.0.${type}.0`, i: null, a: 10, b: 200 }];
  a.pl.start({ mode: 'song', row: 0 });
  a.run(3, (t, at) => {
    const v = Math.round(100 + 90 * Math.sin(at / 5)), m = p.morphs[0][0];
    m.v = v; p.fx[0].slots[0].params[type][0] = Math.round(between(m.t[0], v)); // the macro, with its knob
    p.fx[1].slots[0].params[type][0] = v; // the same knob of another track, by hand
    knob.reso = v >> 1;
    if (at > 20) p.tracks[1].mute = true;
  });
  const by = Object.fromEntries(a.rec.tape.moves.map((x) => [`${x.tr} ${x.key}`, x.src]));
  assert.deepEqual(by, { '0 mac.0': 'HAND', [`0 fx.0.${type}.0`]: 'MACRO', [`1 fx.0.${type}.0`]: 'HAND', '0 reso': 'HAND' });
  assert.equal(a.rec.tape.moves.length, 4, 'one touch each, however long');
  assert.deepEqual(a.rec.tape.events.map((x) => [x.tr, x.key, x.to]), [[1, 'mix.mute', true]]);
  assert.deepEqual(movedKnobs(cut(a.rec.tape, 0, 2), p).map((k) => `${k.tr} ${k.key}`).sort(), ['0 mac.0', '0 reso', `1 fx.0.${type}.0`]);
  // an undo or a command is no hand
  a.rec.forget(); knob.reso = 3; p.fx[1].slots[0].params[type][0] = 9; a.rec.changed(); a.rec.frame(a.wall);
  assert.equal(a.rec.tape.moves.length, 4);
  ok('Who: a macro with its knob, the same knob on another track by hand, a mute, an undo');
}

/* ---------- a session of half an hour ---------- */
{
  const p = migrateProject(bandSong('FUNK')); p.band.mode = 'EVOLVE'; p.band.jam = defaultJam();
  const a = app(p, { settings: { length: 128 } }), type = (c) => p.fx[c].slots[0].type;
  a.heard.push = () => 0; a.autos.push = () => 0;
  a.pl.start({ mode: 'song', row: 0 });
  let most = 0;
  a.run(240, (t, at) => { for (let c = 0; c < 6; c++) p.fx[c].slots[0].params[type(c)][0] = Math.round(128 + 100 * Math.sin(t * (1 + c / 5))); most = Math.max(most, a.rec.tape.bars.length); });
  const { tape } = a.rec, points = tape.moves.reduce((n, m) => n + m.pts.length / 2, 0);
  a.rec.mark(); a.run(3);
  assert.equal(a.rec.takes[0].bars, 35, 'a moment goes back for a whole move, but not for minutes');
  assert.ok(most <= 130 && tape.texts.last.size < 60, `bars ${most}, texts ${tape.texts.last.size}`);
  assert.ok(points < 200 * 6 * 26, `six knobs that never stand still: ${points} corners`);
  // a moment of a touch that goes on for minutes holds its own part of it, and the same line
  const piece = cut(tape, tape.bars[40].no, tape.bars[43].no), all = tape.moves.find((m) => m.tr === 2), mine = piece.moves.find((m) => m.tr === 2), at = tape.bars[40].no * 16;
  assert.ok(mine.pts.length < all.pts.length / 8, `${mine.pts.length} of ${all.pts.length}`);
  for (let q = at; q < at + 64; q += .37) near(lineOf([mine]).at(q), lineOf([all]).at(q), 1.6, 'the line of the part');
  const t0 = performance.now(), made = songOf(cut(tape, tape.bars[0].no, tape.bars.at(-2).no));
  assert.ok(made.song || made.fits > 60, made.error);
  const late = songOf({ ...cut(tape, tape.bars[0].no, tape.bars.at(-2).no) }, { tracks: [0, 1] });
  assert.ok(late.song && performance.now() - t0 < 8000);
  ok(`Long: 240 bars, ${most} kept, ${points} corners of six knobs, a song of ${made.fits ?? made.bars} of them`);
}

/* ---------- the tape itself ---------- */
{
  const p = plain(), a = app(p, { settings: { length: 16 } });
  a.pl.start({ mode: 'song', row: 0 }); a.run(3); a.pl.stop(); a.rec.frame(a.wall);
  const held = a.rec.tape.bars.length;
  a.pl.start({ mode: 'song', row: 0 }); a.run(2);
  const b = a.rec.tape.bars;
  assert.ok(b.length > held && b[0].run !== b.at(-1).run, 'a new start keeps what was there');
  assert.ok(b.every((x, i) => !i || x.no === b[i - 1].no + 1), 'numbered on');
  assert.match(a.rec.mark(), /MOMENT 01 SAVED/);
  a.run(30);
  assert.ok(a.rec.tape.bars.length <= 18, `the ring stays short: ${a.rec.tape.bars.length}`);
  assert.equal(a.rec.takes.length, 1); assert.equal(a.rec.takes[0].bars, 7, 'four before, this one, two after');
  // nothing of it in the song, nothing it could decide
  const q = plain(), z = app(q, { settings: { on: false } }); z.pl.start({ mode: 'song', row: 0 }); z.run(4);
  assert.ok(z.rec.tape.bars.length <= 3 && !z.rec.tape.moves.length);
  const f = (on) => { const s = migrateProject(bandSong('JAZZ')); s.band.mode = 'EVOLVE'; const y = app(s, { settings: { on } }); y.pl.start({ mode: 'song', row: 0 }); y.run(6); return [y.heard, JSON.stringify(s)]; };
  assert.deepEqual(f(true), f(false), 'the band plays the same with and without it, and the song is the same');
  ok('Tape: bars go on over a stop, ring, mark, off, no influence on the band');
}

{ // a singer played by hand: a key pressed while the one before is held sang the same syllable, and the phrase made from it says so
  const p = emptyProject(); p.instruments[3] = { type: 'singer', name: 'S', text: 'Take me home', p: {} }; p.phrases[0] = emptyPhrase(); p.chains[0] = emptyChain(); p.chains[0][0].p = 0; p.song[0][0] = 0; for (let r = 1; r < 6; r++) p.song[r][0] = 0; migrateProject(p);
  const a = app(p); a.pl.start({ mode: 'song', row: 0 }); let one = null, two = null; a.run(3, (t, at) => { if (at >= 16 && !one) one = a.rec.noteOn(0, 3, 60, 100, true); if (at >= 20 && !two) two = a.rec.noteOn(0, 3, 64, 100, true, true); if (at >= 24 && one?.t) { a.rec.noteOff(one); a.rec.noteOff(two); } });
  const plan = planPhrase(p, cut(a.rec.tape, 1, 1), 0); applyPlan(p, plan);
  const made = Object.values(p.phrases).find((q) => q.some((st) => st.n === 64)); assert.ok(made, 'the notes are there'); assert.deepEqual(made.filter((st) => st.n !== null && st.n !== NOTE_OFF).map((st) => [st.n, st.fx.filter(Boolean).map((f) => f.c + f.a).join()]), [[60, ''], [64, 'SYL0']]);
  ok('Held syllables of a singer');
}
