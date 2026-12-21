// Modal instruments and pressure-driven reeds. Frequencies are in Hz.
// All voice storage is allocated up front. Controls arrive once per block,
// while the phrase's damping and breath lanes run on the audio clock.
import { noise, decayPerSample } from './dsp.js';

const TAU = 2 * Math.PI;
const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const rate = (s, sr) => 1 - Math.exp(-1 / (s * sr));
const bell = (f, centre, width) => 1 / (1 + ((f - centre) / width) ** 2);
const lane = (p, i, def) => p ? p[p.length === 1 ? 0 : i] : def;

// The rim of a tuned steel field carries a near octave and twelfth.
// Slightly split modes make the field beat against the rest of the shell.
// A celesta's struck steel bar radiates through a tuned wooden resonator.
const panModes = [1, 2.003, 2.996, 4.12, 5.34, 6.79, 8.86, 1.004, 1.996, 3.009];
const panAmp = [1, .53, .42, .084, .072, .043, .022, .14, .18, .16];
const barModes = [1, 3.986, 9.16, 15.94, 24.9, 1.0018, 4.012];
const barAmp = [1, .39, .14, .065, .027, .23, .115];

// The string bank follows displacement and velocity in quadrature. This
// keeps energy bounded during glides. The final three modes are sympathetic
// strings with a slower onset, tuned at the attack, independent of bends.
export function resonant(kind, control) {
  const bass = kind === 'bass', harp = kind === 'harp', sitar = kind === 'sitar';
  const pan = kind === 'handpan', bar = kind === 'celesta';
  const ratios = pan ? panModes : bar ? barModes : null;
  const primary = ratios ? ratios.length - (pan ? 3 : 2) : bass ? 11 : harp ? 14 : 20;
  const n = ratios ? ratios.length : primary + (bass ? 0 : 3);
  const sympathetic = [1.0018, 1.9986, 3.004];
  const level = bass ? .47 : harp ? .36 : sitar ? .24 : bar ? .39 : .355;
  return {
    control,
    alloc(sr) {
      const vec = () => new Float64Array(n);
      const w = TAU * (bass ? 97 : harp ? 375 : sitar ? 430 : pan ? 124 : 860) / sr;
      const r = decayPerSample(bass ? .21 : .112, sr);
      return { sr, x:vec(), y:vec(), a:vec(), b:vec(), weight:vec(), life:vec(), ratio:vec(),
        chamber1:2*r*Math.cos(w), chamber2:r*r, drive:Math.sin(w)*(1-r),
        slew:rate(.003,sr), rng:new Uint32Array(1) };
    },
    start(s, hz, vel, k, rng) {
      s.rng[0] = rng[0];
      s.k = k;
      s.base = clip(hz,16,s.sr*.19);
      s.released = s.pedalled = false;
      s.age = s.attack = s.bloom = s.z1 = s.z2 = s.pick = s.pulse = 0;
      s.damp = lane(k.palm,k.at,0);
      s.mute = 1;
      const edge = .58*k.hard + .42*vel;
      const pos = (bass ? .042 + .234*k.position : harp ? .15 + .47*k.position :
        .072 + .37*k.position) + .007*noise(rng);
      const t = clip(Math.log2(s.base/110), -2, 4);
      s.rise = rate((bass ? .032 : harp ? .0085 : sitar ? .002 : pan ? .007 : .0032) *
        (1.4 - .83*edge) * 2**(-.23*t), s.sr);
      s.open = rate(bar ? .013 : pan ? .042 : .102, s.sr);
      s.contact = level * vel * (.012 + .16*edge*edge) * (bass ? 1.05 : 1);
      s.contactDecay = decayPerSample(bass ? .113 : pan ? .091 : .048, s.sr);
      s.contactPole = 1 - Math.exp(-TAU * (bass ? 490 : pan ? 730 : 1400 + 4200*edge) / s.sr);
      s.pull = vel*vel*(bass ? .008 : sitar ? .006 : pan ? .003 : .001);
      const bend = bass ? .000093 : harp ? .000043 : .000018;
      for (let m=0;m<n;m++) {
        const h=m+1, secondary=m>=primary;
        let amp, duration;
        if (ratios) {
          const r = ratios[m];
          s.ratio[m] = r;
          const drive = .27 + .86*Math.abs(Math.cos((.04 + .45*k.position)*Math.PI*Math.sqrt(r)));
          amp = (pan ? panAmp : barAmp)[m] * (m ? drive*(.18 + 1.3*edge**2) : 1 - .25*k.position);
          duration = (pan ? 1.12 : 1.25) / (1 + (r-1)*(pan ? .31 : .38));
          if (secondary) duration *= 1.31;
        } else if (secondary) {
          s.ratio[m]=sympathetic[m-primary];
          amp = (sitar ? .31 : .16)/(1+.46*(m-primary));
          duration = 1.37;
        } else {
          const f = s.base*h;
          s.ratio[m] = h * Math.sqrt(1 + bend * (h*h-1));
          const shape = Math.sin(Math.PI*h*pos) / (h*Math.sin(Math.PI*pos));
          if (bass) {
            // The body radiates the low string's second and third modes
            // more efficiently than its fundamental below the air resonance.
            const wood = .22 + 1.17*bell(f,105,43) + .58*bell(f,166,45);
            amp = shape * (.38 + wood) / h**(.98-.73*edge);
            if (m) amp *= 1 + .83*clip((78-s.base)/28,0,1);
            if (!m) amp *= .28+.8*clip((s.base-47)/18,0,1);
            duration = .74 / (1 + .14*m);
          } else if (harp) {
            const board = .66 + 1.35*bell(f,390,52) + .33*bell(f,825,112) +
              .6*bell(f,1330,180);
            amp = shape * board / h**(.57-.64*edge);
            if (m===2) amp *= 2.45 - 1.1*clip((s.base-420)/140,0,1);
            if (m===4) amp *= 1+.97*clip((200-s.base)/75,0,1);
            if (m>=3) amp *= 1 - .5*clip((s.base-300)/150,0,1);
            if (m===1) amp *= .43 + 2.9*clip((s.base-535)/240,0,1) + .89*clip((140-s.base)/30,0,1);
            duration = 1.14 / ((1 + .15*m)*(1+.4*clip((s.base-505)/245,0,1)));
          } else {
            // Jawari: contact excites modes above the pluck-position
            // nulls. The upper buzz recedes as the string loses excursion.
            amp = .83*shape/h**.22 + (m ? .25 : 0)*edge*bell(f,1780,1260);
            duration = 1.13 / (1 + .072*m);
          }
        }
        s.life[m] = duration * 2**(-t*(harp ? .29 : bass ? .19 : .115));
        s.x[m] = amp * level * vel**1.14;
        s.y[m] = 0;
      }
      this.pitch(s, hz, k);
    },
    pitch(s, hz, k) {
      s.hz=clip(hz,16,s.sr*.19);
      s.body=k.body;
      s.bridge=k.pressure;
      const pull = s.pull*Math.exp(-s.age/(s.sr*.031));
      for (let m=0;m<n;m++) {
        const fixed = !ratios && m>=primary;
        const f = (fixed ? s.base : s.hz*(1+pull))*s.ratio[m];
        const w = TAU*f/s.sr;
        const sustain = s.life[m]*k.decay;
        const d = decayPerSample(s.released ? Math.min(k.damp,sustain) : sustain,s.sr);
        s.a[m]=d*Math.cos(w);
        s.b[m]=d*Math.sin(w);
        s.weight[m]=clip((.46-f/s.sr)*16,0,1);
      }
    },
    legato(s,vel) {
      s.contact = .01*vel;
    },
    release(s,k) {
      s.pedalled = bar && k.pedal;
      if (s.pedalled) return;
      s.released=true;
      this.pitch(s,s.hz,k);
    },
    render(s,buf,from,to) {
      const {x,y,a,b,weight}=s;
      for(let i=from;i<to;i++) {
        s.attack += s.rise*(1-s.attack);
        s.bloom += s.open*(1-s.bloom);
        if (!ratios && (!s.released || s.k.follow)) s.damp += s.slew*(lane(s.k.palm,i,0)-s.damp);
        s.mute *= 1 - s.damp*s.damp*72/s.sr;
        let direct=0,ring=0;
        for(let m=0;m<n;m++){
          const old=x[m];
          x[m]=a[m]*old-b[m]*y[m];
          y[m]=b[m]*old+a[m]*y[m];
          if (m<primary) direct+=y[m]*weight[m];
          else ring+=y[m]*weight[m];
        }
        // Soft one-sided bridge contact. The high-pass difference
        // removes DC and keeps the short buzz out of the feedback loop.
        if (sitar) {
          const hit = Math.max(0, direct - .018);
          s.pulse += .33*(hit-s.pulse);
          direct += (hit-s.pulse)*s.bridge*4.8*clip(2.1-s.hz/540,0,1);
        }
        let v = direct + ring*s.bloom*s.body*1.62;
        if (s.contact>1e-7) {
          s.pick+=s.contactPole*(noise(s.rng)-s.pick);
          v+=s.contact*s.pick;
          s.contact*=s.contactDecay;
        }
        const z=s.chamber1*s.z1 - s.chamber2*s.z2 + s.drive*v;
        s.z2=s.z1; s.z1=z;
        buf[i]=(v*(1-.18*s.body)+z*s.body*(bass?1.32:1.04))*s.attack*s.mute;
      }
      s.age+=to-from;
    },
    busy(s) { return s.age < .035*s.sr; },
  };
}

