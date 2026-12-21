// Sample-free acoustic approximations for gb-pm. The state belongs to one note slot.
// Digital waveguides model travelling string/air pressure; modal banks model the
// natural vibration modes of a struck object. All buffers are allocated in alloc().
import { resonant, wind } from './resonant.js';
import { noise, modal, clearModal, setMode, decayPerSample } from './dsp.js';

const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const frequency = (hz, sr) => clamp(hz, 16, sr * 0.19);
const envelope = (sec, sr) => 1 - Math.exp(-1 / (Math.max(0.001, sec) * sr));

function controls(k, c) {
  k.hard = c[0];
  k.decay = 0.05 * 160 ** c[1];
  k.damp = 0.02 * 100 ** c[2];
  k.position = c[3];
  k.body = c[4];
  k.pressure = c[5];
  k.motor = 0.5 + 7.5 * c[6];
  k.attack = 0.005 * 80 ** c[6];
  k.air = c[7];
}

// Fractional delay line. Linear interpolation is passive (cannot amplify the loop).
function line(sr) { return { data: new Float32Array(Math.ceil(sr / 16) + 8), w: 0 }; }
function clear(d) { d.data.fill(0); d.w = 0; }
function read(d, delay) {
  const b = d.data, n = b.length;
  const pos = (d.w - clamp(delay, 1, n - 2) + n) % n;
  const i = Math.floor(pos), f = pos - i;
  return b[i] + f * (b[(i + 1) % n] - b[i]);
}
function write(d, v) { d.data[d.w] = v; if (++d.w === d.data.length) d.w = 0; }

// Two resonances of the vibrating soundboard/shell, in parallel with the direct signal.
function body(sr, f1, f2) {
  const b = modal(2);
  setMode(b, 0, TAU * f1 / sr, decayPerSample(0.075, sr));
  setMode(b, 1, TAU * f2 / sr, decayPerSample(0.045, sr));
  return b;
}
function radiate(b, x, amount) {
  let res = 0;
  for (let m = 0; m < 2; m++) {
    const y = b.a1[m] * b.y1[m] - b.a2[m] * b.y2[m] + b.b[m] * x;
    b.y2[m] = b.y1[m]; b.y1[m] = y;
    res += y * (1 - b.r[m]) * (m ? 0.7 : 1);
  }
  return x * (1 - amount * 0.3) + res * amount * 2;
}

