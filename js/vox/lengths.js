// How long each sound of a syllable lasts in natural speech. The factors were fitted to 99 sentences of two speakers
// (tools/voice/fit_lengths.py), between the places where the sound really changes.
import { PHONES, isVowel } from './phones.js';

/** Seconds for the sounds of a syllable at normal speed: { on: [], core, off: [] }. */
export function lengthsOf(s) {
  if (s.len) return s.len;
  const st = s.weak ? 'w' : s.stress >= 1 ? '1' : s.stress ? '2' : '0', last = !!s.punct, ms = (id) => PHONES[id].ms / 1000, liquid = (id) => ['liquid', 'glide'].includes(PHONES[id].type);
  let core = ms(s.core) * (isVowel(s.core) ? { 1: 1.66, 2: 1.15, 0: 0.92, w: 0.99 }[st] : 2.2) * (last ? 1.99 : s.last ? 1.33 : 1) * (s.off.length ? 0.66 : 1) * (s.stress > 1 ? 1.15 : 1);
  if (s.hold) core += 0.09 * Math.min(8, s.hold);
  const on = s.on.map((id, i) => ms(id) * { 1: 0.72, 2: 0.73, 0: 0.76, w: 0.71 }[st] * (s.on.length > 1 ? 0.92 * (i && liquid(id) ? 1.19 : 1) : 0.96));
  const off = s.off.map((id, i) => ms(id) * (st === '0' ? 1.35 : 1.12) * (s.off.length > 1 ? (i ? 0.9 : 0.56) : 1) * (last ? 1.41 : 1));
  return { on, core, off };
}
