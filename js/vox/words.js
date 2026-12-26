// A text made ready for a voice: words, sounds, syllables, lines, and the ways of the mouth between them. The slow part
// (dictionary, guesses, unpacking a voice) happens here, away from the audio thread and, in the browser, in a worker
// (prepare.js). What comes out are plain numbers.
import { sayText } from './g2p.js';
import { layOut } from './syllables.js';
import { Mouth } from './mouth.js';
import { breathOf, piecesOf } from './pieces.js';
import { SINGERS, colour } from './singers.js';

const mouths = {};
const mouthOf = async (sex) => (mouths[sex] ??= new Mouth((await (sex === 'f' ? import('./voice-f.js') : import('./voice-m.js'))).voice));

/** Only the text: { words: [{ w, from, to, phones, how, … }], syl, lines: [[first, after last] …], lost, unsure }. */
export function readWords(text, { sung = true, say = null } = {}) {
  const { words, lost, unsure } = sayText(text, say), syl = layOut(words, { sung }), lines = []; let from = 0;
  syl.forEach((s, i) => { if (s.eol || s.punct === '/' || i === syl.length - 1) { lines.push([from, i + 1]); from = i + 1; } });
  return { words: words.map(({ w, from: a, to, phones, how, punct, hold }) => ({ w, from: a, to, phones, how, punct, hold })), syl, lines, lost, unsure };
}
/** Everything the voice needs. voice: number of the singer, artic -1 to 1 (soft to sharp consonants). */
export async function prepareWords({ text, voice = 0, sung = true, artic = 0, say = null }) {
  const read = readWords(text, { sung, say }), mouth = await mouthOf(SINGERS[voice].sex);
  const pieces = piecesOf(mouth, read.syl, { artic: 0.6 + 0.4 * artic, loop: sung, sung, tidy: colour(mouth, voice, SINGERS[voice].hue * (sung ? 1 : 0.55), sung ? 0.8 : 0) });
  if (sung) {
    const { sustains } = await import('./sustain.js');
    sustains(pieces, read.syl, voice);
  }
  pieces.push({ start: breathOf(mouth) }); // the last one is a breath
  return { ...read, pieces };
}
/** The buffers inside, to hand them over instead of copying them. */
export function buffersOf(pieces) {
  const out = new Set(); for (const l of pieces) for (const k of ['start', 'end', 'join', 'again']) if (l[k]) for (const x of [l[k].S, l[k].A, l[k].V, l[k].D, l[k].W]) out.add(x.buffer);
  for (const l of pieces) if (l.sustain) out.add(l.sustain.buffer);
  for (const l of pieces) if (l.model) {
    out.add(l.model.pitch.buffer);
    for (const r of l.model.registers) { out.add(r.power.buffer); out.add(r.data.buffer); }
  }
  return [...out];
}
