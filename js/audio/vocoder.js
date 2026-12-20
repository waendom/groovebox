import { SamplerVoice } from './sampler.js';

// Keep raw PCM and AudioBuffers outside projects, presets and undo snapshots.
// One worker shares the dictionary across slots. No synthesis on a tracker tick.
let worker, seq=0, fallback=false;
const jobs=new Map(), ready=new WeakMap(), pending=new Map(), recent=new Map();
const keyOf=o=>JSON.stringify([o.text,o.tone]);
async function local(text,tone) {
  return (await import('./speech-render.js')).renderSpeech(text,tone);
}
function request(text,tone) {
  if(fallback || typeof Worker==='undefined')return local(text,tone);
  if(!worker){
    try {worker=new Worker(new URL('./speech-worker.js',import.meta.url),{type:'module'});}
    catch {fallback=true;return local(text,tone);}
    worker.onmessage=({data:{id,error,result}})=>{
      const job=jobs.get(id);
      jobs.delete(id);
      if(error)job.reject(Error(error));else job.resolve(result);
    };
    worker.onerror=()=>{
      fallback=true;
      worker.terminate();worker=null;
      for(const j of jobs.values())j.resolve(local(j.text,j.tone));
      jobs.clear();
    };
  }
  return new Promise((resolve,reject)=>{
    const id=++seq;jobs.set(id,{text,tone,resolve,reject});
    worker.postMessage({id,text,tone});
  });
}
export function prepared(o){
  const entry=ready.get(o);
  return entry?.key===keyOf(o)?entry:null;
}
export async function prepareSpeech(o){
  const key=keyOf(o);
  let clip=prepared(o) || recent.get(key);
  if(!clip){
    if(!pending.has(key))pending.set(key,request(o.text,o.tone).then(result=>{
      const entry={...result,key,buffers:new WeakMap()};
      recent.set(key,entry);
      if(recent.size>8)recent.delete(recent.keys().next().value);
      return entry;
    }).finally(()=>pending.delete(key)));
    clip=await pending.get(key);
  }
  if(key===keyOf(o))ready.set(o,clip);
  return clip;
}
export function prepareProject(project){
  return Promise.all(Object.values(project.instruments).filter(o=>o?.type==='vocoder').map(prepareSpeech));
}

export class VocoderVoice extends SamplerVoice {
  buffer(){
    const clip=prepared(this.inst);
    if(!clip)return null;
    let buf=clip.buffers.get(this.ctx);
    if(!buf){
      buf=this.ctx.createBuffer(1,clip.samples.length,clip.sr);
      buf.getChannelData(0).set(clip.samples);
      clip.buffers.set(this.ctx,buf);
    }
    return buf;
  }
  region(buf,n){
    return {start:0,len:buf.duration,rate:2**((n-60+this.inst.p.tune-24)/12)};
  }
  // The standard sample player handles PIT, FIN, slides and pan. VIB also
  // needs a detune source, created only when the phrase actually uses it.
  vibrato(depth,t) {
    if (!depth && !this.vib) return;
    if (!this.vib) {
      this.vib = this.ctx.createOscillator();
      this.vib.frequency.value = 5.5;
      this.vibGain = this.ctx.createGain();
      this.vibGain.gain.value = 0;
      this.vib.connect(this.vibGain);
      this.vib.start(t);
      this.attachVib();
    }
    this.vibGain.gain.setValueAtTime(depth * 2,t);
  }
  attachVib() {
    const src = this.cur?.src, gain = this.vibGain;
    if (!gain || !src?.detune) return;
    gain.connect(src.detune);
    const ended = src.onended;
    src.onended = () => {
      try { gain.disconnect(src.detune); } catch { /* disposed */ }
      ended?.();
    };
  }
  playBuffer(n,vel,t,opts) {
    super.noteOn(n,vel,t,opts);
    this.attachVib();
  }
  noteOn(n,vel,t,opts){
    const ticket=this.ticket={};
    if(prepared(this.inst))return this.playBuffer(n,vel,t,opts);
    prepareSpeech(this.inst).then(()=>{
      if(ticket!==this.ticket||!prepared(this.inst))return;
      const start=Math.max(t,this.ctx.currentTime);
      if(ticket.off<=start)return;
      this.playBuffer(n,vel,start,opts);
      if(ticket.off!=null)super.noteOff(ticket.off);
    }).catch(e=>this.e.onSpeechError?.(e));
  }
  noteOff(t){
    if(this.ticket)this.ticket.off=t;
    super.noteOff(t);
  }
  dispose(){
    this.ticket=null;
    this.vib?.stop();
    this.vib?.disconnect();
    this.vibGain?.disconnect();
    this.vib=this.vibGain=null;
    super.dispose();
  }
}
