import assert from 'node:assert/strict';
import {node,renderVoices} from './acoustic-player-node.mjs';
import {Player} from '../js/sequencer/player.js';
import {PmVoice} from '../js/audio/pmvoice.js';
import {Engine} from '../js/audio/engine.js';
import {ACOUSTIC_PRESETS,VOCAL_PRESETS} from '../js/state/presets.js';
import {ph,chain,emptyProject} from '../js/state/demo.js';
import {migrateProject,migrateInst} from '../js/state/migrate.js';
import {acousticKey,lanesOf,stepHasMotion,writeMotion} from '../js/state/motion.js';
import {recordPoint,adopt,curveOf,moves} from '../js/state/curves.js';
import {targets} from '../js/state/steps.js';
import {inst} from '../js/screens/instrument.js';

const sr=globalThis.sampleRate=48000;
const ctx={sampleRate:sr,currentTime:0};
for (const k of ['Gain','BiquadFilter','StereoPanner','ConstantSource','Oscillator']) ctx['create'+k]=node;
const p=emptyProject();
p.instruments[3]=ACOUSTIC_PRESETS[0]();
for(let i=0;i<2;i++){
  p.song[0][i]=i+1;
  p.chains[i+1]=chain(i+1);
  p.phrases[i+1]=ph({0:'D-4 60 03 CHD40',4:'D-4 60 03 CHD40',9:'OFF'});
}
migrateProject(p);
const obj=p.instruments[3], saved=JSON.stringify(obj);
const voices=new Map(), fx=[];
const engine={ctx,pm:true,hit(){},voices,now:0,touchAcoustic:Engine.prototype.touchAcoustic,
  motionValue(...args){fx.push(args)},voice(track,instId,k=0){
    const key=[track,instId,k].join('.');
    if(!voices.has(key))voices.set(key,Object.assign(new PmVoice(engine,p.instruments[instId],[node()]),{instId,track}));
    return voices.get(key);
  }};
const pl=new Player(p,engine);
pl.mode={mode:'song',track:0,row:0};
pl.pos={row:0,crow:0,step:0};
const ev={phrases:[1,2],step:1,steps:[3,1]};
let snapshots=0;
const take=()=>snapshots++;
const ui={track:0,inst:{row:3,kcol:0,view:'acKnobs'},play:ev,instId:3,last:{},phraseId:1};
const app={project:p,ui,player:{playing:true},engine,msg(){},onAcousticEdit(id,model,k,v){
  assert.equal(k,0);
  assert.ok(recordPoint(p,ev,0,hard,id,v,null,take));
  return true;
}};
const hard=targets(p,0,3).find(d=>d.key==='pm.hard');
const key=acousticKey(3,1,0);
assert.equal(recordPoint(p,null,0,hard,3,45,null,take),null);
assert.equal(snapshots,0);
const edit=()=>inst.input(app,{type:'edit',dir:'left'});
edit();edit();
// each turn starts from the preset, which stays as it is: the point alone holds the move
assert.deepEqual(p.phrases[1][3].locks,[{key:'pm.hard',value:obj.p.hard-1,mode:'HOLD'}]);
assert.equal(p.phrases[1][1].locks,undefined);
assert.equal(JSON.stringify(obj),saved);
delete p.phrases[1][3].locks;
// lanes recorded before curves
writeMotion(p,1,3,key,0);
assert.ok(stepHasMotion(p,1,3)&&moves(p,1,'pm.hard',3));
writeMotion(p,1,6,key,250);
writeMotion(p,1,2,'A0',80);
writeMotion(p,1,5,acousticKey(3,2,0),45);
assert.deepEqual(lanesOf(p,1),['A0']);
const savedProject=JSON.stringify(p);
for (let i=0;i<17;i++) {
  pl.playStep(i/8,1/8,i%2);
  pl.advance((i+1)/8);
}
assert.equal(JSON.stringify(p),savedProject);
assert.deepEqual(fx,[[0,'A0',80,.25]]);
const first=engine.voice(0,3),second=engine.voice(1,3);
const values=v=>v.node.parameters.get('m0').events.map(e=>e.v);
for(const v of voices.values())assert.deepEqual(values(v),v.track===0?[0,250/255,obj.p.hard/255]:[]);
const left=renderVoices([first],2.125,sr), right=renderVoices([second],2.125,sr);
assert.ok(left.slice(0,sr/4).every((x,i)=>Math.abs(x-right[i])<1e-6));
assert.ok(left.slice(sr/2,sr*.65).some((x,i)=>Math.abs(x-right[sr/2+i])>.005));
engine.touchAcoustic(0,3,1,0,123);
assert.deepEqual(values(first),[123/255]);
assert.deepEqual(values(second),[]);
{
  // as points the lane draws the same curve and still starts every pass at the preset
  const q=structuredClone(p),lane=curveOf(q,1,'pm.hard',3).map(x=>x?.value??obj.p.hard);
  adopt(q,1,'pm.hard',3,obj.p.hard);
  assert.deepEqual(curveOf(q,1,'pm.hard',3).map(x=>x.value),lane);
  assert.equal(q.motion[1][key],undefined);
}
inst.input(app,{type:'del'});
assert.equal(p.motion[1][key],undefined);
assert.equal(p.motion[1].A0[2],80);
assert.equal(JSON.stringify(obj),saved);
for(const make of [...ACOUSTIC_PRESETS,...VOCAL_PRESETS]){
  const o=migrateInst(make()), v=new PmVoice(engine,o,[node()]);
  for(let k=0;k<6;k++){v.setKnob(k,165,.1); v.setKnob(k,null,.2);}
  const dest=[...v.node.parameters.values(),v.filter.frequency,v.vol.gain];
  assert.equal(dest.filter(p=>p.events.length===2).length,6,o.name);
  assert.ok(dest.every(p=>p.events.every(e=>Number.isFinite(e.v))));
}
console.log('Acoustic motion: six knobs, HOP, empty steps, chords, track isolation, loop, live override, erase and FX passed');
