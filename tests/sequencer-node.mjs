import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { emptyProject, emptyPhrase, chain } from '../js/state/demo.js';
import { migrateProject } from '../js/state/migrate.js';
import { targets, tighten, strength } from '../js/state/steps.js';
import { choirPresets, speechPresets } from '../js/state/spoken.js';
import { ACOUSTIC_PRESETS, SAMPLER_PRESETS, fmPreset, macryPreset } from '../js/state/presets.js';

const close = (x,y) => assert.ok(Math.abs(x-y)<1e-7, x+' != '+y);
function setup() {
  const p = migrateProject(emptyProject());
  const voices = new Map(), events = [];
  const e = {
    unlock(){}, resyncFx(){}, allNotesOff(){}, hit(){}, now:0, stepDur:()=>.125,
    voice(tr, id, slot=0) {
      const key = [tr,id,slot].join(':');
      if (!voices.has(key)) voices.set(key,{
        inst:p.instruments[id], instId:id, vibrato(){}, setBend(){},
        noteOn(n,v,t){events.push({key,n,v,t});},
        noteOff(t){events.push({key,off:true,t});},
        pan(v,t){events.push({key,pan:v,t});},
      });
      return voices.get(key);
    },
    drum(tr,id,pad,t,v,locks){events.push({pad,t,locks});},
    ch:[{slots:[{type:'filterdrive',fx:{set(k,v,t){events.push({fx:v,t});}}}]}],
  };
  p.song[0][0]=0;
  p.chains[0]=chain(0);
  const pl=new Player(p,e);
  pl.startClock=()=>{};
  pl.lookahead=.001;
  pl.start({mode:'song',row:0});
  function run(steps) {
    for(let i=0;i<steps;i++) { e.now=pl.next; pl.schedule(); }
  }
  return {p,e,pl,run,events,ph:p.phrases[0]};
}
{
  const {p,pl,run}=setup();
  p.song[0][1]=0;
  p.tracks[0].length=15;
  const meet=[];
  for(let i=0;i<=240;i++){
    run(1);
    const [a,b]=pl.events.at(-1).steps;
    assert.equal(a,i%15);assert.equal(b,i%16);
    if(a===0&&b===0)meet.push(i);
  }
  assert.deepEqual(meet,[0,240]);
  console.log('15 vs 16 over 15 song wraps',meet);
}
for (const speed of [.25,.5,1,2,4]) {
  const {p,pl,run}=setup();
  p.tracks[0].speed=speed;
  run(16);
  const grid=pl.events.flatMap(ev=>ev.grid[0]??[]);
  assert.equal(grid.length,speed*16);
  grid.forEach(({step,time},i)=>{assert.equal(step,i%16);close(time,.08+i*.125/speed);});
}
{
  const {ph,events,run}=setup();
  Object.assign(ph[0],{i:2,n:60,v:80,len:64,notes:[{n:64,v:72,len:64},{n:67,v:112,len:8}]});
  Object.assign(ph[1],{i:2,n:72,v:40,micro:-24});
  Object.assign(ph[2],{i:2,n:74,v:50,micro:24});
  run(5);
  const ns=events.filter(x=>x.n);
  assert.deepEqual(ns.map(x=>x.n).sort(),[60,64,67,72,74]);
  for(const [n,v,d] of [[60,80,4],[64,72,4],[67,112,.5]]) {
    const on=ns.find(x=>x.n===n);
    close(on.v,v/127);
    close(events.find(x=>x.key===on.key&&x.off).t-on.t,d*.125);
  }
  close(ns.find(x=>x.n===72).t,.08+.75*.125);
  close(ns.find(x=>x.n===74).t,.08+2.25*.125);
  console.log('Independent pitch, velocity, gates, overlapping melody and signed timing passed');
}
{
  const {ph,p,events,run}=setup();
  for(const row of ph)Object.assign(row,{n:61,i:1});
  ph[0].locks=[{key:'pad.tune',mode:'LOCK',value:202}];
  ph[2].locks=[{key:'pad.tune',mode:'HOLD',value:70}];
  ph[4].locks=[{key:'pad.tune',mode:'SLIDE',value:80}];
  ph[6].locks=[{key:'pad.tune',mode:'HOLD',value:180}];
  const before=JSON.stringify(p);
  run(8);
  assert.deepEqual(events.filter(x=>x.pad).map(x=>x.locks?.tune),[202,undefined,70,70,80,130,180,180]);
  assert.equal(JSON.stringify(p),before);
}
{
  const {ph,p,events,run}=setup();
  Object.assign(ph[0],{n:60,i:2,locks:[{key:'pan',mode:'SLIDE',value:0},{key:'fx.0.filterdrive.0',mode:'LOCK',value:88}]});
  ph[2].locks=[{key:'pan',mode:'HOLD',value:200}];
  const before=JSON.stringify(p);
  run(3);
  assert.deepEqual(events.filter(x=>x.fx!=null).map(x=>x.fx),[88,170]);
  assert.ok(events.some(x=>x.pan===100)&&events.some(x=>x.pan===200));
  assert.equal(JSON.stringify(p),before);
}
{
  const p=emptyProject();
  for(const o of [p.instruments[2],fmPreset('INIT'),macryPreset('INIT'),SAMPLER_PRESETS[0](),
    ACOUSTIC_PRESETS[0](),choirPresets[0](),speechPresets[0]()]) {
    p.instruments[4]=o;
    const keys=targets(p,0,4,60).map(x=>x.key);
    for(const k of ['pan','vol','pitch','fx.0.filterdrive.0'])assert.ok(keys.includes(k));
    if(o.type==='choir')assert.ok(keys.includes('pm.balance'));
  }
  assert.equal(strength({quant:0}),100);
  assert.equal(strength({quant:1}),0);
  assert.equal(tighten(-30,60),-12);
  p.phrases[1]=emptyPhrase();
  Object.assign(p.phrases[1][0],{n:60,i:2,len:16,micro:-13,notes:[{n:67,v:88,len:36}],locks:[{key:'vol',mode:'LOCK',value:55}]});
  const m=migrateProject(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(m.phrases[1],p.phrases[1]);
  assert.deepEqual(migrateProject(structuredClone(m)),m);
  console.log('All instrument families, LOCK, HOLD, SLIDE, FX isolation and migration passed');
}

// An anticipated second note starts before the first gate's pending
// release. Reusing the first slot would cut the new note short.
{
  const {ph,run,events}=setup();
  Object.assign(ph[0],{i:2,n:60,len:16});
  Object.assign(ph[1],{i:2,n:67,len:16,micro:-24});
  run(3);
  assert.notEqual(events.find(x=>x.n===60).key,events.find(x=>x.n===67).key);
}
{
  const {pl,p,run}=setup();
  p.tracks[0].speed=4;
  run(2);
  assert.deepEqual([0,1,2,3].map(i=>pl.frameAt(.081+i*.125/4).steps[0]),[0,1,2,3]);
  console.log('Overlapping releases and sub-step playheads passed');
}
