// Local, adapted VocalSet takes from the project's VOCAL instrument.
// Export one time-aligned pitch grid per clip, never song audio.
import { mkdirSync, writeFileSync } from 'node:fs';
import { profiles } from '../../../js/audio/pm/vocal-data.js';
import { grains } from '../../../js/audio/pm/vocal-grains.js';
import { load } from '../stages.mjs';
import { analyseRegister, texture } from '../../../js/vox/texture.js';

const [,, root, dir] = process.argv;
const { Voice, START, controlsOf, prepareWords } = await load(root);
const leads = [6, 5, 3, 4, 11, 12], ids = ['AA', 'EH', 'IY', 'OW', 'UW'];
const sr = 48000;
mkdirSync(dir, { recursive: true });
const index = [];
for (const [i,g] of grains.entries()) {
  if (!g) continue;
  const id = Math.floor(i / 15), v = Math.floor(i / 3) % 5, r = i % 3;
  const voice = leads.indexOf(id);
  const reg = profiles[id].vowels[v][r];
  const { hz, period, count } = g;
  index.push({ i, id, v, r, voice, hz, period, count, n:reg.n, features:analyseRegister(reg).map(row => row.features) });
  writeFileSync(dir+'/'+i+'.pcm', Buffer.from(g.pcm.buffer));
  if (process.env.DATA_ONLY || voice < 0) continue;
  const { pieces } = await prepareWords({ text:'[' + ids[v] + '1]', voice });
  if (process.env.DIRECT) pieces[0].model.registers = profiles[id].vowels[v].map(r => texture(r, false));
  const a = new Voice(sr, { seed:13 });
  a.words(pieces);
  Object.assign(a.c, controlsOf(voice), { vib:0, drift:0, scoop:0, fall:0 });
  a.command(START, 0, 0, 0.1, 0.8);
  const x = new Float32Array(64 * Math.ceil(sr * 1.15 / 64));
  a.process(x, x.length, 0, 69 + 12 * Math.log2(hz / 440));
  if (!x.every(Number.isFinite)) throw Error('bad audio');
  writeFileSync(dir+'/'+i+'.f32', Buffer.from(x.buffer));
}
writeFileSync(dir+'/index.json', JSON.stringify(index));
