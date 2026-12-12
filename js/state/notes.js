// Note numbers are MIDI (C-4 = 60). -1 is a note off. Display range C-0 .. B-8.
const NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];
export const NOTE_MIN = 12;
export const NOTE_MAX = 119;
export const NOTE_OFF = -1;

export function noteName(n) {
  if (n === null || n === undefined) return '---';
  if (n === NOTE_OFF) return 'OFF';
  return NAMES[n % 12] + (Math.floor(n / 12) - 1);
}

export function parseNote(s) {
  if (s === 'OFF') return NOTE_OFF;
  const i = NAMES.indexOf(s.slice(0, 2));
  return (parseInt(s.slice(2), 10) + 1) * 12 + i;
}

export const hex = (n) => (n ?? 0).toString(16).toUpperCase().padStart(2, '0');
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
