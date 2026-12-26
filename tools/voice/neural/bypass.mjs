// Ablation: identical to E except that measured register means are used
// without learned corrections. Preserve all temporal and phase data.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { profiles } from '../../../js/audio/pm/vocal-data.js';
import { texture } from '../../../js/vox/texture.js';
import { NEAR } from '../../../js/vox/singers.js';
import { ITEMS, item } from '../refset.mjs';
import { load } from '../stages.mjs';

const vox = await load(fileURLToPath(new URL('../../../', import.meta.url)));
const output = process.argv[2], leads = [6, 5, 3, 4, 11, 12];
mkdirSync(output, { recursive: true });
const prepareWords = async options => {
  const words = await vox.prepareWords(options);
  const vowels = profiles[leads[options.voice]].vowels;
  for (const [i, syl] of words.syl.entries()) {
    const m = words.pieces[i].model;
    if (m) m.registers = vowels[NEAR[syl.core]].map(reg => texture(reg, false));
  }
  return words;
};
for (const voice of vox.SINGERS.keys()) {
  const x = await item({ ...vox, prepareWords }, voice, ITEMS.find(([id]) => id === 'melody'));
  writeFileSync(output + '/' + voice + '_melody.f32', Buffer.from(x.buffer));
}
