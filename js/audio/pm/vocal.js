// Hybrid singing synthesizer. Measured vocal spectra, continuous pitch,
// individual breath pressure, cycle variation and three moving oral modes.
import { airway, articulate, excite } from './airway.js';
import { profiles, contours } from './vocal-data.js';
import { grains } from './vocal-grains.js';
import { noise } from './dsp.js';

const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// Residual tilt and radiation for open, front and rounded vowels.
// Relative upper-mode strengths, independent of tract length. Centre
// frequencies always follow the articulators, including between vowels.
const RESONANCE = [[.68,.17],[.402,.15],[.456,.32],[.57,.063],[.16,.031]];
const N=128;
const COS=Float32Array.from({length:N},(_,i)=>Math.cos(TAU*i/N));
const SIN=Float32Array.from({length:N},(_,i)=>Math.sin(TAU*i/N));
// Reuse the glottis scratch buffers for resynthesis once excite() has
// finished. The real part of this one-sided inverse transform is the
// sum of the phased cosines. The final energy normalization sets gain.
const reversed=new Uint8Array(N);
for(let i=1;i<N;i++) reversed[i]=(reversed[i>>1]>>1)|((i&1)<<6);
function synthesize(re,im) {
  for(let m=1;m<N;m*=2) {
    for(let i=0;i<m;i++) {
      const k=i*(N/2)/m,c=COS[k],s=SIN[k];
      for(let j=i;j<N;j+=2*m) {
        const b=j+m;
        const x=re[b]*c-im[b]*s, y=re[b]*s+im[b]*c;
        re[b]=re[j]-x; im[b]=im[j]-y;
        re[j]+=x; im[j]+=y;
      }
    }
  }
}

// Stable ensemble. Rows describe tract scale, timbre speed, pitch tendency (ct),
// vibrato (Hz), jaw, tongue, pan, first catch breath (s) and recovery period.
// Keep the two sections interleaved spatially and close to concert pitch.
const CAST = [
  [1,      1,      0, 5.12,  0,    0,   -.24, 6.93, 7.8],
  [1.046,   .91, -10, 5.67, -.18,  .65,  .69, 4.65, 6.9],
  [ .946,  1.10,   9, 4.81,  .76, -.32, -.78, 8.44, 8.6],
  [1.022,  1.05,   2, 5.39, -.54, -.44,  .30, 5.76, 8.1],
  [ .987,   .95,  -1, 4.98,  .27,  .16,  .03, 7.70, 7.3],
  [1.058,   .88,   8, 5.37,  .63, -.65, -.59, 5.19, 8.9],
  [ .951,  1.14,  -9, 5.05, -.68,  .39,  .77, 6.31, 7.6],
  [1.014,  1.03,   2, 5.62,  .08,  .78, -.21, 8.98, 9.3],
];
// Each casting uses a different recorded lead in each section. The
// others have independent positions, attacks, tuning and breath cycles.
const ROLES = [
  {men:[3,0,2,4,1], women:[6,5,7,9,8], scale:1.034, air:1, bite:.04, attack:1.07, rise:.82, vibrato:1.12, speed:1},
  {men:[4,3,1,0,2], women:[7,9,6,8,5], scale:1.057, air:1.62, bite:-.225, attack:1.5, rise:1.13, vibrato:.77, speed:.94},
  {men:[0,1,4,2,3], women:[5,8,9,7,6], scale:.965, air:.57, bite:.33, attack:.67, rise:.44, vibrato:.95, speed:1.07},
  {men:[10,4,0,1,3], women:[13,7,9,6,5], scale:1.027, air:1.08, bite:-.14, attack:1.06, rise:.91, vibrato:.90, speed:1},
  {men:[11,0,2,3,10], women:[14,8,7,5,13], scale:1.002, definition:.16, air:.86, bite:-.21, attack:1.14, rise:1.07, vibrato:.69, speed:.99},
  {men:[12,11,3,0,4], women:[15,14,6,8,5], scale:1.038, definition:.083, air:1.28, bite:-.19, attack:.94, rise:.74, vibrato:.78, speed:1.02},
];
// Pitch-synchronous overlap-add. Each take is pre-registered so its
// epochs have the same fundamental phase as the modeled waveform.
// Use the closest register with hysteresis. A vowel change or register
// crossing crossfades complete streams, never unrelated adjacent samples.
function stream() {
  return {take:null, head:0, next:0, ratio:1};
}
function clock(b,seconds) {
  // Travel forwards through the attack once. For indefinite notes walk
  // back and forth in the sustain without reversing individual grains.
  const length=b.count-7, hold=Math.floor(length*.24), range=length-hold;
  let p=seconds*b.hz;
  if(p>length) p=hold+Math.abs(range-((p-length)%(2*range)));
  return p;
}
function anchor(stream,seconds,frequency) {
  const b=stream.take, p=clock(b,seconds);
  stream.head=stream.next;
  stream.next=(3+Math.round(p))*b.period;
  // Leave the source speed close to its native value within each grain.
  // Limit time warp at the register boundaries to prevent large gaps.
  stream.ratio=b.period*clamp(1+.80*(b.hz/frequency-1),.76,1.31);
}
function choose(v,f,dt) {
  const offset=v.id*15+v.vowel*3;
  const bank=grains[offset];
  if(!bank) return;
  const m=grains[offset+1], h=grains[offset+2];
  const old=v.live.take;
  const selected=f*f<bank.hz*m.hz*(old===bank ? 1.095 : old===m ? .915 : 1) ? bank :
    f*f<m.hz*h.hz*(old===h ? .915 : old===m ? 1.095 : 1) ? m : h;
  v.seconds+=dt*v.role.speed*(1+.025*v.sway);
  if(old===selected || v.transition<1) return;
  const swap=v.prior; v.prior=v.live; v.live=swap;
  v.live.take=selected;
  anchor(v.live,v.seconds,f);
  v.live.head=v.live.next;
  v.transition=old ? 0 : 1;
}
// A short fractional-delay FIR shared by all singers. Compute the kernels
// once, never on a note trigger. The three guard periods on each end
// also cover the furthest tap at the maximum in-grain pitch ratio.
const taps=new Float32Array(1024*12);
for(let f=0;f<1024;f++) {
  let total=0;
  for(let n=0;n<12;n++) {
    const t=Math.PI*(n-5-f/1024);
    const w=.42+.5*Math.cos(t/6)+.08*Math.cos(t/3);
    total+=taps[12*f+n]=t===0 ? 1 : w*Math.sin(t)/t;
  }
  for(let n=0;n<12;n++) taps[12*f+n]/=total;
}
function interpolate(x,position) {
  const pos=(position*1024+.5)|0;
  const i=(pos>>10)-5, j=(pos&1023)*12;
  return x[i]*taps[j]+x[i+1]*taps[j+1]+x[i+2]*taps[j+2]+
    x[i+3]*taps[j+3]+x[i+4]*taps[j+4]+x[i+5]*taps[j+5]+
    x[i+6]*taps[j+6]+x[i+7]*taps[j+7]+x[i+8]*taps[j+8]+
    x[i+9]*taps[j+9]+x[i+10]*taps[j+10]+x[i+11]*taps[j+11];
}
// One output period is HALF of a two-period Hann window. At the seam
// next becomes head. A full cosine here would fall back to the old head
// just before the seam, producing a pulse-rate train of discontinuities.
function incoming(ph) {
  const x=ph*.5, i=x|0;
  return .5-.5*(COS[i]+(x-i)*(COS[i+1]-COS[i]));
}
function sample(stream,phase,weight) {
  const x=stream.take.pcm;
  const p=stream.head+phase*stream.ratio;
  const q=stream.next+(phase-1)*stream.ratio;
  const a=interpolate(x,p), b=interpolate(x,q);
  return stream.take.scale*(a+weight*(b-a));
}

