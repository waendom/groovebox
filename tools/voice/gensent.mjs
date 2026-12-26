import {lexicon,phoneCodes} from '../../js/audio/english-words.js'; import {syllablesOf} from '../../js/vox/syllables.js'; import {writeFileSync} from 'node:fs';
let seed=11; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const W=lexicon.trim().split(' ').map(e=>{const i=e.indexOf('=');return [e.slice(0,i),Array.from(e.slice(i+1),c=>phoneCodes[c])];}).filter(([w,p])=>/^[a-z]+$/.test(w)&&p.length>1&&p.length<9&&p.some(x=>/1/.test(x)));
const id=p=>p==='AH0'?'AX':p.replace(/\d/,''); const FN=[['the',['DH','AH0']],['a',['AH0']],['of',['AH0','V']],['and',['AH0','N','D']],['to',['T','AH0']],['in',['IH0','N']],['is',['IH0','Z']],['for',['F','ER0']],['with',['W','IH0','DH']],['his',['HH','IH0','Z']],['on',['AA1','N']],['at',['AE0','T']]];
const have=new Map(),need=9; const pairs=p=>p.slice(1).map((x,i)=>id(p[i])+' '+id(x)); const S=[];
// words that bring transitions we have too few of
for(let n=0;n<700;n++){ const words=[]; const k=5+Math.floor(rnd()*3); let last=null;
  for(let j=0;j<k;j++){ if(j&&rnd()<.33&&!FN.some(f=>f[1]===last)){last=FN[Math.floor(rnd()*FN.length)][1];words.push(last);continue;}
    let best=null; for(let t=0;t<260;t++){const [w,p]=W[Math.floor(rnd()*W.length)]; let s=0; for(const q of [...pairs(p),...(last?[id(last.at(-1))+' '+id(p[0])]:[])]) s+=Math.max(0,need-(have.get(q)??0)); s/=p.length**.6; if(!best||s>best.s)best={s,p};}
    last=best.p; words.push(last); }
  const ph=[],coda=[]; words.forEach((p,j)=>{const sy=syllablesOf(p); const c=sy.flatMap(s=>[...s.on.map(()=>0),0,...s.off.map(()=>1)]); const nx=words[j+1]; if(nx&&/^[AEIOU]/.test(nx[0])&&c.at(-1))c[c.length-1]=0; p.forEach((x,i)=>{ph.push(x);coda.push(c[i]);}); ph.push(j<words.length-1?' ':rnd()<.25?'?':'.');coda.push(0);});
  const f=ph.filter(x=>x!==' '); for(const q of pairs(f)) have.set(q,(have.get(q)??0)+1); S.push({ph,coda}); }
writeFileSync('sent.json',JSON.stringify(S)); const c=[...have.values()]; console.log(S.length,'sentences',S.reduce((a,s)=>a+s.ph.filter(x=>x!==' ').length,0),'sounds, pairs',have.size,'with 4+',c.filter(x=>x>=4).length,'8+',c.filter(x=>x>=8).length);