// The release sends two travelling corners down a string. Their separation
// sets the position notches. A finite pick width rounds the velocity pulse,
// while contact noise follows the same two paths. The loop stays passive.
function plucked(nylon) {
  return {
    alloc(sr) {
      return { sr, d: line(sr), body: body(sr, nylon ? 194 : 207, nylon ? 408 : 482),
        box: body(sr, nylon ? 96 : 105, nylon ? 302 : 337), rng: new Uint32Array(1) };
    },
    control: controls,
    start(s, hz, vel, k, rng) {
      clear(s.d); clearModal(s.body); clearModal(s.box);
      s.loss = s.dc = s.grain = s.slide = s.top = s.back = 0;
      s.released = false; s.k = k; s.rng[0] = rng[0];
      s.mute = k.palm?.[k.at] ?? k.palm?.[0] ?? 0;
      const treble = clamp(Math.log2(hz / 110) / 3, 0, 1);
      s.edge = clamp(.56 * k.hard + .44 * vel + .035 * noise(rng), 0, 1);
      s.radiation = 1 - Math.exp(-TAU * (nylon ? 880 : 1250) / s.sr);
      s.level = vel ** 1.16 * (nylon ? .63 : .58);
      s.relax = (nylon ? .0024 : .0046) * vel * vel;
      // The displaced string and soundboard build up over several ms.
      s.attack = envelope((nylon ? .0029 : .0041) * (1.25 - .45 * vel), s.sr);
      s.backPole = 1 - Math.exp(-TAU * (nylon ? 660 : 620 + 240 * treble) / s.sr);
      s.contact = Math.exp(-1 / ((nylon ? .004 : .0065) * s.sr));
      s.pick = s.level * (.015 + .14 * s.edge ** 2) * (nylon ? .65 : 1);
      s.slideDecay = Math.exp(-1 / (.012 * s.sr));
      s.slew = 1 - Math.exp(-1 / (.003 * s.sr));
      s.fadeIn = 0;
      this.pitch(s, hz, k);
      s.delay = s.target * (1 - s.relax);
      const n = Math.ceil(s.delay) + 1, data = s.d.data, first = data.length - n;
      const pos = clamp((nylon ? .058 : .113) + (nylon ? .32 : .41) * k.position + .018 * noise(rng), .06, .48);
      const width = Math.max(1, s.sr * (.000045 + (1-s.edge) ** 2 * (nylon ? .00071 : .00051)));
      const bright = (.11 + .66 * s.edge) * (nylon ? 1.21 : .76) * (1 - .24 * treble);
      let mean = 0;
      for (let i = 0; i < n; i++) {
        const phase = i / n;
        const triangle = phase < pos ? phase / pos : (1 - phase) / (1 - pos);
        const corner = Math.min(phase, pos - phase);
        const pulse = clamp(Math.max(corner, phase - 1) * n / width, -.5, .5) + .5;
        const x = .65 * (triangle - .5) + bright * (pulse - pos) +
          noise(rng) * .068 * s.edge * (nylon ? .5 : 1);
        data[first + i] = x;
        mean += x;
      }
      for (let i = first; i < data.length; i++) data[i] = s.level * (data[i] - mean/n);
    },
    pitch(s, hz, k) {
      s.hz = frequency(hz, s.sr); s.k = k;
      const brightness = .55 * s.edge + .45 * k.hard;
      s.lossMix = clamp((nylon ? .51 : .32) - .28 * brightness, .045, .6);
      s.target = Math.max(2, s.sr / s.hz - s.lossMix);
      const ring = k.decay * (nylon ? 1.26 : .88) * clamp((180 / s.hz) ** .18, .64, 1.24);
      s.gain = Math.min(.99997, Math.exp(-6.907755 / (s.hz * (s.released ? Math.min(k.damp, ring) : ring))));
      s.contactLoss = 1 - Math.exp(-6.907755 / (s.hz * .092));
    },
    legato(s, vel) {
      // A fingertip contacts the still-moving string without resetting it.
      s.slide = (nylon ? .009 : .021) * vel;
    },
    release(s, k) { s.released = true; this.pitch(s, s.hz, k); },
    render(s, buf, from, to) {
      const k = s.k, palm = k.palm;
      const next = s.target * (1 - s.relax);
      const step = (next - s.delay) / (to - from);
      s.relax *= Math.exp(-(to - from) / (.028 * s.sr));
      for (let i = from; i < to; i++) {
        if ((!s.released || k.follow) && palm) s.mute += s.slew * (palm[palm.length > 1 ? i : 0] - s.mute);
        const x = read(s.d, s.delay);
        s.delay += step;
        const mix = s.lossMix + (.5 - s.lossMix) * s.mute;
        const loop = x + mix * (s.loss - x);
        write(s.d, s.gain * (1 - s.contactLoss * s.mute * s.mute) * loop);
        s.loss = x;
        s.dc += (x - s.dc) * .0015;
        s.fadeIn += s.attack * (1 - s.fadeIn);
        let y = x - s.dc;
        if (s.pick + s.slide > 1e-6) {
          const dust = noise(s.rng);
          s.grain += .38 * (dust - s.grain);
          y += (dust - s.grain) * (s.pick + s.slide);
          s.pick *= s.contact;
          s.slide *= s.slideDecay;
        }
        // The soundboard radiates short waves more efficiently. The
        // bridge carries more of that edge on a forceful release.
        s.top += s.radiation * (y - s.top);
        // The finger release carries more upper partials than a broad
        // flat pick. Keep these radiation filters outside the tuning loop.
        s.back += s.backPole * (y - s.back);
        const wood = nylon ? .41 * y + (y - s.back) * (.34 + 1.64 * s.edge)
          : s.back + (.11 + .36 * s.edge ** 2) * (y - s.back);
        const top = radiate(s.body, wood + (y - s.top) * s.edge ** 2 * (nylon ? .85 : .11), k.body * .85);
        buf[i] = radiate(s.box, top, .68 * k.body) * (nylon ? .94 : .92) * s.fadeIn;
      }
    },
    busy() { return false; },
  };
}

