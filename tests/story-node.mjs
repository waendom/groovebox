// The musicians with the whole piece in mind (LISTENING: DEEP), without sound: node tests/story-node.mjs
// The real Player and the real musicians. What is asked here is musical and measured over many bands: do they know an
// idea again and go on with it, leave room, give one answer to a question, build up over a long time, take turns in
// front, bring a section back as it was, and break a repetition where it ends rather than anywhere.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Player } from '../js/sequencer/player.js';
import { emptyProject, ph, chain } from '../js/state/demo.js';
import { migrateProject } from '../js/state/migrate.js';
import { kitPreset, fmPreset, synthPreset, acousticPreset, CLASSIC_PRESETS } from '../js/state/presets.js';
import { defaultBand, defaultPlayer } from '../js/state/band.js';
import { STYLES, bandSong } from '../js/ensemble/setup.js';
import { defaultJam } from '../js/ensemble/jam.js';
import { Motifs, kin, KNOWN } from '../js/ensemble/motifs.js';
import { readSong, sectionAt, tensionAt, frontOf, restsOf } from '../js/ensemble/story.js';
import { chordsAt, chordOn, mod12 } from '../js/ensemble/harmony.js';
import { NOTE_OFF } from '../js/state/notes.js';

const ok = (text) => console.log(text + ' passed');
const copy = (x) => JSON.parse(JSON.stringify(x));
const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

/** Play some bars. bars[i]: what the band had in mind in bar i; said: what they did for a reason. */
function play(p, bars, { before = null, ears = null, salt = 5, lookahead = .001, step = null } = {}) {
  const e = {
    unlock() {}, resyncFx() {}, allNotesOff() {}, stopSequenced() {}, hit() {}, click() {}, fxTransport() {}, fxCommand() {}, motionValue() {}, now: 0, stepDur: () => 15 / p.bpm,
    voice: (tr, id) => ({ inst: p.instruments[id], instId: id, vibrato() {}, setBend() {}, setBreath() {}, setDamping() {}, pan() {}, slide() {}, setCutoff() {}, setReso() {}, noteOn() {}, noteOff() {} }), drum() {},
  };
  const pl = new Player(p, e, { clock: false }), b = pl.band, heard = [], mind = [], said = [];
  pl.startClock = () => {}; pl.lookahead = lookahead; b.salt = salt; b.keepSalt = true;
  if (ears) b.ears = ears;
  const tell = b.heard.bind(b), say = b.tell.bind(b), think = b.newBar.bind(b);
  b.heard = (q, tr, x) => { tell(q, tr, x); if (x.st && x.fired && !x.fired.skip && x.st.n !== null && x.st.n !== NOTE_OFF) heard.push({ at: pl.stepIndex, inst: x.inst, role: p.band?.players[x.inst]?.role, gen: x.gen, n: x.fired.n, v: x.fired.vel, len: x.st.len ?? null, micro: x.st.micro ?? 0, notes: (x.st.notes ?? []).map((y) => y.n) }); };
  b.tell = (inst, text, by, role) => { said.push({ at: b.now, inst, role: p.band.players[inst]?.role, text }); say(inst, text, by, role); };
  b.newBar = (q, bar) => { think(q, bar); if (b.story) mind[bar] = { ...b.story, front: b.front, out: [...b.cue.out], fill: b.cue.fill && { ...b.cue.fill }, written: b.written && { ...b.written }, turns: new Map(b.cue.turns), push: b.cue.push, stop: b.cue.stop }; };
  assert.ok(pl.start({ mode: 'song', row: 0 }));
  for (let i = 0; pl.stepIndex < bars * 16 && i < bars * 1024; i++) { before?.(pl, pl.stepIndex, e); e.now = step ? e.now + step : Math.max(e.now, pl.next); pl.schedule(); }
  return { p, pl, heard: heard.filter((x) => x.at < bars * 16), mind, said };
}
const notes = (r, inst = null) => r.heard.filter((x) => inst === null || x.inst === inst).map((x) => [x.at, x.inst, x.n, x.v, x.len, x.micro, ...x.notes]);
const TUNE = ['BASS', 'KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP', 'LEAD', 'WINDS'];
const band = (id, mode = 'EVOLVE', f = null, seed = 7) => { const p = migrateProject(bandSong(id)); p.band.mode = mode; p.band.seed = seed; f?.(p); return p; };
const IDS = STYLES.map((s) => s.id), BARS = 48;
const all = IDS.flatMap((id) => [7, 21].map((seed) => ({ id, r: play(band(id, 'EVOLVE', null, seed), BARS) })));
const inst = (p, role) => { const x = Object.entries(p.band.players).find(([, y]) => y.role === role); return x ? Number(x[0]) : null; };
const steps = (r, role, from, to) => new Set(r.heard.filter((x) => x.role === role && x.at >= from && x.at < to).map((x) => x.at - from));
const share = (a, b) => { const both = [...a].filter((x) => b.has(x)).length; return both / Math.max(1, a.size + b.size - both); };

