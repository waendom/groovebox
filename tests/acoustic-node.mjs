import assert from 'node:assert/strict';
import { keyRange, auditionKey, pianoBase, limitKey } from '../js/state/acoustic.js';
import { macrosOf, setMacro, macroValue } from '../js/state/macros.js';
import { inst as editor } from '../js/screens/instrument.js';
import { REGISTERS } from '../js/state/acoustic.js';
import { envelopesOf } from '../js/screens/envelope.js';
import { emptyPhrase } from '../js/state/demo.js';
import { phrase } from '../js/screens/tracker.js';
import { ACOUSTIC_PRESETS, ACOUSTIC_SHELVES, ACOUSTIC_DEFAULTS } from '../js/state/presets.js';
import { ACOUSTIC_MODEL_IDS, ACOUSTIC_KNOBS, acousticParams } from '../js/state/schema.js';
let Processor;
globalThis.sampleRate=44100;
globalThis.AudioWorkletProcessor=class {constructor(){this.port={onmessage:null}}};
globalThis.registerProcessor=(id, cls)=>{Processor=cls};
await import('../js/audio/pm/processor.js');
const SR=44100, N=128;
function render(inst, note, vel=.8, gateOff=0.6,dur=1.3,sr=SR,lift=Infinity){
 globalThis.sampleRate=sr;const p=new Processor({processorOptions:{model:ACOUSTIC_MODEL_IDS[inst.p.model],pool:6}});
 const out=new Float32Array(Math.ceil(dur*sr/N)*N);
 const P={pedal:Float32Array.of(inst.p.pedal ?? 0)};
 for (let m=0;m<8;m++) P['m'+m]=new Float32Array([inst.p[ACOUSTIC_KNOBS[m]]/255]);
 for (let m of ['trig','vel','gate','pitch']) P[m]=new Float32Array(N);
 P.vel.fill(vel);P.pitch.fill((note-60)*100);
 for(let start=0;start<out.length;start+=N){
  if (start / sr >= lift) P.pedal[0] = 0;
  for(let i=0;i<N;i++){const t=(i+start)/sr;P.trig[i]=t>=.02?1:0;P.gate[i]=t>=.02&&t<gateOff?1:0}
  p.process([],[[out.subarray(start,start+N)]],P);
 }
 return out;
}
function rms(d,a,b,sr=SR){let sum=0,n=0;for(let i=Math.floor(a*sr);i<Math.min(d.length,b*sr);i++){sum+=d[i]*d[i];n++}return Math.sqrt(sum/n)}
function cents(d,f,sr=SR){
 let seg=d.slice(.15*sr,.5*sr);let n=seg.length;
 for(let i=0;i<n;i++)seg[i]*=.5-.5*Math.cos(2*Math.PI*i/(n-1));
 let best=-Infinity,ct=0;for(let c=-60;c<=60;c+=.5){let coef=2*Math.cos(2*Math.PI*f*2**(c/1200)/sr),y1=0,y2=0;for(const x of seg){let y=x+coef*y1-y2;y2=y1;y1=y}let pow=y1*y1+y2*y2-coef*y1*y2;if(pow>best){best=pow;ct=c}}return ct
}
let all=true;
for(const make of ACOUSTIC_PRESETS){
 let inst=make(), d=render(inst,60), d2=render(inst,60), quiet=render(inst,60,.25);
 let peak=d.reduce((m,x)=>Math.max(m,Math.abs(x)),0),held=rms(d,.22,.5),tail=rms(d,1.15,1.3);
 const [lo,hi,mid]=REGISTERS[inst.p.model];
 const measure=sr=>[lo,mid,hi].map(n=>cents(render(inst,n,.8,1,.7,sr),440*2**((n-69)/12),sr));
 let pitch=measure(SR), pitch48=measure(48000);
 let vel=rms(quiet,.15,.5)<rms(d,.15,.5)*.85, deterministic=d.every((x,i)=>x===d2[i]),sustained=[5,6,7,9,10,17,18,21].includes(inst.p.model);
 let pass=d.every(Number.isFinite)&&peak>.015&&peak<1&&held>.0005&&(!sustained||tail<held*.12)&&vel&&deterministic&&[...pitch,...pitch48].every(x=>Math.abs(x)<15);
 console.log(JSON.stringify({model:inst.name,pass,peak,held,tail,pitch,pitch48,vel,deterministic,rows:acousticParams(inst.p.model).map(d=>d.label)}));all&&=pass;
}

