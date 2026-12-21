// Plan two complete passes, including the scheduled boundary and all
// chord slots. Feed their automation to the actual processor in 128s.
import assert from 'node:assert/strict';
import {node,renderVoices} from './acoustic-player-node.mjs';
import {Player} from '../js/sequencer/player.js';
import {PmVoice} from '../js/audio/pmvoice.js';
import {ACOUSTIC_PRESETS} from '../js/state/presets.js';
import {ph,chain,emptyProject} from '../js/state/demo.js';
import {migrateProject,emptyTableRow} from '../js/state/migrate.js';

function twoPasses(idx,line,table=false,sw=50,sr=48000,mode="song") {
  const p=emptyProject();
  p.swing=sw;
  p.instruments[3]=ACOUSTIC_PRESETS[idx]();
  p.instruments[3].p.pedal=1;
  p.song[0][0]=1;
  p.chains[1]=chain(1);
  p.phrases[1]=ph(line);
  if(table){
    p.instruments[3].table={rows:Array.from({length:16},emptyTableRow)};
    p.instruments[3].tic=8;
    for (const row of p.instruments[3].table.rows) row.fx=[{c:'RET',a:4},{c:'DEL',a:7},null];
  }
  migrateProject(p);
  globalThis.sampleRate=sr;
  const ctx={sampleRate:sr,currentTime:0};
  for (const k of ['Gain','BiquadFilter','StereoPanner','ConstantSource','Oscillator']) ctx['create'+k]=node;
  const voices=[];
  const engine={ctx,pm:true,hit(){},voice(tr,id,k=0){
    return voices[k] ??= Object.assign(new PmVoice(engine,p.instruments[id],[node()]),{instId:id});
  }};
  const pl=new Player(p,engine);
  pl.mode={mode:mode==='live'?'song':mode,track:0,row:0,chainId:1,phraseId:1};
  if (mode==='live') pl.live[0]={cid:1,row:0,crow:0};
  pl.pos={row:0,crow:0,step:0};
  for (let i=0;i<32;i++) {
    pl.playStep(i/8,1/8,i%2);
    pl.advance((i+1)/8);
  }
  const out=renderVoices(voices,4,sr);
  const rms=(a,b)=>Math.sqrt(out.slice(a*sr,b*sr).reduce((s,v)=>s+v*v,0)/((b-a)*sr));
  return {levels:[rms(1.25,2),rms(2.025,3.2),rms(3.25,4)],rms,voices};
}
let failures=0;
for(const [name,idx,line,tbl,sw] of [
  ['held',4,{10:'G-4 60 03'}],['chord',5,{10:'C-4 42 03 CHD50'}],
  ['arpeggio',6,{10:'C-4 51 03 ARP02'}],['late',4,{15:'C-4 60 03 DEL0F RET04'}],
  ['pedal',2,{10:'C-4 60 03 CHD40',13:'OFF'}],['table',4,{12:'C-4 55 03'},true],
  ['swing',5,{15:'G-4 6F 03 DEL09 RET04'},false,72],
  ['nth',4,{0:'C-4 7F 03 NTH21',10:'G-4 60 03'}],
]) {
  const {levels}=twoPasses(idx,line,tbl,sw);
  console.log(name,levels.map(x=>+x.toFixed(7)));
  if (!(levels[0]>1e-6 && levels[1]<1e-6 && levels[2]>1e-6)) failures++;
}
assert.equal(failures,0,'unexpected notes or missing second pass');

// A first-step retrigger must survive a simultaneous flush, while an
// ordinary transition between song rows must leave legato intact.
for (const sr of [44100,48000]) {
  const {rms,voices}=twoPasses(45,{0:'D-4 60 03',4:'OFF',13:'G-3 72 03'},false,50,sr);
  assert.ok(rms(2.09,2.4)>.01 && rms(2.95,3.16)<1e-6);
  assert.deepEqual(voices[0].node.parameters.get('flush').events,[{t:2,v:1}]);
  assert.equal(voices[0].node.processor.notes,4);
  for (const mode of ['chain','phrase','live']) {
    const held=twoPasses(57,{10:'G-4 60 03'},false,50,sr,mode);
    assert.ok(held.rms(2.08,2.7)>.01,mode);
    assert.equal(held.voices[0].node.parameters.get('flush').events.length,0);
  }
}
{
  const p=emptyProject();
  p.song[0][0]=p.song[1][0]=1;
  p.chains[1]=chain(1);
  p.phrases[1]=ph({});
  migrateProject(p);
  const pl=new Player(p,{});
  pl.mode={mode:'song',row:0};
  pl.pos={row:0,crow:0,step:15};
  const calls=[];
  const old={noteOff:t=>calls.push(['off',t]),stopCurrent:t=>calls.push(['sample',t])};
  const synth={noteOff(){},started:true,velP:{rampTo:(v,t,d)=>calls.push(['synth',v,t,d])}};
  const kit={noteOff(){},endPass:t=>calls.push(['kit',t])};
  pl.passVoices[0]=new Set([old,synth,kit,{asleep:true},{alive:false}]);
  for(let i=15;i<=32;i++) {
    pl.playStep(i/8,1/8,i%2);
    if(i<32) assert.deepEqual(calls,[]);
    pl.advance((i+1)/8);
  }
  assert.deepEqual(calls,[['off',4],['sample',4],['synth',0,4,.005],['kit',4]]);
  assert.equal(synth.started,false);
}
console.log('Downbeat, two song rows, phrase, chain, live, sample stop and source fades passed');
