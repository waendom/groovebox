// Sample-free acoustic approximations for gb-pm. The state belongs to one note slot.
// Digital waveguides model travelling string/air pressure; modal banks model the
// natural vibration modes of a struck object. All buffers are allocated in alloc().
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

// Plucked string: a displaced string is released into a round-trip delay, with
// frequency-dependent losses and a soundboard. Pluck position changes its nodes.
function plucked(nylon) {
  return {
    alloc(sr) { return { sr, d: line(sr), body: body(sr, nylon ? 180 : 205, nylon ? 430 : 530), loss: 0, dc: 0 }; },
    control: controls,
    start(s, hz, vel, k, rng) {
      clear(s.d); clearModal(s.body); s.loss = s.dc = 0;
      s.released = false; s.k = k; s.hz = frequency(hz, s.sr);
      s.level = vel ** 1.2 * 0.70;
      s.fadeIn = 0;
      this.pitch(s, hz, k);
      const n = Math.ceil(s.delay) + 1, pos = 0.09 + 0.4 * k.position;
      for (let i = 0; i < n; i++) {
        const phase = i / n;
        const triangle = phase < pos ? phase / pos : (1 - phase) / (1 - pos);
        s.d.data[s.d.data.length - n + i] = s.level * (0.75 * (triangle - 0.5) + noise(rng) * k.hard * (nylon ? 0.22 : 0.52));
      }
    },
    pitch(s, hz, k) {
      s.hz = frequency(hz, s.sr); s.k = k;
      s.lossMix = clamp((nylon ? 0.54 : 0.29) - k.hard * 0.22, 0.04, 0.8);
      // The one-zero loop filter contributes lossMix samples of phase delay.
      s.delay = Math.max(2, s.sr / s.hz - s.lossMix);
      s.gain = Math.min(0.99997, Math.exp(-6.907755 / (s.hz * (s.released ? k.damp : k.decay))));
    },
    release(s, k) { s.released = true; this.pitch(s, s.hz, k); },
    render(s, buf, from, to) {
      const k = s.k;
      for (let i = from; i < to; i++) {
        const x = read(s.d, s.delay);
        write(s.d, s.gain * ((1 - s.lossMix) * x + s.lossMix * s.loss));
        s.loss = x;
        s.dc += (x - s.dc) * 0.0015;
        s.fadeIn = Math.min(1, s.fadeIn + 1000 / s.sr);
        buf[i] = radiate(s.body, x - s.dc, k.body) * 0.9 * s.fadeIn;
      }
    },
    busy() { return false; },
  };
}

const PIANO_RATIOS = [1, 2, 3, 4, 5, 6, 7, 8, 1.0008, 2.0016, 3.0024, 4.0032, 0.9993, 1.9986, 2.9979, 3.9972];
const BAR_RATIOS = [1, 4, 9.2, 16.3, 25.5];
function struck(piano, vibes = false) {
  const ratios = piano ? PIANO_RATIOS : vibes ? [1, 4, 10.02, 16.08, 23.1] : BAR_RATIOS;
  const n = ratios.length;
  return {
    alloc(sr) { return { sr, bank: modal(n), pulse: new Float64Array(Math.ceil(sr * 0.008)), t60: new Float64Array(n), gain: new Float64Array(n), tube: modal(1), body: body(sr, piano ? 170 : 260, piano ? 490 : 780) }; },
    control: controls,
    start(s, hz, vel, k) {
      clearModal(s.bank); clearModal(s.body); s.k = k;
      const hardness = 0.6 * k.hard + 0.4 * vel;
      clearModal(s.tube); s.pedalled = false; s.phase = 0;
      s.strings = hz < 65 ? 1 : hz < 175 ? 2 : 3;
      s.register = clamp((220 / hz) ** 0.32, 0.48, 1.6);
      // The hammer/mallet contacts the resonator for a finite time, not an instantaneous click.
      const len = Math.max(2, Math.round(s.sr * Math.min(0.65 / hz, 0.00015 + (1 - hardness) * (piano ? 0.0026 : vibes ? 0.0014 : 0.0035))));
      let sum = 0;
      for (let i = 0; i < len; i++) { const x = 0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / len); s.pulse[i] = x; sum += x; }
      for (let i = 0; i < len; i++) s.pulse[i] *= (piano ? 0.31 : 0.44) * vel ** 1.4 / sum;
      s.pos = 0; s.len = len; s.released = false; s.retune = true;
      for (let m = 0; m < n; m++) {
        const h = Math.round(ratios[m]);
        const pos = 0.06 + 0.34 * k.position;
        const weight = Math.abs(Math.sin(Math.PI * h * pos)) / Math.sin(Math.PI * pos);
        s.gain[m] = m === 0 ? 1 : (piano ? 0.48 / h ** 0.65 : 0.6 / (m + 1)) * weight;
        if (piano && m >= 8) s.gain[m] *= s.strings > (m < 12 ? 1 : 2) ? 0.38 : 0;
        if (m > 0) s.gain[m] *= 0.35 + hardness;
        s.t60[m] = k.decay * s.register / (1 + (h - 1) * (piano ? 0.19 : vibes ? 0.13 : 0.35));
      }
      this.pitch(s, hz);
    },
    pitch(s, hz) {
      hz = frequency(hz, s.sr);
      if (s.hz === hz && !s.retune) return;
      s.hz = hz; s.retune = false;
      if (vibes) setMode(s.tube, 0, TAU * hz / s.sr, decayPerSample(0.09, s.sr));
      for (let m = 0; m < n; m++) {
        const ratio = ratios[m], stiff = piano ? Math.sqrt(1 + 0.00018 * (ratio * ratio - 1)) : 1;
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
        if (vibes) {
          const t = s.tube;
          const z = t.a1[0] * t.y1[0] - t.a2[0] * t.y2[0] + t.b[0] * y;
          t.y2[0] = t.y1[0]; t.y1[0] = z;
          s.phase += TAU * s.k.motor / s.sr;
          const rotor = 1 - s.k.pressure * (0.5 - 0.5 * Math.cos(s.phase));
          buf[i] = 0.72 * (y * (1 - 0.28 * s.k.body) + 1.6 * s.k.body * rotor * (1 - t.r[0]) * z);
        } else buf[i] = radiate(s.body, y, s.k.body) * 0.66;
      }
    },
    busy(s) { return s.pos < s.len; },
  };
}