// Offline analysis can drive exactly the same pulse reader and inverse
// harmonic transform with measured phase and level, without a second DSP.
export const vocalAnalysis={sample, incoming, synthesize, reversed};

function singer() {
  return {
    live:stream(), prior:stream(),
    tract:airway(), rng:new Uint32Array(1), from:new Float32Array(N+1), to:new Float32Array(N+1),
    aligned:new Float32Array(64), spectrum:new Float32Array(64), phi:new Float32Array(64),
  };
}

// Read two adjacent harmonics and two instants. Preserve the singer's
// resonances in Hz as the fundamental moves between the recorded registers.
function partial(reg, h, hz, frame) {
  const pos = Math.max(0, .91 * hz/reg.hz + .09*h - 1);
  const j = pos|0;
  if (j>=reg.n) return 0;
  const w = pos-j, row=frame|0, i=row*reg.n+j, a=reg.amp;
  const next = j+1 < reg.n ? w : 0;
  const left = a[i]*(1-w) + (next ? next*a[i+1] : 0);
  const right = a[i+reg.n]*(1-w) + (next ? next*a[i+reg.n+1] : 0);
  return left+(frame-row)*(right-left);
}

// Treat phase as a circular coordinate, in units of 1/64 of a revolution.
// A voiced vowel change must take the short path, including across zero.
function turn(x) { return x-64*Math.floor(x/64+.5); }
function angle(reg,h,frame) {
  const idx=Math.min(h-1,reg.n-1);
  if (!reg.motion) return reg.phase[idx];
  const row=frame|0, i=row*reg.n+idx;
  return reg.phase[i]+(frame-row)*turn(reg.phase[i+reg.n]-reg.phase[i]);
}

// A single performance clock keeps the level, pitch, noise and spectrum of
// each lead together. Frames 0..7 capture the entrance, 8..55 the body, and
// 56..63 the cutoff. Long notes turn around at different points in the body.
function perform(v, k, f, dt, held, air) {
  const regs=profiles[v.id].vowels[v.vowel];
  const low = f < regs[1].hz ? 0 : 1, a=regs[low], b=regs[low+1];
  const mix=clamp((f-a.hz)/(b.hz-a.hz),0,1);
  v.regA=a; v.regB=b; v.mix=mix;
  const speed=v.role.speed*(1+.09*v.sway+.09*k.life*v.motion+.05*v.person[4]);
  const follow=1-Math.exp(-dt/.014);
  if (!held) v.off+=dt;
  if (a.motion) {
    if (!held) {
      v.frame=56+Math.min(6.999,v.off*7/(.42*k.release*v.release));
    } else {
      if (v.inhale && air>.64) { v.place=3; v.direction=1; v.inhale=false; }
      if (air<.25) v.inhale=true;
      v.place+=dt*speed*(v.place<8 ? 62/v.attack : v.direction*21);
      if (v.place>=v.end) {
        v.direction=-1;
        v.begin=9+5*(1+noise(v.rng));
      } else if (v.direction<0 && v.place<=v.begin) {
        v.direction=1;
        v.end=49+5*noise(v.rng);
      }
      v.frame=clamp(v.place,0,55);
    }
    // Between spectral frames follow the faster measured movement of
    // energy, pitch and tilt. Avoid layering a second LFO over the singer.
    const pos=4*v.frame, row=pos|0, i=3*row, frac=pos-row;
    for(let j=0;j<3;j++) {
      const m=i+j;
      const left=a.trace[m]+frac*(a.trace[m+3]-a.trace[m]);
      const right=b.trace[m]+frac*(b.trace[m+3]-b.trace[m]);
      const x=left+mix*(right-left)-32;
      if(j===0) v.bend+=follow*(x*1.6-v.bend);
      if(j===1) v.levelDb+=follow*(x/2.7-v.levelDb);
      if(j===2) v.colour+=follow*(x/3-v.colour);
    }
    const idx=3*(v.frame|0)+2;
    const breath=a.motion[idx]+mix*(b.motion[idx]-a.motion[idx]);
    v.rough+=follow*(breath*.01-v.rough);
    if(!held) v.levelDb=Math.max(-7,v.levelDb);
  } else {
    const path=contours[v.id*5+v.vowel];
    v.time=(v.time+dt*speed/.03)%42;
    const i=v.time|0, j=i===41 ? 0 : i+1, frac=v.time-i;
    v.bend+=follow*(1.35*((1-frac)*path[2*i]+frac*path[2*j])-v.bend);
    v.levelDb+=follow*(.095*((1-frac)*path[2*i+1]+frac*path[2*j+1])-v.levelDb);
    v.travel+=dt*(2.71+.29*v.person[4]+.43*v.sway);
    v.frame=held ? Math.min(v.age*12/v.rateHz,3.8+2.23*Math.sin(v.travel)+.86*Math.sin(1.71*v.travel)) : 6.999;
  }
}

