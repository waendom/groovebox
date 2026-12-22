import assert from 'node:assert/strict';
import { render } from './vocal-render.mjs';
import { profiles, contours } from '../js/audio/pm/vocal-data.js';
import { VOCAL_PRESETS, ACOUSTIC_PRESETS } from '../js/state/presets.js';
import { VOICES, VOWELS, VOCAL_MODEL, acousticParams } from '../js/state/schema.js';
import { registerOf, keyRange, auditionKey } from '../js/state/acoustic.js';
import { presets, inst as editor, previewInstrument, typeName } from '../js/screens/instrument.js';
import { migrateInst, migrateProject } from '../js/state/migrate.js';
import { emptyProject } from '../js/state/demo.js';
import { choirPresets } from '../js/state/spoken.js';
import { envelopesOf } from '../js/screens/envelope.js';

const rms = (x, start, end) => {
  let power = 0;
  for (let i = start; i < end; i++) power += x[i] * x[i];
  return Math.sqrt(power / (end - start));
};
const peak = x => x.reduce((m,v) => Math.max(m,Math.abs(v)),0);
const hz = n => 440 * 2 ** ((n - 69) / 12);
function tone(x, f, sr) {
  // Hann-windowed Goertzel power on one sustained second.
  const c = 2 * Math.cos(2 * Math.PI * f / sr);
  let a = 0, b = 0;
  for (let i = 0; i < sr; i++) {
    const y = x[Math.floor(sr * .3) + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / sr)) + c * a - b;
    b = a; a = y;
  }
  return (a * a + b * b - c * a * b) / (sr * sr);
}
assert.equal(VOCAL_PRESETS.length,25);
assert.equal(profiles.length,16);
assert.equal(contours.length,50);
for(const c of contours) assert.equal(c.length,84);
for(const p of profiles) {
  assert.equal(p.vowels.length,5);
  assert.equal(typeof p.lead,"boolean");
  for(const regs of p.vowels) {
    assert.equal(regs.length,3);
    assert.ok(regs[0].hz<regs[1].hz && regs[1].hz<regs[2].hz);
    for (const r of regs) {
      assert.equal(r.phase.length, r.n*(p.lead ? 64 : 1));
      assert.equal(r.motion?.length ?? 0, p.lead ? 192 : 0);
      assert.ok(Number.isInteger(r.n) && r.n>=8);
      assert.ok(r.amp.every(a=>a>0 && a<=1));
    }
  }
}
assert.equal(new Set(VOCAL_PRESETS.map(f=>f().name)).size,25);
const memory = new Map();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
const app = {
  project:{...migrateProject(emptyProject()),bpm:120,instruments:{1:migrateInst(ACOUSTIC_PRESETS[0]())}},
  player:{playing:false}, ui:{instId:1,track:0,mon:[],last:{inst:1},inst:{row:2,col:0,top:0},screen:'inst'},
  engine:{preview(id,n){this.key=n},instrumentReplaced(){},paramChanged(){},audition(x){this.heard=x},hits:Array(8).fill({time:-1})},
  go(screen){this.ui.screen=screen}, msg(){},
};
// the type VOCAL: CHOIR, SOLO MALE and SOLO FEMALE in one list, no tabs; ACOUSTIC has instruments alone
editor.input(app,{type:'a'});
presets.input(app,{type:'move',dir:'right'});
assert.deepEqual([app.ui.presets.cat,app.ui.presets.tab],['acoustic','own']);
app.project.instruments[1]=migrateInst(choirPresets[0]());
editor.input(app,{type:'a'});
assert.deepEqual([app.ui.presets.cat,app.ui.presets.tab],['choir','own']);
assert.equal(typeName(app.project.instruments[1]),'VOCAL');
presets.input(app,{type:'move',dir:'right'});
assert.equal(app.ui.presets.tab,'own');
const voices=[0,1,2,3].map(row=>previewInstrument({...app.ui.presets,row}));
assert.deepEqual(voices.map(x=>x && [x.label,x.type,x.p.model,x.p.voice,x.p.vowel]),
  [['CHOIR','choir',VOCAL_MODEL,4,0],['SOLO MALE','acoustic',VOCAL_MODEL,0,0],['SOLO FEMALE','acoustic',VOCAL_MODEL,1,0],undefined]);
