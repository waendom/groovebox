import {lexicon,phoneCodes} from '../../../js/audio/english-words.js'; import {writeFileSync} from 'node:fs';
const o=lexicon.trim().split(' ').map(e=>{const i=e.indexOf('=');return e.slice(0,i)+'\t'+Array.from(e.slice(i+1),c=>phoneCodes[c]).join(' ');}); writeFileSync('g2p/cmu.tsv',o.join('\n')); console.log(o.length,o.slice(5000,5010));
