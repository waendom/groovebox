// Reduced articulatory model. Normalized pressure and volume flow, lengths
// in metres, areas in cm². Solve the acoustic transmission lines at the
// harmonics of the played note. No long delay lines or per-sample tube mesh.
// Each row runs from the glottis to the lips. These are design geometries
// fitted to long-vowel resonance targets, not anatomical measurements.
const SHAPES = [
  [
    [1.338,.958,.701,.709,.773,1.304,2.248,3.449,4.461,6.031,5.634,3.461],
    [1.311,1.555,2.548,4.455,4.606,3.476,2.146,1.071,.711,1.178,2.519,1.881],
    [1.15,2.094,3.358,5.215,5.481,3.899,2.342,.804,.313,.399,1.324,1.486],
    [1.658,1.263,.644,.541,.912,1.695,3.61,5.096,4.678,4.262,2.757,.945],
    [1.288,1.4,2.276,2.945,1.516,.959,.601,.4,1.396,5.257,2.798,.249],
  ], [
    [1.245,.835,.664,.758,.799,1.305,2.331,3.463,4.274,6.285,6.239,3.545],
    [1.211,1.468,2.494,4.321,4.247,3.218,2.177,1.168,.768,1.197,2.552,2.162],
    [1.068,2.097,3.401,5.156,5.652,4.055,2.241,.763,.322,.43,1.39,1.409],
    [1.729,1.263,.621,.533,.96,1.79,3.573,4.777,4.54,4.442,2.833,.89],
    [1.436,1.401,2.201,2.862,1.538,1.046,.599,.369,1.368,5.368,2.778,.234],
  ],
];
const ROUND=[.05,0,0,.72,1], DORSUM=[5.7,8,8.5,5.6,6.6];
const TAU=2*Math.PI;
const clip=(x,l,h)=>Math.max(l,Math.min(x,h));
const N=128, sine=new Float64Array(N), cosine=new Float64Array(N), reverse=new Uint8Array(N);
for(let i=0;i<N;i++) {
  sine[i]=Math.sin(i*TAU/N); cosine[i]=Math.cos(i*TAU/N);
  for(let j=0;j<7;j++) reverse[i]=(reverse[i]<<1)|((i>>j)&1);
}

export function airway() {
  return {
    diag:new Float64Array(6), off2:new Float64Array(5), modes:new Float64Array(3),
    previous:new Float64Array(12), area:new Float64Array(12), inv:new Float64Array(12),
    nose:Float64Array.of(.1,1.1,2.5,3.9,4.4,3.6,2.1,1.1),
    re:new Float64Array(N), im:new Float64Array(N),
    level:new Float64Array(64), phase:new Float64Array(64),
  };
}

// A single vocal gesture has several time constants. Constriction position
// follows the tongue. The jaw opens the front cavity and the lips lengthen it.
export function articulate(t,k,vowel,female,dt,init,effort,onset,motion,scale,focus=0) {
  const shape=SHAPES[+female][vowel];
  const slow=init ? 1 : 1-Math.exp(-dt/.056);
  const mid=init ? 1 : 1-Math.exp(-dt/.033);
  const fast=init ? 1 : 1-Math.exp(-dt/.021);
  // Sing a clear close-mid E by lowering the tongue and opening
  // the jaw a little. For I, lift the tongue and spread the lips.
  const e=vowel===1 ? focus : 0, iFront=vowel===2 ? focus : 0;
  const jaw=.13*e+1.38*(k.jaw-.5)+.47*(effort-.68)-.32*onset+.054*motion;
  const x=2.9*(k.tongueX-.5), height=.18*(iFront-e)+2.3*(k.tongueY-.5);
  const lips=k.lips-.5+.047*e-.113*iFront+.09*onset*(.45-ROUND[vowel])+.022*motion, throat=1.9*(k.throat-.5);
  const center=DORSUM[vowel]+x;
  t.changed=init;
  for(let i=0;i<12;i++){
    const u=clip(i-x*(i<3?0:i<10?1:i===10?.4:0),0,11);
    const j=u|0;
    const base=shape[j]+(u-j)*(shape[Math.min(j+1,11)]-shape[j]);
    const d=i-center;
    const oral=i<4?0:i<9?(i-3)/6:1;
    const pharynx=i===0?.34:i<5?1:i===5?.55:0;
    const exponent=jaw*oral+pharynx*throat-height/(1+.53*d*d)-
      (i===11?2.45:i===10?1.07:0)*lips;
    const target=clip(base*Math.exp(exponent),.085,10);
    // Interpolate constrictions in log area. Opening and closing make
    // reciprocal changes in acoustic impedance over the same time.
    const follow=i<5?slow:i<10?fast:mid;
    t.area[i]=init ? target : t.area[i]*Math.exp(follow*Math.log(target/t.area[i]));
    t.inv[i]=1/t.area[i];
    if(Math.abs(t.area[i]-t.previous[i])>.028*t.area[i]) t.changed=true;
  }
  const length=(female ? .149 : .17)*scale*(1+.065*ROUND[vowel]+.068*lips);
  const velum=1.48*k.nasal*k.nasal;
  if(init) {t.length=length;t.port=velum;t.closure=k.closure;t.mix=k.physics;}
  t.length+=mid*(length-t.length);
  t.port+=slow*(velum-t.port);
  t.nose[0]=Math.max(.0001,t.port);
  t.closure+=fast*(k.closure-t.closure);
  t.mix+=mid*(k.physics-t.mix);
  if(Math.abs(t.length-t.lastLength)>.0005 || Math.abs(t.port-t.lastPort)>.009 ||
    Math.abs(t.closure-t.lastClosure)>.012) t.changed=true;
  oralModes(t);
}

