// English phrase renderer. Only imported when making a speech sample.
// Two half-phones per diphone, with the original consonant release and
// vowel approach intact. No network, native TTS, or work on the audio thread.
import {lexicon,phoneCodes,diphones,lpcMin,lpcRange,offsets,predictors,excitation} from './english-data.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const supported=new Set(Object.values(phoneCodes).map(s=>s.replace(/[012]/,'')));
const weak=new Set('a an the and but of to for in at on from or as is was are has have that can'.split(' '));
const lengths={AA:146,AE:139,AH:103,AO:144,AW:181,AY:155,EH:115,ER:136,EY:154,IH:92,IY:131,OW:161,OY:183,UH:111,UW:151,
 B:69,CH:111,D:61,DH:54,F:92,G:72,HH:64,JH:98,K:82,L:72,M:80,N:70,NG:87,P:79,R:67,S:104,SH:115,T:73,TH:89,V:65,W:72,Y:72,Z:85,ZH:93};
const spell=['EY1','B IY1','S IY1','D IY1','IY1','EH1 F','JH IY1','EY1 CH','AY1','JH EY1','K EY1','EH1 L','EH1 M','EH1 N','OW1','P IY1','K Y UW1','AA1 R','EH1 S','T IY1','Y UW1','V IY1','D AH1 B AH0 L Y UW0','EH1 K S','W AY1','Z IY1'];
const digits='zero one two three four five six seven eight nine'.split(' ');
function lookup(w) {
  const pos=lexicon.indexOf(' '+w+'=');
  if(pos<0)return null;
  const i=pos+w.length+2;
  return Array.from(lexicon.slice(i,lexicon.indexOf(' ',i)),c=>phoneCodes[c]);
}
export function transcribe(text) {
  if(typeof text!=='string'||!text.trim()||text.length>220)throw Error('Use 1–220 characters');
  const chunks=text.toLowerCase().replaceAll('’',"'").replaceAll('-',' ').match(/[a-z']+|\d|[.,?!:;]+|[^\s]/g)??[];
  const words=[],unknown=[];
  for(const item of chunks) {
    if(/^[.,?!:;]/.test(item)){
      if(words.length)words.at(-1).punct=item;
      continue;
    }
    const w=/^[0-9]$/.test(item)?digits[Number(item)]:item;
    if(!/^[a-z']+$/.test(w)||!/[a-z]/.test(w)) throw Error('Use English text or ARPAbet');
    let phones=lookup(w);
    if(!phones){
      unknown.push(w);
      phones=w.replaceAll("'","").split('').flatMap(c=>spell[c.charCodeAt(0)-97].split(' '));
    }
    words.push({w,phones,punct:''});
  }
  if(!words.length)throw Error('Enter some English words');
  return {words,unknown};
}

function parsePhones(text) {
  if(typeof text!=='string'||!text.trim()||text.length>800)throw Error('Enter ARPAbet phones');
  const words=text.trim().toUpperCase().split(/\s*\|\s*/).map(s=>{
    const punct=s.match(/[.,?!;:]$/)?.[0]??'';
    const phones=s.replace(/[.,?!;:]$/,'').trim().split(/\s+/).map(t=>{
      const id=t.replace(/[012]$/,'');
      if(!supported.has(id)||(!/^[AEIOU]/.test(id)&&t!==id))throw Error('Unknown phone '+t);
      return /^[AEIOU]/.test(id)&&t===id?t+'1':t;
    });
    return {w:'',phones,punct};
  });
  return {words,unknown:[]};
}
function bytes(rows) {
  const data=new Uint8Array(rows.length*3072);
  let p=0;
  for(const row of rows){
    const s=atob(row);
    for(let i=0;i<s.length;i++)data[p++]=s.charCodeAt(i);
  }
  return data.subarray(0,p);
}
let bank;
function loadBank() {
  if(bank)return bank;
  const exc=bytes(excitation), lpc=new DataView(bytes(predictors).buffer);
  const pos=new DataView(bytes(offsets).buffer);
  const mu=Float64Array.from({length:256},(_,i)=>{
    const x=i^255;
    return ((x&128)?-1:1)*((((x&15)*8+132)<<((x>>4)&7))-132)/32768;
  });
  return bank={exc,lpc,pos,mu};
}
function unit(a,b,left) {
  const pair=diphones[a+'-'+b];
  if(pair && pair[left?1:2]) return pair;
  // Rare or impossible clusters may have only one side in the database.
  // Never substitute an unrelated whole word for a missing context.
  const key=left?a:b;
  return (left?diphones[key+'-pau']:diphones['pau-'+key])??
    (left?diphones[key+'-ah']:diphones['ah-'+key])??diphones[key+'-'+key];
}
function plan(words,rate) {
  const events=[];
  let time=0, clause=0;
  function pause(ms) {
    events.push({start:time,end:time+=ms,key:'pau'});
  }
  pause(85);
  for(const [j,word] of words.entries()){
    const last=j===words.length-1||!!word.punct;
    const reduced=weak.has(word.w)&&!last&&words.length>2;
    const prev=words[j-1];
    const short=word.phones.length<=2;
    if(prev&&!prev.punct){
      const hiatus=/[012]$/.test(prev.phones.at(-1))&&/^[AEIOU]/.test(word.phones[0]);
      if(hiatus)pause(72/rate);
    }
    for(const [k,token] of word.phones.entries()){
      const id=token.replace(/[012]$/,''), vowel=/^[AEIOU]/.test(id);
      const stress=vowel ? (reduced?0:Number(token.at(-1))) : 0;
      const key=id==='AH'&&!stress?'ax':id.toLowerCase();
      const tail=k===word.phones.length-1;
      const stressScale=vowel?(stress===1?1.12:stress===2?.94:.74):1;
      const ms=lengths[id]*stressScale*(reduced?.81:1)*(last&&tail?1.13:1)*
        (short&&vowel&&!reduced?1.02:1)*(tail&&vowel?1.02:1)/rate;
      events.push({key,id,start:time,end:time+=ms,stress,vowel,word:j,clause,last,tail,
        reduced,question:word.punct.includes('?'),strong:word.punct.includes('!')});
    }

    if(word.punct&&j<words.length-1){pause(/[.!?]/.test(word.punct)?335:182);clause=j+1;}
  }
  pause(180);
  if(time>29500)throw Error('Shorten the phrase to under 29 seconds');
  return events;
}

// Continuous pitch targets around stressed nuclei. Neighbours share
// continuous Gaussian accent curves across the phone boundaries.
function prosody(events) {
  const accents=[];
  const ends=new Map();
  for(const e of events)if(e.key!=='pau'){
    ends.set(e.clause,e);
    if(e.stress) accents.push({center:e.start+.39*(e.end-e.start),amount:e.stress===2?.66:e.last?.98:1.55+.48*Math.sin(2.1*e.word)});
  }
  return (e,t)=>{
    let st=.65-.41*Math.min(6,e.word-e.clause);
    for(const a of accents) {
      const dt=t-a.center;
      if(Math.abs(dt)<365)st+=a.amount*Math.exp(-.5*(dt/85)**2);
    }
    const end=ends.get(e.clause);
    const u=clamp(1-(end.end-t)/285,0,1);
    st+=(end.question?5.1:end.strong?-3.8:-2.75)*u*u*(3-2*u);
    return st+.17*Math.sin(.014*t)+.095*Math.sin(.037*t);
  };
}
export function speakEnglish(text,{phones=false,rate=1,pitch=0,bright=false}={}) {
  if(!Number.isFinite(rate)||!Number.isFinite(pitch))throw Error('Invalid controls');
  const {words,unknown}=phones?parsePhones(text):transcribe(text);
  const events=plan(words,clamp(rate,.65,1.5));
  const {exc,lpc,pos,mu}=loadBank();
  // Raise tract resonances separately from glottal pitch for a brighter
  // register. This remains a transformation of one English speaker.
  const sr=bright?17920:16000;
  const f0=(bright?163:111)*2**(clamp(pitch,-6,6)/12);
  const tune=prosody(events);
  const out=new Float32Array(Math.round(events.at(-1).end*sr/1000));
  const c=new Float64Array(16), h=new Float64Array(16);
  let index=0, carry=0, peak=0, hp=0, last=0;
  for(let i=1;i<events.length-1;i++){
    const e=events[i], left=events[i-1].key, right=events[i+1].key;
    if(e.key==='pau'){h.fill(0);hp=last=0;continue;}
    const incoming=unit(left,e.key,false), outgoing=unit(e.key,right,true);
    const split=clamp(incoming[2]/(incoming[2]+outgoing[1]),.32,.68);
    const start=Math.round(sr*e.start/1000), end=Math.round(sr*e.end/1000);
    const begin=left==='pau'?start:index;
    index=begin;
    while(index<end) {
      const t=1000*index/sr, phase=clamp((index-start)/(end-start),0,.999999);
      const first=phase<split;
      const pair=first?incoming:outgoing;
      const fraction=first?phase/split:(phase-split)/(1-split);
      const row=pair[0]+(first?pair[1]:0)+Math.floor(fraction*pair[first?2:1]);
      const from=pos.getUint32(4*row,true), to=pos.getUint32(4*row+4,true);
      const native=to-from;
      const unvoiced=/^(F|K|P|S|SH|T|TH|HH|CH)$/.test(e.id);
      const period=(unvoiced?native:sr/(f0*2**(tune(e,t)/12)))+carry;
      let n=Math.round(period); carry=period-n;
      if(right==='pau')n=Math.min(n,end-index);
      const cursor=from+Math.round(.42*(native-n));
      for(let k=0;k<16;k++)c[k]=lpc.getUint16(32*row+2*k,true)*lpcRange/65535+lpcMin;
      // Preserve filter memory across both halves of each voiced phone.
      for(let j=0;j<n;j++){
        const a=cursor+j;
        let y=a>=from&&a<to?mu[exc[a]]:0;
        for(let k=0;k<16;k++)y+=c[k]*h[k];
        for(let k=15;k>0;k--)h[k]=h[k-1];
        h[0]=y;
        hp=y-last+.986*hp;last=y;
        const frame=index+j;
        const env=Math.min(1,left==='pau'?(frame-start)/(sr*.008):1,right==='pau'?(end-frame-1)/(sr*.015):1);
        // Duck the laryngeal source before a word-initial glide instead
        // of restarting the frication and release of a silence diphone.
        const value=hp*env*(
          right==='y' && e.tail && e.vowel ? .36+.64*clamp((end-frame)/(sr*.052),0,1) :
          e.key==='y' && events[i-1].word!==e.word ? .36+.64*clamp((frame-start)/(sr*.026),0,1) : 1);
        out[frame]=value;
        peak=Math.max(peak,Math.abs(value));
      }
      index+=n;
    }
  }
  if(!Number.isFinite(peak)||peak<1e-8)throw Error('Could not render phrase');
  const scale=Math.min(3,.81/peak);
  for(let i=0;i<out.length;i++)out[i]*=scale;
  return {samples:out,sr,unknown,events,peak,pronunciation:words.map(x=>x.phones.join(' ')+x.punct).join(' | ')};
}
