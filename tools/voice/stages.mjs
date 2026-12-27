// The voice taken apart: node tools/voice/stages.mjs ROOT DIR [singer …]. One line sung and one spoken by every singer, each as
//   all    what the app plays        folds  only the tone (no hiss at all)      air   only what hisses
//   pulse  the vocal folds without a mouth                       mouth  the mouth hit by single clicks instead of folds
// ROOT is a checkout of this repository, so that two states can be laid side by side (the same text, notes and seeds): what
// was before 26.12.2026 is 33d8585. Raw 32 bit samples at 48 kHz, for measuring and for listening.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
export const LINES = { sung: ['Take me somewhere I have never been.', [0, 4, 7, 5, 4, 2, 4, 2, 0]], said: ['The world keeps moving, even when I stand still.'] };
export async function load(root) { const at = (f) => import(`${resolve(root)}/js/vox/${f}.js`), all = {}; for (const f of ['core', 'express', 'perform', 'words', 'singers', 'speech', 'tract']) Object.assign(all, await at(f).catch((e) => { if (f !== 'tract') throw e; return {}; })); return all; } // (no tract since version G: `stage` is for the versions before)
/** stage of a line by a singer → samples. o: { text, tune (semitones from home, one a syllable) | none = spoken, step (s), stage, seed, own (controls), up } */
export async function render(vox, singer, { text, tune = null, step = 0.45, stage = 'all', seed = 3, mood = 0, own = {}, up = 0 }) {
  const words = await vox.prepareWords({ text, voice: singer, sung: !!tune }), v = new vox.Voice(48000, { seed }), home = vox.SINGERS[singer].note + up; Object.assign(v.c, vox.controlsOf(singer, { mood }), own);
  const { tract } = v, voiced = tract.voiced.bind(tract), n = vox.BANDS;
  if (stage === 'folds') tract.noise = (_, out) => out.fill(0);
  if (stage === 'air' || stage === 'pulse' || stage === 'mouth') { if (stage !== 'air') tract.noise = (_, out) => out.fill(0); const flat = new Float64Array(n).fill(-3), rest = tract.voiced; tract.voiced = (shape, ...a) => (stage === 'air' ? a.find((x) => x?.length > 99).fill(0) : stage === 'pulse' ? voiced(flat, ...a) : rest.call(tract, shape, ...a)); }
  if (stage === 'mouth') { const { mag, pha } = tract.p; tract.p = { mag: mag.map(() => 0), pha: pha.map(() => 0) }; }
  let notes, end, melody = [];
  if (tune) { notes = words.syl.map((_, i) => ({ t: 0.4 + i * step, note: home + tune[i % tune.length], syl: i })); end = 0.4 + notes.length * step + 0.35; notes.at(-1).off = end; end += 0.5; }
  else { const s = vox.speak(words.syl); notes = s.beats.map((b) => ({ ...b, note: home - 5 })); end = s.end + 0.2; melody = s.melody; }
  return vox.renderLine(v, words.pieces, notes, { sr: 48000, end, melody });
}
if (process.argv[1]?.endsWith('stages.mjs')) {
  const [, , root, dir, ...only] = process.argv, vox = await load(root); mkdirSync(dir, { recursive: true });
  for (const s of only.length ? only.map(Number) : [0, 1, 2, 3, 4, 5]) for (const [name, [text, tune]] of Object.entries(LINES)) for (const stage of ['all', 'folds', 'air', 'pulse', 'mouth']) { const x = await render(vox, s, { text, tune, stage }); writeFileSync(`${dir}/${s}_${name}_${stage}.f32`, Buffer.from(x.buffer, x.byteOffset, x.length * 4)); }
}