// Estimate a target cycle at control rate. Phase and magnitude move at
// separate rates to prevent harmonic cancellations during vowel transitions.
function refresh(v,k,f,onset,support,sr) {
  if(!v.first && v.progress<1) {
    for(let i=0;i<=N;i++) v.to[i]=v.from[i]+v.progress*(v.to[i]-v.from[i]);
  }
  const old=v.from; v.from=v.to; v.to=old;
  const dst=v.to, a=v.regA, b=v.regB, mix=v.mix, frame=v.frame;
  const size=(1.14-.28*k.body)*(1+.18*(v.person[0]-1))*(1+.004*v.sway);
  const jaw=1+.044*(support-.78)-.052*onset+.019*v.motion;
  const tongue=1+.011*v.sway+.009*v.person[5];
  const role=v.role;
  const effort=clamp((k.tone-.5)*1.36+.72*(v.vel-.8)+.59*(support-.78)-.30*onset+
    role.bite+v.emotion*(.44*v.arc+.062*v.colour+.15*v.pulse),-1.34,1.04);
  const maxHz=Math.min(Math.max(8800,f+900),sr*.4);
  const count=Math.min(63, Math.floor(maxHz/f));
  const tube=v.tract;
  const drive=clamp(.15+.40*k.pressure+.53*support+.10*v.vel-.20*onset,.08,1.27);
  const weight=tube.mix;
  // While a vowel is steady, reuse the physical response for a few
  // cycles. Live gestures, pitch jumps and fresh attacks invalidate it.
  if(weight>0 && (v.first || tube.changed || v.age>=v.nextCycle ||
    count!==tube.count || Math.abs(drive-tube.drive)>.047 ||
    Math.abs(f-tube.f)>.006*f || k.tone!==tube.tone || k.breath!==tube.breath)) {
    excite(tube,f,count,drive,k.tone,k.breath,v.person[1]);
    v.nextCycle=v.age+sr*(v.interval>.02 ? .072 : .032);
  }
  // The harmonic grid is sparse in the upper register. Approximate
  // formant tuning by opening towards F0. Widen the spectral envelope
  // with note height so a mode between two harmonics remains audible.
  const m1=tube.modes[0], m2=tube.modes[1], m3=tube.modes[2];
  // At the top of the register only two or three partials may
  // carry most of a vowel. Open vowels can also tune the second
  // resonance towards 2F0. Lip rounding keeps /u:/ dark.
  const register=v.female ? 1.14 : 1;
  const high=clamp((f/register-310)/390,0,1);
  const c1=Math.max(f,m1);
  const back=clamp((1750-m2)/490,0,1);
  const open=clamp((m1/register-330)/175,0,1)*back;
  const bright=clamp((m1/register-550)/180,0,1);
  const c2=m2+open*high*(.84+.16*bright)*Math.max(0,2*f-m2);
  const c3=m3;
  const w1=1/(58+.28*f), w2=1/(94+.31*f), w3=1/(134+.32*f);
  const target=RESONANCE[v.vowel];
  const move=v.first ? 1 : 1-Math.exp(-v.interval/.036);
  v.g2+=move*(target[0]-v.g2);
  v.g3+=move*(target[1]-v.g3);
  const front=clamp((m2/register-2050)/180,0,1);
  const upper=1+high*(1.24*bright+.13*front-.12*(1-open)*(1-front));
  const reach=clamp(.82+.41*drive+.25*(k.tone-.5)-.28*onset,.58,1.42);
  // Under soft phonation, preserve the high resonances that separate
  // front vowels even while most of the upper spectrum rolls off.
  const clarity=1+(1-back)*clamp(.45-2.6*role.bite,.05,1.14);
  const second=reach*upper*v.g2*clarity;
  const third=reach*upper*v.g3*(1+1.25*bright*high)*clarity;
  const sparse=clamp((f/register-265)/245,0,1);
  const narrow=clamp((.55-tube.area[11])/.31,0,1);
  const rounding=narrow*clamp((f-195)/325,0,1);
  const roundO=back*(1-narrow)*(1-bright);
  const focus=1+sparse*(.75*roundO+.20*bright);
  // Preserve the measured singer at the spectral peaks. Reinforce the
  // broad vowel envelope without replacing fine structure with a template.
  const definition=Math.min(.90,weight*(1.31+.25*sparse-.5*role.bite));
  const sourceMix=weight*weight;
  const root=clamp(1+.25*(.72-v.power)+.11*onset-.36*role.bite,.68,1.39);
  const ring=role.scale/(v.female ? 3170 : 2710);
  const presence=clamp(.065+.49*v.emotion*(.61+v.arc)+role.bite,-.33,1.25);
  let energy=0;
  tube.re.fill(0); tube.im.fill(0);
  v.spectrum.fill(0,count+1);
  // Measure the phase of the current pair of recorded pulses, so
  // blending an estimated harmonic cannot cancel the captured one.
  const align=v.live.take && k.direct>0;
  if(align) {
    for(let i=0;i<N;i++) {
      const w=incoming(i);
      let y=sample(v.live,i/N,w);
      if(v.transition<1) {
        const last=sample(v.prior,i/N,w);
        y=last+v.transition*(y-last);
      }
      tube.re[reversed[i]]=y;
    }
    synthesize(tube.re,tube.im);
    for(let h=1;h<=count;h++) v.aligned[h]=Math.atan2(-tube.im[h],tube.re[h])*64/TAU;
    tube.re.fill(0); tube.im.fill(0);
  }
  const settle=v.first ? 1 : v.articulation>0 ? .32 : a.motion ? .79 : .56;
  for(let h=1;h<=count;h++) {
    const hz=h*f, tract=hz/(size*(hz<950?jaw:hz<2700?tongue:1));
    const u=partial(a,h,tract,frame), w=partial(b,h,tract,frame);
    const measuredAmp=u+mix*(w-u);
    let amp=measuredAmp+sourceMix*(tube.level[h]-measuredAmp);
    // Keep fine amplitude and phase motion from the individual singer.
    // Avoid losing an entire resonance to a glottal spectral zero.
    const d1=(hz-c1)*w1, d2=(hz-c2)*w2, d3=(hz-c3)*w3;
    const envelope=1/(1+d1*d1)+second/(1+d2*d2)+third/(1+d3*d3);
    // A very small lip opening attenuates upper partials. Preserve
    // that roll-off as the spacing of the harmonics increases.
    const loss=1/(1+2*rounding*(h-1));
    const peak=(hz*ring-1)*6.5;
    const accent=1+presence/(1+peak*peak);
    const voiced=loss*envelope*(.57+.75*Math.sqrt(amp))*(h===2 ? focus : 1);
    amp+=definition*(voiced-amp);
    // Source tilt, low chest harmonics and upper resonance cluster
    // change together as the voice leans into the note.
    const tilt=effort*hz/(2600+Math.max(0,hz-1500)*.62);
    amp*=Math.exp(tilt)*(h<3 ? root : accent);
    if(h===1) amp=Math.max(.14,amp);
    amp*=Math.min(1,(maxHz-hz)/900);
    const gain=v.articulation>0 && hz>1000 && hz<2500 ? .25 : settle;
    v.spectrum[h]+=gain*(amp-v.spectrum[h]);
    const level=v.spectrum[h];
    if(level<.001) continue;
    let goal=v.aligned[h];
    if(!align || k.direct<.25) {
      const pa=angle(a,h,frame), pb=angle(b,h,frame);
      const measured=pa+mix*turn(pb-pa);
      const delta=turn(tube.phase[h]-measured)*TAU/64;
      const modeled=measured+Math.atan2(sourceMix*Math.sin(delta),
        1-sourceMix+sourceMix*Math.cos(delta))*64/TAU;
      goal=align ? modeled+4*k.direct*turn(goal-modeled) : modeled;
    }
    // A very weak harmonic may reverse phase as a spectral zero passes
    // it. Limit the phase slew during sustain to avoid a fast pitch chirp.
    const slew=v.articulation>0 ? 13 : 7;
    v.phi[h]=v.first ? goal : v.phi[h]+clamp(settle*turn(goal-v.phi[h]),-slew,slew);
    const phase=v.phi[h]*(TAU/64);
    const bin=reversed[h];
    tube.re[bin]=level*Math.cos(phase);
    tube.im[bin]=level*Math.sin(phase);
    energy+=level*level;
  }
  synthesize(tube.re,tube.im);
  const norm=1/Math.sqrt(Math.max(.04,energy));
  for(let i=0;i<N;i++) dst[i]=tube.re[i]*norm;
  dst[N]=dst[0];
  if(v.first) v.from.set(dst);
  v.progress=0;
  v.first=false;
}

