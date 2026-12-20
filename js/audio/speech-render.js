// The speech source and carrier are prepared once, outside the audio callback.
import { speakEnglish } from './english.js';

// A harmonic carrier at C4. Each analysis band controls the corresponding
// group of harmonics. Leave some original frication for consonants.
function channelVocoder(x,sr) {
  const hz=261.625565, bands=16, y=new Float32Array(x.length);
  const a=Math.exp(-1/(sr*.003)), r=Math.exp(-1/(sr*.023));
  for(let b=0;b<bands;b++){
    const lo=100*70**(b/bands), hi=100*70**((b+1)/bands);
    const mid=Math.sqrt(lo*hi), w=2*Math.PI*mid/sr;
    const alpha=Math.sin(w)*(hi-lo)/(2*mid);
    const c=alpha/(1+alpha), k=2*Math.cos(w)/(1+alpha), q=(1-alpha)/(1+alpha);
    const first=Math.max(1,Math.round(lo/hz)),last=Math.max(first,Math.round(hi/hz)-1);
    const table=new Float32Array(1024);
    for(let n=first;n<=last;n++)for(let j=0;j<1024;j++)
      table[j]+=Math.sin(n*(2*Math.PI*j/1024)+.43*n*n)/Math.sqrt(last-first+1);
    let z=0,z2=0,env=0,phase=0;
    for(let i=0;i<x.length;i++){
      const v=c*(x[i]-(x[i-2]||0))+k*z-q*z2;
      z2=z;z=v;
      const amp=Math.abs(v), smooth=amp>env?a:r;
      env=amp+smooth*(env-amp);
      y[i]+=env*table[phase|0]*(mid<hz?mid/hz:1)+(mid>3400?.53*v:0);
      phase+=1024*hz/sr;if(phase>=1024)phase-=1024;
    }
  }
  let peak=0;
  for(let i=0;i<y.length;i++)peak=Math.max(peak,Math.abs(y[i]));
  const gain=.76/Math.max(.001,peak);
  for(let i=0;i<y.length;i++)y[i]=.87*gain*y[i]+.13*x[i];
  return y;
}

export function renderSpeech(text,tone) {
  const phones=text.startsWith('/');
  const {samples,sr,events,unknown}=speakEnglish(phones?text.slice(1):text,{phones});
  // Remove the sentence reader's leading pause so hits sit on the grid.
  const start=Math.max(0,Math.floor(sr*(events[1].start-3)/1000));
  const dry=samples.slice(start);
  return {samples:tone?channelVocoder(dry,sr):dry,sr,unknown};
}
