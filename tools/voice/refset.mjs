// The reference lines, always the same: node tools/voice/refset.mjs ROOT DIR. Every singer: held vowels, voiced and unvoiced
// consonants, plosives, soft, loud, two feelings, fast, slow, low, high, a melody. Same texts, notes, controls and seeds for every
// state of the engine; ROOT is the checkout to render (the state before 26.12.2026 is 33d8585). recordings.py runs both; refset.py makes WAV files of
// equal loudness and a table of measures from two such folders.
import { mkdirSync, writeFileSync } from 'node:fs';
import { load } from './stages.mjs';
const TUNE = [0, 4, 7, 5, 4, 2, 4, 2, 0];
export const ITEMS = [
  ['vowels', '[AA1] [IY1] [UW1]', { tune: [0, 0, 0], step: 1.3, split: true }], ['voiced', 'Moving waves and lazy days.', {}], ['unvoiced', 'She sells fresh fish.', {}], ['plosives', 'Pack a big black kit bag.', {}],
  ['soft', 'Come a little closer.', { mood: 3, vel: 0.35, own: { power: 0.25 } }], ['loud', 'Turn it up and let it burn!', { mood: 5, vel: 1, own: { power: 0.95 } }], ['sad', 'Leave a light on in the hall.', { mood: 2 }], ['angry', 'I will not go down without a fight.', { mood: 4 }],
  ['fast', 'The world keeps moving, even when I stand still.', { rate: 1.45 }], ['slow', 'Through the rain and through the fire.', { rate: 0.75 }], ['low', 'Under the midnight sky.', { tune: TUNE, up: -8 }], ['high', 'Under the midnight sky.', { tune: TUNE, up: 8 }], ['melody', 'Take me somewhere I have never been.', { tune: TUNE, mood: 1 }],
];
export async function item(vox, s, [, text, { tune = null, step = 0.45, split = false, mood = 0, vel = 0.8, own = {}, rate = 1, up = 0 }], seed = 11) {
  const words = await vox.prepareWords({ text, voice: s, sung: !!tune }), v = new vox.Voice(48000, { seed }), home = vox.SINGERS[s].note + up; Object.assign(v.c, vox.controlsOf(s, { mood }), own); let notes, end, melody = [];
  if (tune) { notes = words.syl.map((_, i) => ({ t: 0.35 + i * step, note: home + tune[i % tune.length], syl: i, vel, ...(split ? { off: 0.35 + (i + 1) * step - 0.25 } : {}) })); end = 0.35 + notes.length * step + 0.3; if (!split) notes.at(-1).off = end; end += 0.35; }
  else { const x = vox.speak(words.syl, { rate }); notes = x.beats.map((b) => ({ ...b, note: home - 5, vel })); end = x.end + 0.1; melody = x.melody; }
  return vox.renderLine(v, words.pieces, notes, { sr: 48000, end, melody });
}
if (process.argv[1]?.endsWith('refset.mjs')) { const [, , root, dir] = process.argv, vox = await load(root); mkdirSync(dir, { recursive: true }); for (let s = 0; s < 6; s++) for (const it of ITEMS) { const x = await item(vox, s, it); writeFileSync(`${dir}/${s}_${it[0]}.f32`, Buffer.from(x.buffer, x.byteOffset, x.length * 4)); } }
