// From a pad of the project to the numbers a simulated drum understands (kit.js), and those numbers as
// sixteen samples of sound for the worklet's input.
import { F, FIELDS, HIT, SET, DAMP } from './kit.js';
import { conv, DRUM_REAL, drumAttack, drumHold, drumRing } from '../../state/schema.js';
import { drumGain } from '../../state/levels.js';

const one = (b, d = 0) => (b ?? d) / 255;

/** Is this pad a simulated drum? */
export const isReal = (pad) => pad?.model >= DRUM_REAL;

/** The numbers of a pad. vel 0..1 as everywhere (over 0.79: accented by ACCENT); what: HIT or SET. */
export function numbersOf(pad, vel, { kit = null, seed = 1, cents = 0, what = HIT, sr = 48000, gain = 1 } = {}) {
  const p = pad.p, n = new Float32Array(32), acc = Math.max(0, Math.min(1, (vel - 0.79) / 0.21)) * one(p.accent);
  const cutoff = p.cutoff ?? 255, envmod = one(p.envmod), nyq = sr / 2 - 100, fc = conv.cutoff(cutoff);
  const put = (k, v) => { n[F[k]] = Number.isFinite(v) ? v : 0; };
  put('what', what); put('model', pad.model - DRUM_REAL); put('make', p.make ?? 0);
  put('vel', Math.min(1.15, vel * (1 + acc * 0.3)));
  put('hz', conv.drumFreq(p.tune) * 2 ** (cents / 1200));
  put('spot', one(p.spot, 60)); put('hard', one(p.tone, 128)); put('ring', drumRing(pad.model, p.decay)); put('bend', one(p.pitch)); put('body', one(p.body, 128)); put('special', one(p.noise)); put('room', one(p.room));
  put('gain', conv.level(p.level) * drumGain(pad, kit) * gain * (1 + acc * 0.25)); put('pan', (p.pan - 128) / 128); put('route', pad.route ? 1 : 0);
  put('drive', p.drive > 3 ? one(p.drive) : 0);
  if (cutoff < 250 || envmod > 0.01) { put('cut', Math.min(nyq, fc)); put('q', 0.7 + one(p.reso) * 17); put('top', Math.min(nyq, fc * 2 ** (envmod * 6 * (1 + acc * 0.5)))); put('fall', conv.drumDecay(p.fdecay ?? 110) / 1000 * (1 - acc * 0.4)); }
  put('attack', drumAttack(p)); put('hold', drumHold(p)); put('seed', 1 + (seed % 8191)); put('choke', pad.choke ?? 0); put('sway', one(kit?.p?.air, 70)); put('on', 1);
  return sealed(n);
}
/** A hand on the drum: gone in about t seconds. */
export function damped(t) { const n = new Float32Array(32); n[F.what] = DAMP; n[F.ring] = t; n[F.on] = 1; return sealed(n); }
function sealed(n) { let sum = 0; for (let i = 0; i < FIELDS - 1; i++) sum += n[i]; n[F.check] = sum; return n; }

export const PACKET = 16; // samples
/** The numbers as a buffer: four channels, every number twice in a row, so half a sample off reads the same. */
export function packet(ctx, n) {
  const b = ctx.createBuffer(4, PACKET, ctx.sampleRate);
  for (let c = 0; c < 4; c++) { const d = b.getChannelData(c); for (let i = 0; i < 8; i++) d[2 * i] = d[2 * i + 1] = n[i * 4 + c]; }
  return b;
}
export { HIT, SET, DAMP };
