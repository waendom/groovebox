// node feed.mjs ROOT JOB.json OUT.f32 : F's own core and mouth, fed with data from a recording
import { readFileSync, writeFileSync } from 'node:fs';
const [,, root, job, out] = process.argv, J = JSON.parse(readFileSync(job)), im = (f) => import(`${root}/js/vox/${f}`);
const { Voice, START, JOIN, END } = await im('core.js'), { controlsOf } = await im('express.js'), { prepareWords } = await im('words.js'), { Mouth } = await im('mouth.js'), { BANDS } = await im('tract.js'), { clean } = await im('clean.js'), { colour, SINGERS } = await im('singers.js'), { loudness } = await im('tract.js');
const sr = 48000, N = Math.ceil((J.len ?? J.n) / 64) * 64, x = new Float32Array(N), v = new Voice(sr, { seed: 7 }); Object.assign(v.c, controlsOf(J.voice));
const mouthOf = async (sex) => new Mouth((await im(sex === 'f' ? 'voice-f.js' : 'voice-m.js')).voice);
const f32 = (a) => Float32Array.from(a);
const at = (t) => { const k = Math.min(J.f0.length - 1, Math.max(0, t * 200)), i = k | 0, u = k - i, a = J.f0[i], b = J.f0[Math.min(J.f0.length - 1, i + 1)]; return 69 + 12 * Math.log2((a + (b - a) * u) / 440); };
const run = (note, cmds) => { let q = 0; for (let o = 0; o < N; o += 64) { const t = o / sr; while (q < cmds.length && cmds[q].at <= t) { const c = cmds[q++]; v.command(c.kind, c.syl, t, Math.max(t, c.beat), 0.8, c.room ?? 1); } v.process(x.subarray(o, o + 64), 64, t, note(t)); } };
if (J.mode === 'ideal' || J.mode === 'mouth') {
  let S, A, V, n;
  if (J.mode === 'ideal') ({ n } = J), S = f32(J.S), A = f32(J.A), V = f32(J.V);
  else { const mouth = await mouthOf(SINGERS[J.voice].sex), r = mouth.frames(J.units, 0.6); ({ n } = r); S = r.S; A = r.A; V = r.V; const ids = J.units.map((u) => u.id); try { clean(S, A, V, n, r.who, ids); } catch (e) { console.error('clean', e.message); } if (J.tidy) colour(mouth, J.voice, SINGERS[J.voice].hue, 0.8)(S, n, r.who, ids, V); }
  Object.assign(v.c, { vib: 0, scoop: 0, drift: 0, fall: 0, rough: 0, port: 0 }); v.words([{ start: { n, S, A, V, D: new Float32Array(n).fill(0.005), W: new Float32Array(n).fill(1), beat: 0 } }]); v.st = at(0);
  v.command(START, 0, 0, 0, 0.8); run(at, []);
} else { // whole F: its own articulation, transitions and holds; times of the vowels and, if J.real, the pitch from the recording
  const lines = [], cmds = [], notes = []; let k = 0;
  for (const ph of J.phrases) { const w = await prepareWords({ text: ph.text, voice: J.voice }); const syl = w.syl, m = Math.min(syl.length, ph.vowels.length); if (syl.length !== ph.vowels.length) console.error('vowels', syl.length, ph.vowels.length, ph.text); 
    for (let i = 0; i < m; i++) { lines.push({ ...w.pieces[i], next: k + i + 1 }); const y = ph.vowels[i], p = w.pieces[i]; const pre = i ? (w.pieces[i - 1].join ? 0.1 : 0.1) : 0.12; const D = (q) => { let s = 0; for (let f = 0; f < q.beat; f++) s += q.D[f]; return s; }; const q = i ? w.pieces[i - 1].join : p.start; const lead = q ? D(q) : 0.1; cmds.push({ at: y.t - lead, beat: y.t, kind: i ? JOIN : START, syl: i ? k + i - 1 : k + i }); notes.push({ t: y.t - 0.04, note: y.note }); }
    cmds.push({ at: ph.end - 0.05, beat: ph.end, kind: END, syl: k + m - 1 }); k += m; }
  cmds.sort((a, b) => a.at - b.at); v.words(lines); if (J.real) Object.assign(v.c, { vib: 0, scoop: 0, drift: 0, fall: 0, port: 0 });
  run(J.real ? at : (t) => { let r = notes[0]?.note ?? 60; for (const q of notes) if (q.t <= t) r = q.note; return r; }, cmds);
}
writeFileSync(out, Buffer.from(x.buffer));