/* ---------- a song of the user's own: a melody with pauses, a chorus, a drum part with a fill at the end of four bars ---------- */
const DRUM = 1, BASS = 2, KEYS = 3, TUNE1 = 4, HORN = 5;
function mine({ fill = true, mode = 'EVOLVE', tune = [[0, 'A-4'], [3, 'C-5'], [6, 'E-5'], [8, 'D-5']], f = null } = {}) {
  const p = emptyProject();
  p.name = 'MINE'; p.bpm = 100; p.seed = 5; p.key = { root: 9, scale: 2 };
  p.instruments = { [DRUM]: kitPreset('STUDIO'), [BASS]: CLASSIC_PRESETS.map((x) => x()).find((x) => x.name === 'FINGER'), [KEYS]: fmPreset('E.PIANO'), [TUNE1]: synthPreset('PLUCK'), [HORN]: acousticPreset('SAX') };
  const beat = (more = {}) => ph({ ...Object.fromEntries([0, 2, 4, 6, 8, 10, 12, 14].map((i) => [i, 'F#4 50 01'])), 0: 'C-4 74 01', 4: 'D-4 70 01', 10: 'C-4 60 01', 12: 'D-4 70 01', ...more });
  const line = (l) => ph(Object.fromEntries(l.map(([s, n]) => [s, `${n} 60 04`])));
  p.phrases = {
    0: beat(), 1: fill ? beat(Object.fromEntries([8, 9, 10, 11, 12, 13, 14, 15].map((s) => [s, `D-4 ${(0x48 + s * 3).toString(16)} 01`]))) : beat(), 0x10: ph({}), 0x20: ph({}), 0x50: ph({}), 0x31: ph({}),
    0x30: line(tune), 0x40: line([[0, 'E-5'], [2, 'E-5'], [4, 'G-5'], [6, 'E-5'], [8, 'D-5'], [10, 'C-5'], [12, 'D-5']]),
  };
  p.chains = { 0: chain(0, 0, 0, 1), 1: chain(0x10, 0x10, 0x10, 0x10), 2: chain(0x20, 0x20, 0x20, 0x20), 3: chain(0x30, 0x31, 0x30, 0x31), 4: chain(0x40, 0x40, 0x40, 0x40), 5: chain(0x50, 0x50, 0x50, 0x50), 6: chain(0x31, 0x31, 0x31, 0x31) };
  [3, 3, 4, 3, 6, 3].forEach((c, r) => { p.song[r] = [0, 1, 2, c, 5, null, null, null]; });
  const b = p.band = defaultBand(p.seed), pl = (role, uid, prof) => defaultPlayer(role, uid, prof);
  b.on = 1; b.mode = mode; b.home = [null, BASS, KEYS, null, HORN, null, null, null];
  b.players = { [BASS]: pl('BASS', 1, 'melodic'), [KEYS]: pl('KEYS', 2, 'soul'), [HORN]: pl('WINDS', 3, 'reply') };
  b.links = [{ a: DRUM, b: BASS, how: 0, amt: 60, win: 0, on: 1 }, { a: TUNE1, b: HORN, how: 2, amt: 90, win: 1, on: 1 }];
  b.chords = { 0: { len: 4, list: [[0, 9, 'MIN7'], [16, 5, 'MAJ7'], [32, 0, 'MAJ7'], [48, 7, 'DOM7']].map(([at, r, n]) => ({ at, r, n })) } };
  f?.(p);
  return migrateProject(p);
}

