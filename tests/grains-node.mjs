import assert from 'node:assert/strict';
import { grains } from '../js/audio/pm/vocal-grains.js';
import { profiles } from '../js/audio/pm/vocal-data.js';
import { VOCAL_PRESETS } from '../js/state/presets.js';
import { render } from './vocal-render.mjs';

let samples=0;
assert.equal(grains.filter(Boolean).length,180);
for(let index=0;index<240;index++) {
  const x=grains[index];
  assert.equal(!!x,profiles[Math.floor(index/15)].lead);
  if(!x)continue;
  const {pcm,period,count,hz}=x;
  samples+=pcm.length;
  assert.ok(x.motion.length>12 && x.motion.length%3===0);
  assert.equal(pcm.length,period*count);
  assert.ok(pcm.every(Number.isFinite));
  assert.ok(Math.abs(period*hz-24000)<400 && count>20);
  let e=0, lag=0;
  for(let i=period;i<pcm.length;i++) {
    e+=pcm[i]**2;
    lag+=pcm[i]*pcm[i-period];
  }
  assert.ok(lag/e>.86 && e*x.scale*x.scale/pcm.length>.30);
}
console.log('180 pulse trains, decoded samples',samples);
for(const sr of [44100,48000]) for(const cast of [0,1,2,3,4,5]) for(let g=0;g<5;g++){
  const inst=VOCAL_PRESETS[5*g]();
  inst.p.cast=cast; inst.p.direct=255;
  const {out,right,processor}=render(inst,{sr,duration:4.4,gate:3.85,stereo:true,change(t,p) {
    p.vowel[0]=Math.min(4,Math.floor(t/.65));
    p.pitch[0]=(g===1||g===3 ? 550:-650)+1000*Math.sin(t*4.6);
    p.direct[0]=t<1 || t>2.65 ? 1 : t<1.6 ? 0 : .72;
  }});
  assert.equal(processor.notes,1);
  assert.ok(processor.cur.st.singers[0].resetModel);
  for(const a of [out,right]){
    assert.ok(a.every(x=>Number.isFinite(x) && Math.abs(x)<1));
    for(let i=2;i<37;i++){
      const window=a.slice(i*sr/10,(i+1)*sr/10);
      assert.ok(window.some(x=>Math.abs(x)>.003),'dropout');
    }
    assert.ok(a.slice(-600).every(x=>Math.abs(x)<.0001));
  }
}
// Render through several sustain turnarounds in the direct path.
for(const g of [0,1]){
  const inst=VOCAL_PRESETS[g*5+2]();inst.p.direct=255;
  const opts={duration:7,gate:6.5};
  const {out}=render(inst,opts);
  assert.deepEqual(out,render(inst,opts).out);
  for(let i=1;i<63;i++)assert.ok(out.slice(i*4800,(i+1)*4800).some(x=>Math.abs(x)>.008));
}
console.log('Hybrid/direct switching, sustain, pitch sweeps and release passed');
