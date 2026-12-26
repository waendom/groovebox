// A joint autoregressive model for drift around a steady sung pitch and level.
// 12 pairs of history at 100 Hz. Its private RNG leaves consonants and air
// reproducible when the motion model changes. No heap traffic during playback.
import { LAGS, DRIVE } from './motion-data.js';

export class Motion {
  constructor(seed) {
    this.seed = (seed ^ 0x7f4a7c15) >>> 0 || 1;
    this.history = new Float64Array(24);
    this.fraction = 0;
    this.intent = this.curve = this.drift = 0;
    this.pitch = this.level = 0;
    this.speed = this.goal = 1;
    this.position = 0;
    this.edge = 46;
    this.expression = 1;
  }
  random() {
    let v = this.seed;
    v ^= v << 13; v ^= v >>> 17; v ^= v << 5;
    this.seed = v >>> 0;
    return this.seed / 4294967296;
  }
  start(offset, style = 0, expression = 1) {
    // Separate performers even when a chord is played with one project seed.
    this.seed = (this.seed ^ Math.imul(style, 0x9e3779b1)) >>> 0 || 1;
    this.expression = expression;
    this.position = offset;
    this.speed = this.goal = 0.76 + 0.38 * this.random();
    this.edge = 36 + 10 * this.random();
  }
  advance(dt, rate) {
    const h = this.history;
    this.fraction += dt * 100 * (4 + 3 * rate) / 5.5;
    while (this.fraction >= 1) {
      this.fraction--;
      const x = (this.random() - 0.5) * 3.4641, y = (this.random() - 0.5) * 3.4641;
      // Slower pitch inflection on the scale of a syllable. Restrict its
      // excursion and keep the drift control independent of the VIB envelope.
      this.intent += 0.125 * (x - this.intent);
      this.curve += 0.08 * (this.intent - this.curve);
      let p = DRIVE[0][0] * x, a = DRIVE[1][0] * x + DRIVE[1][1] * y;
      for (let i = 0; i < 24; i++) {
        p += LAGS[0][i] * h[i]; a += LAGS[1][i] * h[i];
      }
      h.copyWithin(0, 2);
      h[22] = p; h[23] = a;
    }
    const u = this.fraction;
    this.drift += (Math.tanh(2.2 * this.curve) - this.drift) * dt * 48;
    this.pitch = Math.tanh((h[20] + u * (h[22] - h[20])) * 0.84);
    this.level = Math.tanh((h[21] + u * (h[23] - h[21])) * 0.84);
    // Vary the turning points and ease the speed change rather than replaying
    // the same 48 spectral frames forwards and backwards on a fixed clock.
    this.speed += (this.goal - this.speed) * dt * 26;
    this.position += this.speed * dt * 22;
    if (this.goal > 0 && this.position >= this.edge) {
      this.goal = -0.74 - 0.46 * this.random();
      this.edge = 1 + 12 * this.random();
    } else if (this.goal < 0 && this.position <= this.edge) {
      this.goal = 0.74 + 0.46 * this.random();
      this.edge = 34 + 12 * this.random();
    }
    this.position = Math.max(0, Math.min(47, this.position));
  }
}