const results=[];
for (const [row, make] of VOCAL_PRESETS.entries()) {
  const x = make(), {voice, vowel} = x.p;
  const [lo,hi,mid] = registerOf(x);
  assert.equal(voice*5+vowel,row);
  assert.deepEqual(keyRange(x),[lo,hi]);
  assert.equal(auditionKey(x),mid);
  if (voice < 2 && !vowel) {
    app.ui.presets = {cat:'choir',tab:'own',row:1+voice,top:0};
    presets.render(app);
    presets.input(app,{type:'play'});
    assert.deepEqual(app.engine.heard.p,x.p);
    presets.input(app,{type:'a'});
    assert.equal(app.engine.key,mid);
    // it opens on its knobs, VOWEL first
    assert.deepEqual([app.ui.inst.view,app.ui.inst.row,app.ui.inst.kcol],['acKnobs',3,0]);
    assert.equal(typeName(app.project.instruments[1]),'VOCAL');
    app.project.instruments[1].name = x.name;
    app.ui.inst.view = 'params';
  } else {
    // These are now historical ACOUSTIC instruments. Load one from a
    // serialized song, then exercise the same UI and audio checks.
    const {type,name,p} = x;
    app.project.instruments[1] = migrateInst(JSON.parse(JSON.stringify({type,name,p})));
    app.ui.screen = 'inst';
    app.ui.inst.view = 'params';
  }
  const loaded = app.project.instruments[1];
  assert.deepEqual(loaded.p,x.p);
  assert.deepEqual(envelopesOf(app,loaded)[0].defs.map(d=>d.k),['attack','damp']);
  app.ui.inst.row = 0;
  editor.input(app,{type:'a'});
  const panel = editor.render(app).encs;
  assert.equal(panel.length,6);
  assert.equal(panel[0].fmt(),VOWELS[vowel]);
  panel[0].set(255);
  assert.equal(loaded.p.vowel,4);
  app.ui.inst.row=3; app.ui.inst.kcol=0;
  editor.input(app,{type:'edit',dir:'left'});
  assert.equal(loaded.p.vowel,3);
  editor.input(app,{type:'instView'});
  loaded.p.vowel = vowel; loaded.p.position = 58;
  app.ui.inst.row=2; app.ui.inst.col=1;
  editor.input(app,{type:'a'});
  const saved = JSON.stringify(loaded);
  loaded.p.position=0;
  app.ui.inst.col=0;
  editor.input(app,{type:'a'});
  assert.deepEqual([app.ui.presets.cat,app.ui.presets.tab],['choir','own']);
  assert.equal(app.ui.presets.row,voice < 2 ? 1+voice : 0);
  const users=JSON.parse(memory.get('groovebox.presets.v1')).acoustic;
  app.ui.presets.row=3+users.findIndex(p=>p.name===x.name);
  presets.input(app,{type:'a'});
  assert.equal(JSON.stringify(app.project.instruments[1]),saved);
  for (const sr of [44100,48000]) {
    const {out,processor} = render(x,{sr});
    assert.equal(processor.cur.st.count,[1,1,5,5,8][voice]);
    const st=processor.cur.st;
    assert.equal(new Set(st.singers.slice(0,st.count).map(v=>v.id)).size,st.count);
    assert.ok(out.every(Number.isFinite) && peak(out)<1);
    const held=rms(out,Math.round(.3*sr),sr);
    assert.ok(held>.014 && rms(out,out.length-1000,out.length)<held*.02,x.name+' release');
    const quiet=render(x,{sr,velocity:.25,duration:.6}).out;
    assert.ok(rms(quiet,Math.ceil(.25*sr),quiet.length)<.55*held);
    const f0=hz(mid);
    let power=0,center=0;
    for(let ct=-42;ct<=42;ct+=2){
      const e=tone(out,f0*2**(ct/1200),sr);
      power+=e;center+=ct*e;
    }
    assert.ok(power>1e-7 && Math.abs(center/power)<15,x.name+' pitch '+center/power);
    for (const note of [lo,hi]) {
      const d=render(x,{note,sr,duration:.8}).out;
      assert.ok(d.every(Number.isFinite) && peak(d)<1 && rms(d,Math.ceil(.3*sr),d.length)>.01,x.name+' range');
    }
    if(sr===48000) {
      const rendered=render(x,{sr}).out;
      assert.ok(out.every((v,i)=>v===rendered[i]));
      results.push(out);
    }
  }
}
for(let group=0;group<5;group++){
  const sounds=results.slice(group*5,group*5+5);
  // Front vowels carry more high-frequency energy than rounded back vowels.
  const high = x => {
    let diff=0,power=0;
    for(let i=14400;i<62400;i++){diff+=(x[i]-x[i-1])**2;power+=x[i]**2}
    return diff/power;
  };
  assert.ok(high(sounds[1])>high(sounds[4]) && high(sounds[2])>high(sounds[4]),VOICES[group]+' spectrum');
  for (let i=0;i<5;i++) for(let j=0;j<i;j++) {
    const d=sounds[i].map((v,n)=>v-sounds[j][n]);
    assert.ok(rms(d,14400,62400)>.015,VOICES[group]+' distinct vowels');
  }
  const x=VOCAL_PRESETS[group*5]();
  const {out,processor}=render(x,{duration:7,gate:6.4,change(t,p){
    p.vowel[0]=Math.min(4,Math.floor(t/1.2));
    p.pitch[0]=(x.note-60)*100+300*Math.max(0,Math.min(1,(t-3.5)/.35));
  }});
  assert.equal(processor.notes,1);
  for(let i=1;i<63;i++) assert.ok(rms(out,i*4800,(i+1)*4800)>.004,'held vowel dropout');
  assert.ok(out.every(Number.isFinite) && peak(out)<1);
  const fast=render(x,{duration:3,gate:2,repeat:.03,change(t,p){p.vowel[0]=Math.floor(t*13)%5}});
  assert.ok(fast.out.every(Number.isFinite) && peak(fast.out)<3);
  assert.equal(fast.processor.slots.length,8);
  console.log(VOICES[group], 'A E I O U OK, 44.1/48 kHz, sustained, slide, release, retrigger, UI and storage');
}
assert.ok(acousticParams(VOCAL_MODEL).some(d=>d.k==='vowel'));
assert.equal(migrateInst({type:'acoustic',p:{model:VOCAL_MODEL,vowel:-1,voice:9}}).p.voice,0);
// Hold past the last singer's first breath. Verify that every singer
// actually reduces pressure and recovers, without cutting the shared note.
for (const sr of [44100,48000]) {
  const x = VOCAL_PRESETS[20]();
  const low = new Float64Array(8).fill(1), recovered = new Set();
  const options = {sr, duration:12, gate:11};
  const mono = render(x, options).out;
  const {out, right, processor} = render(x, {...options,stereo:true,change(t,p,proc) {
    if (t < 4 || t >= 11) return;
    proc.cur.st.singers.forEach((v,i)=>{
      low[i] = Math.min(low[i], v.pressure);
      if (low[i]<.23 && v.pressure>.6) recovered.add(i);
    });
  }});
  assert.equal(recovered.size,8);
  assert.equal(processor.notes,1);
  assert.ok(peak(out)<1 && peak(right)<1);
  assert.ok(out.every((l,i)=>Math.abs((l+right[i])*Math.SQRT1_2-mono[i])<1e-6));
  const diff = out.map((l,i)=>l-right[i]);
  assert.ok(rms(diff,sr,10*sr)>.008);
  for(let i=1;i<110;i++) assert.ok(rms(mono,i*sr/10,(i+1)*sr/10)>.003);
  const solo=render(VOCAL_PRESETS[0](),{sr,stereo:true,duration:.5});
  assert.deepEqual(solo.out,solo.right);
}
// A step within one phrase gets a directional approach, while a rest,
// repeated note or changed ensemble must start independently.
for (const group of [0,1,2,3,4]) {
  const x = VOCAL_PRESETS[group*5]();
  for (const kind of ['up','down','off','same','profile','straight']) {
    const {processor,out,right}=render(x,{duration:.66,stereo:true,change(t,p) {
      if (kind==='straight') p.m1[0]=0;
      if (kind==='off' && t>=.29 && t<.41) p.gate[0]=0;
      if (t>=.41) {
        p.trig[0]=2; p.gate[0]=1;
        if (kind==='profile') p.voice[0]=(group+1)%5;
        p.pitch[0]=(x.note-60)*100+(kind==='down'?-300:kind==='same'?0:300);
      }
    }});
    const first=processor.cur.st.singers[0];
    assert.equal(processor.notes,2);
    assert.equal(first.linked,kind==='up'||kind==='down');
    assert.equal(Math.sign(first.approach),kind==='up'?-1:kind==='down'?1:0);
    assert.ok(peak(out)<1 && peak(right)<1 && rms(out,24000,30000)>.008);
  }
}
// A note crossing a turn in the sustained region must keep moving.
for(const index of [0,5]) {
  const x=VOCAL_PRESETS[index](), places=[];
  const {out}=render(x,{duration:8,gate:7.45,change(t,p,proc){
    if (t>0 && t<7) places.push(proc.cur.st.singers[0].place);
  }});
  assert.ok(Math.max(...places)>44 && Math.min(...places)>=0);
  assert.ok(places.some((value,i)=>value<places[i-1]));
  assert.ok(peak(out)<1 && rms(out,7*48000,7.3*48000)>.01);
  assert.ok(rms(out,7.9*48000,8*48000)<.0001);
}
// Extreme pitch automation in FREE mode must not amplify stored velocity.
for (const index of [0,5,20]) {
  const x = VOCAL_PRESETS[index]();
  const {out,right}=render(x,{stereo:true,change(t,p) {
    const j = Math.floor(t*13);
    p.pitch[0] = 100*((j%2 ? 108 : 24)-60);
    p.vowel[0] = j%5;
    for (let k=0;k<8;k++) p['m'+k][0] = k===2 || k===6 ? 0 : 1;
  }});
  assert.ok(peak(out)<1 && peak(right)<1);
}
console.log('All 25 vocal presets passed, including staggered breathing and stereo fold-down');