/* ---------- 1: motifs ---------- */
{
  const m = (on, iv) => ({ on, iv, len: on.map(() => 1), acc: on.map(() => 0), start: 0 });
  const a = m([0, 3, 6, 8], [0, 3, 7, 5]);
  assert.ok(kin(m([0, 3, 6, 8], [0, 4, 7, 5]), a) > .9, 'the same in another key or mode');
  assert.ok(kin(m([0, 3, 6], [0, 3, 7]), a) > KNOWN, 'a part of it');
  assert.ok(kin(m([0, 6, 12, 16], [0, 3, 7, 5]), a) > KNOWN, 'twice as slow');
  assert.ok(kin(m([0, 1, 2, 3, 4], [0, -2, -4, -5, -7]), a) < KNOWN && kin(m([0, 4, 8, 12], [0, 0, 0, 0]), a) < KNOWN, 'something else is something else');
  const book = new Motifs();
  assert.equal(book.hear(a, { inst: 1, src: 'G', bar: 1, letter: 'A' }).gone, 0);
  const again = book.hear(m([0, 3, 6, 8], [0, 3, 8, 5]), { inst: 2, src: 'W', bar: 9, letter: 'B' });
  assert.ok(again.gone === 8 && again.motif.src === 'W' && again.motif.where.join('') === 'AB' && book.list.length === 1, 'known again, and the user\'s form of it counts');
  for (let i = 0; i < 40; i++) book.hear(m([0, 1 + (i % 7), 9 + (i % 5)], [0, (i * 5) % 13 - 6, (i * 7) % 11 - 5]), { inst: 3, src: 'G', bar: 10 + i, letter: 'A' });
  assert.ok(book.list.length <= 12);
  // the horn answers the user's melody with its own rhythm, in more than one way, and leads with it where the melody rests
  const played = (r, from, to) => { const x = new Motifs(); return x.phrases(HORN, r.heard.filter((y) => y.inst === HORN && y.at >= from * 16 && y.at < to * 16).map((y) => ({ ...y, part: null, src: 'G' })), to * 16 + 16); };
  const tunes = [[[0, 'A-4'], [3, 'C-5'], [6, 'E-5'], [8, 'D-5']], [[0, 'E-5'], [2, 'D-5'], [4, 'C-5'], [7, 'A-4']]], shapes = [m([0, 3, 6, 8], [0, 3, 7, 5]), m([0, 2, 4, 7], [0, -2, -4, -7])];
  tunes.forEach((tune, i) => {
    const r = play(mine({ tune }), 24), answers = [...played(r, 0, 8), ...played(r, 12, 16)], lead = played(r, 16, 20);
    const rhythm = (x, y) => share(new Set(x.on), new Set(y.on.slice(0, x.on.length)));
    assert.ok(answers.length >= 4 && mean(answers.map((x) => rhythm(x, shapes[i]))) > mean(answers.map((x) => rhythm(x, shapes[1 - i]))) + .15, `answers made of the melody (${answers.map((x) => x.on)})`);
    assert.ok(new Set(answers.map((x) => x.iv.map(Math.sign).join())).size >= 2, 'not always the same one');
    assert.ok(r.mind.slice(16, 20).every((x) => x.front === HORN) && lead.length && Math.max(...lead.map((x) => rhythm(x, shapes[i]))) >= .6, `the horn goes on with it where the melody rests (${lead.map((x) => x.on)})`);
    assert.ok(r.pl.band.idea.src === 'W');
  });
  // a soloist develops the own idea: said, brought back, moved or cut, and more of that later in a round
  let forms = 0, back = 0;
  for (const { r } of all) { const s = new Set(r.said.filter((x) => /IDEA|HEAD|END|REST|GOES ON/.test(x.text) && ['LEAD', 'WINDS'].includes(x.role)).map((x) => x.text)); forms += s.size; back += s.has('STATES THE IDEA') ? 1 : 0; }
  assert.ok(forms / all.length >= 4 && back === all.length, `${(forms / all.length).toFixed(1)} ways to go on with an idea`);
  ok(`Motifs: known in another key, shorter, slower; the user's are answered and led on; ${(forms / all.length).toFixed(1)} ways to go on with one`);
}