const PIANO_RATIOS = [1, 2, 3, 4, 5, 6, 7, 8, 1.0008, 2.0016, 3.0024, 4.0032, 0.9993, 1.9986, 2.9979, 3.9972, 9, 10, 11, 12];
const BAR_RATIOS = [1, 4, 9.2, 16.3, 25.5];
function struck(piano, vibes = false) {
  const ratios = piano ? PIANO_RATIOS : vibes ? [1, 4, 10.02, 16.08, 23.1] : BAR_RATIOS;
  const n = ratios.length;
  return {
    alloc(sr) { return { sr, bank: modal(n), pulse: new Float64Array(Math.ceil(sr * 0.008)), t60: new Float64Array(n), gain: new Float64Array(n), tube: modal(1), body: body(sr, piano ? 170 : 260, piano ? 490 : 780) }; },
    control: controls,
    start(s, hz, vel, k) {
      clearModal(s.bank); clearModal(s.body); s.k = k;
      const hardness = 0.51 * k.hard + 0.49 * vel;
      // The unisons detune by a fraction of a Hz near the middle of the
      // keyboard. The secondary strings carry the slower part of the decay.
      s.spread = clamp(.20 / hz, .00046, .00115);
      s.stiffness = clamp(.000142 * (1 + (hz / 410) ** 1.6 + (65 / hz) ** 2), .00008, .003);
      s.strike = .06 + .34 * k.position;
      // A brief, broad impact excites local modes at the contact point.
      // Its decay is independent of the pitch and sustain of the bar.
      s.mallet = s.knock = s.attack = 0;
      s.rise = envelope(piano ? .0039 : vibes ? .0058 : .0075, s.sr);
      const contactHz = (piano ? 910 : vibes ? 1760 : 970) + hardness * (piano ? 1310 : 2240);
      const r = decayPerSample(piano ? .022 : .014, s.sr);
      s.strikeA = 2 * r * Math.cos(TAU * contactHz / s.sr);
      s.strikeB = r * r;
      s.contact = vel ** 1.45 * hardness * hardness * (piano ? .022 : vibes ? .164 : .147) *
        Math.sin(TAU * contactHz / s.sr);
      clearModal(s.tube); s.pedalled = false; s.phase = 0;
      s.strings = hz < 65 ? 1 : hz < 175 ? 2 : 3;
      s.register = clamp((220 / hz) ** (piano ? .42 : .32), 0.48, 1.6);
      // The hammer/mallet contacts the resonator for a finite time, not an instantaneous click.
      const len = Math.max(2, Math.round(s.sr * Math.min(0.65 / hz, .00015 + (1 - hardness) * (piano ? .0026 : vibes ? .0014 : .0024 * (1.3 - vel)))));
      let sum = 0;
      for (let i = 0; i < len; i++) { const x = 0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / len); s.pulse[i] = x; sum += x; }
      for (let i = 0; i < len; i++) s.pulse[i] *= (piano ? 0.31 : 0.44) * vel ** 1.4 / sum;
      s.pos = 0; s.len = len; s.released = false; s.retune = true;
      for (let m = 0; m < n; m++) {
        const h = Math.round(ratios[m]);
        // A struck bar bends transversely. Use the spatial order of its
        // modes for mallet placement, not their inharmonic frequency ratios.
        const pair = piano && m >= 8 && m < 16;
        const pos = s.strike;
        const weight = piano ? Math.sin(Math.PI * h * pos) / Math.sin(Math.PI * pos)
          : Math.sin(Math.PI * (m + 1) * (.135 + .365 * k.position));
        s.gain[m] = m === 0 ? 1 : (piano ? .42 / h ** .65 : (vibes ? .69 : .95) / (m + 1)) * weight;
        if (pair) s.gain[m] *= s.strings > (m < 12 ? 1 : 2) ? .44 : 0;
        if (h > 1) s.gain[m] *= .22 + 1.2 * hardness;
        if (piano) {
          // A soundboard projects the upper partials of bass strings;
          // the treble's shorter speaking length favours the fundamental.
          const bass = clamp((260 - hz) / 170, 0, 1);
          const treble = clamp((hz - 290) / 330, 0, 1);
          s.gain[m] *= h === 1 ? 1 - .52 * bass : (1 + .38 * bass) * (1 - .56 * treble);
        } else if (vibes && m > 0) {
          s.gain[m] *= .64 + .71 * clamp((hz - 420) / 155, 0, 1);
        }
        const tail = piano ? (pair ? 1.42 : .93) : vibes ? 1.3 : 1 + .48 * clamp((790 - hz) / 520,0,1);
        s.t60[m] = tail * k.decay * s.register / (1 + (h - 1) * (piano ? .16 : vibes ? .12 : .27));
      }
      this.pitch(s, hz);
    },
    pitch(s, hz) {
      hz = frequency(hz, s.sr);
      if (s.hz === hz && !s.retune) return;
      s.hz = hz; s.retune = false;
      if (!piano) setMode(s.tube, 0, TAU * hz / s.sr, decayPerSample(vibes ? .09 : .065, s.sr));
      for (let m = 0; m < n; m++) {
        let ratio = ratios[m];
        if (piano && m >= 8 && m < 16) ratio = Math.round(ratio) * (1 + (m < 12 ? 1 : -.86) * s.spread);
        const stiff = piano ? Math.sqrt(1 + s.stiffness * (ratio * ratio - 1)) : 1;
        const f = hz * ratio * stiff;
        setMode(s.bank, m, TAU * Math.min(f, s.sr * 0.45) / s.sr, decayPerSample(s.t60[m], s.sr));
        s.bank.g[m] = f < s.sr * 0.45 ? s.gain[m] : 0;
      }
    },
    release(s, k) {
      // A marimba is an undamped bar; a piano damper contacts the strings on key-up.
      if (!piano && !vibes) return;
      s.pedalled = k.pedal;
      if (s.pedalled) return;
      s.retune = true;
      for (let m = 0; m < n; m++) s.t60[m] = Math.min(s.t60[m], k.damp);
      this.pitch(s, s.hz);
    },
    render(s, buf, from, to) {
      const { a1, a2, b, g, y1, y2 } = s.bank;
      for (let i = from; i < to; i++) {
        const x = s.pos < s.len ? s.pulse[s.pos++] : 0;
        let y = 0;
        for (let m = 0; m < n; m++) {
          const z = a1[m] * y1[m] - a2[m] * y2[m] + b[m] * x;
          y2[m] = y1[m]; y1[m] = z; y += z * g[m];
        }
        s.attack += s.rise * (1 - s.attack);
        y *= s.attack;
        const tap = s.strikeA * s.knock - s.strikeB * s.mallet + (s.pos === 1 ? s.contact : 0);
        s.mallet = s.knock; s.knock = tap;
        if (!piano) {
          const t = s.tube;
          const z = t.a1[0] * t.y1[0] - t.a2[0] * t.y2[0] + t.b[0] * y;
          t.y2[0] = t.y1[0]; t.y1[0] = z;
          const tube = (1 - t.r[0]) * z;
          if (vibes) {
            s.phase += TAU * s.k.motor / s.sr;
            const rotor = 1 - s.k.pressure * (.5 - .5 * Math.cos(s.phase));
            buf[i] = .7 * (y * (1 - .28 * s.k.body) + 1.7 * s.k.body * rotor * tube + tap);
          } else {
            buf[i] = .68 * radiate(s.body, y + tap + 1.33 * s.k.body * tube, .72 * s.k.body);
          }
        } else buf[i] = radiate(s.body, y + tap, s.k.body) * .65;
      }
    },
    busy(s) { return s.pos < s.len; },
  };
}

