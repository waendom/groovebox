// The learning tool (tools/learn): importers for every format, estimates against a truth that is known,
// reaction told from a shared pulse, recordings kept back, and the way of the result into the browser's
// player. The data sets themselves are not in the repository: small files in their formats are made here.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { check, place, beatClock, chordOf, parseText, folds, holdBack } from '../tools/learn/events.mjs';
import { readMidi, fromMidi, readGroove, readTrios, readSolos, fromSong, readOwn } from '../tools/learn/import.mjs';
import { estimate, swingOf, settle, barsOf, loss, predict, KEEP } from '../tools/learn/estimate.mjs';
import { relation, toLinks, dice } from '../tools/learn/interplay.mjs';
import { learn, report, asModule, study } from '../tools/learn/learn.mjs';
import { factoryProfile, factoryProfiles, grid } from '../js/ensemble/profiles.js';
import { LEARNED } from '../js/ensemble/learned.js';
import { bandSong, STYLES } from '../js/ensemble/setup.js';
import { firstCall, PARTS as FC } from '../js/ensemble/firstcall.js';
import { migrateProject } from '../js/state/migrate.js';
import { profileOf } from '../js/state/band.js';
import { Player } from '../js/sequencer/player.js';

const ok = (text) => console.log(text + ' passed');
const near = (a, b, d, text) => assert.ok(Math.abs(a - b) <= d, `${text}: ${a} instead of ${b}`);
const dir = mkdtempSync(join(tmpdir(), 'learn-'));