/* ---------- 2: room ---------- */
{
  // the bass under a piano with full hands, against the same song where the piano rests
  let less = 0, lower = 0, n = 0;
  const count = (r) => r.heard.filter((x) => x.inst === BASS && x.at % 64 < 48);
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const with_ = (full) => play(mine({ fill: false, f: (p) => { p.band.seed = seed; p.phrases[0x20] = ph(full ? Object.fromEntries([0, 1, 3, 4, 6, 7, 9, 10, 12, 13, 15].map((s) => [s, `${['C-3', 'E-3', 'G-3', 'B-3'][s % 4]} 60 03`])) : { 0: 'OFF' }); p.band.players[KEYS].auto = 0; p.song[2] = p.song[4] = p.song[0]; } }), 16);
    const a = count(with_(true)), b = count(with_(false));
    n++; if (a.length < b.length) less++; if (Math.max(...a.map((x) => x.n)) <= Math.max(...b.map((x) => x.n))) lower++;
  }
  assert.ok(less >= n - 1 && lower >= n - 1, `the bass gives way to a full piano: fewer notes ${less}/${n}, no higher ${lower}/${n}`);
  // under a solo the chords play less than in its pauses
  let sung = [0, 0], pause = [0, 0];
  for (const { r } of all) for (let beat = 0; beat < BARS * 4; beat++) {
    const f = r.mind[beat >> 2]; if (f.front === null || r.p.band.players[f.front]?.role === 'KEYS') continue;
    const at = (x) => x.at >> 2 === beat, on = r.heard.some((x) => x.inst === f.front && at(x)), k = r.heard.filter((x) => ['KEYS', 'GUITAR', 'STRINGS'].includes(x.role) && at(x)).length;
    const into = on ? sung : pause; into[0] += k; into[1]++;
  }
  const s = sung[0] / sung[1], q = pause[0] / pause[1];
  assert.ok(q > s * 1.2, `chords per beat under a solo ${s.toFixed(2)}, in its pauses ${q.toFixed(2)}`);
  ok(`Room: the bass gives way to a full piano ${less}/${n}, chords per beat ${s.toFixed(2)} under a solo, ${q.toFixed(2)} in its pauses`);
}

/* ---------- 3: one question, one answer ---------- */
{
  const ANSWER = /^(ANSWERS|SAYS IT)/;
  let answers = 0, clash = 0, closed = 0, open = 0;
  const who = new Set();
  for (const { id, r } of all) {
    const l = r.said.filter((x) => ANSWER.test(x.text) && ['LEAD', 'WINDS'].includes(x.role));
    answers += l.length;
    for (const x of l) { who.add(id + x.role); if (l.some((y) => y.at === x.at && y.inst !== x.inst)) clash++; }
    for (const x of l) if (x.text === 'ANSWERS THE QUESTION') {
      const mineN = r.heard.filter((y) => y.inst === x.inst && y.at >= x.at && y.at < x.at + 24), end = mineN.findIndex((y, i) => i && y.at - mineN[i - 1].at > 4), last = (end > 0 ? mineN.slice(0, end) : mineN).at(-1);
      if (!last) continue;
      const c = chordsAt(r.p, 0, last.at >> 4, last.at & 15).now, ch = chordOn(c.r, c.n, r.p.key);
      open++; if ([ch.root, ch.third, ch.fifth].includes(mod12(last.n))) closed++;
    }
  }
  assert.ok(answers / all.length >= 4, `${(answers / all.length).toFixed(1)} answers in ${BARS} bars`);
  assert.equal(clash, 0, 'never two answers at once');
  assert.ok(closed / open > .72, `a question is answered on a note of the chord (${closed} of ${open})`);
  // who leads begins the section with the own idea, not in the middle of an answer
  for (const { r } of all) for (const x of r.said) if (ANSWER.test(x.text) && ['LEAD', 'WINDS'].includes(x.role) && r.mind[x.at >> 4].front === x.inst) assert.ok((x.at >> 4) % 4, 'no answer in the first bar of an own section');
  ok(`Call and response: ${(answers / all.length).toFixed(1)} answers a song, never two at once, ${Math.round(closed / open * 100)} % of the questions closed`);
}

