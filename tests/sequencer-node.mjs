import assert from 'node:assert/strict';
import { Player } from '../js/sequencer/player.js';
import { emptyProject, emptyPhrase, emptyStep, chain } from '../js/state/demo.js';
import { migrateProject, migrateInst, emptyTableRow } from '../js/state/migrate.js';
import { Locks } from '../js/sequencer/locks.js';
import { targets, tighten, strength, writeNote } from '../js/state/steps.js';
import { applyTool } from '../js/screens/tools.js';
import { CHORDS, voicing, suggestions, chordOf, chordName } from '../js/state/chords.js';
import { curveOf, recordPoint, setPoint, dropCurve, adopt, moves } from '../js/state/curves.js';
import { watch, turned, learn, followKnobs, morphOf, editMorph } from '../js/state/morph.js';
import { presetsFor, plan, loadPreset, clearMacro } from '../js/state/macropresets.js';
import { FX_DEFS } from '../js/state/fxdefs.js';
import { Audition } from '../js/sequencer/audition.js';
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
        inst:p.instruments[id], instId:id, vibrato(){}, setBend(c,t){this.bent=c;events.push({key,bend:c,t});},
        noteOn(n,v,t,o){events.push({key,n,v,t,glide:o?.glide});},
        noteOff(t){events.push({key,off:true,t});},
        pan(v,t){events.push({key,pan:v,t});},
      });
      return voices.get(key);
    },
    drum(tr,id,pad,t,v,locks){events.push({pad,t,v,locks,bend:voices.get([tr,id,0].join(':'))?.bent??0});},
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
// A phrase always has 16 steps. Songs saved on 22.12.2026 may carry a track length or speed.
{
  const p=emptyProject();
  Object.assign(p.tracks[0],{length:15,speed:2});
  assert.ok(!('length' in migrateProject(p).tracks[0]) && !('speed' in p.tracks[0]));
  const {pl,run}=setup();
  run(33);
  assert.deepEqual(pl.events.map(ev=>ev.steps[0]),pl.events.map((_,i)=>i%16));
  pl.events.forEach((ev,i)=>close(ev.grid[0].time,.08+i*.125));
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
  ph[0].locks=[{key:'pad.1.tune',mode:'LOCK',value:202}];
  ph[2].locks=[{key:'pad.1.tune',mode:'HOLD',value:70}];
  ph[4].locks=[{key:'pad.1.tune',mode:'SLIDE',value:80}];
  ph[6].locks=[{key:'pad.1.tune',mode:'HOLD',value:180}];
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
    const keys=targets(p,0,4).map(x=>x.key);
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
console.log('Overlapping releases passed');

/* ---------- integration with recording, commands, tables and tools ---------- */
const steps = (t) => (t-.08)/.125;
// REC twice while the song plays moves countInEnd to the next bar. The
// notes before that bar keep their own times.
{
  const {ph,pl,run,events}=setup();
  for(const i of [2,6,10,14])Object.assign(ph[i],{n:60+i,i:2,len:8});
  run(1);
  pl.countInEnd=pl.next+15*.125;
  run(15);
  assert.deepEqual(events.filter(x=>x.n).map(x=>Math.round(steps(x.t)*1000)/1000),[2,6,10,14]);
}
// Every pad of a step is tuned by the commands of that step, not the one before.
{
  const {ph,run,events}=setup();
  const notes=[{n:62,v:64,len:16}];
  Object.assign(ph[0],{n:60,i:1,v:127,notes,fx:[{c:'PIT',a:12},{c:'RET',a:2},null]});
  Object.assign(ph[1],{n:60,i:1,v:127,notes});
  run(2);
  const hits=events.filter(x=>x.pad!==undefined);
  assert.deepEqual(hits.map(x=>[x.pad,x.bend]),[[0,1200],[2,1200],[0,1200],[2,1200],[0,0],[2,0]]);
  close(hits[1].v,64/127);
}
// A gate does not switch off the instrument's table, ARP or GLD.
{
  const {p,ph,run,events}=setup();
  const rows=Array.from({length:16},emptyTableRow);
  rows[1].n=12;
  rows[2].fx[0]={c:'RET',a:3};
  Object.assign(p.instruments[2],{table:{rows},tic:3});
  Object.assign(ph[0],{n:60,i:2,len:18,notes:[{n:67,v:100,len:18}]});
  run(4);
  assert.equal(events.filter(x=>x.bend===1200).length,2,'both notes follow the table');
  for (const n of [60,67]) {
    const on=events.filter(x=>x.n===n), off=events.filter(x=>x.off&&x.key===on[0].key);
    assert.ok(on.length>1,'RET in the table repeats the note');
    assert.ok(on.every(x=>steps(x.t)<18/16),'and never after its gate');
    assert.ok(Math.max(...off.map(x=>x.t))>=Math.max(...on.map(x=>x.t)),'no note hangs');
  }
}
{
  const {ph,run,events}=setup();
  Object.assign(ph[0],{n:60,i:2,len:24,fx:[{c:'ARP',a:0x12},null,null]});
  run(4);
  const on=events.filter(x=>x.n);
  assert.deepEqual(on.map(x=>x.n),[60,64,67,60,64]);
  assert.ok(on.every(x=>steps(x.t)<1.5));
  close(steps(events.filter(x=>x.off&&x.key===on[0].key).at(-1).t),1.5);
}
{
  const {p,ph,run,events}=setup();
  const own=p.instruments[2].modules?.find(m=>m.type==='note').p ?? p.instruments[2].p;
  own.glide=0;
  Object.assign(ph[0],{n:60,i:2,len:16});
  Object.assign(ph[1],{n:72,i:2,len:16,fx:[{c:'GLD',a:0x18},null,null]});
  // the instrument's own GLIDE slides a line, and leaves a held chord alone
  Object.assign(ph[4],{n:60,i:2,len:64,notes:[{n:67,v:100,len:64}]});
  Object.assign(ph[5],{n:74,i:2,len:16});
  Object.assign(ph[6],{n:76,i:2,len:16});
  run(2);
  const [a,b]=events.filter(x=>x.n);
  assert.equal(a.key,b.key);
  close(b.glide,.096);
  own.glide=50;
  run(7);
  const at=n=>events.find(x=>x.n===n&&steps(x.t)>3);
  for(const n of [60,67])close(steps(events.find(x=>x.off&&x.key===at(n).key&&x.t>at(n).t).t),8);
  assert.equal(at(74).glide,0);
  assert.equal(at(76).key,at(74).key);
  close(at(76).glide,.2);
}
console.log('Count-in while playing, drum chords, tables, ARP and GLD with gates passed');
// A gate runs on through an empty chain row.
{
  const {p,ph,run,events}=setup();
  p.chains[0][2].p=0;
  Object.assign(ph[15],{n:60,i:2,len:64});
  run(22);
  const on=events.find(x=>x.n);
  close(events.find(x=>x.off&&x.key===on.key&&x.t>on.t).t-on.t,.5);
}
// HOLD stays through a stall of the clock.
{
  const {ph,e,pl,run,events}=setup();
  Object.assign(ph[0],{n:60,i:2,len:256,locks:[{key:'pan',mode:'HOLD',value:10}]});
  Object.assign(ph[8],{n:62,i:2,len:16});
  run(3);
  e.now=pl.next+.4;pl.schedule();
  events.length=0;
  run(8);
  assert.ok(events.some(x=>x.pan===10));
}
// A knob turned during a lock keeps its new value when the lock ends.
{
  const {p,ph,run,events}=setup();
  Object.assign(ph[0],{n:60,i:2,len:64,locks:[{key:'pan',mode:'LOCK',value:10}]});
  run(1);
  (p.instruments[2].modules?.find(m=>m.type==='output')?.p ?? p.instruments[2].p).pan=222;
  run(1);
  assert.deepEqual(events.filter(x=>x.pan!==undefined).map(x=>x.pan),[10,222]);
}
// The Turing machine moves a chord as a whole, FIT TO KEY and HUMANIZE reach all its notes.
{
  const {p,ph,run,events}=setup();
  Object.assign(ph[0],{n:60,i:2,len:16,notes:[{n:64,v:100,len:16}]});
  Object.assign(p.turing[0],{mode:1,recv:2});
  run(1);
  const [a,b]=events.filter(x=>x.n).map(x=>x.n);
  assert.equal(b-a,4);
  Object.assign(ph[1],{n:61,v:100,i:2,notes:[{n:66,v:100,len:16}]});
  p.key={root:0,scale:1};
  const app={project:p,ui:{phraseId:0,tools:{amount:16},last:{}}};
  applyTool(app,'FIT TO KEY');
  assert.deepEqual([ph[1].n,ph[1].notes[0].n],[60,65]);
  applyTool(app,'HUMANIZE');
  assert.notEqual(ph[1].notes[0].v,100);
}
// Playing a note into a step: a chord grows, the same key does not double, a new take replaces all.
{
  const st=emptyStep();
  writeNote(st,{n:60,i:2,v:90,micro:5});
  assert.equal(writeNote(st,{n:64,i:2,v:80,len:8},true),st.notes[0]);
  writeNote(st,{n:64,i:2,v:70},true);
  assert.deepEqual(st.notes,[{n:64,v:70,len:8}]);
  for(let n=65;n<=70;n++)assert.ok(writeNote(st,{n,i:2,v:80},true));
  assert.equal(writeNote(st,{n:71,i:2,v:80},true),null);
  writeNote(st,{n:62,i:1,v:80,len:null});
  assert.ok(!('notes' in st)&&!('len' in st)&&st.n===62&&st.micro===0);
}
console.log('Chain gaps, stalls, lock release, Turing chords, tools and step writing passed');

// Chord suggestions of the NOTE page.
{
  for(const [name,offs] of CHORDS) for(let inv=0;inv<offs.length;inv++) {
    const notes=voicing(name,60,inv);
    assert.equal(new Set(notes).size,offs.length);
    assert.deepEqual(notes,[...notes].sort((a,b)=>a-b));
    // the same notes may have two names (C 6TH is A MIN7): the name must give the notes back
    const c=chordOf(notes);
    assert.deepEqual(voicing(c.name,c.root,c.inv),notes);
    if(!inv)assert.deepEqual([c.name,c.root,c.inv],[name,60,0]);
  }
  assert.equal(chordOf([60,61,62]),null);
  assert.equal(chordName({name:'MAJ7',root:69,inv:1}),'A MAJ7 /1');
  const inC=suggestions(62,{root:0,scale:1});
  assert.deepEqual(inC.filter(x=>x.fits).map(x=>x.name),['ONE','5TH','MIN','SUS2','SUS4','MIN7','MIN9']);
  assert.ok(suggestions(60,{root:0,scale:0}).every((x,i)=>x.fits===null&&x.name===CHORDS[i][0]));
}
// The bars on CURVES show what the player does.
{
  const p=emptyProject(), ph=p.phrases[0]=emptyPhrase();
  ph[0].i=2;
  ph[0].locks=[{key:'pan',mode:'SLIDE',value:0}];
  ph[4].locks=[{key:'pan',mode:'HOLD',value:200}];
  ph[6].locks=[{key:'pan',mode:'LOCK',value:9}];
  assert.deepEqual(curveOf(p,0,'pan',2).slice(0,8).map(x=>x.value),[0,50,100,150,200,200,9,200]);
  assert.ok(curveOf(p,0,'vol',2).every(x=>x===null));
}
// STAYS lasts to the end of the phrase, GLIDES goes round the loop, and one ONLY HERE ends a glide.
{
  const p=emptyProject(), ph=p.phrases[0]=emptyPhrase(), see=()=>curveOf(p,0,'pan',2).map(x=>x&&Math.round(x.value));
  ph[0].i=2;
  const at=(row,mode,value)=>{ph[row].locks=[{key:'pan',mode,value}];};
  at(9,'HOLD',5);
  assert.deepEqual(see(),[...Array(9).fill(null),...Array(7).fill(5)]);
  at(9,'SLIDE',5);
  assert.deepEqual(see(),[...Array(9).fill(null),...Array(7).fill(5)]);
  at(9,'SLIDE',0);at(1,'SLIDE',80);
  assert.deepEqual(see(),[70,80,70,60,50,40,30,20,10,0,10,20,30,40,50,60]);
  at(9,'LOCK',0);
  assert.deepEqual(see(),[null,80,70,60,50,40,30,20,10,0,...Array(6).fill(null)]);
}
// STAYS on the kick's knob leaves the other pads alone, and a held knob of one instrument the other one.
{
  const {ph,p,events,run}=setup();
  for(let s=0;s<8;s++)Object.assign(ph[s],{n:60+s%2,i:1});
  ph[0].locks=[{key:'pad.0.decay',mode:'HOLD',value:9}];
  run(8);
  assert.deepEqual(events.filter(x=>x.pad!=null).map(x=>x.locks?.decay),[9,undefined,9,undefined,9,undefined,9,undefined]);
  // saved on 22.12.2026: a pad's knob without the pad meant the step's own pad
  const old=structuredClone(p);
  old.phrases[0][3].locks=[{key:'pad.decay',mode:'LOCK',value:7}];
  assert.equal(migrateProject(old).phrases[0][3].locks[0].key,'pad.1.decay');
}
{
  const {ph,events,run}=setup();
  Object.assign(ph[0],{n:60,i:2,locks:[{key:'pan',mode:'HOLD',value:40}]});
  Object.assign(ph[2],{n:60,i:3});
  Object.assign(ph[4],{n:62,i:2});
  run(6);
  const pans=events.filter(x=>x.pan!==undefined);
  assert.ok(pans.some(x=>x.key==='0:2:0'&&x.pan===40&&x.t>.5));
  assert.ok(pans.every(x=>x.key!=='0:3:0'||x.pan!==40));
}
// Recording: every step that passes while a knob is held gets a point. The way comes back as glides, its
// end stays, and it is heard on from there. A hand on the knob wins over its curve.
{
  const {ph,p,e,events,run}=setup();
  Object.assign(ph[0],{n:60,i:2,len:640});
  const def=targets(p,0,2).find(d=>d.key==='pan'), fx=targets(p,0,null).find(d=>d.key==='fx.0.filterdrive.0');
  let last=null, first=0;
  const at=(step,v,d=def)=>{last=recordPoint(p,{phrases:[0],steps:[step],step},0,d,d===def?2:null,v,last,()=>first++);};
  at(2,10);at(2,20);at(3,60);at(4,61);
  assert.deepEqual([2,3,4].map(s=>ph[s].locks[0]),[{key:'pan',value:20,mode:'SLIDE'},{key:'pan',value:60,mode:'SLIDE'},{key:'pan',value:61,mode:'HOLD'}]);
  assert.equal(first,4);
  assert.equal(recordPoint(p,{phrases:[null],steps:[0]},0,def,2,5),null);
  assert.ok(moves(p,0,'pan',2)&&!moves(p,0,'pan',3)&&!moves(p,0,'vol',2));
  run(5);
  assert.equal(events.findLast(x=>x.pan!==undefined).pan,61);
  e.knobHold=(tr,key,inst)=>key==='pan'&&inst===2?{v:111}:null;
  run(3);
  assert.equal(events.findLast(x=>x.pan!==undefined).pan,111);
  last=null;at(15,30,fx);at(0,50,fx);
  assert.deepEqual([ph[15].locks[0].mode,ph[0].locks[0].mode],['SLIDE','HOLD']);
  assert.ok(dropCurve(p,0,'pan',2)&&!ph.some(st=>st.locks?.some(x=>x.key==='pan'))&&!dropCurve(p,0,'pan',2));
  assert.equal(ph[2].locks,undefined);
  for(let k=0;k<16;k++)assert.ok(setPoint(ph,7,'x'+k,2,1));
  assert.equal(setPoint(ph,7,'pan',2,1),null);
}
// Lanes recorded before: the same picture before and after they become points.
{
  const p=emptyProject(), ph=p.phrases[0]=emptyPhrase();
  ph[0].i=2;
  p.motion={0:{A0:Array(16).fill(null)}};
  p.motion[0].A0[3]=30;p.motion[0].A0[9]=90;
  const key='fx.0.'+p.fx[0].slots[0].type+'.0', before=curveOf(p,0,key,null).map(x=>x.value);
  assert.deepEqual(before,[90,90,90,...Array(6).fill(30),...Array(7).fill(90)]);
  adopt(p,0,key,null,0);
  assert.deepEqual(curveOf(p,0,key,null).map(x=>x.value),before);
  assert.deepEqual(p.motion,{});
}
// A macro: LEARN, and a curve of it that leaves the song as it is.
{
  const {ph,p,events,run}=setup();
  Object.assign(ph[0],{n:60,i:2,len:640});
  const out=p.instruments[2].modules?.find(m=>m.type==='output')?.p ?? p.instruments[2].p;
  out.pan=100;
  // LEARN: what was turned meanwhile belongs to the macro, from where it stood to where it stands
  const was=watch(p,0,[2]);
  assert.deepEqual(turned(p,0,was),[]);
  out.pan=200;p.fx[0].slots[0].params.filterdrive[0]=40;
  assert.equal(learn(p,0,1,turned(p,0,was)),2);
  const fx0=morphOf(p,0,1).t[1].a;
  assert.deepEqual(morphOf(p,0,1).t,[{key:'pan',i:2,a:100,b:200},{key:'fx.0.filterdrive.0',i:null,a:fx0,b:40}]);
  // learnt again: 100% moves, 0% stays
  learn(p,0,1,[{key:'pan',i:2,a:200,b:210}]);
  assert.deepEqual(morphOf(p,0,1).t[0],{key:'pan',i:2,a:100,b:210});
  morphOf(p,0,1).t[0].b=200;
  morphOf(p,0,1).v=255;
  ph[1].locks=[{key:'mac.1',mode:'SLIDE',value:0}];
  ph[3].locks=[{key:'mac.1',mode:'HOLD',value:255}];
  ph[5].locks=[{key:'pan',mode:'LOCK',value:7}];
  const saved=JSON.stringify(migrateProject(p));
  run(7);
  const at=(s)=>events.findLast(x=>x.pan!==undefined&&x.t<.08+(s+.01)*.125).pan;
  assert.deepEqual([1,2,3,5,6].map(at),[100,150,200,7,200]);
  assert.equal(JSON.stringify(p),saved);
  assert.deepEqual(migrateProject(structuredClone(p)).morphs,p.morphs);
}
// At 0% and 100% an end goes along with a knob changed by hand, in between and with a shared knob it does not.
{
  const p=migrateProject(emptyProject()), at={cutoff:77,pan:33};
  for(const [k,v] of [[0,0],[1,255],[2,90]])Object.assign(editMorph(p,3,k),{v,t:[{key:['cutoff','pan','reso'][k],i:2,a:1,b:2}]});
  const read=(tr,key)=>(assert.equal(tr,3),at[key]);
  followKnobs(p,read);
  assert.deepEqual([0,1,2].map(k=>morphOf(p,3,k).t[0]).map(t=>[t.a,t.b]),[[77,2],[1,33],[1,2]]);
  morphOf(p,3,1).t.push({key:'cutoff',i:2,a:5,b:6});at.cutoff=9;
  followKnobs(p,read);
  assert.deepEqual([morphOf(p,3,0).t[0].a,morphOf(p,3,1).t[1].b],[77,6]);
}
// Presets: at 0% every knob is where it was, their effects are slots of their own (C, D), and clearing leaves no trace.
{
  const sounds=[null,fmPreset('INIT'),macryPreset('INIT'),...SAMPLER_PRESETS.map(f=>f()),...ACOUSTIC_PRESETS.map(f=>f()),...choirPresets.map(f=>f())];
  for(const o of sounds)for(const id of o?[2]:[2,1])for(const on of [[0,0],[1,0],[1,1]]){
    const p=migrateProject(emptyProject());
    if(o)p.instruments[2]=o;
    p.fx[0].slots.forEach((s,i)=>{s.on=!!on[i];});
    delete p.morphs;editMorph(p,0,0);
    const plain=structuredClone(p), list=presetsFor(p.instruments[id]);
    assert.equal(list.length,id===1?12:11);
    for(const x of list){
      const planned=plan(p,0,0,id,x,[0,2]);
      assert.deepEqual(p,plain);
      const set=[], got=loadPreset(p,0,0,id,x,[0,2],s=>set.push(s)), m=morphOf(p,0,0);
      assert.deepEqual(got,planned);
      assert.ok(got.slots.every(s=>s.s>1)&&got.slots.length<=2&&!got.missing&&set.length===got.slots.length&&m.t.length&&m.n===x.name);
      assert.deepEqual(p.fx[0].slots.slice(0,2),plain.fx[0].slots);
      for(const t of m.t){
        assert.notEqual(t.a,t.b);
        const [kind,s,type,k]=t.key.split('.');
        if(kind==='fx'&&got.slots.some(q=>q.s===+s))assert.equal(p.fx[0].slots[s].params[type][k],t.a);
        if(kind==='fx')assert.ok(t.b<=FX_DEFS[type].ctrl[k].max);
      }
      assert.deepEqual(migrateProject(structuredClone(p)).morphs[0][0],m);
      clearMacro(p,0,0);
      assert.deepEqual(p,plain);
    }
  }
  // macros share an effect of the same type, it stays until the last of them is cleared; the player's own is not touched
  const p=migrateProject(emptyProject()), by=n=>presetsFor(p.instruments[2]).find(x=>x.name===n);
  loadPreset(p,0,0,2,by('BASS KILL'));loadPreset(p,0,1,2,by('BASS KILL'));
  assert.deepEqual([morphOf(p,0,0).t[0].key,morphOf(p,0,1).t[0].key,p.fx[0].slots.length],['fx.2.isolator.0','fx.2.isolator.0',3]);
  p.fx[0].slots[1]={type:'reverb',on:true,params:{reverb:[33,44,20]}};
  loadPreset(p,0,2,2,by('UNDERWATER'));
  assert.deepEqual(morphOf(p,0,2).t.at(-1),{key:'fx.3.reverb.2',i:null,a:0,b:120});
  assert.deepEqual(p.fx[0].slots[1].params.reverb,[33,44,20]);
  // C and D taken: a third effect finds no room, the move comes without it
  assert.equal(loadPreset(p,0,3,2,by('LO-FI')).missing,1);
  const sets=[];
  clearMacro(p,0,0,s=>sets.push(s));assert.ok(p.fx[0].slots[2].on&&!sets.length);
  clearMacro(p,0,1,s=>sets.push(s));assert.deepEqual([p.fx[0].slots[2].on,p.fx[0].slots.length,sets.length],[false,4,1]);
  assert.deepEqual(migrateProject(structuredClone(p)).fx[0],p.fx[0]);
  // the gap is the next one's place, and without macros nothing is left
  loadPreset(p,0,0,2,by('BASS KILL'));assert.equal(morphOf(p,0,0).t[0].key,'fx.2.isolator.0');
  for(const k of [0,2,3])clearMacro(p,0,k);
  assert.equal(p.fx[0].slots.length,2);
  // a song that lost its macros loses their effects as it loads
  loadPreset(p,0,0,2,by('BUILD UP'));delete p.morphs;
  assert.equal(migrateProject(p).fx[0].slots.length,2);
}
// A parameter under a curve never jumps: it leaves a little earlier and glides, further ways take longer; where
// a step goes on at the value of the one before, nothing happens at all.
{
  const param=(value)=>{ // what an AudioParam makes of its events: value(t)
    const ev=[];
    const add=(k,v,t,x)=>{ev.push({k,v,t,x});ev.sort((a,b)=>a.t-b.t);};
    return {ev,setValueAtTime:(v,t)=>add('set',v,t),setTargetAtTime:(v,t,tau)=>add('to',v,t,tau),linearRampToValueAtTime:(v,t)=>add('ramp',v,t),
      cancelScheduledValues(t){for(let i=ev.length;i--;)if(ev[i].t>=t)ev.splice(i,1);},
      at(t){let v=value,last=0,tau=null,aim=0,from=value,since=0;
        for(const e of ev){
          if(e.k==='ramp'){ if(t<e.t)return t<=last?v:(tau?aim+(from-aim)*Math.exp(-(last-since)/tau):v)+(e.v-v)*(t-last)/(e.t-last); v=e.v;tau=null; }
          else if(e.t>t)break;
          else if(e.k==='set'){v=e.v;tau=null;}
          else {from=tau?aim+(from-aim)*Math.exp(-(e.t-since)/tau):v;aim=e.v;tau=e.x;since=e.t;}
          last=e.t;
        }
        return tau?aim+(from-aim)*Math.exp(-(t-since)/tau):v;}};
  };
  const run=(points,steps=16)=>{
    const p=migrateProject(emptyProject()), ph=p.phrases[0]=emptyPhrase(), P=param(0), L=new Locks();
    p.instruments[2]=migrateInst(fmPreset('INIT'));p.instruments[2].p.pan=128;
    ph[0].i=2;
    for(const [row,mode,value] of points)(ph[row].locks??=[]).push({key:'pan',mode,value});
    const e={now:0,ch:[]},voice={inst:p.instruments[2],instId:2,outPan:{pan:P},ctx:{sampleRate:48000}};
    for(let s=0;s<steps;s++){const t=1+s*.125;e.now=t-.1;L.begin(ph,s%16,t,{inst:2});L.apply({p,e},0,[voice],t,.125,null,s%16);}
    L.release(1+steps*.125);
    let jump=0;for(let t=.9;t<1.2+steps*.125;t+=1/48000)jump=Math.max(jump,Math.abs(P.at(t+1/48000)-P.at(t)));
    return {P,jump};
  };
  const zero=(v)=>(v-128)/128;
  const hard=run([[2,'LOCK',255],[3,'LOCK',0],[4,'LOCK',0],[8,'SLIDE',40],[12,'SLIDE',200],[14,'LOCK',0]]);
  assert.ok(hard.jump<.006,'no step in the signal: '+hard.jump);
  for(const [s,v] of [[2,255],[3,0],[4,0],[5,128],[8,40],[14,0]])assert.ok(Math.abs(hard.P.at(1+s*.125)-zero(v))<.2,'there when the step begins: '+s);
  for(const [s,v] of [[2,255],[3,0],[4,0],[5,128],[10,120],[14,0]])assert.ok(Math.abs(hard.P.at(1+s*.125+.06)-zero(v+(s===10?20:0)))<.02,'and stays: '+s+' '+hard.P.at(1+s*.125+.06));
  const flat=run([[2,'HOLD',200]]);
  assert.ok(flat.P.ev.filter(q=>q.k==='to').length<=2,'one way there, one back');
}
console.log('Chord names, inversions, suggestions, curves, recording, old lanes and macros passed');

// Hearing a step: the same notes, gates, locks and commands at the same distances as in the song, then
// every lock on an effect is taken back, also when it is cut short.
{
  const build=()=>{
    const x=setup();
    x.pl.stop();
    Object.assign(x.ph[2],{i:2,n:50,locks:[{key:'pan',mode:'HOLD',value:30}]});
    Object.assign(x.ph[4],{n:60,v:90,len:40,micro:20,notes:[{n:67,v:70,len:16}],fx:[{c:'PIT',a:2},{c:'CHA',a:0},null],
      locks:[{key:'fx.0.filterdrive.0',mode:'LOCK',value:88}]});
    x.ph[5].locks=[{key:'fx.0.filterdrive.0',mode:'LOCK',value:99}];
    Object.assign(x.ph[9],{i:2,n:72});
    x.p.instruments[2].name='X';
    x.events.length=0;
    x.e.now=5;
    return x;
  };
  const x=build(), before=JSON.stringify(x.p), au=new Audition(x.e);
  const at={track:0,phraseId:0,step:4,inst:2};
  const roll=(until)=>{while(au.run&&x.e.now<until){x.e.now+=.01;au.tick();}};
  au.play(x.p,at);
  clearInterval(au.run.timer);
  roll(9);
  assert.equal(au.run,null);
  const on=x.events.filter(q=>q.n);
  assert.deepEqual(on.map(q=>q.n),[60,67],'this step only, although its chance is 0');
  const t0=on[0].t;
  for(const [n,steps] of [[60,2.5],[67,1]]) {
    const q=on.find(y=>y.n===n);
    close(x.events.filter(y=>y.off&&y.key===q.key).at(-1).t-q.t,steps*.125);
  }
  assert.ok(x.events.some(q=>q.pan===30),'a HOLD from a step before counts');
  assert.ok(x.events.some(q=>q.bend===200));
  const fx=x.events.filter(q=>q.fx!=null);
  assert.deepEqual(fx.map(q=>q.fx),[88,170,99,170]);
  close(fx[2].t-t0,.125-.014); // on its way 14 ms before the step, so it is there when the note starts
  assert.equal(JSON.stringify(x.p),before,'the song is untouched');
  // cut short right after it started: the last value on the clock is the effect's own
  x.events.length=0;
  au.play(x.p,at);
  clearInterval(au.run.timer);
  au.clear();
  const cut=x.events.filter(q=>q.fx!=null);
  assert.equal(cut.at(-1).fx,170);
  assert.ok(cut.every(q=>q.t<=cut.at(-1).t));
  // without its locks, and a changed step is heard after what is planned already
  x.events.length=0;
  au.play(x.p,{...at,plain:true});
  clearInterval(au.run.timer);
  roll(20);
  assert.ok(x.events.some(q=>q.n===60)&&!x.events.some(q=>q.fx!=null||q.pan===30));
}
console.log('Hearing one step: notes, gates, locks and clean-up passed');
