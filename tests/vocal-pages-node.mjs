import assert from 'node:assert/strict';
import {Player} from '../js/sequencer/player.js';
import {inst, TYPES, defaultOf, setInstType} from '../js/screens/instrument.js';
import {vocalTap,syncSpeechEditor,editingSpeech} from '../js/screens/vocal-pages.js';
import {makeProjectFile,readProjectFile} from '../js/state/transfer.js';
import {emptyProject} from '../js/state/demo.js';
import {migrateProject,migrateInst} from '../js/state/migrate.js';
import {macrosOf,macroText,setMacro} from '../js/state/macros.js';
import {prepareSpeech,prepared,VocoderVoice} from '../js/audio/vocoder.js';
import {speechPresets} from '../js/state/spoken.js';
import {render} from './vocal-render.mjs';

const project=migrateProject(emptyProject());
const ui={instId:1,track:0,screen:'inst',menu:{open:false},inst:{row:0,col:0,top:0,char:0},mon:[],last:{}};
const app={project,ui,player:{},engine:{hits:project.tracks.map(()=>({time:-1})),instrumentReplaced(){},paramChanged(){},unlock(){},preview(){},samples:{ensure(){}}},
 dirty(){},snapshot(){},saveSpeechEdit(){},msg(){},go(id){ui.screen=id;}};
const obj=()=>project.instruments[1],page=()=>inst.render(app),lines=()=>page().rows.map(row=>row.map(cell=>cell[0]).join(''));
const original=obj();
setInstType(app,1,'acoustic');
const panel=lines().slice(0,19).map(x=>x.slice(32));
const event=(type,dir)=>inst.input(app,{type,dir});
for(const type of TYPES){
  setInstType(app,1,type);
  assert.equal(obj().type,type);
  if(!['choir','vocoder'].includes(type))continue;
  assert.deepEqual(lines().slice(0,19).map(x=>x.slice(32)),panel);
  assert.equal(macrosOf(obj()).length,6);
  assert.ok(!page().html().includes('DIRECT'));
  for(let i=0;i<6;i++)assert.notEqual(macroText(obj(),i),'---');
  event('instView');assert.equal(page().encs.length,6);
  event('instView');
  if(type==='choir'){
    assert.equal(obj().p.direct,255);
    assert.ok(lines()[8].includes('MIXED'));
    for(const n of [0,128,255]){vocalTap(app,'mix'+n);assert.equal(obj().p.balance,n);}
    for(let i=0;i<5;i++){vocalTap(app,'v'+i);assert.equal(obj().p.vowel,i);}
    const {out}=render(obj(),{note:52});
    assert.ok(out.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&out.some(v=>Math.abs(v)>.01));
    ui.inst.row=0;
  }
}
event('edit','right');assert.equal(obj().type,'synth');
setInstType(app,1,'kit');assert.equal(obj(),original);
setInstType(app,1,'vocoder');
// Emulate the native field to verify when focus is requested. Real device
// keyboard visibility is decided by the browser and the user's OS.
let field,focuses=0;
globalThis.document=Object.assign(new EventTarget(),{
  createElement(tag){
    assert.equal(tag,'textarea');
    field=Object.assign(new EventTarget(),{style:{},setAttribute(){},focus(){focuses++;},
      setSelectionRange(){},remove(){this.removed=true;}});
    return field;
  },
  getElementById(id){assert.equal(id,'screen');return {appendChild(){}};}
});
const key=k=>field.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:k}));
ui.inst.row=3;
assert.ok(!page().html().includes('QWERTY'));
assert.ok(!page().html().includes('data-vkey="0-0"'));
assert.equal(focuses,0);
event('a');inst.input(app,{type:'aUp',tap:false});assert.equal(focuses,0);
vocalTap(app,'text');assert.ok(editingSpeech(app));assert.equal(focuses,1);
for (const rule of ['left:calc(6 * var(--cw))', 'top:calc(8 * var(--lh))',
  'width:calc(19 * var(--cw))', 'height:calc(4 * var(--lh))']) assert.ok(field.style.cssText.includes(rule));