// The choir takes turns breathing. On a solo note the singer maintains
// pressure, so a held tracker note never ends behind the player's back.
function breathing(v, t, dt, life) {
  v.motion += (1 - Math.exp(-dt * 5)) * (noise(v.rng) * 3.4 - v.motion);
  v.swayPhase += TAU * dt * (.29 + .052 * v.person[4] + .04 * v.motion);
  v.sway = life * Math.sin(v.swayPhase);
  const until = v.rest - t;
  if (until < -.36) v.rest += v.person[8] + noise(v.rng) * .41;
  if (until > .13 || until < -.36) return 1;
  const u = clamp((.13 - until) / .49, 0, 1);
  return 1 - Math.min(1, life * 1.4) * (.5 - .5 * Math.cos(TAU * u));
}

// A broad phrase gesture and a smaller note accent. After its first
// crest the line breathes through bounded, irregularly spaced swells.
function phrase(v,k,t,dt,life) {
  const follow=1-Math.exp(-dt/.026);
  v.vel+=follow*(v.targetVel-v.vel);
  v.emotion+=follow*(k.expression-v.emotion);
  const age=t-v.noteStart;
  if(t>v.crest) {
    v.origin=v.crest; v.floor=v.height;
    v.crest+=v.rising ? .71+.34*noise(v.rng) : 1.07+.45*noise(v.rng);
    v.height=v.rising ? .17+.09*noise(v.rng) : -.17+.084*noise(v.rng);
    v.rising=!v.rising;
  }
  const u=clamp((t-v.origin)/(v.crest-v.origin),0,1);
  const swell=.5-.5*Math.cos(Math.PI*u);
  const stress=Math.exp(-age/.22)*v.accent;
  v.arc+=follow*(v.floor+(v.height-v.floor)*swell+stress-v.arc);
  const relax=clamp(age/.19,0,1);
  v.pulse=life*Math.sin(v.vib-.67)*relax;
  v.noteAge=age;
}
// Solo controls follow the same part of the take as the pulses. The
// previous model used an unrelated sustain clock for pitch and pressure.
// Smooth register changes and the independent release contour.
function soloMotion(v,b,dt) {
  const m=b.motion;
  const pos=Math.min(m.length/3-1.001,100*(clock(b,v.seconds)+3)/b.hz);
  const j=pos|0, i=3*j, w=pos-j;
  const follow=1-Math.exp(-dt/.013);
  v.pitchCue+=follow*(2*(m[i]+w*(m[i+3]-m[i]))-v.pitchCue);
  v.levelCue+=follow*((m[i+1]+w*(m[i+4]-m[i+1]))/3-v.levelCue);
  v.tiltCue+=follow*((m[i+2]+w*(m[i+5]-m[i+2]))/4-v.tiltCue);
  const mix=(.63+.27*v.emotion)*v.transition;
  v.bend+=mix*(v.pitchCue-v.bend);
  v.levelDb+=mix*(v.levelCue-v.levelDb);
  v.colour+=mix*(v.tiltCue-v.colour);
}
function sing(v, s, out, side, from, to) {
  const skip = Math.min(v.delay, to - from);
  v.delay -= skip;
  from += skip;
  if (from >= to) return;
  const n = to - from, sr = s.rate, dt = n / sr, t = v.age / sr;
  const k = s.k, life = k.life;
  // Singers follow a vowel cue a few milliseconds apart. Keep the current
  // vowel through note-off, even when the editor changes the next note.
  if (s.held && v.vowel!==k.vowel) {
    v.lag+=dt;
    if(v.lag>=v.response) {
      v.vowel=k.vowel;
      v.articulation=.105;
      v.lag=0;
    }
  } else v.lag=0;
  phrase(v,k,t,dt,life);
  const air=breathing(v,t,dt,life);
  const base=clamp(s.hz*v.octave,35,.145*sr);
  perform(v,k,base,dt,s.held,air);
  const onset=Math.exp(-t/(.067*v.attack));
  // A connected melodic interval starts at the previous pitch and
  // settles quickly. No bend on repeated notes or after an OFF.
  const travel=clamp(v.noteAge/v.glideTime,0,1);
  const approach=v.noteAge>v.glideTime+.32 ? 0 :
    v.approach*(.5+.5*Math.cos(Math.PI*travel))-
      v.overshoot*travel*Math.exp(-Math.abs(v.noteAge-v.glideTime)/.042);
  choose(v,base*2**(approach/1200),dt);
  const solo=s.count===1 && !!v.live.take;
  if(solo && s.held) soloMotion(v,v.live.take,dt);
  const held=s.held ? air : 0;
  const logLevel=clamp((.059+.052*v.emotion)*life*v.levelDb+
    v.emotion*(v.arc+.044*v.pulse),-1.2,.51);
  const expression=Math.exp(logLevel);
  // Smooth tracker modulation before it reaches the air column.
  v.power+=(v.first ? 1 : 1-Math.exp(-dt/.019))*(k.pressure-v.power);
  const support=clamp((.23+.82*v.power)*(.79+.21*v.vel)*held*expression*
    (1+.092*v.sway+.097*life*v.motion),0,1.2);
  const shape=(1.14-.28*k.body)/v.role.scale;
  v.wander+=(1-Math.exp(-dt*12))*(noise(v.rng)*2.65-v.wander);
  v.vib+=dt*TAU*(v.rate+.27*v.sway+.59*v.motion*life+.47*v.emotion*v.arc);
  if(v.vib>=TAU) v.vib-=TAU;
  // A note settles before the vibrato opens. The measured pitch trace
  // contributes part of the movement, so a lead needs less periodic vibrato.
  const depth=k.vibrato*clamp((t-v.vibDelay)/.42,0,1)*
    (solo ? .42 : v.regA.motion ? .65 : .87)*(1+.31*v.sway+life*v.motion*.41)*
    v.role.vibrato*(1+v.emotion*v.arc)*(1-.65*Math.exp(-v.noteAge/.14));
  const cents=approach+life*(v.offset*(.71+.29*onset)+(solo ? 3 : 8)*v.wander-v.scoop*onset*(solo ? .31 : 1)+6*v.emotion*v.arc+
    2.4*v.sway+12*(v.power-.7)+(solo ? .96 : v.regA.motion ? .82 : .74)*v.bend-(16+28*v.emotion)*Math.min(1,v.off*12))
    +depth*Math.sin(v.vib);
  const f=clamp(base*2**(cents/1200),35,.145*sr);
  const up = 1 - Math.exp(-1 / (sr * k.attack * v.attack * (v.linked ? .74 : 1)));
  // Let the last voiced pulses give way to a soft air tail.
  const drop=s.held ? 6.91 : 4.1+4.0*clamp(v.off/(k.release*.30),0,1);
  const down = 1 - Math.exp(-drop / (sr * k.release * v.release));
  const section = s.choir ? (v.female ? s.femaleGain : s.maleGain) : 1;
  const gain=section*v.level*s.gain*v.vel*Math.exp(.37*logLevel)*(1+.079*v.sway+.114*life*v.motion);
  // Interpolate across the actual span (including split render blocks).
  // Keep the old endpoint through legato, clear on a new attack.
  const targetStep=N*f/sr;
  let step=v.age ? v.phaseStep : targetStep;
  const stepDelta=(targetStep-step)/n;
  v.phaseStep=targetStep;
  let level=v.age ? v.outputLevel : 0;
  const targetLevel=gain*(1-.68*onset);
  const levelDelta=(targetLevel-level)/n;
  v.outputLevel=targetLevel;
  // With the full recorded source, skip harmonic synthesis and all three
  // noise filters. Retain the same phase, breath and note clock. Fade back
  // into the model on the first automation event that leaves this mode.
  if(v.live.take && k.direct===1 && v.amount>.9999 && f<.082*sr) {
    let p=v.pressure,ph=v.phase,cross=v.transition,seed=v.rng[0];
    for(let i=from;i<to;i++) {
      p+=(support-p)*(support>p?up:down);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const w=incoming(ph);
      let voice=sample(v.live,ph/N,w);
      if(cross<1) {
        const last=sample(v.prior,ph/N,w);
        voice=last+cross*(voice-last);
        cross=Math.min(1,cross+1/(.055*sr));
      }
      level+=levelDelta; step+=stepDelta;
      const y=level*p*voice;
      out[i]+=y;
      if(side) side[i]+=y*v.pan;
      ph+=step;
      if(ph>=N) {
        ph-=N;
        const now=Math.max(0,v.seconds+(i-to+1)/sr);
        anchor(v.live,now,f);
        if(cross<1) anchor(v.prior,now,f);
      }
    }
    v.transition=cross; v.age+=n; v.pressure=p; v.phase=ph; v.rng[0]=seed;
    v.amount=1; v.resetModel=true; v.first=false;
    v.articulation=Math.max(0,v.articulation-dt);
    return;
  }
  if(v.resetModel) {
    v.first=true; v.resetModel=false;
    v.x1=v.y1=v.x2=v.y2=v.x3=v.y3=v.jet=0;
    v.spectrum.fill(0);
  }
  if(v.first || v.progress>=1 || f>v.tableHz*1.35 || f<v.tableHz*.74) {
    const jump=!v.first && (f>v.tableHz*1.35 || f<v.tableHz*.74);
    articulate(v.tract,k,v.vowel,v.female,dt+(v.age-v.lastShape)/sr,v.first,
      .54*v.power+.46*support,onset,v.motion*life,(1+.39*(v.person[0]-1))/shape,
      clamp(.77+.31*support-.44*onset+.079*v.person[5],.15,1.18));
    if(v.first) {
      v.f1=v.tract.modes[0]; v.f2=v.tract.modes[1]; v.f3=v.tract.modes[2];
    }
    v.lastShape=v.age+n;
    refresh(v,k,f,onset,support,sr);
    v.crossfade=jump ? .003 : v.interval;
    v.tableHz=f;
  }
  v.articulation=Math.max(0,v.articulation-dt);
  // The unvoiced component is most audible just before full closure and
  // during a catch breath. Colour turbulent airflow with the current vowel.
  // Drive three damped rotations with the turbulent jet. Their poles
  // remain inside the unit circle even during abrupt sweeps. Noise can
  // excite resonances BETWEEN harmonics, especially valuable at high F0.
  const modes=v.tract.modes;
  const follow=1-Math.exp(-dt/.012);
  v.f1+=follow*(modes[0]-v.f1);
  v.f2+=follow*(modes[1]-v.f2);
  v.f3+=follow*(modes[2]-v.f3);
  const r1=s.r1, r2=s.r2, r3=s.r3;
  const a1=r1*Math.cos(TAU*v.f1/sr), b1=r1*Math.sin(TAU*v.f1/sr);
  const a2=r2*Math.cos(TAU*v.f2/sr), b2=r2*Math.sin(TAU*v.f2/sr);
  const a3=r3*Math.cos(TAU*v.f3/sr), b3=r3*Math.sin(TAU*v.f3/sr);
  const n1=s.n1, n2=s.n2, n3=s.n3;
  const jet2=.5+v.g2, jet3=.18+1.6*v.g3;
  const soft=clamp((.45-v.power)/.45,0,1);
  const hiss=v.role.air*k.breath*(.052+.19*v.rough+.51*onset+.15*(1-air)+.11*(1-support)+.19*Math.min(1,v.off*14))+
    .027*v.tract.mix*(1-v.tract.closure)+
    v.tract.mix*(.29*soft*soft+.065*(1-v.tract.closure)**2);
  const edge=1-.91*v.tract.mix*soft*soft;
  const speed = 1/(v.crossfade*sr);
  const a=v.from,b=v.to;
  const raw=v.live.take!==null;
  // At high pitches only a few harmonics encode the vowel. Restore
  // definition with the tract. A hard bend past the bank fades to
  // band-limited synthesis. The top of DIRECT disables vowel assist.
  const highNote=clamp((f/(v.female ? 1.14 : 1)-260)/240,0,1);
  const assist=clamp((1-k.direct)*4,0,1);
  // Let live changes to the mouth and nasal coupling take precedence
  // over the recorded posture. No polarity discontinuity on automation.
  const gesture=Math.max(Math.abs(k.jaw-.5),Math.abs(k.tongueX-.5),
    Math.abs(k.tongueY-.5),Math.abs(k.lips-.5),Math.abs(k.throat-.5),
    Math.abs(k.closure-.5),Math.abs(k.nasal-.071)*.60);
  const rounded=clamp((.55-v.tract.area[11])/.31,0,1);
  const direct=raw ? k.direct*(1-assist*clamp(.17+(v.role.definition||0)+(.48+.23*rounded)*highNote+.95*gesture-
    Math.min(0,v.role.bite)*.52,0,.9))*
    clamp((.143*sr-f)/(.06*sr),0,1) : 0;
  if(!v.age) v.amount=direct;
  let amount=v.amount, cross=v.transition;
  const mixStep=1/(.016*sr), changeStep=1/(.055*sr);
  let p=v.pressure, ph=v.phase, blend=v.progress, seed=v.rng[0];
  let x1=v.x1,y1=v.y1,x2=v.x2,y2=v.y2,x3=v.x3,y3=v.y3;
  let jet=v.jet, jitter=v.jitter, shimmer=v.shimmer, loud=v.loud;
  for (let i=from;i<to;i++) {
    p += (support-p)*(support>p?up:down);
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    jet += .52*((seed/2147483648-1)-jet);
    const j=ph|0, frac=ph-j;
    const flow=jet*(1+.38*SIN[j]);
    const q1=a1*x1-b1*y1+n1*flow, q2=a2*x2-b2*y2+n2*flow, q3=a3*x3-b3*y3+n3*flow;
    y1=b1*x1+a1*y1; x1=q1;
    y2=b2*x2+a2*y2; x2=q2;
    y3=b3*x3+a3*y3; x3=q3;
    const l=a[j]+frac*(a[j+1]-a[j]);
    const h=b[j]+frac*(b[j+1]-b[j]);
    loud += .07*(shimmer-loud);
    let wave=(l+blend*(h-l))*loud;
    if(raw) {
      amount+=mixStep*(direct-amount);
      const phase=ph/N;
      const weight=incoming(ph);
      let vocal=sample(v.live,phase,weight);
      if(cross<1) {
        const last=sample(v.prior,phase,weight);
        vocal=last+cross*(vocal-last);
        cross=Math.min(1,cross+changeStep);
      }
      wave+=amount*(vocal-wave);
    }
    // Air precedes full voicing. Turbulence follows the open portion of the
    // cycle and remains briefly audible at the end of the sung note.
    const turbulence=hiss*(.70*y1+jet2*y2+jet3*y3+.18*flow);
    level+=levelDelta; step+=stepDelta;
    const value=p*(level*edge*wave+gain*(1-.95*amount)*turbulence);
    out[i]+=value;
    if(side) side[i]+=value*v.pan;
    blend=Math.min(1,blend+speed);
    ph+=step*jitter;
    if(ph>=N) {
      ph-=N;
      if(raw) {
        const time=v.seconds+(i-to+1)/sr;
        anchor(v.live,Math.max(0,time),f);
        if(cross<1) anchor(v.prior,Math.max(0,time),f);
      }
      // Period and strength fluctuate independently at every glottal pulse.
      jitter=1+(1-.82*amount)*life*.0045*(seed/2147483648-1);
      shimmer=1+life*.034*((seed&65535)/32768-1);
    }
  }
  v.amount=amount; v.transition=cross;
  v.age+=n; v.pressure=p; v.phase=ph; v.progress=blend; v.rng[0]=seed;
  v.x1=x1; v.y1=y1; v.x2=x2; v.y2=y2; v.x3=x3; v.y3=y3;
  v.jet=jet; v.jitter=jitter; v.shimmer=shimmer; v.loud=loud;
}