/* ---------- 4: tension over a long time ---------- */
{
  const ctx = { sects: 1, map: null, repeat: false }, way = Array.from({ length: 64 }, (_, b) => tensionAt(sectionAt(b >> 2, ctx), b & 3));
  for (let r = 0; r < 4; r++) assert.ok(way[r * 16 + 15] > way[r * 16] + .5 && (r === 3 || way[r * 16 + 16] < way[r * 16 + 15] - .5), `round ${r + 1} rises and lets go`);
  assert.ok(way.slice(32, 47).reduce((a, x) => a + x, 0) > way.slice(0, 15).reduce((a, x) => a + x, 0) + 2 && way[48] < way[32], 'the third round goes furthest, the fourth begins low');
  // and it can be heard: how much is played and how loud, by quarter of a round
  const force = (r, from, to) => r.heard.filter((x) => x.at >= from * 16 && x.at < to * 16).reduce((a, x) => a + x.v * (1 + .5 * x.notes.length), 0);
  const q = [0, 0, 0, 0]; let up = 0, off = 0;
  for (const { r } of all) { const f = [0, 1, 2, 3].map((i) => [0, 1, 2].reduce((a, k) => a + force(r, k * 16 + i * 4, k * 16 + i * 4 + 4), 0)); f.forEach((x, i) => { q[i] += x / f[0]; }); if (f[3] > f[0] * 1.08) up++; if (force(r, 16, 20) < force(r, 12, 16)) off++; }
  assert.ok(up >= all.length - 2 && off >= all.length - 3, `louder and fuller at the end of a round ${up}/${all.length}, less after it ${off}/${all.length}`);
  // TENSION makes the way longer or shorter
  const far = (t) => { const j = defaultJam(); j.tension = t; const r = play(band('FUNK', 'EVOLVE', (p) => { p.band.jam = j; p.band.jam.density = 50; }), 16); return r.mind[15].level - r.mind[0].level; };
  assert.ok(far(100) > far(50) * 1.15 && far(0) < far(50) * .75);
  ok(`Tension: the four quarters of a round ${q.map((x) => (x / all.length).toFixed(2)).join(' ')}, rises in ${up} of ${all.length}, lets go in ${off}`);
}

