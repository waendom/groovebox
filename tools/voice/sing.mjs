import {Voice} from '../../js/vox/core.js'; import {piecesOf} from '../../js/vox/pieces.js'; import {sayText} from '../../js/vox/g2p.js'; import {layOut} from '../../js/vox/syllables.js'; import {renderLine} from '../../js/vox/perform.js'; import {SINGERS,colour} from '../../js/vox/singers.js'; import {bankOf,wav} from './say.mjs'; import {mkdirSync,writeFileSync} from 'node:fs';
// tune: [note, beats, tied?]…
export async function sing(singer,text,tune,{bpm=100,much=null,c={},artic=.6,sr=48000,seed=5,oct=0}={}){
  const S=SINGERS[singer],bank=await bankOf(S.sex),syl=layOut(sayText(text).words,{sung:true}),P=piecesOf(bank,syl,{artic,loop:true,tidy:colour(bank,singer,much??S.hue,.8)}); const v=new Voice(sr,{seed}); Object.assign(v.c,S.use,c);
  const q=60/bpm,notes=[]; let t=.4,k=-1; for(const [n,b,tied] of tune){ if(n!=null){ if(!tied)k++; notes.push({t,note:n+S.note-60+oct,syl:k%syl.length,tied:!!tied,vel:.8}); } else if(notes.length) notes.at(-1).off=t; t+=b*q; } notes.at(-1).off=t;
  const out=renderLine(v,P,notes,{sr,end:t+.6}); return {out,notes,syl,P,sr}; }
export const DEMOS=[
 ['I feel alive. I feel alive tonight.',[[60,1],[62,1],[64,.5],[67,2.5],[64,1],[62,1],[60,.5],[62,.5],[64,.5],[60,3]]],
 ['Take me somewhere I have never been.',[[60,.5],[64,.5],[67,.5],[65,.5],[64,.5],[62,.5],[64,.5],[62,.5],[60,2]]],
 ['Let the rhythm carry me.',[[64,.5],[62,.5],[60,.5],[62,.5],[64,.5],[67,.5],[64,2]]],
 ['Under the midnight sky.',[[67,.5],[64,.5],[62,.5],[64,.75],[62,.75],[60,1],[62,.5,1],[64,1,1]]],
 ['Nothing can change the way I love you.',[[60,.5],[60,.5],[62,.5],[64,1],[62,.5],[60,1],[64,.5],[67,1],[64,2]]],
];
export const MORE=[
 ['Through the rain and through the fire.',[[60,.5],[62,.5],[64,1],[62,.5],[64,.5],[65,.5],[67,1.5],[64,1]]],
 ['Give me one more reason to stay.',[[67,.5],[65,.5],[64,1],[62,1],[60,.5],[62,.5],[64,.5],[60,2]]],
 ['The river runs down to the silver sea.',[[60,.5],[64,.5],[62,.5],[67,1],[65,1],[64,.5],[62,.5],[64,.5],[62,.5],[60,2]]],
 ['Dance with the shadows on the wall.',[[64,1],[62,.5],[60,.5],[64,.5],[67,.5],[65,.5],[64,.5],[60,2]]],
 ['Hold on to every dream you have.',[[67,1],[64,1],[62,.5],[60,.5],[62,.5],[64,1],[62,.5],[60,2]]],
];
if(process.argv[1]?.endsWith('sing.mjs')){const dir=process.argv[2]??'out/sing'; mkdirSync(dir,{recursive:true}); for(let s=0;s<6;s++)for(let d=0;d<DEMOS.length;d++){const{out}=await sing(s,...DEMOS[d]); let m=0;for(const x of out)m=Math.max(m,Math.abs(x)); wav(out.map(x=>x*.8/m),48000,`${dir}/${s}_${d}.wav`);} console.log('sung');}