function gesture(s, vel, rng) {
  s.vel = vel; s.rng[0] = rng[0];
  s.age = 0;
  s.rate = 1 + .064 * noise(s.rng);
  s.origin = Math.PI * noise(s.rng);
}
// Sample-time envelopes and control-rate curves. Let the initial pressure
// settle before vibrato enters. The two rates never share a short cycle.
function movement(s, depth, rate, scoop) {
  const t = s.age / s.sr;
  const phase = TAU * rate * s.rate * t + s.origin;
  const slow = Math.sin(.276 * phase + s.origin);
  const onset = Math.exp(-t / .029);
  const bloom = clamp((t - .115) * 3.7, 0, 1);
  s.drive = 1 + .016 * slow + .022 * bloom * Math.sin(.64 * phase) + .09 * onset * s.vel;
  const cents = depth * bloom * (.87 + .13 * slow) * Math.sin(phase + .17 * slow) - scoop * onset;
  return 2 ** (cents / 1200);
}

// A bowed string: scattering at a moving bow, two travelling-wave sections, and
// reflections at the bridge/nut. Friction decreases with relative slip speed.
// Broad plate response for the lower strings. A unity-peak bandpass
// keeps the extra body mode independent of the sampling rate.
function plate(sr, hz=188, q=3.2) {
  const w = TAU * hz / sr, alpha = Math.sin(w) / (2 * q);
  return { b: alpha / (1 + alpha), a1: 2 * Math.cos(w) / (1 + alpha),
    a2: (1 - alpha) / (1 + alpha), z1: 0, z2: 0 };
}
function band(p,x) {
  const y=p.b*x+p.z1;
  p.z1=p.a1*y+p.z2;
  p.z2=-p.b*x-p.a2*y;
  return y;
}
function bowed(cello) { return {
  alloc(sr) { return { sr, plate: cello ? plate(sr) : plate(sr, 468, 2.45), hill: cello ? null : plate(sr, 2780, 1.65), bridge: line(sr), nut: line(sr), body: body(sr, cello ? 104 : 278, cello ? 228 : 468), wood: body(sr, cello ? 490 : 735, cello ? 1030 : 1550), rng: new Uint32Array(1), loss: 0, dc: 0 }; },
  control: controls,
  start(s, hz, vel, k, rng) {
    clearModal(s.wood); gesture(s, vel, rng);
    s.plate.z1 = s.plate.z2 = 0;
    if (!cello) s.hill.z1 = s.hill.z2 = 0;
    s.round = 0;
    s.smooth = s.rosin = s.phase = s.hair = s.low = s.chest = 0;
    clear(s.bridge); clear(s.nut); clearModal(s.body);
    s.loss = s.dc = s.env = 0; s.held = true; s.k = k;
    this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k;
    const f = frequency(hz * movement(s, k.air * 30, cello ? 4.8 : 5.4, 9 * (1 - s.vel)), s.sr);
    // Ease back towards the original bridge sound near C5. Lower strings
    // need more support from the fundamental to avoid locking to overtones.
    const blend = cello ? 0 : clamp((f - 350) / 175, 0, 1);
    s.upper = .42 * blend * blend * (3 - 2 * blend);
    // Air and plate resonances reduce the deep cello fundamental.
    s.bass = cello ? clamp((105 - f) / 42, 0, 1) : 0;
    s.bowRise = cello ? 1 + .68 * clamp((240 - f) / 128, 0, 1) : 1;
    s.highBow = cello ? 0 : clamp((f - 435) / 93, 0, 1);
    s.heel = cello ? 0 : clamp((310 - f) / 112, 0, 1);
    // String motion below the A string needs a stable first partial.
    // The soundbox response stays fixed while the string slides.
    s.lower = cello ? 0 : 1 - blend*blend*(3-2*blend);
    s.fund = 1 - Math.exp(-TAU * f * 1.12 / s.sr);
    s.bassPole = 1 - Math.exp(-TAU * 303 / s.sr);
    const period = s.sr / f - 0.31 - 0.04 * s.upper;
    s.step = f / s.sr;
    s.bridgePole = 1 - Math.exp(-TAU * (cello ? 1150 : 1620) / s.sr);
    s.warmth = 1 - Math.exp(-TAU * ((cello ? 1120 : 1630) + f + 1850 * k.hard * s.vel + 520 * s.vel) / s.sr);
    const pos = 0.105 + 0.16 * k.position + s.upper * (0.14 * k.position - 0.025);
    s.bd = Math.max(1, period * pos); s.nd = Math.max(1, period * (1 - pos));
    s.up = envelope(k.attack * s.bowRise * (1.33 - .53 * s.vel), s.sr); s.down = envelope(k.damp / 6.9, s.sr);
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, slope = 3.35 + 2.0 * (1 - k.pressure) + s.upper * (1.65 - 3 * k.pressure);
    const speed = (.21 + .12 * k.hard + s.upper * (.18 * k.hard - .09)) * (.87 + .16 * s.vel) * s.drive;
    const bridgeGain = (.34 + .14 * s.upper) * (1 - .67 * s.highBow) * (1 - .34*s.lower);
    const support = (.17 + .14 * k.pressure) * (1 + .26 * s.highBow);
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? 0.75 + 0.25 * s.vel : 0) - s.env) * (s.held ? s.up : s.down);
      const bridge = read(s.bridge, s.bd), nut = read(s.nut, s.nd);
      const reflected = -0.985 * (0.7 * bridge + 0.3 * s.loss);
      s.loss = bridge;
      const back = -0.997 * nut;
      const delta = s.env * speed - reflected - back;
      const friction = Math.min(1, (0.75 + slope * Math.abs(delta)) ** -4);
      const force = delta * friction * Math.min(1, s.env * 15);
      write(s.bridge, clamp(back + force, -1, 1));
      write(s.nut, clamp(reflected + force, -1, 1));
      s.dc += (bridge - s.dc) * 0.002;
      // Bow hair excites a noisy transient. Mix in the band-limited ideal
      // Helmholtz motion to keep a stable fundamental during slow attacks.
      s.age++;
      s.phase += s.step;
      if (s.phase >= 1) s.phase--;
      const edge = polyBlep(s.phase, s.step);
      const saw = 2 * s.phase - 1 - edge;
      const frictionNoise = noise(s.rng) * (.004 + .009 * Math.abs(delta) + .032 * Math.max(0, 1 - s.age / (.088 * s.sr)));
      s.rosin += 0.22 * (frictionNoise - s.rosin);
      // The hair contacts a finite width. The moving average rounds
      // the slip edge most strongly under a light bow.
      s.hair += (.16 + .34 * s.vel + .18 * k.pressure) * (saw - s.hair);
      // Two poles following the string yield a rounded component locked
      // to the actual fundamental, independent of the friction solution.
      s.round += s.fund * (s.hair - s.round);
      const core = s.hair + .58*s.lower*s.round;
      const drive = (bridge - s.dc) * bridgeGain + s.env * (support * core * s.drive + s.rosin);
      s.smooth += s.warmth * (drive - s.smooth);
      // Broad bridge response. Preserve the low string's fundamental
      // while allowing higher partials to project with bow force.
      s.low += s.bridgePole * (s.smooth - s.low);
      const edgeGain = (.3 + s.vel * k.pressure) * (cello ? .8 : 1.22 + .86 * s.heel - 1.0 * s.highBow);
      s.chest += s.bassPole * (s.smooth - s.chest);
      const bow = s.smooth + s.bass * (.28 * s.smooth - .98 * s.chest);
      const wood = radiate(s.body, bow + edgeGain * (s.smooth - s.low), k.body);
      const y = radiate(s.wood, wood, .5 * k.body) * s.vel;
      if (cello) {
        buf[i] = (y + 1.3*k.body*band(s.plate,y)) / (1 + .26*k.body);
      } else {
        const box = band(s.plate, y);
        const bridgeHill = band(s.hill, y);
        const bite = .24 + s.lower*(.63 + .62*s.vel + .33*k.pressure);
        buf[i] = (y + k.body * (.21*s.lower*box + bite*bridgeHill)) * (.88 - .12*s.lower);
      }
    }
  },
  busy(s) { return s.held || s.env > 1e-4; },
}; }

