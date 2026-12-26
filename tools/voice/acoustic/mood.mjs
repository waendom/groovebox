import {load} from '../stages.mjs'; import {mkdirSync,writeFileSync} from 'node:fs';
const [,,R,D]=process.argv; mkdirSync(D,{recursive:true}); const X=await load(R);
for(const s of [0,1,2,3,4,5]){const w=await X.prepareWords({text:'[AA1]',voice:s}); const go=(n,o,own)=>{const v=new X.Voice(48000,{seed:3});Object.assign(v.c,X.controlsOf(s,o),{vib:0,scoop:0,drift:0},own);const x=X.renderLine(v,w.pieces,[{t:.2,note:X.SINGERS[s].note,syl:0,off:2.6}],{sr:48000,end:3});writeFileSync(`${D}/${s}_${n}.f32`,Buffer.from(x.buffer));};
 for(let m=0;m<6;m++)go('m'+m,{mood:m,much:.65}); if(s===0||s===2){for(const b of [0,.25,.5,.75,1])go('b'+b,{},{breath:b});for(const b of [0,.5,1])go('r'+b,{},{rough:b});for(const b of [0,1])go('p'+b,{},{power:b});for(const b of [0,1])go('t'+b,{},{tension:b});}}
