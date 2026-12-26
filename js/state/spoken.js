import {VOCAL_PRESETS} from './presets.js';
import {defaults,SAMPLER_PARAMS,SINGER_PARAMS,VOWELS} from './schema.js';
export const isVocalPage=type=>type==='choir'||type==='vocoder';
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
export const speechPresets=[
  ['SPEECH','I owe you.',0],['CARRIER','I owe you.',1],
  ['RHYTHM','One, two, three, four.',1],['LISTEN','Listen to the sound of the rain.',0],
].map(([name,text,tone])=>()=>({type:'vocoder',name,text,tone,note:60,
  p:{...defaults(SAMPLER_PARAMS),d:255,r:34}}));

export function restoreVocalPage(o){
  if(o.type==='choir'){
    const base=choirPresets[0]();
    o.p={...base.p,...o.p,model:base.p.model,voice:4,direct:255,cast:0};
    o.p.balance=Number.isFinite(o.p.balance)?Math.min(255,Math.max(0,Math.round(o.p.balance))):128;
    o.p.vowel=Number.isInteger(o.p.vowel)&&o.p.vowel>=0&&o.p.vowel<5?o.p.vowel:0;
    o.mods.forEach(m=>{if(m.dest==='direct')m.type='off';});
  }else if(o.type==='vocoder'){
    o.text=typeof o.text==='string'&&o.text.trim()?o.text.trim().slice(0,220):'I owe you.';
    o.tone=+(o.tone===1);
    o.p={...speechPresets[0]().p,...o.p,play:0,slice:0};
    for(const d of SAMPLER_PARAMS)if(!Number.isInteger(o.p[d.k])||o.p[d.k]<0||o.p[d.k]>d.max)o.p[d.k]=d.def;
  }
}

/* ---------- SINGER ---------- the six voices singing, then three ways to use them */
const singer = (name, voice, text, p = {}) => () => ({ type: 'singer', name, text, p: { ...defaults(SINGER_PARAMS), voice, ...p } });
export const singerPresets = [
  singer('SOUL F', 0, 'I feel alive tonight.', { mood: 1 }), singer('EDGE F', 1, 'Turn it up and let it burn.', { mood: 5 }),
  singer('SOUL M', 2, 'Take me where the river goes.', { mood: 1 }), singer('VELVET M', 3, 'Slowly falls the summer rain.', { mood: 3, much: 110 }),
  singer('CLEAR M', 4, 'Under the midnight sky.'), singer('SMOKE M', 5, 'Leave a light on in the hall.', { mood: 2 }),
  singer('RAPPER', 4, 'Step in time and never fall behind.\nEvery word is landing on the line.', { mode: 1, flow: 5, density: 128, accent: 190, mood: 4, much: 90 }),
  singer('NARRATOR', 3, 'Listen. The night is only beginning.', { mode: 0 }),
  singer('WHISPER', 0, 'Come a little closer.', { mode: 0, mood: 3, much: 255, breath: 220 }),
];