function polyBlep(t, dt) {
  if (t < dt) { const x = t / dt; return 2 * x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + 2 * x + 1; }
  return 0;
}

// Single reed and closed cylindrical bore: the bore reflection drives a pressure-
// dependent reed opening. A closed bore reflects with inverted sign after half a period.
const reed = {
  alloc(sr) { return { sr, bore: line(sr), body: body(sr, 610, 1450), loss: 0, dc: 0, rng: new Uint32Array(1) }; },
  control: controls,
  start(s, hz, vel, k, rng) {
    clear(s.bore); clearModal(s.body); s.loss = s.dc = s.env = s.radiation = s.boreLow = s.reedDc = s.hiss = 0;
    s.held = true; gesture(s, vel, rng);
    this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    const f = frequency(hz * movement(s, 1.7 * k.air, 4.8, 6), s.sr);
    s.k = k; s.delay = Math.max(1, s.sr / (2 * f) - .45);
    // Smooth radiation at the tone holes. Opening the register hole
    // increases the even partials of an otherwise nearly closed pipe.
    const low = clamp((268 - f) / 85, 0, 1);
    s.vent = .022 + .3 * clamp((f - 405) / 190, 0, 1);
    s.tongue = 1 - Math.exp(-TAU * (1300 + f) / s.sr);
    s.cut = 1 - Math.exp(-TAU * (310 + .74 * f + 780 * s.vel * k.hard + 1740 * low) / s.sr);
    s.up = envelope(k.attack * (1.33 - .53 * s.vel), s.sr);
    s.down = envelope(k.damp * .55 / 6.9, s.sr);
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, reflection = 0.94 + 0.045 * k.hard;
    const pressure = (.64 + .22 * k.pressure + .049 * s.vel) * s.drive;
    s.age += to - from;
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? 1 : 0) - s.env) * (s.held ? s.up : s.down);
      // The tongue closes the reed on release. Suppress the reflected
      // pressure before the next note reaches the shared effects bus.
      const x = read(s.bore, s.delay);
      const reflected = -reflection * (0.55*x + 0.45*s.loss) * (s.held ? 1 : .55 + .45*s.env);
      s.loss = x;
      const air = noise(s.rng);
      const breath = s.env * pressure * (1 + (.008 + .07 * k.air) * air);
      s.hiss += s.tongue * (air - s.hiss);
      const diff = reflected - breath;
      const opening = clamp(0.38 - (0.48 + k.hard * 0.12) * diff, 0, 1);
      const wave = clamp(breath + diff * opening, -1, 1);
      write(s.bore, wave);
      s.dc += (x - s.dc) * 0.002;
      s.radiation += s.cut * (x - s.dc - s.radiation);
      s.boreLow += s.cut * (s.radiation - s.boreLow);
      s.reedDc += .003 * (s.boreLow * s.boreLow - s.reedDc);
      const vented = s.boreLow + s.vent * (s.boreLow * s.boreLow - s.reedDc);
      const onset = Math.max(0, 1 - s.age / (.083 * s.sr));
      buf[i] = (radiate(s.body, vented, .54*k.body) + .17 * onset * breath * k.air * s.hiss) *
        s.vel * .44 * (s.held ? 1 : Math.min(1, s.env*4));
    }
  },
  busy(s) { return s.held || s.env > 1e-4; },
};