// Exercise the real processor's bounded pool, fast note stealing and modulation
// even on a machine without a browser executable.
for (const make of ACOUSTIC_PRESETS) {
  const inst = make();
  globalThis.sampleRate = 48000;
  const processor = new Processor({ processorOptions: { model: ACOUSTIC_MODEL_IDS[inst.p.model], pool: 6 } });
  const params = {pedal:Float32Array.of(inst.p.pedal ?? 0)};
  for (let m = 0; m < 8; m++) params['m' + m] = new Float32Array([inst.p[ACOUSTIC_KNOBS[m]] / 255]);
  for (const key of ['trig', 'vel', 'gate', 'pitch']) params[key] = new Float32Array(N);
  const out = new Float32Array(N);
  let peak = 0, finite = true;
  for (let block = 0; block < 480; block++) {
    for (let i = 0; i < N; i++) {
      const t = block * N + i, hit = Math.min(60, Math.floor(t / 450) + 1);
      params.trig[i] = hit;
      params.vel[i] = 0.9;
      params.gate[i] = t < 27000 ? 1 : 0;
      params.pitch[i] = hit % 8 * 200 - 500 + 15 * Math.sin(t / 800);
    }
    processor.process([], [[out]], params);
    finite &&= out.every(Number.isFinite);
    peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), peak);
  }
  const bounded = processor.slots.length === 8 && processor.slots.filter(s => s.state === 1).length <= 6;
  const struck = [3,4,8,12,13,14,15,16,17,18,19,20,21].includes(inst.p.model);
  const pass = finite && bounded && peak > 0.01 && peak < (struck ? .981 : 6);
  console.log(JSON.stringify({ model: inst.name, stress: pass, peak, slots: processor.slots.length }));
  all &&= pass;
}

const { TYPES, defaultOf, setInstType, presets } = await import('../js/screens/instrument.js');
const { migrateInst, migrateProject } = await import('../js/state/migrate.js');
const { emptyProject } = await import('../js/state/demo.js');
// Always use isolated memory, including on Node versions with web storage.
const memory = new Map();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
const app = {
  player: { playing: false }, project: { ...migrateProject(emptyProject()), bpm: 120, instruments: { 1: migrateInst(defaultOf('fm')) } },
  ui: { instId: 1, track: 0, mon: [], last: {inst:1}, inst: { row: 0, top: 0, char: 0, col: 0 }, presets: { cat: 'acoustic', tab: 'own', row: 0, back: 'inst' } },
  engine: { paramChanged() {}, instrumentReplaced() {}, preview(id,n) {this.note=n}, audition(x,kind,n) {this.heard=n}, hits: Array(8).fill({time:-1}) },
  go(screen) { this.ui.screen = screen; }, msg() {},
};
const placeOf = (i) => { const name = ACOUSTIC_PRESETS[i]().name, shelf = ACOUSTIC_SHELVES.findIndex(([, n]) => n.includes(name)); return { shelf, row: ACOUSTIC_SHELVES[shelf][1].indexOf(name), side: 1 }; };
setInstType(app, 1, 'acoustic');
let uiPass = TYPES.includes('acoustic') && app.project.instruments[1].p.model === 1;
for (let row = 0; row < ACOUSTIC_PRESETS.length; row++) {
  Object.assign(app.ui.presets, placeOf(row));
  presets.input(app, { type: 'a' });
  const inst = app.project.instruments[1];
  uiPass &&= inst.type === 'acoustic' && inst.p.model === ACOUSTIC_PRESETS[row]().p.model && inst.mods.length === 4 &&
    migrateInst(JSON.parse(JSON.stringify(inst))).p.model === ACOUSTIC_PRESETS[row]().p.model;
}
uiPass &&= migrateInst({ type: 'acoustic' }).p.model === 0;
console.log(JSON.stringify({ presetSelectionAndMigration: uiPass }));
all &&= uiPass;
process.exitCode = all ? 0 : 1;

