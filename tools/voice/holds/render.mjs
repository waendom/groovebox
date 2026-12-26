// Render on the pitch of each real take. Optional separate runs isolate motion.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { load } from '../stages.mjs';
const [,, root, corpus, out, mode = 'normal'] = process.argv;
const { Voice, START, controlsOf, prepareWords } = await load(root);
const seed = Number(process.env.SEED ?? 13), mood = Number(process.env.MOOD ?? 0);
const sr = 48000, records = JSON.parse(readFileSync(corpus + '/holds.json'));
const phones = {a:'AA',e:'EH',i:'IY',o:'OW',u:'UW'};
mkdirSync(out, { recursive:true });
for (const rec of records) {
  const {voice, vowel, hz, i, register} = rec;
  if (voice < 0 || (mode !== 'normal' && register !== 0)) continue;
  const { pieces } = await prepareWords({text:'[' + phones[vowel] + '1]', voice});
  const v = new Voice(sr, {seed});
  if (mode === 'fixed') for (const r of pieces[0].model.registers) r.data.fill(0);
  v.words(pieces);
  Object.assign(v.c, controlsOf(voice, {mood}));
  if (mode === 'dry' || mode === 'fixed') Object.assign(v.c, {vib:0, drift:0, scoop:0});
  v.command(START, 0, 0, 0.1, 0.8);
  const x = new Float32Array(sr * (register === 0 && mode === 'normal' ? 7 : 3));
  v.process(x, x.length, 0, 69 + 12 * Math.log2(hz / 440));
  if (!x.every(Number.isFinite)) throw Error('bad audio');
  writeFileSync(out + '/' + i + '.f32', Buffer.from(x.buffer));
}
