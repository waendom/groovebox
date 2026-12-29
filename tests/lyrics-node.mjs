// Words and notes: which syllable every note takes, melisma, commands, lines, loops and songs that start in the middle;
// rhythmic speech; what is stored and what older songs get.
import assert from 'node:assert/strict';
import { readWords } from '../js/vox/words.js';
import { Lyrics, phraseWords, wordAt } from '../js/sequencer/lyrics.js';
import { prepareSinger, preparedWords } from '../js/vox/prepare.js';
import { FLOWS, flowOf } from '../js/vox/flow.js';
import { speak } from '../js/vox/speech.js';
import { controlsOf, controlsInto, MOODS, REACH } from '../js/vox/express.js';
import { CONTROL_KEYS } from '../js/vox/core.js';
import { CHOIRS, SINGERS, castOf, homeOf } from '../js/vox/singers.js';
import { emptyProject } from '../js/state/demo.js';
import { auditionKey } from '../js/state/acoustic.js';
import { migrateProject } from '../js/state/migrate.js';
import { SINGER_NAMES, SINGER_FLOWS, SINGER_MOODS, SINGER_PARAMS, defaults } from '../js/state/schema.js';

assert.deepEqual([...SINGERS, ...CHOIRS].map((s) => s.name), SINGER_NAMES); assert.ok(SINGER_NAMES.every((_, i) => auditionKey({ type: 'singer', p: { voice: i } }) === homeOf(i)) && CHOIRS.every((_, i) => castOf(SINGERS.length + i).every((x) => SINGERS[x.voice])) && castOf(5) === null); assert.deepEqual(FLOWS.map((f) => f.name), SINGER_FLOWS); assert.deepEqual(MOODS.map((m) => m.name), SINGER_MOODS);
const singer = (text, p = {}) => ({ type: 'singer', name: 'S', text, p: { ...defaults(SINGER_PARAMS), ...p } });
const song = (inst) => { const p = emptyProject(); p.instruments[0] = inst; return p; };
const step = (n, fx = null, i = 0) => ({ n, v: null, i, fx: [fx, null, null] });
const phrase = (o) => Array.from({ length: 16 }, (_, k) => o[k] ?? { n: null, v: null, i: null, fx: [null, null, null] });
const cmd = (c, a) => ({ c, a });