// Four-point interpolation of the choir bus. Preserve history even when
// a trigger or note-off cuts a 128-frame quantum at an odd sample.
function expand(buf, out, from, to, history, odd) {
  let a=history[0], b=history[1], c=history[2], d=history[3], j=0;
  for (let i=from; i<to; i++, odd=!odd) {
    if (!odd) {
      a=b; b=c; c=d; d=buf[j++];
      out[i]=b;
    } else out[i]=.5625*(b+c)-.0625*(a+d);
  }
  history[0]=a; history[1]=b; history[2]=c; history[3]=d;
}

export const vocal = {
  alloc(sr, choir = false) {
    return {sr, singers:Array.from({length:choir ? 12 : 8},singer), mid:new Float32Array(128),
      side:new Float32Array(128), midHistory:new Float64Array(4), sideHistory:new Float64Array(4)};
  },
  control(k, c) {
    k.tone = c[0]; k.life = c[1]; k.release = .02 * 100 ** c[2];
    k.breath = c[3]; k.body = c[4]; k.pressure = c[5];
    k.attack = .005 * 80 ** c[6]; k.vibrato = 45 * c[7];
  },
  start(s, hz, vel, k, rng) {
    s.k = k; s.hz = hz; s.held = true; s.voice = k.voice;
    const group = k.voice >= 2, mixed = k.voice === 4;
    s.cast=ROLES[k.cast] ? k.cast : 0;
    // A negative balance selects the existing ACOUSTIC voice and its original cast.
    s.choir = mixed && k.balance >= 0;
    s.balance = k.balance;
    s.count = s.choir ? 12 : mixed ? 8 : group ? 5 : 1;
    s.gain = .19 / Math.sqrt(s.choir ? 6 : s.count);
    s.half = group && s.sr >= 40000;
    s.rate = s.half ? s.sr/2 : s.sr;
    s.r1=Math.exp(-Math.PI*96/s.rate);
    s.r2=Math.exp(-Math.PI*137/s.rate);
    s.r3=Math.exp(-Math.PI*206/s.rate);
    s.n1=Math.sqrt(1-s.r1*s.r1);
    s.n2=Math.sqrt(1-s.r2*s.r2);
    s.n3=Math.sqrt(1-s.r3*s.r3);
    s.odd = false; s.midHistory.fill(0); s.sideHistory.fill(0);
    for (let i=0; i<s.count; i++) {
      const v = s.singers[i], person = CAST[i % CAST.length];
      const role = ROLES[s.choir ? i % 6 : s.cast];
      v.person = person; v.role=role;
      v.emotion=k.expression;
      v.colour=v.pulse=v.arc=v.noteAge=v.noteStart=v.origin=v.overshoot=0;
      v.floor=s.cast===2 ? .07 : -.31;
      v.height=.255;
      v.rising=false;
      v.glideTime=.082;
      noise(rng); v.rng[0] = rng[0] ^ Math.imul(Math.round(hz*16), 0x85ebca6b) ^ Math.imul(i + 1, 0x9e3779b9);
      v.crest=role.rise*(1+.13*k.life*noise(v.rng)+.093*person[4]);
      v.height+=.075*k.life*noise(v.rng);
      v.accent=.26*(vel-.8)+.051*k.life*noise(v.rng);
      v.female = s.choir ? i >= 6 : k.voice === 1 || k.voice === 3 || (mixed && i >= 4);
      v.octave = mixed && v.female ? 2 : 1;
      v.vowel = k.vowel;
      v.offset = person[2]; v.pan = group ? person[6] * .86 : 0;
      v.rate = (person[3] + (v.female ? .41 : 0))*role.speed;
      v.level = (1 + person[4] * .105) * (mixed && v.female ? .84 : 1);
      v.rest = group ? person[7] + .19*noise(v.rng) : Infinity;
      v.vib = Math.PI * (1 + noise(v.rng)); v.vibDelay = .235 + .125 * noise(v.rng);
      v.swayPhase = Math.PI * noise(v.rng);
      v.scoop = (group ? 13 : 26) + 19 * noise(v.rng)+v.emotion*(s.cast===0?36:8);
      v.attack = role.attack*(1 + .19 * person[5] + .15 * k.life * noise(v.rng));
      v.release = 1 + .21 * person[4] + .08 * k.life * noise(v.rng);
      v.vel = v.targetVel = vel; v.motion = v.wander = v.pressure = 0; v.first = true;
      v.delay = i ? Math.round((1 + noise(v.rng)) * .032 * k.life * s.rate) : 0;
      const seat=s.choir ? 0 : mixed ? i%4 : i;
      v.id=(v.female ? role.women : role.men)[seat];
      if(group && !seat) v.level*=1.14;
      v.live.take=v.prior.take=null;
      v.amount=profiles[v.id].lead ? k.direct : 0;
      v.seconds=0; v.resetModel=false;
      v.pitchCue=v.levelCue=v.tiltCue=0;
      v.transition=1;
      v.travel = Math.PI*noise(v.rng);
      v.rateHz = s.rate;
      v.place = v.off = v.lag = v.articulation = 0;
      v.linked = false; v.approach = 0;
      v.rough = .135; v.power = v.lastShape = 0;
      v.inhale = false;
      v.direction = 1; v.end = 52; v.begin = 11;
      v.response = group ? (.016+.014*person[5])*k.life : 0;
      v.phi.fill(0); v.spectrum.fill(0);
      v.interval = (group ? .027 : .013)*person[1];
      v.phase = group ? .5*N*(1+noise(v.rng)) : 0;
      v.g2=v.g3=v.f1=v.f2=v.f3=0;
      v.time = 21*(1+noise(v.rng));
      v.bend = v.levelDb = 0;
      v.loud = v.jitter = v.shimmer = 1;
      v.age = v.jet = v.progress = 0;
      v.x1=v.y1=v.x2=v.y2=v.x3=v.y3=0;
    }
  },
  // Transfer ownership of the running singers instead of layering a new
  // onset on a dying vowel. Include the half-rate interpolation history.
  connect(s, previous) {
    if(previous.voice!==s.voice || previous.cast!==s.cast || !s.k.life) return;
    const distance=1200*Math.log2(previous.hz/s.hz);
    const lead=previous.singers[0];
    if(Math.abs(distance)<20 || Math.abs(distance)>1201 ||
       lead.age<.09*previous.rate || lead.pressure<.15) return;
    const fresh=s.singers, vel=fresh[0].vel;
    s.singers=previous.singers; previous.singers=fresh;
    s.odd=previous.odd;
    s.balance=previous.balance;
    s.midHistory.set(previous.midHistory); s.sideHistory.set(previous.sideHistory);
    // A silent, released slot must not replay old interpolation samples.
    previous.midHistory.fill(0); previous.sideHistory.fill(0);
    for(let i=0;i<s.count;i++) {
      const v=s.singers[i];
      v.linked=true;
      v.noteStart=v.age/s.rate;
      v.accent=.051+.31*(vel-v.vel)+.042*s.k.life*noise(v.rng);
      v.targetVel=vel;
      v.approach=distance;
      v.glideTime=(.031+Math.min(.083,Math.abs(distance)*.000108))*
        (.31+.69*s.k.life)*v.role.attack*(1+.16*v.person[5]);
      v.overshoot=Math.sign(distance)*Math.min(24,.075*Math.abs(distance))*s.k.life*v.emotion;
    }
  },
  pitch(s, hz) { s.hz = hz; },
  release(s) { s.held = false; },
  render(s, out, from, to, side) {
    const n = to-from, count = s.half ? (n + (s.odd ? 0 : 1)) >> 1 : n;
    const mid = s.half ? s.mid : out, stereo = side && (s.half ? s.side : side);
    const start = s.half ? 0 : from;
    if (s.choir) {
      // Keep both sections in time during a sweep. Smooth for 18 ms.
      s.balance += (1 - Math.exp(-count / (.018 * s.rate))) * (s.k.balance - s.balance);
      const angle = Math.PI * .5 * s.balance;
      s.femaleGain = s.balance === 1 ? 0 : Math.cos(angle);
      s.maleGain = Math.sin(angle);
    }
    mid.fill(0,start,start+count);
    if (stereo) stereo.fill(0,start,start+count);
    for (let i=0; i<s.count; i++) {
      const v=s.singers[i];
      if (s.held || v.pressure > 1e-6) sing(v,s,mid,stereo,start,start+count);
    }
    if (s.half) {
      expand(mid,out,from,to,s.midHistory,s.odd);
      if (side) expand(stereo,side,from,to,s.sideHistory,s.odd);
      if (n%2) s.odd=!s.odd;
    }
  },
  busy(s) {
    if (s.held) return true;
    for (let i=0; i<s.count; i++) if (s.singers[i].pressure > 1e-6) return true;
    return false;
  },
};
