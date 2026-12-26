import {sing,DEMOS as D0,MORE} from './sing.mjs'; import {wav} from './say.mjs'; import {mkdirSync} from 'node:fs';
const DEMOS=[...D0,...MORE]; const V=JSON.parse(process.argv[2]); // name -> [singer, opts]
for(const [n,[s,o]] of Object.entries(V)){ mkdirSync('out/v_'+n,{recursive:true}); for(let d=0;d<DEMOS.length;d++){const{out}=await sing(s,...DEMOS[d],o); let m=0;for(const x of out)m=Math.max(m,Math.abs(x)); wav(out.map(x=>x*.8/m),48000,`out/v_${n}/${s}_${d}.wav`);}}