// Work backwards from unit flow at the lips. For each tube, propagate the
// complex pressure and volume flow by its lossy two-port matrix. The nasal
// branch sees the same junction pressure and adds its own flow. Its output
// interferes with the mouth radiation. Retain the input impedance at F0.
export function response(t,hz) {
  const theta=TAU*hz*t.length/(350*12);
  const loss=.012+.0000013*hz;
  const cr=Math.cos(theta), si=Math.sin(theta);
  const ci=si*loss, sr=cr*loss;
  const rad=.02+.27*theta*theta;
  let pr=rad*t.inv[11], pi=0, ur=1, ui=0, nr=0, ni=0;
  let np=0, nq=0, nu=0, nv=0;
  if(t.port>.001) {
    np=rad/1.1; nu=1;
    for(let i=7;i>=0;i--){
      const a=t.nose[i], r=np, s=nq, u=nu, w=nv;
      np=cr*r-2*ci*s+(2*sr*u-si*w)/a;
      nq=cr*s+2*ci*r+(2*sr*w+si*u)/a;
      nu=cr*u-2*ci*w+(2*sr*r-si*s)*a;
      nv=cr*w+2*ci*u+(2*sr*s+si*r)*a;
    }
  }
  for(let i=11;i>=0;i--){
    if(i===4 && t.port>.001){
      const inv=1/(np*np+nq*nq+1e-14);
      nr=(pr*np+pi*nq)*inv; ni=(pi*np-pr*nq)*inv;
      ur+=nr*nu-ni*nv; ui+=nr*nv+ni*nu;
    }
    const a=t.area[i], b=t.inv[i], r=pr, s=pi, u=ur, w=ui;
    pr=cr*r-ci*s+(sr*u-si*w)*b;
    pi=cr*s+ci*r+(sr*w+si*u)*b;
    ur=cr*u-ci*w+(sr*r-si*s)*a;
    ui=cr*w+ci*u+(sr*s+si*r)*a;
  }
  ur+=.05*pr; ui+=.05*pi;
  const inv=1/(ur*ur+ui*ui+1e-14);
  t.loadR=(pr*ur+pi*ui)*inv;
  t.loadI=(pi*ur-pr*ui)*inv;
  t.outR=((1+.82*nr)*ur+.82*ni*ui)*inv;
  t.outI=(.82*ni*ur-(1+.82*nr)*ui)*inv;
  return Math.sqrt(t.outR*t.outR+t.outI*t.outI);
}

