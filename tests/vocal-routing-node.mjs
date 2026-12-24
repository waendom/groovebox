// Use the production sequencer, voices, effect builders and worklet. The
// Web Audio stand-ins record connections and scheduled values, not DSP.
import assert from 'node:assert/strict';
import {Engine} from '../js/audio/engine.js';
import {Player} from '../js/sequencer/player.js';
import {emptyProject,chain,ph} from '../js/state/demo.js';
import {fxSlot} from '../js/state/fxdefs.js';
import {migrateProject} from '../js/state/migrate.js';
import {choirPresets,speechPresets} from '../js/state/spoken.js';
import {prepareProject} from '../js/audio/vocoder.js';

function param(value=0) {
  return {value, cancelScheduledValues(){}, setValueAtTime(v){this.value=v;},
    linearRampToValueAtTime(v){this.value=v;}, setTargetAtTime(v){this.value=v;}};
}
function node(){
  const n={out:new Set(), connect(to){assert.ok(to);this.out.add(to);return to;},
    disconnect(to){if(to)this.out.delete(to);else this.out.clear();},
    start(t){this.started=t;},stop(t){this.stopped=t;}};
  for (const k of 'gain frequency pan detune offset playbackRate threshold knee ratio attack release Q delayTime'.split(' ')) n[k]=param();
  return n;
}
const ctx={
  sampleRate:48000,currentTime:0,destination:node(),
  createBuffer(c,n,sr){const ch=Array.from({length:c},()=>new Float32Array(n));return {duration:n/sr,getChannelData:i=>ch[i]};}
};
for(const name of ['Gain','BiquadFilter','Oscillator','StereoPanner','ConstantSource','BufferSource','Convolver','DynamicsCompressor','WaveShaper','Analyser','Delay'])
  ctx['create'+name]=node;
let PM;
globalThis.sampleRate=48000;
globalThis.AudioWorkletProcessor=class{ constructor(){this.port={};} };
globalThis.registerProcessor=(_,Class)=>{PM=Class;};
await import('../js/audio/pm/processor.js');
globalThis.AudioWorkletNode=class{
  constructor(context,id,opts){
    assert.equal(id,'gb-pm');
    const n=node();
    n.processor=new PM(opts);
    n.parameters=new Map(PM.parameterDescriptors.map(d=>[d.name,param(d.defaultValue)]));
    return n;
  }
};
const p=emptyProject();
p.instruments={1:choirPresets[0](),2:speechPresets[0](),3:speechPresets[1]()};
for(let i=0;i<8;i++){
  p.song[0][i]=i;
  p.chains[i]=chain(i);
  p.phrases[i]=ph({0:'C-4 60 02 CUTB8 PAN60 VIB04',2:'OFF',4:'D-3 50 01 PIT01 RES40 PAN90',6:'OFF',8:'C-5 5F 03',12:'OFF'});
  p.fx[i].slots=[fxSlot('filterdrive',true),fxSlot('syncdelay',true)];
}
migrateProject(p);
const before=JSON.stringify(p);
await prepareProject(p);
const e=new Engine(p,ctx);
await e.loadWorklet();
e.pm=true;
e.unlock=()=>{};
const player=new Player(p,e);
player.startClock=player.schedule=()=>{};
function row(i){player.pos.step=i;player.playStep(.1+i*.125,.125);}
function route(tr,id) {
  const ch=e.ch[tr], v=e.voice(tr,id), [a,b]=ch.slots;
  assert.equal(v.track,tr);
  assert.deepEqual([...v.modVca.out],[ch.fxIn]);
  assert.ok(ch.fxIn.out.has(a.in)&&a.out.out.has(b.in)&&b.out.out.has(ch.pre)&&ch.pre.out.has(ch.vol)&&ch.vol.out.has(e.masterIn));
  for (const slot of [a,b]) {
    assert.ok(slot.on && slot.in.out.has(slot.fx.input) && slot.fx.output.out.has(slot.wet));
    assert.equal(slot.wet.gain.value,1);
    assert.equal(slot.bypass.gain.value,0);
  }
  return v;
}
assert.ok(player.start({mode:'phrase',track:1,phraseId:1}));
row(0);
assert.deepEqual([...e.voices.keys()],['1:2']);
assert.ok(player.events[0].notes[1].n===60 && !player.events[0].notes[0]);
row(2);
assert.ok(player.start({mode:'song',row:0}));
row(0);
for(let tr=0;tr<8;tr++){
  const v=route(tr,2);
  assert.equal(v.cur.src.started,.1);
  assert.equal(v.vibGain.gain.value,8);
  assert.ok(v.vibGain.out.has(v.cur.src.detune));
  assert.equal(v.panner.pan.value,-.25);
  assert.ok(v.cur.src.buffer.getChannelData(0).some(x=>Math.abs(x)>.01));
}
row(2);row(4);
for(let tr=0;tr<8;tr++){
  const v=route(tr,1);
  assert.equal(v.bendSrc.offset.value,100);
  assert.equal(v.panner.pan.value,.125);
  assert.equal(v.node.parameters.get('direct').value,1);
  assert.equal(v.node.parameters.get('balance').value,.5);
  assert.equal(v.trig.value,1);
}
row(6);row(8);
for(let tr=0;tr<8;tr++)assert.equal(route(tr,3).cur.src.playbackRate.value,2);
row(12);
assert.equal(JSON.stringify(p),before);
console.log('Track 2 alone, 8 simultaneous tracks, 2 inserts per track, choir, speech, carrier, PAN, PIT, VIB and OFF passed');
