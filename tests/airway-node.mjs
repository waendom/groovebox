import assert from 'node:assert/strict';
import { airway, articulate, response, excite } from '../js/audio/pm/airway.js';
import { ARTICULATORS } from '../js/audio/pm/articulators.js';
import { VOCAL_PRESETS } from '../js/state/presets.js';
import { acousticParams, VOCAL_MODEL } from '../js/state/schema.js';
import { MOD_DEST_NAMES, MOD_SCALE } from '../js/state/mods.js';
import { migrateInst } from '../js/state/migrate.js';
import { render } from './vocal-render.mjs';

const defaults=Object.fromEntries(ARTICULATORS.map(([k,,d])=>[k,d/255]));
const target=[
  [[735,1275],[388,2050],[265,2220],[515,970],[310,805]],
  [[865,1480],[465,2340],[305,2560],[580,1100],[345,900]],
];
for (const sex of [0,1]) {
  const measured=[];
  for(let vowel=0;vowel<5;vowel++) {
    const t=airway();
    articulate(t,{...defaults,nasal:0},vowel,!!sex,.02,true,.68,0,0,1);
    const peaks=[];
    let last=0, rising=false;
    for(let hz=80;hz<3000;hz+=2) {
      const z=response(t,hz);
      if(z<last && rising) peaks.push(hz-2);
      rising=z>last; last=z;
    }
    const pair=peaks.slice(0,2);
    measured.push(pair);
    assert.equal(pair.length,2);
    pair.forEach((f,i)=>assert.ok(Math.abs(f-target[sex][vowel][i])<45));
  }
  console.log('Tract F1/F2 in Hz, AEIOU',sex,measured);
}
const old=migrateInst({type:'acoustic',p:{model:VOCAL_MODEL}});
const reference=VOCAL_PRESETS[0]();
const rms=x=>Math.sqrt(x.reduce((a,b)=>a+b*b,0)/x.length);
for(const [key,,def] of ARTICULATORS) {
  assert.equal(old.p[key],def);
  assert.ok(MOD_DEST_NAMES[key] && MOD_SCALE[key]===1);
  assert.ok(acousticParams(VOCAL_MODEL).some(d=>d.k===key));
  for(let i=0;i<VOCAL_MODEL;i++) assert.ok(!acousticParams(i).some(d=>d.k===key));
  const test = x => render(reference,{duration:.7,change(t,p){ if(t>.18)p[key][0]=x; }}).out;
  const a=test(0), b=test(1);
  const delta=rms(a.map((x,i)=>x-b[i]));
  assert.ok(delta>.001,key+' inaudible '+delta);
  console.log(key,'change RMS',delta.toFixed(4));
}
// Perturb every articulator, including the branch, while the tract rings.
for(let mask=0;mask<(1<<ARTICULATORS.length);mask++) {
  const t=airway(), k={};
  ARTICULATORS.forEach(([key],i)=>{k[key]=(mask>>i)&1;});
  for(let vowel=0;vowel<5;vowel++) {
    articulate(t,k,vowel,!!(mask&1),.012,true,mask%2,0,0,1);
    excite(t,80+mask*2,9,.2+(mask%3)*.4,.51,.5,1);
    assert.ok(t.area.every(a=>a>0 && a<=10));
    assert.ok(t.level.every(Number.isFinite) && t.phase.every(Number.isFinite));
    const energy=t.level.reduce((a,b)=>a+b*b,0);
    assert.ok(Math.abs(energy-1)<.00001);
  }
}
for(const sr of [44100,48000])for(const index of [0,5,10,15,20]) {
  const x=VOCAL_PRESETS[index]();
  const {out,right,processor}=render(x,{sr,duration:5,gate:4.4,stereo:true,change(t,p){
    p.vowel[0]=(t*5|0)%5;
    p.m5[0]=.5+.5*Math.sin(t*7);
    ARTICULATORS.forEach(([key],i)=>{p[key][0]=.5+.5*Math.sin(t*(i+3))});
  }});
  assert.equal(processor.notes,1);
  for(const a of [out,right]){
    assert.ok(a.every(x=>Number.isFinite(x) && Math.abs(x)<1));
    assert.ok(rms(a)>.01 && rms(a.slice(-1000))<.0001);
  }
}
console.log('Airway geometry, controls, automation, mono models and release OK');
