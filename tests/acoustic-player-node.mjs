// Exercise the real phrase parser, Player, PmVoice and gb-pm together.
// Only Web Audio scheduling is emulated. The returned samples are dry
// processor output, before the track's filter, panner and inserts.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { Player } from '../js/sequencer/player.js';
import { COMMAND_ORDER, PHRASE_ONLY, VOICE_COMMANDS } from '../js/sequencer/commands.js';
import { ph } from '../js/state/demo.js';
import { ACOUSTIC_PRESETS } from '../js/state/presets.js';
import { migrateInst, emptyTableRow } from '../js/state/migrate.js';
import { PmVoice } from '../js/audio/pmvoice.js';

let Processor;
globalThis.AudioWorkletProcessor = class { constructor() { this.port = {}; } };
globalThis.registerProcessor = (_, Class) => { Processor = Class; };
await import('../js/audio/pm/processor.js');

function param(value = 0) {
  return {
    value, events: [],
    setValueAtTime(v,t) { this.events.push({v,t}); },
    setTargetAtTime(v,t,tau) { this.events.push({v,t,tau}); },
    linearRampToValueAtTime(v,t) { this.events.push({v,t,ramp:true}); },
    cancelScheduledValues(t) { this.events = this.events.filter(e => e.t < t); },
  };
}

export function node() {
  const x = { start(){}, stop(){}, connect(dst){return dst;}, disconnect(){} };
  for (const k of ['offset','gain','frequency','pan','detune','Q']) x[k] = param();
  return x;
}
globalThis.AudioWorkletNode = class {
  constructor(ctx, id, opts) {
    const n = node();
    n.parameters = new Map(Processor.parameterDescriptors.map(d => [d.name, param(d.defaultValue)]));
    n.processor = new Processor(opts);
    return n;
  }
};

function timeline(p, length, sr) {
  const out = new Float32Array(length);
  let i = 0, v = p.value, target = null;
  for (const ev of [...p.events, {t:length/sr}].sort((a,b) => a.t - b.t)) {
    const end = Math.min(length, Math.round(ev.t * sr));
    const dv = (ev.v-v)/(end-i);
    while (i < end) {
      out[i++] = v;
      if (ev.ramp) v += dv;
      else if (target) v += target.rate * (target.v - v);
    }
    target = ev.tau ? {v:ev.v, rate:1-Math.exp(-1/(sr*ev.tau))} : null;
    if (!target) v = ev.v;
  }
  return out;
}

export function play(index, steps, sd=.125, sr=48000, table=null) {
  globalThis.sampleRate = sr;
  const ctx = {sampleRate:sr, currentTime:0};
  for (const k of ['Gain','BiquadFilter','StereoPanner','ConstantSource','Oscillator']) ctx['create'+k] = node;
  const voices = [];
  const inst = migrateInst(ACOUSTIC_PRESETS[index]());
  if (table) { inst.table = table; inst.tic = 1; }
  const engine = {ctx, pm:true, hit(){}, voice(tr,id,k=0) {
    return voices[k] ??= Object.assign(new PmVoice(engine, inst, [node()]), {instId:id});
  }};
  const project = {instruments:{1:inst}, bpm:15/sd};
  const player = new Player(project,engine);
  function step(st,i) {
    const t = sd*i;
    player.stepT = t;
    player.tblFrom = 0;
    player.trigger(1,st,0,t,sd);
    if (table) player.runTable(1,t,sd,player.tblFrom);
  }
  ph(steps).forEach(step);
  return {voices, out:renderVoices(voices,16*sd,sr)};
}
export function renderVoices(voices, seconds, sr) {
  const out = new Float32Array(128*Math.ceil(seconds*sr/128));
  const buf = new Float32Array(128);
  for (const x of voices) {
    const m = x.node.parameters;
    const series = key => timeline(m.get(key),out.length,sr);
    const pitch = timeline(x.pitch.offset,out.length,sr);
    const bend = timeline(x.bendSrc.offset,out.length,sr);
    const vib = timeline(x.vibGain.gain,out.length,sr);
    for(let i=0;i<out.length;i++) pitch[i] += bend[i]+vib[i]*Math.sin(2*Math.PI*5.5*i/sr);
    const signals = {pitch, trig:series('trig'), gate:series('gate'), vel:series('vel'), palm:series('palm')};
    for (const name of ['flush','breath']) if (m.has(name)) signals[name]=series(name);
    for (const [key,p] of m) if (/^m[0-7]$/.test(key) && p.events.length) signals[key]=series(key);
    const params = Object.fromEntries([...m].map(([key,p])=>[key,[p.value]]));
    for (let i=0;i<out.length;i+=128) {
      for (const key in signals) params[key] = signals[key].subarray(i,i+128);
      x.node.processor.process([],[[buf]],params);
      for(let j=0;j<128;j++) out[i+j] += buf[j];
    }
  }
  assert.ok(out.every(Number.isFinite));
  return out;
}