if (process.argv.includes('--soak')) {
  const x = VOCAL_PRESETS[20]();
  // Exercise one worklet continuously, reusing bounded blocks for half an hour.
  const {processor:p}=render(x,{duration:128/48000});
  const controls = {voice:[4],vowel:[0],vel:[.8],gate:[1],trig:[1],pitch:[-800]};
  const {ACOUSTIC_KNOBS}=await import('../js/state/schema.js');
  ACOUSTIC_KNOBS.forEach((k,i)=>{controls['m'+i]=[x.p[k]/255]});
  const block=new Float32Array(128), right=new Float32Array(128), outputs=[[block,right]];
  let high=0, energy=0;
  for(let i=1;i<675000;i++) {
    const sec=Math.floor(i/375);
    controls.voice[0]=Math.floor(sec/15)%5;
    controls.vowel[0]=sec%5;
    controls.trig[0]=1+Math.floor(sec/3);
    controls.pitch[0]=([52,64,52,64,52][controls.voice[0]]-60+((sec*5)%11))*100;
    p.process([],outputs,controls);
    for(let j=0;j<128;j++){high=Math.max(high,Math.abs(block[j]),Math.abs(right[j])); energy+=block[j]**2+right[j]**2;}
    if(i%375===374){assert.ok(energy>1 && high<1.5,'second '+sec);energy=0;}
  }
  assert.equal(p.slots.length,8);
  assert.equal(p.notes,600);
  console.log('Vocal soak: 1800 s, 600 notes, 5 profiles, peak',high);
}