assert.equal(ACOUSTIC_PRESETS.length, 60);
assert.equal(new Set(ACOUSTIC_PRESETS.map(make=>make().name)).size,60);
assert.equal(keyRange(migrateInst({type:'acoustic',p:{model:5}})), null);
for (let row=0; row<60; row++) {
  Object.assign(app.ui.presets, placeOf(row));
  presets.input(app, {type:'a'});
  const x = app.project.instruments[1], [lo, hi, mid] = REGISTERS[x.p.model];
  assert.equal(app.engine.note,mid);
  presets.input(app,{type:'play'});
  assert.equal(app.engine.heard,mid);
  presets.input(app,{type:'pianoNote',note:lo-1});
  assert.equal(app.engine.heard,mid);
  presets.input(app,{type:'pianoNote',note:hi});
  assert.equal(app.engine.heard,hi);
  assert.deepEqual(migrateInst(JSON.parse(JSON.stringify(x))), x);
  assert.equal(auditionKey(x), mid);
  assert.equal(limitKey(x, 12), lo);
  assert.equal(limitKey(x, 119), hi);
  assert.equal(limitKey(x, -1), -1);
  assert.equal(limitKey(x, null), null);
  for (const tune of [0, 24, 48]) {
    x.p.tune = tune;
    const [a,b] = keyRange(x);
    assert.ok(pianoBase(x,12) <= a && pianoBase(x,108) + 11 >= b);
    assert.ok(auditionKey(x) >= a && auditionKey(x) <= b);
  }
  x.p.tune = 24;
  app.ui.inst.row = 0;
  const encs = () => editor.render(app).encs.length, strip = envelopesOf(app,x)[0].line(x.p).filter(c=>c.k).length, dials = encs();
  assert.equal(dials, 6 + strip, x.name); // it opens with its knobs, below them the line of its envelope; EDIT on the first line shows the list, and back
  editor.input(app, {type:'a'}); assert.equal(encs(), 0); editor.input(app, {type:'a'});
  assert.equal(encs(), dials);
  assert.equal(macrosOf(x).length, 6);
  const env = envelopesOf(app,x)[0];
  for (const v of [x.p, {...x.p,attack:0,decay:0,damp:0}, {...x.p,attack:255,decay:255,damp:255}]) env.line(v).forEach((c,i,l) => assert.ok(c.x>=(l[i-1]?.x??0) && c.x<=1.001 && c.y>=0 && c.y<=1, x.name)); // its line, at any setting
  for (let k=0; k<6; k++) {
    const v = macroValue(x,k);
    assert.ok(setMacro(x,k,255-v).params);
    assert.equal(macroValue(x,k),255-v);
    setMacro(x,k,v);
  }
  editor.input(app, {type:'a'});
  assert.equal(editor.render(app).encs.length, 0);
  app.ui.inst.row = 4;
  editor.input(app, {type:'edit',dir:'left'});
  assert.equal(limitKey(x,12),12);
  x.p.hard=17+row;
  const saved=JSON.stringify(x);
  app.ui.inst.row=2; app.ui.inst.col=1;
  editor.input(app,{type:'a'});
  x.p.hard=254;
  const users=JSON.parse(memory.get('groovebox.presets.v1')).acoustic;
  Object.assign(app.ui.presets,{shelf:ACOUSTIC_SHELVES.length,row:users.findIndex(y=>y.name===x.name)}); // YOURS
  presets.input(app,{type:'a'});
  assert.equal(JSON.stringify(app.project.instruments[1]),saved);
}
console.log('60 panels, range, user preset round trips, migration OK');
const ph=emptyPhrase();
app.project.phrases={0:ph};
app.project.instruments[1]=migrateInst(ACOUSTIC_PRESETS[4]());
app.ui.phraseId=0; app.ui.phrase={row:0,col:0};
app.ui.last={inst:1,note:26,vol:100};
app.ensurePhrase=()=>{};
phrase.input(app,{type:'a'});
assert.equal(ph[0].n,55);
for(let i=0;i<5;i++) phrase.input(app,{type:'edit',dir:'up'});
assert.equal(ph[0].n,96);
console.log('Phrase insertion and octave limits OK');
for (const make of ACOUSTIC_DEFAULTS) {
  const x = make(), n = auditionKey(x);
  for (const {k} of acousticParams(x.p.model).filter(d => ACOUSTIC_KNOBS.includes(d.k))) {
    const lo=make(), hi=make();
    lo.p[k]=0; hi.p[k]=255;
    const a=render(lo,n), b=render(hi,n);
    assert.ok(a.every(Number.isFinite) && b.every(Number.isFinite) && a.some((v,i)=>Math.abs(v-b[i])>1e-5), x.name+' '+k);
  }
  if ([3,8,19].includes(x.p.model)) {
    const dry=render(x,n,.8,.25);
    x.p.pedal=1;
    const wet=render(x,n,.8,.25,1.3,SR,.68);
    assert.ok(rms(wet,.5,.62) > rms(dry,.5,.62)*5 && rms(wet,1,1.2)<rms(wet,.5,.62)*.01);
  }
}
console.log('Model controls and pedal lift OK');