// Pressure-controlled reed source with a short acoustic return path.
// The periodic reed flow is expanded into a limited set of partials.
// Fixed resonances colour them by frequency, while the pressure envelope
// changes the balance between the first and higher modes during the note.
export function wind(kind, control) {
  const sax = kind==='sax', harmonica = kind==='harmonica', duduk = kind==='duduk';
  const n = sax ? 16 : harmonica ? 19 : 9;
  return {
    control,
    alloc(sr) {
      return { sr, rng:new Uint32Array(1), g:new Float64Array(n), target:new Float64Array(n),
        smooth:rate(.004,sr), windRate:rate(.009,sr), rough:rate(.006,sr),
        airPole:1-Math.exp(-TAU*(harmonica ? 4100 : duduk ? 1700 : 2950)/sr) };
    },
    start(s,hz,vel,k,rng) {
      s.rng[0]=rng[0];
      s.k=k;
      s.held=true;
      s.vel=vel;
      s.age=s.env=s.air=s.roughness=s.low=s.returned=s.phase=s.partner=0;
      s.rate=(duduk ? 4.65 : harmonica ? 5.85 : 5.1) * (1+.075*noise(s.rng));
      s.origin=Math.PI*noise(s.rng);
      const initial=lane(k.breathLane,k.at,-1);
      s.wind=initial < 0 ? k.pressure : initial;
      this.pitch(s,hz,k);
      s.g.set(s.target);
    },
    pitch(s,hz,k) {
      const t=s.age/s.sr, a=TAU*t*s.rate+s.origin;
      const swell=clip((t-.1)*3.1,0,1);
      const scoop=(harmonica ? 20 : duduk ? 13 : 10)*(1.12-.73*s.vel)*Math.exp(-t/.031);
      const wobble=swell*(duduk ? 7.3 : harmonica ? 4.4 : 3.2)*Math.sin(a+.14*Math.sin(.63*a));
      const f=clip(hz*2**((wobble-scoop)/1200),16,.19*s.sr);
      s.step=f/s.sr;
      s.inhale=1 + .014*Math.sin(a*.41)+swell*(harmonica ? .06 : .021)*Math.sin(a);
      s.up=rate(k.attack*(1.55-.66*s.vel)*(harmonica ? .72 : 1),s.sr);
      s.down=rate(k.damp/6.91,s.sr);
      s.hiss=k.air*(duduk ? .155 : harmonica ? .106 : .117);
      const bite=k.hard, pos=k.position;
      const vent=clip((f-155)/188,0,1);
      const shape=.7+.59*pos;
      let energy=0;
      for(let m=0;m<n;m++) {
        const h=m+1, fq=h*f;
        let g;
        if(sax) {
          // Single reed, nearly conical bore. The wide bell damps the
          // very low fundamental and radiates two broad upper bands.
          const bore=.48+1.23*bell(fq,407*shape,183)+.8*bell(fq,1030*shape,260)+
            (1.22+1.45*bite)*bell(fq,2210*shape,490);
          g=(1+k.body*(bore-1))*(m ? 1 : .35+.97*vent)/h**(1.11-.34*bite);
          // A wider bell radiates the upper midrange. Keep some edge
          // below the break, but ease the boost for high palm keys.
          g*=1+.41*bell(fq,2*f,65)*vent;
          const projection = .55+.60*bite+.34*s.vel;
          if (m) g*=1 + projection*(.55*bell(fq,1020,580)+.89*bell(fq,2220,990));
          if (m>3) g*=.86+.25*clip((f-205)/195,0,1);
        } else if(harmonica) {
          // A free reed passes its slot twice per cycle. The nearby reed
          // adds a small, slowly moving second component.
          const mouth=.58 + 1.24*bell(fq,960*shape,390)+1.42*bell(fq,2670*shape,525);
          // Hand and mouth cavities roll off the reed buzz. Blend
          // through the middle register without a sudden jump near G4.
          const upper=clip((f-265)/360,0,1);
          const edge=upper*upper*(3-2*upper);
          g=(1+k.body*(mouth-1))*(h%2 ? 1 : .31+.43*pos)/h**(1.14-.32*bite-.19*edge);
          if (m===0) g*=1-.38*upper;
          if (m===1) g*=1+1.44*edge;
          if (m===2) g*=1.21;
          if (m>4) g*=.54+.82*edge;
          g/=1+(fq/(3900+1750*pos))**2;
        } else {
          // The broad double reed and short cylindrical bore favour
          // odd modes. Lip pressure adjusts leakage into even modes.
          const tract=.62+1.86*bell(fq,824*shape,215)+.53*bell(fq,1530*shape,302);
          g=(1+k.body*(tract-1))*(h%2 ? 1 : .16+.25*bite)/h**(1.35-.31*bite);
        }
        g*=clip((.46-fq/s.sr)*16,0,1);
        s.target[m]=g;
        energy+=g*g;
      }
      const scale=(sax ? .276 : harmonica ? .25 : .29)/Math.sqrt(Math.max(.12,energy));
      for(let m=0;m<n;m++)s.target[m]*=scale;
    },
    release(s) { s.held=false; },
    render(s,buf,from,to) {
      const {g,target,k}=s;
      for(let i=from;i<to;i++){
        const ctl=lane(k.breathLane,i,-1);
        if (s.held || k.follow) s.wind+=s.windRate*((ctl<0 ? k.pressure : ctl)-s.wind);
        s.env+=((s.held ? 1 : 0)-s.env)*(s.held ? s.up : s.down);
        const dust=noise(s.rng);
        s.roughness+=s.rough*(dust-s.roughness);
        s.air+=s.airPole*(dust-s.air);
        s.low+=.045*(s.air-s.low);
        const drive=s.wind*s.env*s.inhale*(.56+.56*s.vel)*(1+.33*s.roughness);
        const flow=clip(drive*(1+.14*s.returned),0,1.3);
        s.phase+=s.step*(1+.008*s.roughness);
        if(s.phase>=1)s.phase--;
        const w=TAU*s.phase;
        // Chebyshev recurrence reuses one sine and cosine per sample.
        const sn=Math.sin(w), twice=2*Math.cos(w);
        let u=sn,v=0,over=0;
        for(let m=0;m<n;m++) {
          g[m]+=s.smooth*(target[m]-g[m]);
          if (m) over+=g[m]*u;
          const next=twice*u-v;
          v=u; u=next;
        }
        let base=sn*g[0];
        if(harmonica) {
          s.partner+=s.step*(1.0011+.003*(1-s.wind));
          if(s.partner>=1)s.partner--;
          base+=.028*Math.sin(TAU*s.partner)*k.body;
        }
        const reed = base + over*(.17+1.18*flow);
        s.returned+=.27*(reed-s.returned);
        const air=s.hiss*(s.air-s.low)*(1+2.6*Math.max(0,1-s.age/(.068*s.sr)));
        buf[i]=(reed+air)*flow*(.46+.76*s.vel);
        s.age++;
      }
    },
    busy(s) { return s.held || s.env>1e-4; },
  };
}
