// Use the production sequencer, voices, effect builders and worklet. The
// Web Audio stand-ins record connections and scheduled values, not DSP.
import {bakedKit} from '../js/state/bakedkits.js';
import assert from 'node:assert/strict';
import {Engine} from '../js/audio/engine.js';
import {Player} from '../js/sequencer/player.js';
import {emptyProject,chain,ph} from '../js/state/demo.js';
import {fxSlot} from '../js/state/fxdefs.js';
import {migrateProject} from '../js/state/migrate.js';

function param(value=0) {
  return {value, cancelScheduledValues(){}, setValueAtTime(v){this.value=v;},
    exponentialRampToValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}, setTargetAtTime(v){this.value=v;}};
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
const PROC={};
globalThis.sampleRate=48000;
globalThis.AudioWorkletProcessor=class{ constructor(){this.port={};} };
globalThis.registerProcessor=(id,Class)=>{PROC[id]=Class;};
await import('../js/audio/pm/processor.js');
await import('../js/audio/drum/processor.js');
globalThis.AudioWorkletNode=class{
  constructor(context,id,opts){
    const PM=PROC[id];
    assert.ok(PM);
    const n=node();
    n.port={postMessage(){}};
    n.processor=new PM(opts);
    n.parameters=new Map(PM.parameterDescriptors.map(d=>[d.name,param(d.defaultValue)]));
    return n;
  }
};
import {ACOUSTIC_PRESETS,kitPreset} from '../js/state/presets.js';
for(const kits of [false,'808 KIT','STUDIO']) {
 const p=emptyProject();
 if(kits)p.instruments[1]=kits==='808 KIT'?bakedKit(kits):kitPreset(kits); // (the 808 as old songs hold it, on the electric models)
 for(let i=0;i<8;i++){
   p.song[0][i]=i;
   p.chains[i]=chain(i);
   p.instruments[i+3]=ACOUSTIC_PRESETS[36+i*3]();
   let id=(i+3).toString(16).padStart(2,'0').toUpperCase();
   p.phrases[i]=ph(kits?{0:'C-4 60 01',14:'C-4 55 01'}:{0:'D-4 60 '+id+' CUTB8 PAN60 VIB04',14:'A-3 5A '+id});
   p.fx[i].slots=[fxSlot('filterdrive',true),fxSlot('syncdelay',true)];
 }
 migrateProject(p);const before=JSON.stringify(p);
 const e=new Engine(p,ctx);e.pm=e.drumsReady=true;e.unlock=()=>{};
 const player=new Player(p,e);
 player.startClock=player.schedule=()=>{};
 assert.ok(player.start({mode:'song',row:0}));
 let old=[];
 for(let step=0;step<33;step++){
   player.playStep(step*.125,.125,step%2);
   if(step%16===0)for(let tr=0;tr<8;tr++){
    const ch=e.ch[tr], v=e.voice(tr,kits?1:tr+3), [a,b]=ch.slots;
    assert.ok(ch.fxIn.out.has(a.in)&&a.out.out.has(b.in)&&b.out.out.has(ch.pre)&&ch.pre.out.has(ch.vol)&&ch.vol.out.has(e.masterIn));
    assert.ok(a.on&&b.on);
    if(kits==='STUDIO'){
     // simulated drums: one worklet per track that stays, told to come to rest at every wrap; every hit is a packet of sound
     assert.ok(v.real.node.out.has(v.chains[0].input)&&v.real.node.out.has(v.chains[1].input));
     assert.equal(v.real.node.parameters.get('flush').value,step/16);
     assert.equal(v.real.count,1);
     assert.ok(v.real.last[0]>=Math.round(step*.125*48000)-14&&v.real.last[0]<Math.round(step*.125*48000)+48000*.2);
     if(step>0)assert.equal(old[tr],v.real.node);
     old[tr]=v.real.node;
    }else if(kits){
     const g=v.chains[0].hits;
     assert.ok(g&&g.out.has(v.chains[0].input));
     if(step>0){assert.notEqual(old[tr],g);assert.equal(old[tr].gain.value,0);}
     old[tr]=g;
    }else{
     assert.ok(v.modVca.out.has(ch.fxIn));
     assert.equal(v.node.parameters.get('flush').value, step/16);
     assert.equal(v.trig.value,1+step/8);
     assert.equal(v.panner.pan.value,-.25);
    }
   }
   player.advance((step+1)*.125);
 }
 const oldVoice=e.voice(0,kits?1:3);
 player.stop();
 assert.equal(e.voices.size,0);
 assert.ok(player.start({mode:'song',row:0}));
 player.playStep(.01,.125,false);
 const newVoice=e.voice(0,kits?1:3);
 assert.notEqual(newVoice,oldVoice);
 assert.equal(newVoice.velP.at(.11),1);
 player.stop();
 assert.equal(JSON.stringify(p),before);
 console.log('8 tracks, FX A+B, two wraps, project identical:',kits||'eight new instruments');
}