// Open pipe with a delayed jet and a soft, nonlinear edge. A weak, pitch-locked
// component maintains the first register even at very low breath pressures.
const flute = {
  alloc(sr) { return { sr, pipe: line(sr), jet: line(sr), rng: new Uint32Array(1) }; },
  control: controls,
  start(s, hz, vel, k, rng) {
    clear(s.pipe); clear(s.jet); gesture(s, vel, rng);
    s.env = s.phase = s.last = s.air = s.dc = 0;
    s.held = true; this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k; s.step = frequency(hz * movement(s, 3 + 6 * k.air, 5.1, 16), s.sr) / s.sr;
    // The jet crosses two sides of the lip asymmetrically. Ease off
    // upper partials well below Nyquist in the free register.
    const upper = clamp((hz - 495) / 235, 0, 1);
    s.jetEdge = (1 - .69 * upper * upper * (3 - 2 * upper)) * clamp((.425 - 4 * s.step) * 10, 0, 1);
    s.delay = 1 / s.step - 0.30; s.travel = (0.18 + 0.10 * k.hard) / s.step;
    s.up = envelope(k.attack * (1.33 - .53 * s.vel), s.sr); s.down = envelope(k.damp / 6.9, s.sr);
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k;
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? s.vel : 0) - s.env) * (s.held ? s.up : s.down);
      s.phase += s.step; if (s.phase >= 1) s.phase--;
      const back = read(s.pipe, s.delay);
      const reflection = 0.70 * back + 0.30 * s.last;
      s.last = back;
      s.age++;
      const breath = s.env * (.36 + .64 * k.pressure) * s.drive;
      const noiseSample = noise(s.rng);
      s.air += 0.33 * (noiseSample - s.air);
      const lip = Math.sin(TAU * s.phase);
      const second = Math.sin(2 * TAU * s.phase);
      const edgeMix = s.jetEdge * (.24 + .86 * breath) * (.71 + .64 * k.hard);
      const mouth = lip + edgeMix * (1.05 * second + .8 * (3 - 4 * lip * lip) * lip +
        .4 * second * (1 - 2 * lip * lip));
      const jet = read(s.jet, s.travel);
      write(s.jet, breath * (mouth + s.air * k.air * (.48 + 1.42 * Math.max(0, 1 - s.age / (.09 * s.sr)))) - 0.15 * reflection);
      const edge = Math.tanh((1 + k.hard) * jet);
      const wave = reflection * (0.70 + 0.19 * k.body) + edge * 0.14;
      write(s.pipe, wave);
      s.dc += (wave - s.dc) * 0.002;
      buf[i] = .45 * (wave - s.dc) + .043 * breath * k.air * s.air;
    }
  },
  busy(s) { return s.held || s.env > 1e-4; },
};

