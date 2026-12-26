// aliasing and clicks: a pure tone swept, no hiss, no jitter: what is not a harmonic
import {load} from '../stages.mjs';
for(const R of process.argv.slice(2)){const X=await load(R);const w=await X.prepareWords({text:'[AA1]',voice:0});
for(const note of [48,60,72,81,88]){const v=new X.Voice(48000,{seed:3});Object.assign(v.c,X.controlsOf(0),{vib:0,scoop:0,drift:0,rough:0});v.tract.noise=(_,o)=>o.fill(0);v.rnd=()=>.5;const x=X.renderLine(v,w.pieces,[{t:.2,note,syl:0,off:2.6}],{sr:48000,end:3});
 const n=65536,a=x.slice(24000,24000+n),re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=a[i]*(.42-.5*Math.cos(2*Math.PI*i/n)+.08*Math.cos(4*Math.PI*i/n));
 for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];}}
 for(let m=1;m<n;m*=2){for(let k=0;k<m;k++){const c=Math.cos(Math.PI*k/m),s=-Math.sin(Math.PI*k/m);for(let i=k;i<n;i+=2*m){const j=i+m,p=re[j]*c-im[j]*s,q=re[j]*s+im[j]*c;re[j]=re[i]-p;im[j]=im[i]-q;re[i]+=p;im[i]+=q;}}}
 const f0=440*2**((note-69)/12);let bin=f0/48000*n,H=0,O=0,worst=0,at=0; let pk=0,pi=0;for(let k=Math.round(bin*.98);k<bin*1.02;k++){const e=re[k]**2+im[k]**2;if(e>pk){pk=e;pi=k;}}
 for(let k=20;k<n/2;k++){const e=re[k]**2+im[k]**2,h=k/pi,d=Math.abs(h-Math.round(h))*pi;if(d<5+Math.round(h)*.8)H+=e;else{O+=e;if(e>worst){worst=e;at=k*48000/n;}}}
 console.log(R.split('/').pop(),'note',note,Math.round(f0),'Hz: everything between the harmonics',(10*Math.log10(O/H)).toFixed(0),'dB, loudest at',Math.round(at),'Hz',(10*Math.log10(worst/pk)).toFixed(0));}}
