// Reconstruct the four V10 reference excerpts without loading the input WAV.
// The score supplies a 1 ms clock (unwrapped cycles) and one gain per cycle.
// Only the analysis/test driver reads this file. No extra work on the phone.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {grains} from '../js/audio/pm/vocal-grains.js';
import {vocalAnalysis} from '../js/audio/pm/vocal.js';
const {incoming,sample,synthesize,reversed}=vocalAnalysis;
const scores=JSON.parse(readFileSync(new URL('./reference-score.json',import.meta.url)));

// At a phase wrap the old incoming pulse is the new outgoing one.
// Exercise nonadjacent epochs and unequal source and target periods.
assert.equal(incoming(0),0);
assert.equal(incoming(128),1);
for(let j=1;j<=128;j++) assert.ok(incoming(j)>incoming(j-1));
for(const take of grains.filter(Boolean)) {
  const d=take.period;
  for(const ratio of [.76,1,1.31]){
    for(const skip of [0,1,2,-1]){
      const a={take,head:5*d,next:(5+skip)*d,ratio:d*ratio};
      const b={...a,head:a.next,next:7*d};
      assert.ok(Math.abs(sample(a,1,incoming(128))-sample(b,0,incoming(0)))<1e-7);
    }
  }
}

// Estimate a complex coefficient for each harmonic in a centred two-cycle
// Hann window. A one-sided inverse FFT constructs a new periodic wave.
// No residual or PCM is copied into this output.
function analyse(bank,c) {
  const d=bank.period, re=new Float64Array(128), im=new Float64Array(128);
  const last=Math.min(63,Math.floor((d-1)/2));
  for(let k=-d;k<d;k++) {
    const theta=Math.PI*k/d;
    const value=bank.scale*bank.pcm[c*d+k]*(1+Math.cos(theta))/d;
    for(let h=1;h<=last;h++){
      const j=reversed[h];
      re[j]+=value*Math.cos(2*h*theta);
      im[j]-=value*Math.sin(2*h*theta);
    }
  }
  synthesize(re,im);
  return re;
}
function cubic(a,b,c,d,x) {
  return b+.5*x*(c-a+x*(2*a-5*b+4*c-d+x*(3*(b-c)+d-a)));
}
function wave(t,ph) {
  const p=128*ph, i=p|0;
  return cubic(t[(i+127)&127],t[i],t[(i+1)&127],t[(i+2)&127],p-i);
}
function reconstruct(id) {
  const take=grains[id], {phase,gain,bias}=scores[id];
  const d=take.period, stream={take,head:0,next:0,ratio:d};
  const tone=new Float32Array(69600), detail=new Float32Array(tone.length);
  const cycles=[];
  let err=0, energy=0;
  for(let i=0;i<tone.length;i++){
    const m=Math.floor(i/48), u=i/48-m;
    const p=cubic(m ? phase[m-1] : 2*phase[0]-phase[1],phase[m],phase[m+1],phase[m+2],u);
    const j=Math.floor(p), f=p-j, k=Math.floor(p-.5);
    assert.ok(j>=1 && j+2<take.count);
    const g=gain[k]+(gain[k+1]-gain[k])*(p-.5-k);
    const a=cycles[j]??=analyse(take,j);
    const b=cycles[j+1]??=analyse(take,j+1);
    tone[i]=g*((1-f)*wave(a,f)+f*wave(b,f));
    stream.head=j*d;
    stream.next=(j+1)*d;
    detail[i]=g*(sample(stream,f,incoming(f*128))+bias);
    err+=(tone[i]-detail[i])**2;
    energy+=detail[i]**2;
  }
  assert.ok(energy>1e-4 && err/energy<.06 && err>1e-12);
  return [tone,detail];
}
const clips=[45,90,51,96].flatMap(reconstruct);
if(process.argv[2]) writeFileSync(process.argv[2],Buffer.concat(clips.map(x=>Buffer.from(x.buffer))));
console.log('Pulse seams and 4 reference reconstructions passed');