/* ---------- 5: who stands in front ---------- */
{
  let several = 0, leads = 0, bars = 0;
  for (const { id, r } of all) {
    const fronts = new Set(r.mind.map((x) => x.front));
    if (fronts.size > 1) several++;
    const players = Object.keys(r.p.band.players).map(Number);
    for (const i of players) assert.ok(r.mind.filter((x) => x.out.includes(i)).length <= BARS * .5, `${id}: nobody waits for most of the time`);
    for (let k = 12; k < 16; k++) assert.equal(r.mind[k].out.length, 0, 'at the end of a round everybody is there');
    r.mind.forEach((x) => { assert.ok(!x.out.includes(x.front)); });
    // the one in front is the highest and freest voice: more of the notes that are not part of a chord
    for (let s = 0; s < BARS / 4; s++) { const f = r.mind[s * 4].front; if (f === null) continue; bars++; const single = (i) => r.heard.filter((x) => x.inst === i && x.at >> 6 === s).length; if (single(f) >= 4) leads++; }
  }
  assert.ok(several >= all.length - 2 && leads / bars > .9, `several lead in ${several} of ${all.length}, ${leads} of ${bars} sections really led`);
  const players = [{ inst: 1, role: 'DRUMS', uid: 1 }, { inst: 2, role: 'BASS', uid: 2 }, { inst: 3, role: 'KEYS', uid: 3 }, { inst: 4, role: 'LEAD', uid: 4 }, { inst: 5, role: 'PAD', uid: 5 }, { inst: 6, role: 'GUITAR', uid: 6 }], ctx = { sects: 1, map: null, repeat: false };
  const who = Array.from({ length: 16 }, (_, n) => frontOf(sectionAt(n, ctx), players, 3)), out = Array.from({ length: 16 }, (_, n) => restsOf(n, ctx, players, 3));
  assert.ok(new Set(who).size >= 3 && who.filter((x) => x === 4).length >= 9, `the soloist mostly, others in between: ${who}`);
  const waits = [3, 5, 6].map((i) => out.filter((l) => l.includes(i)).length);
  assert.ok(Math.max(...waits) - Math.min(...waits) <= 2, `they wait in turns: ${waits}`);
  // the user comes first: a written melody, or somebody at the keys
  const r = play(mine(), 16);
  assert.ok(r.mind.slice(0, 16).every((x) => x.front === TUNE1));
  const live = play(band('FUNK'), 20, { before(pl, i, e) { const s = pl.stepIndex; if (s >= 128 && s < 176 && s % 3 === 0 && pl.done !== s) { pl.done = s; pl.band.liveEnd(pl.band.live(pl, 77, 72 + (s % 5), .8, pl.next - 15 / pl.p.bpm), pl.next); } } });
  assert.ok(live.mind[10].front === 77 && live.mind[18].front !== 77, `whoever plays live leads, and no longer than that (${live.mind[10].front}, ${live.mind[18].front})`);
  ok(`Roles: ${several} of ${all.length} bands change who leads, waiting in turns ${waits.join(' ')}, the user comes first`);
}

/* ---------- 6: sections come back ---------- */
{
  const p = mine(), map = readSong(p, 0, 5);
  assert.equal(map.letters.join(''), 'AABAAA', 'verse, verse, chorus, verse, a verse without its melody, verse');
  assert.deepEqual(map.tunes, [TUNE1, TUNE1, TUNE1, TUNE1, null, TUNE1]);
  const same = {}, other = {};
  for (const { r } of all) for (const role of ['BASS', 'KEYS', 'DRUMS']) for (let a = 0; a < BARS / 4; a++) for (let b = a + 1; b < BARS / 4; b++) {
    const x = r.mind[a * 4], y = r.mind[b * 4], i = inst(r.p, role);
    if (i === null || [x, y].some((z) => z.front === i || z.out.includes(i))) continue;
    // (the last bar of a section is where it may change)
    const s = share(steps(r, role, a * 64, a * 64 + 44), steps(r, role, b * 64, b * 64 + 44));
    ((x.letter === y.letter ? same : other)[role] ??= []).push(s);
  }
  const text = ['BASS', 'KEYS'].map((k) => { const s = mean(same[k]), o = mean(other[k]); assert.ok(s > .6 && s > o + .12, `${k}: ${s.toFixed(2)} alike when it comes back, ${o.toFixed(2)} in another section`); return `${k} ${s.toFixed(2)} (${o.toFixed(2)})`; });
  // in a real song: the third verse is played like the first one, the chorus is not
  const verse = [], chorus = [];
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const r = play(mine({ f: (q) => { q.band.seed = seed; } }), 16);
    for (const role of ['BASS', 'KEYS']) { const at = (row) => steps(r, role, row * 64, row * 64 + 44); verse.push(share(at(3), at(0))); chorus.push(share(at(2), at(0))); }
  }
  assert.ok(mean(verse) > mean(chorus) + .15, `the third verse is like the first one ${mean(verse).toFixed(2)}, the chorus is not ${mean(chorus).toFixed(2)}`);
  ok(`Memory: rhythm alike when a section comes back (in another one): ${text.join(', ')}`);
}

