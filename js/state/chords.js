// Chord suggestions of the NOTE page (js/screens/step.js): they write real notes into a step.
// The CHD command (player.js chordNotes) is something else: it builds its chord while playing.
import { inKey, NOTE_NAMES } from './scale.js';

/** Name (at most 5 characters) and semitones above the root. ONE is the note alone. */
export const CHORDS = [
  ['ONE', [0]], ['5TH', [0, 7]], ['MAJ', [0, 4, 7]], ['MIN', [0, 3, 7]], ['SUS2', [0, 2, 7]],
  ['SUS4', [0, 5, 7]], ['DIM', [0, 3, 6]], ['6TH', [0, 4, 7, 9]], ['MAJ7', [0, 4, 7, 11]], ['MIN7', [0, 3, 7, 10]],
  ['DOM7', [0, 4, 7, 10]], ['M7B5', [0, 3, 6, 10]], ['ADD9', [0, 4, 7, 14]], ['MAJ9', [0, 4, 7, 11, 14]], ['MIN9', [0, 3, 7, 10, 14]],
];
const shape = (name) => CHORDS.find(([n]) => n === name)[1];

/** The chord's notes, lowest first. inv: how many of the lowest notes move up an octave. */
export function voicing(name, root, inv = 0) {
  let notes = shape(name).map((o) => root + o);
  for (let i = 0; i < inv; i++) notes = [...notes.slice(1), notes[0] + 12].sort((a, b) => a - b);
  return notes;
}

/**
 * The chords on a root: [{ name, fits }]. With a song key the ones made of its notes come first (fits
 * true, the others false); without one (CHROMATIC) all stand in their usual order, fits null.
 */
export function suggestions(root, key) {
  if (!key?.scale) return CHORDS.map(([name]) => ({ name, fits: null }));
  const list = CHORDS.map(([name, offs]) => ({ name, fits: offs.every((o) => inKey(root + o, key)) }));
  const [one, ...rest] = list;
  return [one, ...rest.filter((x) => x.fits), ...rest.filter((x) => !x.fits)];
}

/** What a set of notes is called: { name, root, inv }, or null. Root positions win over inversions. */
export function chordOf(notes) {
  const have = [...notes].sort((a, b) => a - b);
  if (have.length === 1) return { name: 'ONE', root: have[0], inv: 0 };
  for (let inv = 0; inv < 5; inv++) for (const [name, offs] of CHORDS) {
    if (offs.length !== have.length || inv >= offs.length) continue;
    const root = have[0] - voicing(name, 0, inv)[0];
    if (voicing(name, root, inv).every((n, i) => n === have[i])) return { name, root, inv };
  }
  return null;
}

/** Like "C MIN7", "A MAJ /1" (first inversion). */
export const chordName = (c) => (c.name === 'ONE' ? '' : `${NOTE_NAMES[c.root % 12]} ${c.name}${c.inv ? ` /${c.inv}` : ''}`);