// A bowed string: scattering at a moving bow, two travelling-wave sections, and
// reflections at the bridge/nut. Friction decreases with relative slip speed.
function bowed(cello) { return {
  alloc(sr) { return { sr, bridge: line(sr), nut: line(sr), body: body(sr, cello ? 104 : 278, cello ? 228 : 468), wood: body(sr, cello ? 490 : 735, cello ? 1030 : 1550), rng: new Uint32Array(1), loss: 0, dc: 0 }; },
  control: controls,
  start(s, hz, vel, k, rng) {
    clearModal(s.wood); s.rng[0] = rng[0]; s.smooth = s.rosin = s.age = s.phase = 0;
    clear(s.bridge); clear(s.nut); clearModal(s.body);
    s.loss = s.dc = s.env = 0; s.held = true; s.vel = vel; s.k = k;
    this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k;
    const depth = k.air * 30 * clamp((s.age / s.sr - 0.14) * 4, 0, 1);
    const detune = depth * Math.sin(s.age / s.sr * TAU * (cello ? 4.8 : 5.4));
    const f = frequency(hz * 2 ** (detune / 1200), s.sr);
    // Ease back towards the original bridge sound near C5. Lower strings
    // need more support from the fundamental to avoid locking to overtones.
    const blend = cello ? 0 : clamp((f - 350) / 175, 0, 1);
    s.upper = blend * blend * (3 - 2 * blend);
    const period = s.sr / f - 0.31 - 0.04 * s.upper;
    s.step = f / s.sr;
    s.warmth = 1 - Math.exp(-TAU * ((cello ? 1600 : 2350) + 1.4 * f + 1000 * k.hard) / s.sr);
    const pos = 0.105 + 0.16 * k.position + s.upper * (0.14 * k.position - 0.025);
    s.bd = Math.max(1, period * pos); s.nd = Math.max(1, period * (1 - pos));
    s.up = envelope(k.attack, s.sr); s.down = envelope(k.damp / 6.9, s.sr);
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, slope = 3.35 + 2.0 * (1 - k.pressure) + s.upper * (1.65 - 3 * k.pressure);
    const speed = 0.21 + 0.12 * k.hard + s.upper * (0.18 * k.hard - 0.09);
    const bridgeGain = 0.34 + 0.48 * s.upper;
    const support = (0.17 + 0.14 * k.pressure) * (1 - 0.76 * s.upper);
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
      const frictionNoise = noise(s.rng) * (0.004 + 0.025 * Math.max(0, 1 - s.age / (0.08 * s.sr)));
      s.rosin += 0.22 * (frictionNoise - s.rosin);
      const drive = (bridge - s.dc) * bridgeGain + s.env * (support * saw + s.rosin);
      s.smooth += s.warmth * (drive - s.smooth);
      const wood = radiate(s.body, s.smooth, k.body);
      buf[i] = radiate(s.wood, wood, 0.50 * k.body) * s.vel * (cello ? 1.2 : 1.1);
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
    clear(s.bore); clearModal(s.body); s.loss = s.dc = s.env = 0;
    s.held = true; s.vel = vel; s.rng[0] = rng[0];
    this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k; s.delay = Math.max(1, s.sr / (2 * frequency(hz, s.sr)) - 0.45);
    s.up = envelope(k.attack, s.sr); s.down = envelope(k.damp / 6.9, s.sr);
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, reflection = 0.94 + 0.045 * k.hard;
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? 1 : 0) - s.env) * (s.held ? s.up : s.down);
      const x = read(s.bore, s.delay), reflected = -reflection * (0.55 * x + 0.45 * s.loss);
      s.loss = x;
      const breath = s.env * (0.67 + 0.22 * k.pressure) * (1 + (0.008 + 0.07 * k.air) * noise(s.rng));
      const diff = reflected - breath;
      const opening = clamp(0.38 - (0.48 + k.hard * 0.12) * diff, 0, 1);
      const wave = clamp(breath + diff * opening, -1, 1);
      write(s.bore, wave);
      s.dc += (x - s.dc) * 0.002;
      buf[i] = radiate(s.body, x - s.dc, k.body) * s.vel * 0.52;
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
    clear(s.pipe); clear(s.jet); s.rng[0] = rng[0];
    s.env = s.phase = s.last = s.air = s.dc = 0;
    s.held = true; s.vel = vel; this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k; s.step = frequency(hz, s.sr) / s.sr;
    s.delay = 1 / s.step - 0.30; s.travel = (0.18 + 0.10 * k.hard) / s.step;
    s.up = envelope(k.attack, s.sr); s.down = envelope(k.damp / 6.9, s.sr);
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
      const breath = s.env * (0.36 + 0.64 * k.pressure);
      const noiseSample = noise(s.rng);
      s.air += 0.33 * (noiseSample - s.air);
      const mouth = Math.sin(TAU * s.phase) + k.hard * 0.19 * Math.sin(2 * TAU * s.phase);
      const jet = read(s.jet, s.travel);
      write(s.jet, breath * (mouth + s.air * k.air * 0.38) - 0.15 * reflection);
      const edge = Math.tanh((1 + k.hard) * jet);
      const wave = reflection * (0.70 + 0.19 * k.body) + edge * 0.14;
      write(s.pipe, wave);
      s.dc += (wave - s.dc) * 0.002;
      buf[i] = 0.62 * (wave - s.dc) + 0.045 * breath * k.air * s.air;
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
    s.held = true; s.vel = vel; s.rng[0] = rng[0]; this.pitch(s, hz, k);
  },
  pitch(s, hz, k) {
    s.k = k; s.hz = frequency(hz, s.sr); s.up = envelope(k.attack, s.sr); s.down = envelope(k.damp / 6.9, s.sr);
    if (s.cacheHz === s.hz && s.cacheHard === k.hard) return;
    s.cacheHz = s.hz; s.cacheHard = k.hard;
    s.bellMix = 1 - Math.exp(-TAU * 1150 / s.sr);
    const b = s.bank;
    for (let m = 0; m < b.n; m++) {
      const f = s.hz * (m + 1), r = decayPerSample(0.075 / (1 + m * 0.29), s.sr);
      setMode(b, m, TAU * Math.min(f, s.sr * 0.45) / s.sr, r);
      b.g[m] = f < s.sr * 0.45 ? (1 - r) * (1 + k.hard * m * 0.30) * (m ? 0.92 : 1) : 0;
    }
  },
  release(s) { s.held = false; },
  render(s, buf, from, to) {
    const k = s.k, b = s.bank;
    for (let i = from; i < to; i++) {
      s.env += ((s.held ? s.vel : 0) - s.env) * (s.held ? s.up : s.down);
      s.phase += s.hz / s.sr; if (s.phase >= 1) s.phase -= 1;
      const breath = s.env * (0.27 + 0.73 * k.pressure);
      const lips = Math.sin(TAU * s.phase) + 0.18 * k.hard * Math.sin(2 * TAU * s.phase);
      const aperture = Math.max(0, lips - 0.20 + 0.30 * breath - 0.12 * s.returned);
      const flow = breath * (aperture * aperture + 0.07 * k.air * noise(s.rng));
      s.dc += (flow - s.dc) * 0.003;
      let y = 0;
      const x = flow - s.dc;
      for (let m = 0; m < b.n; m++) {
        const z = b.a1[m] * b.y1[m] - b.a2[m] * b.y2[m] + b.b[m] * x;
        b.y2[m] = b.y1[m]; b.y1[m] = z; y += b.g[m] * z;
      }
      s.returned = Math.tanh(y);
      s.bell += s.bellMix * (y - s.bell);
      buf[i] = radiate(s.body, y + 0.85 * (y - s.bell), k.body) * 0.97;
    }
  },
  busy(s) { return s.held || s.env > 1e-4; },
};

export const acousticModels = {
  nylon: plucked(true), steel: plucked(false),
  piano: struck(true), marimba: struck(false),
  violin: bowed(false), clarinet: reed, trumpet: brass,
  vibes: struck(false, true), cello: bowed(true), flute,
};
