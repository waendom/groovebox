import { ACOUSTIC_PRESETS } from '../js/state/presets.js';
import { ACOUSTIC_MODEL_IDS, ACOUSTIC_KNOBS, acousticParams } from '../js/state/schema.js';
let Processor;
globalThis.sampleRate=44100;
globalThis.AudioWorkletProcessor=class {constructor(){this.port={onmessage:null}}};
globalThis.registerProcessor=(id, cls)=>{Processor=cls};
await import('../js/audio/pm/processor.js');
const SR=44100, N=128;
function render(inst, note, vel=.8, gateOff=0.6,dur=1.3,sr=SR){
 globalThis.sampleRate=sr;const p=new Processor({processorOptions:{model:ACOUSTIC_MODEL_IDS[inst.p.model],pool:6}});
 const out=new Float32Array(Math.ceil(dur*sr/N)*N);
 const P={};
 for (let m=0;m<8;m++) P['m'+m]=new Float32Array([inst.p[ACOUSTIC_KNOBS[m]]/255]);
 for (let m of ['trig','vel','gate','pitch']) P[m]=new Float32Array(N);
 P.vel.fill(vel);P.pitch.fill((note-60)*100);
 for(let start=0;start<out.length;start+=N){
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
 let pitch=[57,69,81].map((n,i)=>cents(render(inst,n,.8,1,.7),[220,440,880][i]));
 let pitch48=[57,69,81].map((n,i)=>cents(render(inst,n,.8,1,.7,48000),[220,440,880][i],48000));
 let vel=rms(quiet,.15,.5)<rms(d,.15,.5)*.85, deterministic=d.every((x,i)=>x===d2[i]),sustained=inst.p.model>=5;
 let pass=d.every(Number.isFinite)&&peak>.015&&peak<1&&held>.0005&&(!sustained||tail<held*.12)&&vel&&deterministic&&[...pitch,...pitch48].every(x=>Math.abs(x)<15);
 console.log(JSON.stringify({model:inst.name,pass,peak,held,tail,pitch,pitch48,vel,deterministic,rows:acousticParams(inst.p.model).map(d=>d.label)}));all&&=pass;
}

// Exercise the real processor's bounded pool, fast note stealing and modulation
// even on a machine without a browser executable.
for (const make of ACOUSTIC_PRESETS) {
  const inst = make();
  globalThis.sampleRate = 48000;
  const processor = new Processor({ processorOptions: { model: ACOUSTIC_MODEL_IDS[inst.p.model], pool: 6 } });
  const params = {};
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
  const pass = finite && bounded && peak > 0.01 && peak < 6;
  console.log(JSON.stringify({ model: inst.name, stress: pass, peak, slots: processor.slots.length }));
  all &&= pass;
}

const { TYPES, defaultOf, setInstType, presets } = await import('../js/screens/instrument.js');
const { migrateInst } = await import('../js/state/migrate.js');
const app = {
  project: { instruments: { 1: migrateInst(defaultOf('fm')) } },
  ui: { instId: 1, inst: { row: 0 }, presets: { cat: 'acoustic', tab: 'own', row: 0, back: 'inst' } },
  engine: { instrumentReplaced() {}, preview() {} },
  go(screen) { this.ui.screen = screen; }, msg() {},
};
setInstType(app, 1, 'acoustic');
let uiPass = TYPES.includes('acoustic') && app.project.instruments[1].p.model === 1;
for (let row = 0; row < ACOUSTIC_PRESETS.length; row++) {
  app.ui.presets.row = row;
  presets.input(app, { type: 'a' });
  const inst = app.project.instruments[1];
  uiPass &&= inst.type === 'acoustic' && inst.p.model === row + 1 && inst.mods.length === 4 &&
    migrateInst(JSON.parse(JSON.stringify(inst))).p.model === row + 1;
}
uiPass &&= migrateInst({ type: 'acoustic' }).p.model === 0;
console.log(JSON.stringify({ presetSelectionAndMigration: uiPass }));
all &&= uiPass;
process.exitCode = all ? 0 : 1;
