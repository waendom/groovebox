import {render} from '../../tests/vocal-render.mjs'; import {VOCAL_PRESETS} from '../../js/state/presets.js'; import {wav} from './say.mjs';
const CAST=['SOUL','VELVET','EDGE','AMBER','CLEAR','SMOKE'];
for(const [sex,base,notes] of [['m',0,[45,50,55]],['f',5,[57,62,67]]]) for(let c=0;c<6;c++) for(let v=0;v<5;v++) for(const n of notes){ const p=VOCAL_PRESETS[base+v](); p.p.cast=c; p.p.direct=255; const {out}=render(p,{note:n,duration:1.3,gate:1.25}); wav(out,48000,`cast/${sex}${c}${v}_${n}.wav`); }
console.log(VOCAL_PRESETS[0]().name,VOCAL_PRESETS[0]().p.vowel,VOCAL_PRESETS[5]().name,VOCAL_PRESETS[7]().p.vowel);
