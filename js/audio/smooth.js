// Click-free level changes for voices that are retriggered while they still sound.
// A step change of a gain on a sounding signal is a click; these helpers turn it into a
// short ramp that starts from the value the parameter really has at that moment.

/**
 * Ramp lengths in seconds. xfade: a sample replacing one that still sounds (both fade over
 * this time; 5 ms keeps the step at a retrigger within twice the step of a held note even for
 * a deep sine and a slice that starts at its peak); vel: velocity changes of a synth voice.
 */
export const SMOOTH = { xfade: 0.005, vel: 0.0015 };

/**
 * An AudioParam driven only by linear ramps, so its value at any scheduled time is known.
 * rampTo() first continues the running ramp up to t, so cancelling it leaves no step.
 */
export class LineParam {
  constructor(param, value) {
    this.p = param;
    this.t0 = 0; this.v0 = value;
    this.t1 = 0; this.v1 = value;
  }

  at(t) {
    if (t >= this.t1) return this.v1;
    if (t <= this.t0) return this.v0;
    return this.v0 + ((this.v1 - this.v0) * (t - this.t0)) / (this.t1 - this.t0);
  }

  /** Jump to value at t (for a parameter nobody hears at that moment). */
  set(value, t) {
    this.p.cancelScheduledValues(t);
    this.p.setValueAtTime(value, t);
    this.t0 = this.t1 = t; this.v0 = this.v1 = value;
  }

  rampTo(value, t, dur) {
    const now = this.at(t);
    const inRamp = t < this.t1;
    this.p.cancelScheduledValues(t);
    if (inRamp) this.p.linearRampToValueAtTime(now, t);
    else this.p.setValueAtTime(now, t);
    this.p.linearRampToValueAtTime(value, t + dur);
    this.t0 = t; this.v0 = now;
    this.t1 = t + dur; this.v1 = value;
  }
}

/**
 * Attack-decay-sustain-release on one AudioParam (0..1), with its value known at any time.
 * A new attack starts from the level the envelope has at that moment instead of jumping to 0.
 */
export class EnvParam {
  constructor(param) {
    this.p = param;
    this.st = null; // { t0, l0, a, s, tauD, rel: { t, v, tau } | null }
  }

  at(t) {
    const st = this.st;
    if (!st) return 0;
    if (st.rel && t >= st.rel.t) return st.rel.v * Math.exp(-(t - st.rel.t) / st.rel.tau);
    const x = t - st.t0;
    if (x <= 0) return st.l0;
    if (x < st.a) return st.l0 + ((1 - st.l0) * x) / st.a;
    if (st.tauD === null) return 1;
    return st.s + (1 - st.s) * Math.exp(-(x - st.a) / st.tauD);
  }

  /** a: attack (s), s: sustain level, tauD: decay time constant (s) or null for no decay. */
  attack(t, a, s, tauD) {
    const st = this.st;
    const l0 = this.at(t);
    const inAttack = st && !(st.rel && t >= st.rel.t) && t > st.t0 && t < st.t0 + st.a;
    this.p.cancelScheduledValues(t);
    // inside a running attack ramp the cancelled ramp end must be replaced by a ramp to l0
    if (inAttack) this.p.linearRampToValueAtTime(l0, t);
    else this.p.setValueAtTime(l0, t);
    this.p.linearRampToValueAtTime(1, t + a);
    if (tauD !== null) this.p.setTargetAtTime(s, t + a, tauD);
    this.st = { t0: t, l0, a, s, tauD, rel: null };
  }

  release(t, tau) {
    const st = this.st;
    if (!st) return;
    const v = this.at(t);
    const inAttack = !(st.rel && t >= st.rel.t) && t > st.t0 && t < st.t0 + st.a;
    this.p.cancelScheduledValues(t);
    if (inAttack) this.p.linearRampToValueAtTime(v, t);
    else this.p.setValueAtTime(v, t);
    this.p.setTargetAtTime(0, t, tau);
    st.rel = { t, v, tau };
  }
}