// Reduced brass model. A pitch-locked lip valve responds to returning
// bore pressure. The bell radiates the rapid pressure changes more strongly.
const brass = {
  alloc(sr) { return { sr, bank: modal(10), body: body(sr, 950, 2100), rng: new Uint32Array(1), env: 0, phase: 0, dc: 0 }; },
  control: controls,
  start(s, hz, vel, k, rng) {
    clearModal(s.bank); clearModal(s.body); s.env = s.phase = s.dc = s.returned = s.bell = 0;
    s.cacheHz = 0;
    s.held = true; gesture(s, vel, rng); this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k; s.hz = frequency(hz * movement(s, 4, 5.35, 18 - 8*s.vel), s.sr); s.up = envelope(k.attack * (1.33 - .53 * s.vel), s.sr); s.down = envelope(k.damp / 6.9, s.sr);
    if (s.cacheHz === s.hz && s.cacheHard === k.hard) return;
    s.cacheHz = s.hz; s.cacheHard = k.hard;
    // Lip pulses are shorter in the low register. Weight the bore
    // modes by absolute frequency as well as by partial number.
    s.low = clamp((430 - s.hz) / 204, 0, 1);
    s.high = clamp((s.hz - 305) / 265, 0, 1);
    s.bellMix = 1 - Math.exp(-TAU * (780 + .62 * s.hz) / s.sr);
    const b = s.bank;
    for (let m = 0; m < b.n; m++) {
      const f = s.hz * (m + 1), r = decayPerSample(0.075 / (1 + m * 0.29), s.sr);
      setMode(b, m, TAU * Math.min(f, s.sr * 0.45) / s.sr, r);
      // Bell radiation and pressure-dependent high harmonics. Roll
      // off modes close to Nyquist instead of switching them abruptly.
      const band = clamp((.45 - f / s.sr) * 12, 0, 1);
      const lip = 1 + k.hard * m * (.065 + (.59 + .16 * s.low) * s.vel * s.vel);
      const flare = 1 + 6.7 * s.low / (1 + ((f - 1350) / 386) ** 2);
      const roll = 1 / (1 + s.high * m * m * .66);
      b.g[m] = band * (1-r) * lip * flare * roll * (m ? 1 : .9 + .55 * s.high);
    }
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, b = s.bank;
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? s.vel : 0) - s.env) * (s.held ? s.up : s.down);
      s.phase += s.hz / s.sr; if (s.phase >= 1) s.phase -= 1;
      const breath = s.env * (.27 + .73 * k.pressure) * s.drive;
      s.age++;
      const lips = Math.sin(TAU * s.phase) + (.065 + .43 * breath) * k.hard * Math.sin(2 * TAU * s.phase);
      const aperture = Math.max(0, lips - .2 + .3 * breath - .11 * s.returned - .27 * s.low);
      const flow = breath * (aperture * aperture * (.88 + .22 * breath * aperture) +
        (.06 + .18 * Math.max(0, 1 - s.age / (.05 * s.sr))) * k.air * noise(s.rng));
      s.dc += (flow - s.dc) * 0.003;
      let y = 0;
      const x = flow - s.dc;
      for (let m = 0; m < b.n; m++) {
        const z = b.a1[m] * b.y1[m] - b.a2[m] * b.y2[m] + b.b[m] * x;
        b.y2[m] = b.y1[m]; b.y1[m] = z; y += b.g[m] * z;
      }
      s.returned = Math.tanh(y);
      s.bell += s.bellMix * (y - s.bell);
      buf[i] = radiate(s.body, y + (.37 + 1.32 * breath) * (y - s.bell), k.body) * (.62 + .06 * s.low) / (1 + .55 * breath * breath);
    }
  },
  busy(s) { return s.held || s.env > 1e-4; },
};