/* ---------- 7: breaking a repetition ---------- */
{
  const by = [0, 0, 0, 0], n = [0, 0, 0, 0]; let most = 0, kinds = new Set();
  for (const { r } of all) {
    r.mind.forEach((x, b) => { assert.ok(x.turns.size <= Math.max(1, x.bound), 'the others go on, so that a break is heard as one'); most = Math.max(most, x.turns.size); for (const t of x.turns.values()) kinds.add(t.kind); if (b < 3) assert.equal(x.turns.size, 0, 'nothing is broken that has not been said yet'); assert.ok(!x.turns.has(x.front)); });
    // against the same bar of the section before, where that was of the same kind
    for (let b = 4; b < BARS; b++) { const x = r.mind[b], y = r.mind[b - 4], i = inst(r.p, 'BASS'); if (x.letter !== y.letter || x.front === i || y.front === i) continue; by[b & 3] += 1 - share(steps(r, 'BASS', b * 16, b * 16 + 16), steps(r, 'BASS', b * 16 - 64, b * 16 - 48)); n[b & 3]++; }
  }
  const d = by.map((x, i) => x / n[i]);
  assert.ok(d[3] > Math.max(d[0], d[1], d[2]) * 1.6 && d[0] < .2, `what is new in the bass, by bar of four: ${d.map((x) => x.toFixed(2))}`);
  assert.ok(kinds.size >= 6);
  // SURPRISE breaks more often, VARIATION at 0 less
  const breaks = (u, vari) => IDS.reduce((a, id) => a + play(band(id, 'EVOLVE', (p) => { p.band.jam = { ...defaultJam(), surprise: u }; for (const x of Object.values(p.band.players)) x.vari = vari; }), 16).mind.reduce((s, x) => s + x.turns.size, 0), 0), b = [breaks(0, 0), breaks(50, 35), breaks(100, 80)];
  assert.ok(b[1] > b[0] * 1.3 && b[2] > b[1] * 1.2, `breaks ${b}`);
  ok(`Breaks: new in the bass by bar of four ${d.map((x) => x.toFixed(2)).join(' ')}, ${kinds.size} kinds, with SURPRISE ${b.join(' < ')}`);
}

/* ---------- the bass player: hears a fill, and comes down with the drummer ---------- */
{
  // the same bar with and without the fill that is written in it
  let inFill = 0, plain = 0, one = 0, ends = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const run = (fill) => play(mine({ fill, f: (p) => { p.band.seed = seed; } }), 16), a = run(true), b = run(false), at = (r) => r.heard.filter((x) => x.inst === BASS && x.at % 64 >= 56).length;
    inFill += at(a); plain += at(b);
    assert.ok([3, 7, 11, 15].every((k) => a.mind[k].written?.from === 8 && b.mind[k].written === null), 'a written fill is read as one, a plain bar is not');
    for (const k of [4, 8, 12]) { ends++; const c = chordsAt(a.p, k >> 2, 0, 0).now, x = a.heard.find((y) => y.inst === BASS && y.at === k * 16); if (x && mod12(x.n) === c.r) one++; }
    const k = (r) => r.heard.filter((x) => x.inst === KEYS && x.at % 64 >= 57).length;
    assert.ok(k(a) <= k(b), 'the keys stand still as well');
  }
  assert.ok(inFill < plain * .75, `bass notes while the drums fill ${inFill}, without the fill ${plain}`);
  assert.ok(one >= ends - 1, `the root on the one after it ${one}/${ends}`);
  // the drummer's own fills, over all bands; a walking bass keeps the time through them
  let busy = 0, beats = 0, usual = 0, others = 0, walk = 0, walks = 0;
  for (const { r } of all) {
    const i = inst(r.p, 'BASS'), d = inst(r.p, 'DRUMS'), walker = ['walker', 'm-own-shuffle-bass'].includes(r.p.band.players[i]?.prof);
    r.mind.forEach((x, b) => {
      if (!x.fill || x.fill.by !== d || x.fill.from > 12 || x.front === i) return;
      const hit = r.heard.filter((y) => y.inst === i && y.at >= b * 16 + x.fill.from && y.at < b * 16 + 16).length, len = (16 - x.fill.from) / 4;
      if (walker) { walk += hit; walks += len; return; }
      busy += hit; beats += len;
      if (b >= 2) { usual += r.heard.filter((y) => y.inst === i && y.at >= (b - 2) * 16 + x.fill.from && y.at < (b - 2) * 16 + 16).length; others += len; }
    });
  }
  assert.ok(busy / beats < usual / others * .85, `notes per beat of a fill ${(busy / beats).toFixed(2)}, usually there ${(usual / others).toFixed(2)}`);
  assert.ok(walk / walks > .8 && walk / walks < 1.25, `walking goes on: ${(walk / walks).toFixed(2)} a beat`);
  // a fill played on the pads is heard while it happens
  const pads = (on) => play(mine({ fill: false, f: (p) => { p.band.players[BASS].prof = 'theone'; } }), 8, { before(pl) { const s = pl.stepIndex; if (on && s >= 32 && s < 48 && pl.done !== s) { pl.done = s; pl.band.live(pl, DRUM, 62, .9, pl.next - 15 / pl.p.bpm); } } });
  const n = (r) => r.heard.filter((x) => x.inst === BASS && x.at >= 40 && x.at < 48).length;
  assert.ok(n(pads(true)) <= n(pads(false)));
  ok(`The bass and the fill: ${inFill} notes for ${plain}, on the one after it ${one}/${ends}, walking goes on (${(walk / walks).toFixed(2)} a beat)`);
}

