// Regression guard for the acoustic contrast between vowels. This is a
// spectral measure, not a prediction of listeners' recognition rates.
import assert from 'node:assert/strict';
import { render } from './vocal-render.mjs';
import { VOCAL_PRESETS } from '../js/state/presets.js';
import { VOICE_REGISTERS } from '../js/state/acoustic.js';
import { airway, articulate, oralModes } from '../js/audio/pm/airway.js';

const sr=48000, N=32768, re=new Float64Array(N), im=new Float64Array(N);
const hann=Float64Array.from({length:sr/2},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(sr/2-1)));
function spectrum(samples) {
  // 250–750 ms. Zero-pad for the radix-2 transform.
  re.fill(0); im.fill(0);
  for(let i=0,j=0;i<hann.length;i++) {
    re[j]=samples[i+sr/4]*hann[i];
    let bit=N/2;
    while(j&bit) { j^=bit; bit>>=1; }
    j|=bit;
  }
  for(let m=1;m<N;m*=2) {
    for(let k=0;k<m;k++) {
      const c=Math.cos(Math.PI*k/m), s=Math.sin(Math.PI*k/m);
      for(let j=k;j<N;j+=2*m) {
        const b=j+m;
        const x=re[b]*c+im[b]*s, y=im[b]*c-re[b]*s;
        re[b]=re[j]-x; im[b]=im[j]-y;
        re[j]+=x; im[j]+=y;
      }
    }
  }
  // Triangular bands 1.25 ERB-rate units apart. Normalize out gain.
  const bands=new Float64Array(25);
  for(let i=0;i<=5000*N/sr;i++) {
    const pos=21.4*Math.log10(1+.00437*i*sr/N)/1.25;
    const j=Math.floor(pos), z=re[i]**2+im[i]**2;
    if(j<bands.length) bands[j]+=z*(1+j-pos);
    if(j+1<bands.length) bands[j+1]+=z*(pos-j);
  }
  const total=bands.reduce((a,b)=>a+b,0);
  assert.ok(total>0 && Number.isFinite(total));
  return bands.map(p=>Math.sqrt(p/total));
}

// Compare the first three free modes with a cylinder closed at one end.
// Use a uniform area to exercise the solver directly.
const t=airway();
const controls={jaw:.5,tongueX:.5,tongueY:.5,throat:.5,lips:.5,nasal:0,closure:.5,physics:.6};
t.area.fill(1); t.length=.17;
oralModes(t).forEach((hz,i)=>assert.ok(Math.abs(hz-(2*i+1)*350/(4*t.length))<1));
for(const female of [false,true]) {
  const shape=offset=>{
    articulate(t,{...controls,...offset},2,female,.02,true,.68,0,0,1);
    return Array.from(t.modes);
  };
  const neutral=shape({});
  assert.ok(shape({jaw:.7})[0]>neutral[0]);
  assert.ok(shape({tongueY:.7})[0]<neutral[0]);
  assert.ok(shape({lips:.7})[1]<neutral[1]);
  assert.ok(shape({lips:.7})[2]<neutral[2]);
}

for(const cast of [0,1,2,3,4,5]) {
  let sum=0, notes=0, pairs=0, worst=Infinity;
  for(const [g,[lo,hi]] of VOICE_REGISTERS.entries()) {
    const soprano=g===1||g===3;
    const keys=process.argv.includes('--full') ?
      Array.from({length:hi-lo+1},(_,i)=>lo+i) :
      soprano ? [55,60,64,67,72,76,81] : [43,48,52,55,60,64,67];
    for(const note of keys) {
      const spectra=VOCAL_PRESETS.slice(g*5,g*5+5).map(make=>{
        const x=make();
        x.p.cast=cast;
        return spectrum(render(x,{note,duration:.85,gate:.8}).out);
      });
      let nearest=Infinity;
      for(let i=0;i<5;i++) for(let j=i+1;j<5;j++) {
        const d=Math.hypot(...spectra[i].map((x,b)=>x-spectra[j][b]));
        assert.ok(d>.08,`nearly identical vowels: group ${g} note ${note}, ${i} / ${j}, d=${d}`);
        nearest=Math.min(nearest,d); pairs++;
      }
      sum+=nearest; worst=Math.min(nearest,worst); notes++;
    }
  }
  console.log({cast,notes,pairs,meanNearest:sum/notes,worst});
  assert.ok(sum/notes>.4);
}