/* ---------- small helpers that write the formats ---------- */
const vlq = (n) => { const out = [n & 127]; while ((n >>>= 7)) out.unshift((n & 127) | 128); return out; };
/** A standard MIDI file: tracks [{ name, notes: [{ at (16ths), len, n, v, ch }] }]. */
function midi(tracks, { ppq = 480, bpm = 120, meter = [4, 2] } = {}) {
  const chunk = (id, data) => Buffer.concat([Buffer.from(id), Buffer.from([data.length >>> 24, data.length >>> 16 & 255, data.length >>> 8 & 255, data.length & 255]), Buffer.from(data)]);
  const us = Math.round(60e6 / bpm), body = tracks.map(({ name, notes }, t) => {
    const ev = notes.flatMap((x) => [[Math.max(0, Math.round(x.at * ppq / 4)), 1, 0x90 | (x.ch ?? 0), x.n, x.v ?? 100], [Math.round((x.at + (x.len ?? 1)) * ppq / 4), 0, 0x90 | (x.ch ?? 0), x.n, 0]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const data = [0, 0xff, 3, name.length, ...Buffer.from(name)];
    if (!t) data.push(0, 0xff, 0x51, 3, us >> 16, us >> 8 & 255, us & 255, 0, 0xff, 0x58, 4, meter[0], meter[1], 24, 8);
    let now = 0, run = 0;
    for (const [tick, , st, n, v] of ev) { data.push(...vlq(tick - now)); if (st !== run) data.push(st); run = st; data.push(n, v); now = tick; }
    return chunk('MTrk', [...data, 0, 0xff, 0x2f, 0]);
  });
  return Buffer.concat([chunk('MThd', [0, 1, 0, tracks.length, ppq >> 8, ppq & 255]), ...body]);
}

/* ---------- places, clocks, the text of own examples ---------- */
{
  assert.deepEqual(place(16.25), { bar: 1, pos: 0, off: 24 });
  assert.deepEqual(place(-.25 + 16), { bar: 1, pos: 0, off: -24 });
  const clock = beatClock([0, .5, 1.02, 1.5, 2].map((t, i) => ({ t, bar: i >> 2, beat: i & 3 })));
  near(clock(.25), 2, 1e-9, 'half a beat'); near(clock(.76), 6, 1e-9, 'follows the played beats');
  assert.equal(beatClock([{ t: 0, bar: 0, beat: 0 }, { t: 1, bar: 0, beat: 2 }])(.5), null, 'no guess where a beat is missing');
  assert.deepEqual([chordOf('Dm7'), chordOf('Bb7'), chordOf('C#o7'), chordOf('F-7'), chordOf('Ebj7'), chordOf('Am7b5'), chordOf('NC')].map((c) => c && `${c.root} ${c.name}`), ['2 MIN7', '10 DOM7', '1 DIM', '5 MIN7', '3 MAJ7', '9 M7B5', null]);
  const s = parseText('session: A\ncontext: C\nbpm: 90\nswing: 2\nhold: B\nchords: Dm7 G7 | C\ntime B: 5 0 0 0\n1\nk X...x...o.......\nB X-.x..x.........|D2 F2 A2\nK ....x...........|F3,A3,C4\n2\nk =\n', 'a');
  assert.equal(s.bars, 2); assert.equal(s.sync, true);
  const b = s.events.filter((e) => e.role === 'BASS');
  assert.deepEqual(b.map((e) => [e.pos, e.off, e.n, Math.round(e.len * 10) / 10]), [[0, 5, 38, 2], [3, -32, 41, 2.7], [6, 0, 45, 3.6]]);
  assert.equal(s.events.filter((e) => e.role === 'KEYS').length, 3); assert.equal(s.events.filter((e) => e.role === 'DRUMS').length, 6);
  assert.deepEqual(s.chords[0].map((c) => [c.at, c.root, c.name]), [[0, 2, 'MIN7'], [8, 7, 'DOM7']]);
  assert.throws(() => parseText('context: C\n1\nk x...\n', 'short'), /4 places instead of 16/);
  assert.throws(() => check({ id: 'x', group: 'x', context: 'x', events: [] }), /no events/);
  ok('Places, clocks, chord names, own examples as text');
}

/* ---------- MIDI and the Groove MIDI Dataset ---------- */
{
  const bytes = midi([{ name: 'BASS', notes: [{ at: 0, len: 3, n: 40, v: 100 }, { at: 7.1, len: 1, n: 43, v: 60 }] }, { name: 'KIT', notes: [{ at: 0, n: 36, ch: 9 }, { at: 4, n: 38, v: 30, ch: 9 }, { at: 12, n: 38, v: 110, ch: 9 }, { at: 2, n: 42, ch: 9 }] }], { bpm: 96 });
  const m = readMidi(bytes);
  assert.equal(m.notes.length, 6); near(m.bpm, 96, .01, 'tempo'); assert.equal(m.meter, '4/4');
  const s = fromMidi(bytes, { id: 'm', context: 'C', roles: { BASS: 'BASS' } });
  assert.deepEqual(s.events.filter((e) => e.role === 'BASS').map((e) => [e.pos, e.off, e.n, Math.round(e.len)]), [[0, 0, 40, 3], [7, 10, 43, 1]]);
  assert.deepEqual(s.events.filter((e) => e.role === 'DRUMS').map((e) => e.part), ['k', 'h', 'g', 's'], 'a soft snare is a ghost note');
  assert.equal(fromMidi(midi([{ name: 'X', notes: [{ at: 0, n: 40 }] }], { meter: [3, 2] }), { id: 'w', context: 'C', roles: { X: 'BASS' } }), null, 'only 4/4');
  assert.throws(() => readMidi(Buffer.from('RIFF0000000000')), /not a MIDI file/);

  // info.csv as in groove-v1.0.0; a truth to find again: hats 6/96 late on every second eighth, kick on 1 and 11
  const g = join(dir, 'groove'); mkdirSync(join(g, 'drummer1/s1'), { recursive: true });
  const rnd = dice(5), rows = ['drummer,session,id,style,bpm,beat_type,time_signature,midi_filename,audio_filename,duration,split'];
  for (let k = 0; k < 6; k++) {
    const notes = [];
    for (let b = 0; b < 12; b++) { for (let i = 0; i < 16; i += 2) notes.push({ at: b * 16 + i + (i % 4 === 2 ? 6 / 96 : 0) + (rnd() - .5) / 24, n: 42, v: i % 4 ? 50 : 90, ch: 9 }); for (const i of [0, 10]) if (rnd() < .9) notes.push({ at: b * 16 + i, n: 36, v: 110, ch: 9 }); for (const i of [4, 12]) notes.push({ at: b * 16 + i + 4 / 96, n: 38, v: 105, ch: 9 }); }
    const f = `drummer1/s1/${k}.mid`; writeFileSync(join(g, f), midi([{ name: 'Drums', notes }], { bpm: 100 }));
    rows.push(`drummer${1 + k % 3},drummer1/session${k >> 1},d${k},funk/groove1,100,beat,4-4,${f},,20,train`);
  }
  rows.push('drummer1,drummer1/session9,fill,funk,100,fill,4-4,drummer1/s1/0.mid,,2,train', 'drummer1,drummer1/session9,waltz,jazz,100,beat,3-4,drummer1/s1/0.mid,,2,train');
  writeFileSync(join(g, 'info.csv'), rows.join('\n') + '\n');
  const all = readGroove(g);
  assert.equal(all.length, 6); assert.deepEqual([...new Set(all.map((x) => x.context))], ['GMD FUNK']); assert.equal(new Set(all.map((x) => x.group)).size, 3); assert.ok(all.every((x) => !x.sync));
  const e = estimate(all, all, 'DRUMS', factoryProfile('pocket'));
  const kick = grid(e.over.k);
  assert.ok(kick[0] > .8 && kick[10] > .8 && kick[3] < .15, e.over.k);
  near(e.over.mic[2], 6, 2, 'late hats'); near(e.over.mic[0], 0, 2, 'straight kick'); assert.ok(e.over.acc[0] > e.over.acc[2]); assert.ok(e.over.human >= 1);
  assert.equal(relation(all, 'DRUMS', 'BASS'), null, 'no interplay from one player alone');
  const x = study(all, 'GMD FUNK', 'DRUMS');
  assert.ok(x.test.own < x.test.blind && x.test.time < x.test.grid);
  ok('MIDI files and the Groove MIDI Dataset format: places, late hats, accents');
}

/* ---------- Jazz Trio Database ---------- */
{
  const root = join(dir, 'jtd'), rnd = dice(9);
  for (let k = 0; k < 4; k++) {
    const d = join(root, 'track' + k); mkdirSync(d, { recursive: true });
    // the beat breathes; the bass 10 ms behind, the piano swings 1.8 : 1 and answers the drummer's pauses
    const beats = [], piano = [], bass = [], drums = [];
    let t = .5;
    for (let i = 0; i < 16 * 4; i++) { const len = .42 + (rnd() - .5) * .01; beats.push([t, i % 4 + 1]); bass.push(t + .01); drums.push(t); if (i % 4 === 1 || i % 4 === 3) drums.push(t + len * .643); if (i % 8 === 5) piano.push(t + len * .643, t + len); if (i % 8 === 1) piano.push(t + len * .643); t += len; }
    writeFileSync(join(d, 'beats.csv'), 'beat_number,beat,piano,bass,drums,metre\n' + beats.map(([x, m], i) => `${i + 1},${x},,${x + .01},${x},${m}.0`).join('\n') + '\n');
    for (const [n, l] of [['piano', piano], ['bass', bass], ['drums', drums]]) writeFileSync(join(d, n + '_onsets.csv'), l.map((x) => x.toFixed(4)).join('\n') + '\n');
    writeFileSync(join(d, 'metadata.json'), JSON.stringify({ bandleader: 'Made Up', mbz_id: 'id' + k, tempo: 143, time_signature: 4 }));
  }
  const all = readTrios(root);
  assert.equal(all.length, 4); assert.ok(all.every((s) => s.sync && s.bars === 16 && s.roles.join() === 'DRUMS,BASS,KEYS'));
  near(swingOf(all, 'DRUMS'), 1.8, .06, 'swing ratio'); near(swingOf(all, 'KEYS'), 1.8, .06, 'swing of the piano');
  const b = estimate(all, all, 'BASS', factoryProfile('walker'));
  near(b.over.mic[4], 10 / 105 * 96, 2, 'the bass is behind');
  const r = learn(all, { rounds: 40 });
  assert.ok(r.studies.filter((x) => x.role !== 'KEYS').every((x) => x.skip), 'no drum or note is made up from onsets that do not name it');
  ok('Jazz Trio Database format: a breathing beat, swing 1.8, the bass behind it');
}

/* ---------- Weimar Jazz Database ---------- */
{
  let sqlite = null;
  try { sqlite = await import('node:sqlite'); } catch { console.log('Weimar format not run: this Node has no node:sqlite'); }
  if (sqlite) {
    const file = join(dir, 'wjazzd.db'), db = new sqlite.DatabaseSync(file);
    db.exec(`CREATE TABLE solo_info (melid INTEGER, trackid INTEGER, compid INTEGER, recordid INTEGER, performer TEXT, title TEXT, style TEXT, instrument TEXT, avgtempo REAL, signature TEXT);
      CREATE TABLE beats (beatid INTEGER PRIMARY KEY, melid INTEGER, onset REAL, bar INTEGER, beat INTEGER, signature TEXT, chord TEXT, form TEXT, bass_pitch INTEGER, chorus_id INTEGER);
      CREATE TABLE melody (eventid INTEGER PRIMARY KEY, melid INTEGER, onset REAL, pitch REAL, duration REAL, bar INTEGER, beat INTEGER, loud_med REAL);`);
    const rnd = dice(3);
    for (let m = 1; m <= 5; m++) {
      db.prepare('INSERT INTO solo_info VALUES (?,?,?,?,?,?,?,?,?,?)').run(m, m, m, m < 5 ? m : 4, 'NOBODY', 'T' + m, 'HARDBOP', 'ts', 150, m === 5 ? '3/4' : '4/4');
      const len = .4, at = (bar, beat, x = 0) => 1 + ((bar + 1) * 4 + beat - 1 + x) * len; // bar numbers start before 0, as with pickups
      for (let bar = -1; bar < 24; bar++) for (let beat = 1; beat <= 4; beat++) db.prepare('INSERT INTO beats (melid,onset,bar,beat,signature,chord) VALUES (?,?,?,?,?,?)').run(m, at(bar, beat), bar, beat, '4/4', beat === 1 ? (bar % 2 ? 'G7' : 'D-7') : '');
      let n = 62;
      for (let bar = 0; bar < 24; bar += 2) for (const [beat, x] of [[1, .05], [1, .62], [2, .05], [2, .62], [3, .05], [3, .62], [4, .05]]) { n += (rnd() < .5 ? -1 : 1) * (rnd() < .7 ? 2 : 4); n = Math.max(56, Math.min(78, n)); db.prepare('INSERT INTO melody (melid,onset,pitch,duration,bar,beat,loud_med) VALUES (?,?,?,?,?,?,?)').run(m, at(bar, beat, x), n, .17, bar, beat, x < .1 ? 64 : 70); }
    }
    db.close();
    const all = await readSolos(file);
    assert.equal(all.length, 4, '4/4 only'); assert.equal(all[0].context, 'WJD HARDBOP'); assert.deepEqual(all[0].roles, ['WINDS']); assert.ok(!all[0].sync);
    assert.deepEqual(all[0].chords[1].map((c) => c.name), ['MIN7']);
    const e = estimate(all, all, 'WINDS', factoryProfile('section'));
    near(e.over.mic[0], .05 * 4 * 96, 3, 'behind on the beat'); near(e.facts.swing, 1.63, .08, 'swing');
    assert.ok(e.over.acc[3] > e.over.acc[0], 'the off-beats are louder'); assert.deepEqual(e.over.notes, [7, 7]); assert.ok(e.over.steps[1] === 1 && e.over.steps[2] > e.over.steps[3]);
    ok('Weimar Jazz Database format: phrases, steps, late beats, loud off-beats');
  }
}

/* ---------- the groovebox's own songs ---------- */
{
  const p = migrateProject(firstCall()), s = fromSong(JSON.parse(JSON.stringify(p)), { context: 'FC' });
  assert.equal(s.bars, 16); assert.ok(s.sync);
  assert.ok(s.events.filter((e) => e.role === 'DRUMS').every((e) => e.part === 'k')); assert.ok(s.events.some((e) => e.role === 'LEAD' && e.bar === 4 && e.pos === 4 && e.n === 76));
  assert.deepEqual([s.chords[8][0].name, s.chords[9][0].name, s.chords[10][0].name], ['MIN7', 'DOM7', 'MAJ7']);
  writeFileSync(join(dir, 'song.groovebox.json'), JSON.stringify(p));
  assert.equal(readOwn(join(dir, 'song.groovebox.json'), { context: 'X' })[0].events.length, s.events.length);
  assert.equal(p.instruments[FC.horn].name, 'SAX');
  ok('Songs of the groovebox as events');
}

/* ---------- a truth that is known: who reacts, and who only shares the beat ---------- */
/** A band made by dice: `answer` chance that B replies after A's phrase; both keep habits of place. */
function pair(seed, { answer = 0, follow = 0, room = 0, bars = 32 } = {}) {
  const rnd = dice(seed), events = [], A = new Set(), B = new Set(), HA = [.8, 0, .1, .3, .6, 0, .2, .3, .5, 0, .1, .2, .3, 0, .1, .1], HB = [.7, 0, .2, .1, .1, 0, .3, .1, .6, 0, .3, .2, .3, 0, .3, .1];
  for (let b = 0; b < bars; b++) if (rnd() < .6) { const from = Math.floor(rnd() * 3) * 4; let n = 0; for (let i = from; i < from + 7 && i < 16; i++) if (rnd() < HA[i] + .15) { A.add(b * 16 + i); n++; } }
  for (let i = 0; i < bars * 16; i++) {
    let p = HB[i & 15] * .55;
    let near = 0; for (let k = 0; k < 4; k++) if (A.has(i - k)) near++;
    if (room && near) p *= 1 - room;
    if (follow && A.has(i)) p = Math.max(p, follow);
    if (rnd() < p) B.add(i);
  }
  const on = [...A].sort((x, y) => x - y);
  on.forEach((x, i) => { if ((on[i + 1] ?? Infinity) - x >= 5 && rnd() < answer) for (const o of [3, 4, 6]) if (!((on[i + 1] ?? Infinity) - x <= o)) B.add(x + o); });
  for (const [set, role] of [[A, 'LEAD'], [B, 'KEYS']]) for (const x of set) if (x < bars * 16) events.push({ role, bar: x >> 4, pos: x & 15, off: 0, n: 60, len: 1, v: .7 });
  return check({ id: 'P' + seed, group: 'P' + seed, context: 'P', sync: true, bpm: 100, bars, events });
}
{
  const many = (o) => [1, 2, 3, 4, 5, 6].map((k) => pair(k * 7 + 1, o));
  const plain = relation(many({}), 'LEAD', 'KEYS'), replies = relation(many({ answer: .8 }), 'LEAD', 'KEYS'), along = relation(many({ follow: .8 }), 'LEAD', 'KEYS'), room = relation(many({ room: .9 }), 'LEAD', 'KEYS');
  // both players have strong habits on the same places, but nobody listens: nothing is claimed
  assert.ok(plain.calls > 30 && plain.out.ANSWER.seen > -.2);
  assert.deepEqual(toLinks([plain]), [], JSON.stringify(plain.out));
  assert.ok(replies.out.ANSWER.p <= .01 && replies.out.ANSWER.effect > .12, JSON.stringify(replies.out.ANSWER)); near(replies.delay, 3, 1, 'the answer comes after three 16ths');
  assert.ok(toLinks([replies]).some((l) => l.how === 2));
  assert.ok(along.out['PLAY WITH'].p <= .01 && toLinks([along]).some((l) => l.how === 0));
  assert.ok(room.out['MAKE ROOM'].p <= .01 && toLinks([room]).some((l) => l.how === 1), JSON.stringify(room.out['MAKE ROOM']));
  // how often two strangers are taken for partners: many pairs without any reaction
  let wrong = 0, asked = 0;
  for (let k = 0; k < 24; k++) { const r = relation([0, 1, 2].map((i) => pair(1000 + k * 10 + i)), 'LEAD', 'KEYS', { rounds: 100 }); asked++; if (toLinks([r]).length) wrong++; }
  assert.ok(wrong <= 3, `${wrong} of ${asked} strangers taken for partners`);
  ok(`Reaction told from a shared pulse (${wrong} of ${asked} pairs of strangers taken for partners)`);
}

/* ---------- training and test, small samples ---------- */
{
  const own = readOwn(new URL('../tools/learn/sessions', import.meta.url).pathname);
  assert.equal(own.length, 10); assert.ok(own.every((s) => s.bars === 8 && s.sync && s.roles.join() === 'DRUMS,BASS,KEYS,LEAD'));
  for (const f of folds(own)) { assert.ok(f.test.length && !f.train.some((s) => f.test.some((t) => t.group === s.group))); }
  const h = holdBack(own), h2 = holdBack([...own].reverse()); assert.deepEqual(h.back, h2.back); assert.equal(h.train.length + h.test.length, 10); assert.ok(!h.train.some((s) => h.back.includes(s.group)));
  // one bar of a strange player hardly moves the general value, forty bars do
  const odd = (n) => check({ id: 'odd' + n, group: 'odd', context: 'ODD', bars: n, events: Array.from({ length: n * 2 }, (_, i) => ({ role: 'BASS', bar: i >> 1, pos: i % 2 ? 13 : 5, off: 20, n: 40, len: 1, v: .7 })) });
  const like = factoryProfile('locked'), rest = own, few = estimate([odd(1)], [odd(1), ...rest], 'BASS', like), lots = estimate([odd(40)], [odd(40), ...rest], 'BASS', like);
  assert.ok(grid(few.over.grid)[5] < .35 && grid(lots.over.grid)[5] > .6, `${few.over.grid} ${lots.over.grid}`); assert.ok(few.over.mic[5] < lots.over.mic[5] || few.facts.lag === 20);
  assert.ok(study([odd(1), ...rest], 'ODD', 'BASS').skip.startsWith('TOO LITTLE'));
  const r = learn(own), t = r.studies;
  assert.equal(t.length, 8);
  for (const x of t) { assert.ok(x.test.own < x.test.general && x.test.general < x.test.blind, `${x.context} ${x.role}: ${JSON.stringify(x.test)}`); assert.ok(x.test.time < x.test.grid); }
  assert.equal(JSON.stringify(learn(own).learned), JSON.stringify(r.learned), 'the same files, the same profiles');
  // what is in the repository is what the tool makes of the examples in the repository
  assert.equal(asModule(r.learned), readFileSync(new URL('../js/ensemble/learned.js', import.meta.url), 'utf8'), 'run: node tools/learn/learn.mjs --write');
  assert.ok(report(r, own).includes('KEYS ANSWER LEAD')); assert.ok(asModule(r.learned).length < 20000);
  assert.ok(KEEP.length > 2);
  ok('Recordings kept back, small samples pulled to the role, the same result every time');
}

/* ---------- in the player: a learned profile changes what is played ---------- */
function band(id, change, bars = 24, seed = 21) {
  const p = migrateProject(bandSong(id)); p.band.seed = seed; change?.(p);
  const engine = { unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm, drum() {},
    voice: () => ({ inst: p.instruments[1], vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }) };
  const pl = new Player(p, engine, { clock: false }); pl.startClock = () => {}; pl.lookahead = .001;
  const out = [], h = pl.band.heard.bind(pl.band);
  pl.band.heard = (q, tr, x) => { h(q, tr, x); if (x.st && x.fired && !x.fired.skip && x.st.n >= 0) out.push({ role: p.band.players[x.inst].role, at: pl.stepIndex, off: x.st.micro ?? 0, n: x.st.n }); };
  pl.start({ mode: 'song', row: 0 }); pl.schedule();
  while (pl.stepIndex < bars * 16) { engine.now = pl.next; pl.schedule(); }
  return { p, events: out.filter((x) => x.at < bars * 16) };
}
{
  assert.equal(LEARNED.profiles.length, 8); assert.equal(LEARNED.bands.length, 2);
  for (const x of LEARNED.profiles) { const P = factoryProfile(x.id); assert.equal(P.from, 'MEASURED'); assert.equal(P.like, x.base); assert.ok(factoryProfiles(x.role).includes(P)); assert.ok(x.about.length <= 43 && x.name.length <= 16); }
  const own = readOwn(new URL('../tools/learn/sessions', import.meta.url).pathname);
  // where the bass player of the browser plays, against bars that were written down
  const usual = (list, bars) => { const g = Array(16).fill(0); for (const x of list) g[x.at & 15] += 1 / bars; return g; };
  const far = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0);
  for (const [context, role] of [['OWN BROKEN', 'BASS'], ['OWN SHUFFLE', 'BASS'], ['OWN BROKEN', 'KEYS'], ['OWN SHUFFLE', 'KEYS']]) {
    const id = LEARNED.profiles.find((x) => x.role === role && x.name === context).id, other = LEARNED.profiles.find((x) => x.role === role && x.name !== context).id;
    const mine = settle(own.filter((s) => s.context === context), role, context === 'OWN SHUFFLE' ? 2.15 : null, true), bars = barsOf(mine, role), truth = Array(16).fill(0);
    for (const b of bars) for (const i of new Set(b.ev.map((e) => e.pos))) truth[i] += 1 / bars.length;
    const as = (prof) => band(context, (p) => { p.band.play = 0; Object.values(p.band.players).find((x) => x.role === role).prof = prof; }).events.filter((x) => x.role === role);
    // swung eighths are played on step 2 or 3: compared on the place they are written on
    const put = (list) => usual(list.map((x) => ({ at: context === 'OWN SHUFFLE' && (x.at & 3) === 2 ? x.at + 1 : x.at })), 24);
    const a = far(put(as(id)), truth), b = far(put(as(other)), truth);
    assert.ok(a < b * .75, `${context} ${role}: ${a.toFixed(2)} with its profile, ${b.toFixed(2)} with the other`);
  }
  // A/B: the measured connections off and on, everything else the same
  const A = band('OWN SHUFFLE', (p) => { p.band.play = 0; }), B = band('OWN SHUFFLE'), hits = (r, role) => r.events.filter((x) => x.role === role).map((x) => x.at);
  assert.notDeepEqual(hits(A, 'KEYS'), hits(B, 'KEYS'));
  const clash = (r) => { const l = new Set(hits(r, 'LEAD')); const k = [...new Set(hits(r, 'KEYS'))]; return k.filter((x) => l.has(x) || l.has(x - 1) || l.has(x + 1)).length / k.length; };
  assert.ok(clash(B) < clash(A), `keys against the lead: ${clash(A).toFixed(2)} without, ${clash(B).toFixed(2)} with the measured connections`);
  assert.equal(profileOf(B.p, Object.values(B.p.band.players)[0]).from, 'MEASURED'); assert.ok(STYLES.filter((s) => s.learned).length === 2);
  assert.ok(predict && loss);
  ok(`Learned profiles in the player: own places, keys beside the lead ${Math.round(clash(A) * 100)} % without and ${Math.round(clash(B) * 100)} % with the connections`);
}
rmSync(dir, { recursive: true, force: true });