const inst = singer('I feel alive.\nTake me home tonight.'), p = song(inst); await prepareSinger(inst); const w = preparedWords(inst);
assert.equal(w.syl.length, 9); assert.deepEqual(w.lines, [[0, 4], [4, 9]]); assert.equal(w.pieces.length, 10, 'a piece per syllable and a breath');
// each note the next syllable, held by GLD and SYL 00, sent on by SYL
const run = (fx) => { const l = new Lyrics(); return fx.map((x) => { const r = l.next(p, 0, 0, x ? [x, null, null] : []); return r.tied ? `(${r.syl})` : r.syl; }).join(' '); };
assert.equal(run([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), '0 1 2 3 4 5 6 7 8 0');
assert.equal(run([0, cmd('GLD', 24), 0, cmd('SYL', 0), 0]), '0 (0) 1 (1) 2');
assert.equal(run([0, cmd('SYL', 6), 0, cmd('SYL', 0x81), 0, cmd('SYL', 0x80)]), '0 5 6 4 5 0');
assert.equal(run([cmd('SYL', 0), cmd('GLD', 9)]), '0 (0)', 'nothing to hold yet: the text begins');
// another instrument on the same track has its own place in its own text
{ const q = song(singer('One two three')); q.instruments[1] = singer('Four five'); await prepareSinger(q.instruments[0]); await prepareSinger(q.instruments[1]); const l = new Lyrics(); assert.deepEqual([l.next(q, 0, 0, []), l.next(q, 0, 1, []), l.next(q, 0, 0, []), l.next(q, 1, 0, [])].map((x) => x.syl), [0, 0, 1, 0]); assert.equal(l.next(q, 0, 7, []), null); }
// lines: SPEAK and RHYTHM
{ const s = singer('Hey you\nSay it loud', { mode: 1 }); await prepareSinger(s); const x = preparedWords(s); assert.deepEqual([wordAt(s, x, [], 0), wordAt(s, x, [], 1), wordAt(s, x, [], 2), wordAt(s, x, [cmd('SYL', 0x81)], 0), wordAt(s, x, [cmd('SYL', 1)], 5)].map((y) => y.line), [0, 1, 0, 1, 0]); s.p.flow = 0; assert.equal(wordAt(s, x, [], 1).syl, 1, 'FLOW NOTES: a syllable a note'); }

// a phrase as the page tells it: what is held, what comes later, what is too short
p.phrases[0] = phrase({ 0: step(60), 4: step(62), 6: step(64, cmd('GLD', 20)), 8: step(65), 12: { ...step(-1) } });
{ const r = phraseWords(p, 0, 0, 0.125); assert.deepEqual(r.notes.map((x) => [x.step, x.syl, x.tied]), [[0, 0, false], [4, 1, false], [6, 1, true], [8, 2, false]].slice(0, r.notes.length)); assert.equal(r.total, 9); }
{ const s = singer('Strengths and strings'); const q = song(s); await prepareSinger(s); q.phrases[0] = phrase({ 0: step(60), 1: step(60), 2: step(60), 8: step(60) }); assert.ok(phraseWords(q, 0, 0, 0.08).notes[0].short); assert.ok(!phraseWords(q, 0, 0, 0.5).notes[0].short); }

// a song that starts in the middle has the words it has when it plays from the top
p.phrases[1] = phrase({ 0: step(60), 8: step(62) }); p.chains[0] = Array.from({ length: 16 }, (_, i) => (i < 2 ? { p: 1, t: 0 } : { p: null, t: 0 })); for (let r = 0; r < 4; r++) p.song[r][0] = 0;
{ const top = new Lyrics(); top.start(p, { row: 0, crow: 0 }); for (let i = 0; i < 8; i++) top.next(p, 0, 0, []); const mid = new Lyrics(); mid.start(p, { row: 2, crow: 0 }); assert.deepEqual(mid.next(p, 0, 0, []), top.next(p, 0, 0, [])); }

// the same words with another melody and the other way round: neither is stored in the other
{ const q = JSON.parse(JSON.stringify(p)); q.phrases[2] = JSON.parse(JSON.stringify(q.phrases[1])); q.phrases[2][0].n = 72; assert.equal(q.phrases[1][0].n, 60); assert.equal(q.instruments[0].text, inst.text); assert.ok(!JSON.stringify(q.phrases).includes('alive')); }
// storage: missing and broken values are mended, words and pronunciations stay
{ const q = migrateProject({ ...JSON.parse(JSON.stringify(p)), say: { zoravellian: 'Z OW1 R AH0', bad: 'QQ', 7: 5 } }); assert.deepEqual(q.say, { zoravellian: 'Z OW1 R AH0' }); assert.equal(q.instruments[0].text, inst.text); const x = JSON.parse(JSON.stringify(q)); x.instruments[0].p = { voice: 99, mode: 2 }; x.instruments[0].text = 5; const y = migrateProject(x); assert.equal(y.instruments[0].p.voice, 0); assert.ok(y.instruments[0].text.length > 3); assert.equal(Object.keys(y.instruments[0].p).length, SINGER_PARAMS.length); const old = migrateProject(emptyProject()); assert.equal(old.say, undefined, 'songs without a singer stay as they were'); }

// rhythmic speech: in order, stressed syllables on strong places, really different flows, always the same
const syl = readWords('The world keeps moving, even when I stand still.', { sung: false }).syl, seen = new Set();
for (let flow = 1; flow < FLOWS.length; flow++) for (const density of [1.5, 2.5, 4]) {
  const f = flowOf(syl, { flow, density, stepS: 0.13 }), again = flowOf(syl, { flow, density, stepS: 0.13 }); assert.deepEqual(f, again); assert.equal(f.at.length, syl.length); f.at.forEach((k, i) => assert.ok(!i || k > f.at[i - 1]));
  const w = FLOWS[flow].w, g = FLOWS[flow].grid, on = (want) => { const x = f.at.filter((_, i) => (syl[i].stress >= 1) === want).map((k) => w[Math.round(k / g) % w.length]); return x.reduce((a, b) => a + b, 0) / x.length; };
  assert.ok(on(true) > on(false), `${FLOWS[flow].name}: stressed syllables on the strong places`); if (density === 2.5) seen.add(f.at.map((x) => x.toFixed(2)).join());
  if (flow === 3) assert.ok(f.at.every((k) => Math.abs(k / (4 / 3) - Math.round(k / (4 / 3))) < 1e-6)); else assert.ok(f.at.every((k) => Number.isInteger(k)));
}
assert.ok(seen.size >= 5, 'the flows differ'); assert.ok(flowOf(syl, { flow: 1, density: 1, stepS: 0.13 }).at.at(-1) > flowOf(syl, { flow: 1, density: 4, stepS: 0.13 }).at.at(-1) + 8, 'density');
assert.ok(flowOf(syl, { flow: 4, density: 4, stepS: 0.03 }).tight.length, 'too fast is said, not hidden'); assert.equal(flowOf(syl, { flow: 1, density: 2, stepS: 0.2 }).tight.length, 0);

// spoken sentences: a question ends high, a statement low, commas pause, weak words are short and soft
const line = (t) => { const s = readWords(t, { sung: false }).syl; return { s, ...speak(s) }; }, ask = line('Are you there?'), told = line('You are there.');
assert.ok(ask.melody.at(-1) > 2 && told.melody.at(-1) < -2); const c = line('Hello, how are you today?'); assert.ok(c.beats[2].t - c.beats[1].t > 0.35 && c.beats[1].off); assert.ok(c.beats.every((b, i) => !i || b.t > c.beats[i - 1].t));
assert.deepEqual(line('The end of the song.').s.map((x) => x.weak ?? false), [true, false, true, true, false]);

// moods: each its own, dosed and mixed, inside the limits; the audio thread's version says the same
for (let s = 0; s < SINGERS.length; s++) for (let m = 0; m < MOODS.length; m++) for (const [second, mix, much] of [[0, 0, 1], [3, 0.4, 0.7], [5, 1, 1]]) for (const v of Object.values(controlsOf(s, { mood: m, second, mix, much }))) assert.ok(v >= 0 && v <= 1);
{ const a = controlsOf(1, { mood: 3 }), b = controlsOf(1, { mood: 4 }), c = controlsOf(1, { mood: 3, second: 4, mix: 0.5 }); assert.ok(c.breath < a.breath && c.breath > b.breath, 'blended'); const open = controlsInto([], 1, 3, 0, 0, 1, CONTROL_KEYS.map((k) => (REACH[k][1] ? 1 : 0))); assert.ok(open[CONTROL_KEYS.indexOf('breath')] >= a.breath); }
const at = (mood, much = 1) => controlsOf(0, { mood, much }); assert.ok(at(3).breath > at(0).breath + 0.2 && at(4).tension > at(0).tension + 0.2 && at(4).rough > 0.3 && at(1).scoop > at(0).scoop + 0.3 && at(2).fall > 0.3 && at(5).power > at(0).power); assert.deepEqual(CONTROL_KEYS.map((k) => at(4, 0)[k]), CONTROL_KEYS.map((k) => at(0)[k]));
assert.deepEqual(readWords('Hello, how are you?\nThe world moves.\nYes\nno').lines, [[0, 5], [5, 8], [8, 9], [9, 10]], 'a line ends where the text has a new line, with or without a mark before it');
console.log('Syllables on notes, melisma, SYL, lines, songs from the middle, storage, flows, sentences and moods passed');