/* ---------- the same again, and as it was before ---------- */
{
  const form = (p) => { p.song[1] = [...p.song[0]]; p.band.form = { 1: { brk: 4 } }; };
  for (const id of ['FUNK', 'JAZZ', 'TECHNO']) {
    const p = band(id, 'REPEAT', form), len = 8 * (id === 'JAZZ' ? 2 : 1), r = play(p, len * 3), pass = (k) => notes({ heard: r.heard.filter((x) => x.at >= k * len * 16 && x.at < (k + 1) * len * 16).map((x) => ({ ...x, at: x.at - k * len * 16 })) });
    assert.deepEqual(pass(1), pass(0), `${id}: REPEAT is the same every time round`); assert.deepEqual(pass(2), pass(0));
    for (const mode of ['EVOLVE', 'FREE JAM']) {
      const a = play(band(id, mode, form), 24);
      assert.deepEqual(notes(play(band(id, mode, form), 24, { lookahead: .3, step: .013 })), notes(a), 'the same song twice, the same notes, however far ahead it is planned');
      // single tracks hear the whole mix
      const solo = band(id, mode, form); const ears = copy(solo.tracks); solo.tracks.forEach((t, i) => { t.mute = i !== 1; });
      const b = p.band.home[1]; assert.deepEqual(notes(play(solo, 24, { ears }), b), notes(a, b));
    }
  }
  // songs from before (SIMPLE) play as they did: fingerprints of version 79650c0
  const old = { JAZZ: '73e8494679', FUNK: '8e089473bb', 'HIP-HOP': 'a50a63370c', DNB: 'f15603a5a1', SOUL: 'badfbd89ff', DUB: 'dd42fc4213', AFRO: '38cade587c', HAZE: 'e5f233b675' };
  const now = Object.fromEntries(Object.keys(old).map((id) => { const p = band(id, 'EVOLVE', (q) => { q.band.play = 1; }); return [id, createHash('sha1').update(JSON.stringify(notes(play(p, 24)))).digest('hex').slice(0, 10)]; }));
  if (process.argv[2] === '--prints') console.log(JSON.stringify(now)); else assert.deepEqual(now, old, 'LISTENING: SIMPLE is what it was');
  const q = migrateProject(Object.assign(band('FUNK'), {})); delete q.band.play; assert.equal(migrateProject(copy(q)).band.play, 1);
  ok('REPEAT, look-ahead, single tracks; SIMPLE plays as before');
}
