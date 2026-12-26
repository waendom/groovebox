// A song to try the singer with, always the same: every voice, held syllables, speech, rap, moods, odd words, and a small
// arrangement. Not part of the app. `node tools/voice/testsong.mjs FILE` writes a project file for PROJECT → TRANSFER → IMPORT;
// examples.py renders the sections. build(): { project, sections: [{ name, rows: [first, after last] }] }; compare(): the same for
// VOCODER beside SINGER.
import { emptyProject } from '../../js/state/demo.js';
import { migrateProject } from '../../js/state/migrate.js';
import { singerPresets, speechPresets } from '../../js/state/spoken.js';
import { kitPreset, synthPreset } from '../../js/state/presets.js';

const OFF = -1, KEEP = { SYL: 0 };
export function build() {
  const p = emptyProject(); p.name = 'SINGER TEST'; p.bpm = 96; p.phrases = {}; p.instruments = {}; for (const row of p.song) row.fill(null);
  let row = 0, ph = 0, ch = 0, ins = 0; const sections = [];
  const add = (o) => { p.instruments[ins] = o; return ins++; };
  const sing = (preset, text, own = {}) => { const o = singerPresets[preset](); o.text = text; Object.assign(o.p, own); return add(o); };
  /** steps: number of steps; notes: [step, note, { command: value }, instrument?] */
  const phrase = (inst, steps, notes) => { const x = Array.from({ length: steps }, () => ({ n: null, v: null, i: null, fx: [null, null, null] })); for (const [k, n, fx, other] of notes) x[k] = { n, v: n === OFF ? null : 100, i: n === OFF ? null : other ?? inst, fx: [...Object.entries(fx ?? {}).map(([c, a]) => ({ c, a })), null, null, null].slice(0, 3) }; p.phrases[ph] = x; return ph++; };
  const chain = (...phrases) => { p.chains[ch] = Array.from({ length: 16 }, (_, i) => ({ p: phrases[i] ?? null, t: 0 })); return ch++; };
  const line = (tracks) => { for (const [t, c] of Object.entries(tracks)) p.song[row][t] = c; row++; };
  const section = (name, make) => { const from = row; make(); sections.push({ name, rows: [from, row] }); };
  const kit = add(kitPreset('STUDIO')), bass = add(synthPreset('SUB BASS')), pad = add(synthPreset('WARM PAD'));
  const home = [60, 62, 50, 47, 52, 45], beat = phrase(kit, 32, [0, 4, 8, 12, 16, 20, 24, 28].map((k, i) => [k, i % 2 ? 62 : 60]).concat([[10, 60], [18, 60]], [2, 6, 14, 22, 26, 30].map((k) => [k, 65])));

  section('voices', () => home.forEach((h, v) => { const i = sing(v, 'Take me somewhere I have never been.'); line({ 0: chain(phrase(i, 32, [[0, 0], [3, 4], [6, 7], [8, 5], [11, 4], [14, 2], [16, 4], [20, 2], [24, 0]].map(([k, n]) => [k, h + n]).concat([[30, OFF]]))) }); }));
  section('legato', () => { for (const [v, h] of [[0, 60], [2, 50]]) { const i = sing(v, 'I feel alive tonight.', { vib: 170 }); line({ 0: chain(phrase(i, 48, [[0, 0], [4, 4], [7, 5], [8, 7], [11, 9, KEEP], [12, 7, KEEP], [14, 5, KEEP], [16, 4, KEEP], [20, 2], [24, 4], [28, 5, KEEP], [30, 4, KEEP], [32, 0, KEEP]].map(([k, n, f]) => [k, h + n, f]).concat([[44, OFF]]))) }); } });
  section('speech', () => { const text = 'Hello, how are you today?\nThe world keeps moving, even when I stand still.\nThrough the rain and through the fire.\nLet the rhythm carry me.', f = sing(0, text, { mode: 0, mood: 0 }), m = sing(4, text, { mode: 0, mood: 0 }); for (let l = 0; l < 4; l++) line({ 0: chain(phrase(l % 2 ? m : f, 32, [[0, l % 2 ? 47 : 57, { SYL: 128 + l }]])) }); });
  section('rap', () => { for (const [flow, density] of [[1, 85], [3, 128], [5, 128]]) { const i = sing(6, 'Step in time and never fall behind.\nEvery word is landing on the line.', { flow, density }); line({ 0: chain(phrase(i, 32, [[0, 49, { SYL: 128 }], [16, 49, { SYL: 129 }]])), 1: chain(beat) }); } });
  section('moods', () => { for (let mood = 0; mood < 6; mood++) { const i = sing(2, 'Nothing can change the way I love you.', { mood, much: 230 }); line({ 0: chain(phrase(i, 32, [[0, 0], [2, 0], [4, 2], [6, 4], [9, 2], [10, 0], [12, 7], [16, 5], [20, 4]].map(([k, n]) => [k, 50 + n]).concat([[30, OFF]]))) }); } });
  section('words', () => {
    line({ 0: chain(phrase(sing(0, 'Supercalifragilisticexpialidocious.', { mode: 0, mood: 0 }), 32, [[0, 57]])) }); line({ 0: chain(phrase(sing(4, 'Zoravellian. Moonshimmer.', { mode: 0, mood: 0 }), 32, [[0, 47]])) });
    line({ 0: chain(phrase(sing(0, 'Sha-ba-da-doo.'), 32, [[0, 60], [3, 64], [6, 67], [8, 72], [12, 71, KEEP], [14, 67, KEEP], [16, 69, KEEP], [24, OFF]])) }); line({ 0: chain(phrase(sing(3, 'Aaaaaah. Ooooooh.', { mood: 3 }), 32, [[0, 47], [14, OFF], [16, 52], [30, OFF]])) });
  });
  section('song', () => {
    const lead = sing(0, 'Under the midnight sky\nlet the rhythm carry me', { mood: 1, vol: 220 }), low = sing(2, 'Under the midnight sky\nlet the rhythm carry me', { mood: 1, pan: 90, vol: 165 });
    const a = [[0, 69], [2, 67], [4, 64], [6, 67], [8, 69], [12, 72], [18, 71, KEEP], [20, 69, KEEP], [28, OFF]], b = [[0, 65], [2, 67], [4, 69], [7, 67], [10, 65], [12, 64], [16, 67], [20, 69, KEEP], [28, OFF]];
    const bassLine = phrase(bass, 64, [[0, 33], [6, 33], [10, 45], [16, 29], [22, 29], [26, 41], [32, 24 + 12], [38, 36], [42, 48], [48, 31], [54, 31], [58, 43]]), chords = phrase(pad, 64, [[0, 57, { CHD: 0x20 }], [16, 53, { CHD: 0x10 }], [32, 48, { CHD: 0x10 }], [48, 55, { CHD: 0x10 }]]);
    const top = chain(phrase(lead, 32, a.map(([k, n, f]) => [k, n === OFF ? n : n, f])), phrase(lead, 32, b)), under = chain(phrase(low, 32, a.map(([k, n, f]) => [k, n === OFF ? n : n - 19 + (n % 12 === 9 ? 2 : 3), f])), phrase(low, 32, b.map(([k, n, f]) => [k, n === OFF ? n : n - 12, f])));
    line({ 0: top, 1: chain(beat, beat), 2: chain(bassLine), 3: chain(chords) }); line({ 0: top, 1: chain(beat, beat), 2: chain(bassLine), 3: chain(chords), 4: under });
  });
  return { project: migrateProject(p), sections };
}
/** One sentence by VOCODER and by SINGER, spoken and then sung. */
export function compare() {
  const p = emptyProject(), text = 'Take me somewhere I have never been.', tune = [[0, 0], [3, 4], [6, 7], [8, 5], [11, 4], [14, 2], [16, 4], [20, 2], [24, 0]].map(([k, n]) => [k, 60 + n]); p.name = 'VOCODER SINGER'; p.bpm = 96; p.phrases = {}; p.chains = {}; for (const row of p.song) row.fill(null);
  const vocoder = speechPresets[0](), says = singerPresets[4](), sings = singerPresets[0](); for (const o of [vocoder, says, sings]) o.text = text; Object.assign(says.p, { mode: 0, mood: 0 }); p.instruments = { 0: vocoder, 1: says, 2: sings };
  [[0, [[0, 60]]], [1, [[0, 47]]], [0, tune], [2, [...tune, [30, OFF]]]].forEach(([inst, notes], c) => { const x = Array.from({ length: 32 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] })); for (const [k, n] of notes) x[k] = { n, v: n === OFF ? null : 100, i: n === OFF ? null : inst, fx: [null, null, null] }; p.phrases[c] = x; p.chains[c] = Array.from({ length: 16 }, (_, i) => ({ p: i ? null : c, t: 0 })); p.song[c][0] = c; });
  return { project: migrateProject(p), sections: [{ name: 'vocoder', rows: [0, 4] }] };
}
if (globalThis.process?.argv?.[1]?.endsWith('testsong.mjs')) {
  const { writeFileSync } = await import('node:fs'), { makeProjectFile } = await import('../../js/state/transfer.js'), { project, sections } = build();
  if (process.argv[2]) writeFileSync(process.argv[2], makeProjectFile(project, [])); console.log(sections.map((s) => `${s.name}: rows ${s.rows[0].toString(16)} to ${(s.rows[1] - 1).toString(16)}`).join('\n'));
}
