import assert from 'node:assert/strict';
import { render } from './vocal-render.mjs';
import { VOCAL_PRESETS } from '../js/state/presets.js';
import { acousticParams, VOCAL_MODEL } from '../js/state/schema.js';
import { migrateInst } from '../js/state/migrate.js';
import { profiles } from '../js/audio/pm/vocal-data.js';

assert.deepEqual(acousticParams(VOCAL_MODEL).find(p=>p.k==='cast').enumLabels,['SOUL','VELVET','EDGE','AMBER','CLEAR','SMOKE']);
assert.ok(!acousticParams(1).some(p=>p.k==='cast'||p.k==='expression'));
const soloists=profiles.filter(x=>x.lead);
assert.equal(soloists.length,12);
for(const who of soloists) for(const vowel of who.vowels) for(const register of vowel) {
  assert.equal(register.trace.length,253*3);
  assert.ok(register.trace.every(x=>x<64));
}
for(const cast of [-1,6,1.5,undefined]) {
  const x=VOCAL_PRESETS[0]();
  x.p.cast=cast;
  assert.equal(migrateInst(x).p.cast,0);
}

const leads=new Set();
for(const sr of [44100,48000]) for(const cast of [0,1,2,3,4,5]) {
  for(let group=0;group<5;group++) {
    const x=VOCAL_PRESETS[group*5](); x.p.cast=cast;
    assert.equal(migrateInst(x).p.cast,cast);
    let initial,after,oldTime;
    const {out,right,processor}=render(x,{sr,duration:2.6,gate:2,stereo:true,change(t,p,proc){
      p.expression[0]=.5+.5*Math.sin(6*t);
      p.vowel[0]=Math.min(4,Math.floor(t/.39));
      if(t>=.28 && !initial){
        initial=proc.cur.st.singers[0];
        if(group<2) leads.add(initial.id);
        oldTime=initial.age;
      }
      if(t>=.33) {p.trig[0]=2; p.pitch[0]=100*(x.note-57);p.vel[0]=.63;}
      if(t>.42 && !after) {
        after=proc.cur.st.singers[0];
        assert.equal(after,initial);
        assert.ok(after.linked && after.age>oldTime && after.pressure>0);
        assert.equal(proc.slots.filter(q=>q.st.singers[0].pressure>0).length,1);
      }
      if(t>=.65) p.cast[0]=(cast+1)%6;
      if(t>.72 && t<.84) assert.equal(proc.cur.st.cast,cast);
      if(t>=.85) {p.trig[0]=3; p.pitch[0]=100*(x.note-60);}
      if(t>1 && t<1.10) {
        assert.equal(proc.cur.st.cast,(cast+1)%6);
        assert.equal(proc.cur.st.singers[0].linked,false);
      }
    }});
    assert.equal(processor.notes,3);
    for(const channel of [out,right]) {
      assert.ok(channel.every(x=>Number.isFinite(x) && Math.abs(x)<1));
      assert.ok(channel.slice(-700).every(x=>Math.abs(x)<.0001));
    }
  }
}
assert.equal(leads.size,12);
console.log('Twelve distinct soloists, six casts, legato hand-off, note latching and EXPR automation passed');