assert.ok(!lines().join('').includes(obj().text)); // no ghost text behind the native editor
field.value='Say hello.';page();syncSpeechEditor(app);assert.equal(focuses,1);
assert.equal(obj().text,'I owe you.');
key('Escape');assert.equal(obj().text,'I owe you.');assert.ok(field.removed);
inst.input(app,{type:'aUp',tap:true});assert.equal(focuses,2);
field.value='Every little sound feels different.';
key('Enter');
await prepareSpeech({text:field.value,tone:0});
await new Promise(r=>setImmediate(r));
assert.equal(obj().text,field.value);
assert.ok(!editingSpeech(app));
for(const tone of [1,0]){
  await vocalTap(app,'tone');
  assert.equal(obj().tone,tone);
  assert.equal(obj().text,'Every little sound feels different.');
}
assert.equal(focuses,2);
delete globalThis.document;
const copy=migrateProject(readProjectFile(makeProjectFile(project,[])).project).instruments[1];
assert.equal(copy.text,obj().text);
assert.equal(prepared(copy),null);
const dry=await prepareSpeech(copy), wet=await prepareSpeech({...copy,tone:1});
assert.ok(dry.samples.length===wet.samples.length&&dry.samples.some((x,i)=>Math.abs(x-wet.samples[i])>.05));
assert.ok(wet.samples.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
const voice=Object.create(VocoderVoice.prototype);voice.inst=copy;
for(const [midi,rate] of [[48,.5],[60,1],[72,2]])assert.equal(voice.region({duration:2},midi).rate,rate);
const x=migrateInst(defaultOf('choir'));
const section = [0,128,255].map(balance=>{
  x.p.balance=balance;
  const {out}=render(x,{note:52,duration:.6});
  assert.ok(out.every(a=>Number.isFinite(a)&&Math.abs(a)<1)&&out.some(a=>Math.abs(a)>.01));
  return out;
});
assert.ok(section[0].some((a,i)=>Math.abs(a-section[2][i])>.03));
setMacro(x,0,42);assert.equal(x.p.balance,42);assert.equal(x.p.direct,255);
for(const make of speechPresets)assert.ok((await prepareSpeech(make())).samples.length>1000);
console.log('Types, original panel, knobs, choir, speech, cancel, storage and C3/C4/C5 passed');

// Exercise the actual sampler trigger, including delayed OFF and buffer reuse.
const hits=[],stops=[],releases=[];
const param={value:0,setValueAtTime(v){this.value=v;}};
const mockNode=()=>({connect(to){return to;},gain:{...param}});
Object.assign(voice,{
  ctx:{createBuffer(c,n,sr){return {duration:n/sr,getChannelData:()=>new Float32Array(n)};},
    createBufferSource(){return {...mockNode(),playbackRate:{...param},
      start(t,start,length){hits.push([this.playbackRate.value,t,start,length]);},
      stop(t){stops.push(t);}};},createGain:mockNode},
  rate:1,envP:{at:()=>0,attack(){},release(t){releases.push(t);}},velP:{set(){}}
});
assert.equal(voice.buffer(),voice.buffer());
const player=new Player({instruments:{1:copy}},{voice:()=>voice,hit(){}});
for (const n of [48,60,72]) {
  voice.cur=null;
  const step={n:60,v:100,i:1,fx:[{c:'OFS',a:64},null,null]};
  assert.equal(player.trigger(0,step,n-60,1,.125).n,n);
  player.trigger(0,{n:-1,i:null,v:null,fx:[null,null,null]},0,2,.125);
}
assert.deepEqual(hits.map(h=>h[0]),[.5,1,2]);
assert.ok(hits.every(h=>h[1]===1&&h[2]===voice.buffer().duration/4));
assert.deepEqual(releases,[2,2,2]);
assert.ok(stops.length===3&&stops.every(t=>t>2));
console.log('Real sampler trigger, buffer reuse, offset and OFF passed');