// One pitch-locked cycle. The lower fold margin is driven at the requested
// note. A damped compliant upper margin follows it. The narrower margin sets
// the aperture. The first harmonic of the previous flow, multiplied by tract
// input impedance, acts back on the transglottal pressure. This is a reduced
// periodic solver, not a free-running tissue model.
function glottis(t,f,drive,tone,breath,lag) {
  const re=t.re, im=t.im;
  const bias=.41-.49*t.closure+.17*breath-.12*drive;
  const stiffness=.0068*lag*(1+.21*t.closure);
  const damping=.071*Math.sqrt(lag);
  const inertia=1-Math.exp(-TAU*(1750+2600*tone)/(N*f));
  const lR=clip(t.loadR,-3,3), lI=clip(t.loadI,-3,3);
  let top=0, speed=0, flow=0;
  let loadR=0,loadI=0;
  for(let pass=0;pass<2;pass++){
    let real=0,imag=0;
    for(let i=0;i<N;i++){
      const sin=sine[i], cos=cosine[i];
      const p=clip(drive-loadR*cos+loadI*sin,.02,1.35);
      const bottom=(.53+.51*p)*(sin-.14*sine[(2*i)&127])+.13*(p-drive);
      speed+=stiffness*(bottom-top)-damping*speed;
      top+=speed;
      const gap=Math.min(bottom,top)+bias;
      const area=gap<-.055?0:gap>.055?gap:(gap+.055)*(gap+.055)/.22;
      const jet=area*Math.sqrt(p);
      const change=(jet-flow)*(jet>flow ? .62*inertia : inertia);
      flow+=change;
      real+=flow*cos; imag-=flow*sin;
      if(pass) {re[reverse[i]]=change; im[reverse[i]]=0;}
    }
    loadR=clip(.18*(real*lR-imag*lI)/N,-.13,.13);
    loadI=clip(.18*(real*lI+imag*lR)/N,-.13,.13);
  }
  // Real/imaginary harmonics of the flow derivative (lip radiation).
  for(let half=1;half<N;half*=2) {
    for(let j=0;j<half;j++){
      const k=j*(N/2)/half, c=cosine[k], s=sine[k];
      for(let a=j;a<N;a+=2*half){
        const b=a+half, r=c*re[b]+s*im[b], q=c*im[b]-s*re[b];
        re[b]=re[a]-r; im[b]=im[a]-q; re[a]+=r; im[a]+=q;
      }
    }
  }
}

// Normalize each physical cycle before blending with a measured singer.
// This bounds energy even at a narrow resonance or an extreme articulation.
export function excite(t,f,count,drive,tone,breath,lag) {
  t.previous.set(t.area);
  t.lastLength=t.length; t.lastPort=t.port; t.lastClosure=t.closure;
  t.f=f; t.count=count; t.drive=drive; t.tone=tone; t.breath=breath;
  response(t,f);
  glottis(t,f,drive,tone,breath,lag);
  let power=0;
  for(let h=1;h<=count;h++) {
    if(h>1) response(t,h*f);
    const r=t.re[h]*t.outR-t.im[h]*t.outI;
    const q=t.re[h]*t.outI+t.im[h]*t.outR;
    const a=Math.sqrt(r*r+q*q);
    t.level[h]=a;
    t.phase[h]=Math.atan2(q,r)*64/TAU;
    power+=a*a;
  }
  const norm=1/Math.sqrt(power+1e-12);
  const origin=t.phase[1];
  for(let h=1;h<=count;h++){
    t.level[h]*=norm;
    t.phase[h]-=h*origin;
  }
}

// Lossless oral resonances between the actual harmonics. At a junction j,
// cos(theta) p[j] is the area-weighted average of adjacent pressures.
// Zero input flow at the folds and zero pressure at the lip aperture give
// the two boundary conditions. Symmetrize by the junction area, square
// and keep the even nodes. The resulting 6 x 6 tridiagonal matrix has
// eigenvalues cos²(theta). Bisection with Sturm counts keeps the modes
// ordered when the tongue moves rapidly. Damping and nasal interference
// are included separately by response() in the driven solution.
export function oralModes(t) {
  const a=t.area, d=t.diag, e=t.off2;
  let previous=0;
  for(let j=0;j<6;j++) {
    const i=2*j;
    const sum=a[i]+a[i+1];
    const left=a[i]*a[i]/(((i ? a[i-1] : 0)+a[i])*sum);
    d[j]=previous+left;
    if(j<5) {
      previous=a[i+1]*a[i+1]/(sum*(a[i+1]+a[i+2]));
      e[j]=left*previous;
    }
  }
  for(let mode=0;mode<3;mode++) {
    let lo=0, hi=1;
    for(let n=0;n<16;n++) {
      const probe=(lo+hi)*.5;
      let pivot=d[0]-probe;
      let count=pivot>=0 ? 1 : 0;
      for(let j=1;j<6;j++) {
        pivot=d[j]-probe-e[j-1]/(pivot===0 ? 1e-14 : pivot);
        if(pivot>=0) count++;
      }
      if(count>mode) lo=probe; else hi=probe;
    }
    t.modes[mode]=Math.acos(Math.sqrt((lo+hi)*.5))*350*12/(TAU*t.length);
  }
  return t.modes;
}