// Spectral checks independent of gain. Compare the same register and attack.
function partial(d, f, start=.15, end=.5) {
  let re=0, im=0;
  const from=Math.floor(SR*start), n=Math.floor(SR*(end-start));
  for (let i=0;i<n;i++) {
    const v=d[from+i]*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));
    re+=v*Math.cos(2*Math.PI*f*i/SR); im+=v*Math.sin(2*Math.PI*f*i/SR);
  }
  return Math.hypot(re,im)/n;
}
// The old violin could pass a narrow pitch search despite locking to a
// much stronger third partial on G3. Check relative levels independently.
for (const n of [55,60]) {
  const d=render(ACOUSTIC_PRESETS[4](),n), f=440*2**((n-69)/12);
  assert.ok(partial(d,f)>Math.max(partial(d,2*f),partial(d,3*f)), 'low violin '+n);
}
for (const idx of [4,8]) {
  for (const pressure of [32,128,220]) for(const hard of [45,200]) {
    const x=ACOUSTIC_PRESETS[idx]();
    x.p.pressure=pressure; x.p.hard=hard;
    const d=render(x,x.note);
    assert.ok(d.every(Number.isFinite) && rms(d,.35,.55)>.01, x.name+' bow');
  }
  // One continuous gate, pitch slides into the next note without retriggering.
  const x=ACOUSTIC_PRESETS[idx]();
  const p=new Processor({processorOptions:{model:ACOUSTIC_MODEL_IDS[x.p.model],pool:6}});
  const params={trig:[1],vel:[.8],gate:[1],pitch:[0],pedal:[0]};
  ACOUSTIC_KNOBS.forEach((key,i)=>{params['m'+i]=[x.p[key]/255]});
  const d=new Float32Array(N*360);
  for(let i=0;i<360;i++) {
    params.pitch[0]=(x.note-60)*100+700*Math.max(0,Math.min(1,(i-110)/80));
    p.process([],[[d.subarray(i*N,i*N+N)]],params);
  }
  assert.equal(p.notes,1);
  for(let i=0;i<16;i++) assert.ok(rms(d,.2+i*.04,.24+i*.04)>.005,x.name+' legato');
}
const clar=render(ACOUSTIC_PRESETS[5](),57);
assert.ok(partial(clar,660)>3*partial(clar,440));
for(const idx of [5,6,9]) {
  const x=ACOUSTIC_PRESETS[idx]();
  let prev=0;
  for (const pressure of [0,64,128,192,255]) {
    x.p.pressure=pressure;
    const level=rms(render(x,REGISTERS[x.p.model][0]),.22,.55);
    assert.ok(level>prev,x.name+' pressure '+pressure);
    prev=level;
  }
}
for(const idx of [2,3,7]) {
  const x=ACOUSTIC_PRESETS[idx]();
  const bright=v=>{
    const d=render(x,57,v);
    return partial(d,880,.02,.1)/partial(d,220,.02,.1);
  };
  assert.ok(bright(.95)>bright(.2),x.name+' velocity spectrum');
  const decay=n=>{const d=render(x,n);return rms(d,.35,.45)/rms(d,.04,.12)};
  assert.ok(decay(55)>decay(80),x.name+' register decay');
}
const piano=render(ACOUSTIC_PRESETS[2](),57);
const fourth=cents(piano,880);
assert.ok(fourth>0 && fourth<7,'piano inharmonicity '+fourth);
console.log('Reed spectrum, breath, velocity brightness, register decay and piano partial OK');

// Optional accelerated soak. Render 180 s per model at 48 kHz, keeping
// each worklet alive through 1200 consecutive attacks, overlapping tails and bends.
if (process.argv.includes('--soak')) {
  globalThis.sampleRate=48000;
  for (const make of ACOUSTIC_DEFAULTS) {
    const x=make(), model=ACOUSTIC_MODEL_IDS[x.p.model];
    const p=new Processor({processorOptions:{model,pool:6}});
    const params={trig:[0],vel:[0],gate:[1],pitch:[0],pedal:[0]};
    ACOUSTIC_KNOBS.forEach((key,i)=>{params['m'+i]=[x.p[key]/255]});
    const out=new Float32Array(N), outputs=[[out]];
    const [lo,hi]=keyRange(x);
    const start=performance.now();
    let peak=0, energy=0;
    for(let i=0;i<67500;i++) {
      const t=i*N, hit=Math.floor(t/7200);
      params.trig[0]=hit+1;
      params.pitch[0]=100*(lo-60+(hit*7)%(hi-lo+1))+9*Math.sin(i/15);
      params.vel[0]=.4+.12*(hit%6);
      params.gate[0]=hit%3 || t%7200<6000 ? 1 : 0;
      params.pedal[0]=hit%12<8 ? 1 : 0;
      p.process([],outputs,params);
      for(let j=0;j<N;j++) {peak=Math.max(peak,Math.abs(out[j]));energy+=out[j]*out[j]}
      if(i%375===374){assert.ok(energy>.001 && peak<6, model+' block '+i);energy=0}
    }
    assert.equal(p.slots.length,8);
    assert.equal(p.notes,1200);
    console.log(model,'180s OK, peak',peak.toFixed(3),'elapsed ms',Math.round(performance.now()-start));
  }
}