// Estimate the strongest low partial in a Hann window. This catches
// a scheduled bend which never reaches the physical delay line.
function fundamental(out,sr,time) {
  const count = Math.round(sr*.056);
  const start = Math.round(time*sr)-Math.floor(count/2);
  let best = -1, freq;
  for(let f=85;f<=165;f++) {
    const coef = 2*Math.cos(2*Math.PI*f/sr);
    let u=0,v=0;
    for(let i=0;i<count;i++) {
      const z=out[start+i]*(.5-.5*Math.cos(2*Math.PI*i/count))+coef*u-v;
      v=u; u=z;
    }
    const power=u*u+v*v-coef*u*v;
    if(power>best) { best=power; freq=f; }
  }
  return freq;
}

function test() {
  for (const k of ['STR','DMP']) assert.ok(COMMAND_ORDER.includes(k));
  assert.ok(PHRASE_ONLY.has('STR') && VOICE_COMMANDS.has('DMP'));
  const close = (x,y) => assert.ok(Math.abs(x-y)<1e-7, x+' vs '+y);
  const events = (voice,key) => voice.node.parameters.get(key).events;
  const times = v => v.map(x=>events(x,'trig')[0].t);
  const energy = (a,from,to,sr) => a.slice(from*sr,to*sr).reduce((s,x)=>s+x*x,0);
  for (const k of [0,1]) for (const sr of [44100,48000]) {
    const perform = (steps,table) => play(k,steps,.125,sr,table);
    for (const dir of ['03','83']) {
      const song = {0:'E-3 68 01 CHD40 STR'+dir+' DEL02', 3:'--- -- -- DMPDC',6:'OFF'};
      const {voices,out} = perform(song);
      assert.equal(voices.length,4);
      times(voices).forEach((t,i)=>close(t,.125*(2/16+3*(dir==='03'?i:3-i)/32)));
      for(const v of voices) close(events(v,'palm').at(-1).v,220/255);
      assert.deepEqual(out,perform(song).out);
    }
    const cut = perform({0:'E-3 68 01 CHD40 STR04 KIL00'});
    assert.ok(cut.out.every(v=>v===0));
    const repeated = perform({0:'E-3 62 01 CHD40 STR84 RET03'});
    for(const v of repeated.voices) {
      assert.equal(events(v,'trig').length,3);
      assert.ok(events(v,'trig').every(e=>e.t<.125));
    }
    const fast = perform({0:'E-3 64 01 CHD40 STRFF DEL0F',1:'OFF'});
    assert.ok(times(fast.voices).every(t=>t < .125));
    const {out:open} = perform({0:'A-2 68 01'});
    const {out:muted} = perform({0:'A-2 68 01',1:'--- -- -- DMPFF'});
    assert.deepEqual(open.slice(0,Math.floor(sr*.125)),muted.slice(0,Math.floor(sr*.125)));
    assert.ok(energy(muted,.23,.35,sr)<.01*energy(open,.23,.35,sr));
    const rows = Array.from({length:16},emptyTableRow);
    rows[3].fx[1] = {c:'DMP',a:255};
    const table = perform({0:'A-2 68 01'}, {rows});
    close(events(table.voices[0],'palm')[1].t,.0625);
    assert.ok(energy(table.out,.18,.27,sr)<.01*energy(open,.18,.27,sr));
    const g = perform({0:'A-2 73 01',1:'--- -- -- PUP02',2:'--- -- -- PDN02',
      3:'C-3 65 01 GLD18',4:'--- -- -- PIT02 FIN19',5:'OFF'});
    const v = g.voices[0];
    assert.equal(v.node.processor.notes,1);
    assert.ok(v.pitch.offset.events.some(ev=>ev.tau && ev.v===-1200));
    assert.deepEqual(v.pitch.offset.events.filter(e=>e.ramp).map(e=>e.v),[-1300,-1500]);
    assert.equal(v.bendSrc.offset.events.at(-1).v,225);
    assert.ok(energy(g.out,.4,.55,sr)>0);
    for(const [t,hz] of [[.08,110],[.25,123],[.32,115],[.45,129],[.57,149]]) {
      const actual = fundamental(g.out,sr,t);
      assert.ok(Math.abs(actual-hz)<=2, 'at '+t+' s expected '+hz+' Hz, got '+actual);
    }
    const newPick = perform({0:'A-2 70 01 DMPFF',8:'C-3 62 01 GLD10'});
    assert.equal(newPick.voices[0].node.processor.notes,2);
    assert.ok(energy(newPick.out,1.04,1.1,sr)>.01);
  }
  assert.ok(VOICE_COMMANDS.has('BRH') && COMMAND_ORDER.includes('BRH'));
  for (const sr of [44100,48000]) {
    for (const k of [45,48,57]) {
      const {voices,out}=play(k,{0:'D-4 60 01 BRH40',2:'--- -- -- BRHFF',
        5:'--- -- -- BRH00',8:'D-4 60 01',14:'OFF'},.125,sr);
      assert.ok(energy(out,.4,.55,sr)>4*energy(out,.08,.23,sr));
      assert.ok(energy(out,.85,.96,sr)<1e-8);
      assert.ok(energy(out,1.14,1.3,sr)>.01);
      assert.deepEqual(events(voices[0],'breath').map(e=>e.v),[-1,64/255,1,0,-1]);
      const rows=Array.from({length:16},emptyTableRow);
      rows[3].fx[1]={c:'BRH',a:208};
      rows[3].v=64;
      const table=play(k,{0:'D-4 60 01'},.125,sr,{rows});
      close(events(table.voices[0],'breath')[1].t,.0625);
      close(table.voices[0].velP.at(.07),64/127);
    }
    for (const k of [36,42,54]) {
      const {voices,out}=play(k,{0:'G-3 68 01 CHD40 STR03',2:'--- -- -- DMPFF'},.125,sr);
      assert.equal(voices.length,4);
      times(voices).forEach((t,i)=>close(t,.125*3*i/32));
      assert.ok(energy(out,.06,.24,sr)>1);
      assert.ok(energy(out,.4,.58,sr)<1e-5);
    }
    const gain=play(39,{0:'D-4 62 01',2:'--- -- -- VOL20',4:'--- -- -- VSL00',6:'D-4 62 01'},.125,sr);
    const levels=gain.voices[0].velP.p.events.filter(e=>e.ramp);
    assert.deepEqual(levels.map(e=>e.v),[32/127,0,1]);
  }
  for (const sr of [44100,48000]) for (const k of [0,1,2,36,42,54]) {
    const {out} = play(k,{0:'D-4 60 01',1:'--- -- -- DMPB0',2:'E-4 66 01 GLD18',
      4:'A-4 60 01 GLD18',6:'D-4 60 01 GLD18',10:'D-4 60 01 GLD18'},.125,sr);
    const first = energy(out,.055,.105,sr);
    assert.ok(first>0 && energy(out,.29,.34,sr)>.15*first && energy(out,1.30,1.35,sr)>.15*first,
      'quiet glide after damping at ' + sr + ', preset ' + k);
  }
  for (const k of [4,5,6,8,9,45,48,57]) {
    const {voices,out}=play(k,{0:'D-4 05 01',2:'--- -- -- GLD18',3:'G-4 68 01',9:'OFF'});
    assert.equal(voices[0].node.processor.notes,1);
    assert.ok(energy(out,.6,.8,48000)>4*energy(out,.14,.34,48000),'velocity on slide '+k);
  }
  const tails=play(2,{0:'D-4 60 01 CHD40',2:'OFF',3:'--- -- -- PAN40 PIT01 VOL3F'});
  for(const v of tails.voices) {
    assert.equal(v.panner.pan.events.at(-1).v,-.5);
    assert.equal(v.bendSrc.offset.events.at(-1).v,100);
    close(v.velP.at(.4),63/127);
  }
  const plain = play(2,{0:'C-4 60 01 CHD10 DEL04'});
  const spare = play(2,{0:'C-4 60 01 CHD10 DEL04 STR03',1:'--- -- -- DMPFF'});
  assert.deepEqual(plain.out,spare.out);
  console.log('Plucked strings, reeds, two sample rates, breath and levels, strums, delay, palm mute, table, glide, bends and piano isolation passed');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) test();