// A plucked tine and a tuned gong. Split mode pairs beat against one
// another on the gong. The tine's flexural modes vary with its length.
// These are synthetic ratios, not a reconstruction of a specific specimen.
function metal(gong) {
  const ratios = gong ? [1,1.003,1.49,1.506,1.91,2.32,2.92,3.54,4.14,4.89,5.63,6.12,7.63,8.5,10.8,12.9]
    : [1,4.83,6.43,11.64,16.3,22.7];
  const weights = gong ? [1,.38,.66,.29,.47,.42,.49,.35,.32,.26,.23,.27,.25,.19,.16,.09]
    : [1,.46,.24,.21,.115,.066];
  const n = ratios.length;
  return {
    alloc(sr) {
      const vec = () => new Float64Array(n);
      return { sr, re: vec(), im: vec(), a: vec(), b: vec(), gain: vec(), ratio: vec(),
        life: vec(), box: body(sr, gong ? 110 : 294, gong ? 350 : 670) };
    },
    control: controls,
    start(s, hz, vel, k, rng) {
      clearModal(s.box);
      s.rng = rng; s.age = 0; s.vel = vel; s.lp = 0; s.released = false;
      s.tap = vel * (.012 + .06*k.hard);
      s.tapDecay = decayPerSample(gong ? .068 : .023, s.sr);
      s.attack = 0; s.swell = 0;
      s.rise = envelope(gong ? .013 - .01*k.hard : .0008, s.sr);
      s.open = envelope(.055 + .14*k.body, s.sr);
      const h = .48*k.hard + .52*vel;
      const length = clamp(Math.log2(hz / 330), -2, 2);
      for (let m=0; m<n; m++) {
        const r = ratios[m];
        const node = Math.abs(Math.cos((.08 + k.position*.41) * Math.PI * Math.sqrt(r)));
        s.ratio[m] = gong || !m ? r : r * (1 + .037*length);
        const colour = gong ? (.38 + .93*k.position) * (.26 + h*h) : (.15 + 1.24*h*h);
        const drive = m ? (.18 + .82*node) * colour : 1 - .28*k.position;
        s.re[m] = vel * weights[m] * drive * (gong ? .236 : .39);
        s.im[m] = 0;
        s.life[m] = gong ? (1 + .07*node) / (1 + .18*(r-1))
          : (m ? .25 / Math.sqrt(r/4.83) : 1) * 2**(-.24*length);
      }
      this.pitch(s, hz, k);
    },
    pitch(s, hz, k) {
      s.hz = frequency(hz, s.sr);
      s.body = k.body;
      // The initial tension increase relaxes as the plate loses energy.
      const bend = gong ? .025*s.vel*s.vel*Math.exp(-s.age/(.052*s.sr)) : 0;
      for (let m=0; m<n; m++) {
        const f = s.hz * s.ratio[m] * (1 + bend / Math.sqrt(s.ratio[m]));
        const phase = TAU*f/s.sr;
        const t = k.decay*s.life[m];
        const d = decayPerSample(s.released ? Math.min(t, k.damp) : t, s.sr);
        s.a[m] = d*Math.cos(phase);
        s.b[m] = d*Math.sin(phase);
        s.gain[m] = clamp((.46 - f/s.sr)*14, 0, 1);
      }
    },
    release(s, k) { s.released = true; this.pitch(s, s.hz, k); },
    render(s, buf, from, to) {
      const { re, im, a, b, gain } = s;
      for (let i=from; i<to; i++) {
        s.attack += (1-s.attack)*s.rise;
        if (gong) s.swell += (1-s.swell)*s.open;
        let low = 0, high = 0;
        for (let m=0; m<n; m++) {
          // A damped rotation preserves phase through a bend.
          const x = re[m];
          re[m] = a[m]*x - b[m]*im[m];
          im[m] = b[m]*x + a[m]*im[m];
          if (m < 4) low += gain[m]*im[m];
          else high += gain[m]*im[m];
        }
        let y = low + high * (gong ? .12 + s.body*s.swell*1.65 : 1);
        if (s.tap > 1e-6) {
          s.lp += (gong ? .096 : .48)*(noise(s.rng) - s.lp);
          y += s.lp*s.tap;
          s.tap *= s.tapDecay;
        }
        buf[i] = gong ? y*s.attack : radiate(s.box, y*s.attack, s.body);
      }
      s.age += to-from;
    },
    busy(s) { return s.age < .03*s.sr || s.re[0]*s.re[0]+s.im[0]*s.im[0] > 1e-10; },
  };
}

export const acousticModels = {
  nylon: plucked(true), steel: plucked(false),
  piano: struck(true), marimba: struck(false),
  violin: bowed(false), clarinet: reed, trumpet: brass,
  vibes: struck(false, true), cello: bowed(true), flute,
  kalimba: metal(false), gong: metal(true),
  bass: resonant('bass',controls), handpan: resonant('handpan',controls),
  harp: resonant('harp',controls), sax: wind('sax',controls),
  harmonica: wind('harmonica',controls), celesta: resonant('celesta',controls),
  sitar: resonant('sitar',controls), duduk: wind('duduk',controls),
};
