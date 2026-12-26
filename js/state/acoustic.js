// Sounding MIDI pitches chosen for these models. Key limits take TUNE into
// account. A bend, a table transpose or vibrato can still cross a boundary.
import { VOCAL_MODEL } from './schema.js';
import { noteName, clamp, NOTE_MIN, NOTE_MAX } from './notes.js';

/** The note each singer is at home on (js/vox/singers.js). */
const SINGER_HOME = [60, 62, 50, 47, 52, 45];
// Low, high and audition key. Index 0 is the legacy TEST bank.
export const REGISTERS = [
  null, [40, 83, 52], [40, 88, 52], [21, 108, 60], [36, 96, 60],
  [55, 96, 72], [50, 89, 62], [54, 84, 72], [53, 89, 65], [36, 79, 48], [60, 96, 72],
  null, [48, 88, 64], [34, 70, 48],
  [28, 67, 43], [48, 79, 62], [24, 103, 60], [44, 80, 60],
  [60, 96, 67], [60, 108, 76], [43, 88, 55], [54, 74, 62],
];
// In the mixed choir the played key is the men's note. Women sing one octave above it.
export const VOICE_REGISTERS = [[40, 67, 52], [55, 81, 64], [40, 67, 52], [55, 81, 64], [43, 67, 52]];
export const pluckedStrings = model => [1, 2, 14, 16, 20].includes(model);
export const expressiveReed = model => [17, 18, 21].includes(model);
export function registerOf(inst) {
  return inst.p.model === VOCAL_MODEL ? VOICE_REGISTERS[inst.p.voice] ?? VOICE_REGISTERS[0] : REGISTERS[inst.p.model];
}
export function keyRange(inst) {
  if (!['acoustic','choir'].includes(inst?.type) || !inst.p.range) return null;
  const r = registerOf(inst);
  if (!r) return null;
  const shift = (inst.p.tune ?? 24) - 24;
  return [Math.max(NOTE_MIN, r[0] - shift), Math.min(NOTE_MAX, r[1] - shift)];
}
export function rangeLabel(inst) {
  const r = keyRange(inst);
  return r ? noteName(r[0]) + '..' + noteName(r[1]) : 'FREE';
}
export function limitKey(inst, n) {
  const r = keyRange(inst);
  return r && n != null && n >= 0 ? clamp(n, r[0], r[1]) : n;
}
export function auditionKey(inst, fallback = 48) {
  if (inst?.type === 'vocoder') return 60;
  if (inst?.type === 'singer') return SINGER_HOME[inst.p.voice] ?? 60;
  const r = ['acoustic','choir'].includes(inst?.type) && registerOf(inst);
  return r ? limitKey(inst, r[2] - ((inst.p.tune ?? 24) - 24)) : fallback;
}
export function pianoBase(inst, base) {
  const r = keyRange(inst);
  // Keep the six-semitone grid and allow access to both endpoints.
  return r ? clamp(base, Math.floor(r[0] / 6) * 6, Math.min(108, Math.ceil((r[1] - 11) / 6) * 6)) : base;
}
