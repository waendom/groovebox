import {VOCAL_PRESETS} from './presets.js';
import {defaults,SINGER_PARAMS,TEXT_MAX,VOCAL_MODEL,VOWELS} from './schema.js';
// VOCAL (this choir and two solo voices, made from recordings) is not offered any more: SINGER has choirs that sing words.
// Songs that have one keep it, with its page.
export const isVocalPage=type=>type==='choir';
/** A voice made from recordings: the choir or a solo voice of VOCAL. */
export const isRecorded=inst=>inst?.type==='choir'||(inst?.type==='acoustic'&&inst.p?.model===VOCAL_MODEL);
export const choirPresets=VOWELS.map((v,i)=>()=>{
  const o=VOCAL_PRESETS[20+i]();
  o.type='choir';o.name='CHOIR '+v;o.label=o.name;
  o.p.direct=255;o.p.balance=128;
  return o;
});
// The presets of the type VOCAL: one of each voice. Vowel, voice mix, breath and the rest are knobs and sliders.
// A solo voice runs on the ACOUSTIC engine (its model VOCAL): it loads as type 'acoustic'.
export const voicePresets=[
  ['CHOIR','CHOIR',choirPresets[0]],['SOLO MALE','SOLO M',VOCAL_PRESETS[0]],['SOLO FEMALE','SOLO F',VOCAL_PRESETS[VOWELS.length]],
].map(([label,name,make])=>()=>({...make(),name,label}));
/**
 * VOCODER (until 12/2026) said a line with every note. In older songs it becomes a SINGER in mode SPEAK with the same words:
 * its key 60 was the normal voice, which here is a man's 50. How it was mixed stays, its robot sound is gone.
 */
export function fromVocoder(o){
  const old=o.p??{},keep=Object.fromEntries(['vol','pan','cutoff','reso','route'].filter(k=>Number.isInteger(old[k])).map(k=>[k,old[k]]));
  o.type='singer';
  o.text=(typeof o.text==='string'&&o.text.trim()?o.text:'I owe you.').replace(/\s+/g,' ').trim().slice(0,TEXT_MAX);
  o.p={...defaults(SINGER_PARAMS),voice:4,mode:0,...keep,tune:Math.min(48,Math.max(0,14+(Number.isInteger(old.tune)?old.tune-24:0)))};
  if(o.p.cutoff!==255&&!old.fmode)o.p.cutoff=255; // (its filter was off)
  for(const k of ['tone','macros','trimDb'])delete o[k];
  return o;
}

export function restoreVocalPage(o){
  if(o.type==='choir'){
    const base=choirPresets[0]();
    o.p={...base.p,...o.p,model:base.p.model,voice:4,direct:255,cast:0};
    o.p.balance=Number.isFinite(o.p.balance)?Math.min(255,Math.max(0,Math.round(o.p.balance))):128;
    o.p.vowel=Number.isInteger(o.p.vowel)&&o.p.vowel>=0&&o.p.vowel<5?o.p.vowel:0;
    o.mods.forEach(m=>{if(m.dest==='direct')m.type='off';});
  }
}

/* ---------- SINGER ---------- the six voices singing, then three ways to use them */
const singer = (name, voice, text, p = {}) => () => ({ type: 'singer', name, text, p: { ...defaults(SINGER_PARAMS), voice, ...p } });
export const singerPresets = [
  singer('SOUL F', 0, 'I feel alive tonight.', { mood: 1 }), singer('EDGE F', 1, 'Turn it up and let it burn.', { mood: 5 }),
  singer('SOUL M', 2, 'Take me where the river goes.', { mood: 1 }), singer('VELVET M', 3, 'Slowly falls the summer rain.', { mood: 3, much: 110 }),
  singer('CLEAR M', 4, 'Under the midnight sky.'), singer('SMOKE M', 5, 'Leave a light on in the hall.', { mood: 2 }),
  singer('CHOIR', 6, 'We are the light upon the water.', { drift: 160, vib: 116 }), singer('CHOIR F', 7, 'Morning is calling over the hill.', { drift: 160, vib: 116 }), singer('CHOIR M', 8, 'Home is a long, long way to go.', { drift: 160, vib: 116 }),
  singer('RAPPER', 4, 'Step in time and never fall behind.\nEvery word is landing on the line.', { mode: 1, flow: 5, density: 128, accent: 190, mood: 4, much: 90 }),
  singer('NARRATOR', 3, 'Listen. The night is only beginning.', { mode: 0 }),
  singer('WHISPER', 0, 'Come a little closer.', { mode: 0, mood: 3, much: 255, breath: 220 }),
];
