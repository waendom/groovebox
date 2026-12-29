// A text made ready for a voice: words, sounds, syllables, lines, and the ways of the mouth between them. The slow part
// (dictionary, guesses, unpacking a voice) happens here, away from the audio thread and, in the browser, in a worker
// (prepare.js). What comes out are plain numbers.
import { sayText } from './g2p.js';
import { layOut } from './syllables.js';
import { breathOf, piecesOf } from './pieces.js';
import { SINGERS, castOf } from './singers.js';

// two mouths: one learned from songs, one from people who read as well (and only fetched when something is spoken)
const mouths = [null, null], mouthOf = (sung) => (mouths[sung ? 0 : 1] ??= Promise.all([import('./mouth.js'), sung ? import('./mouth-data.js') : import('./said-data.js')]).then(([m, d]) => new m.Mouth(d.MOUTH)));

/** Only the text: { words: [{ w, from, to, phones, how, … }], syl, lines: [[first, after last] …], lost, unsure }. */
export function readWords(text, { sung = true, say = null } = {}) {
  const { words, lost, unsure } = sayText(text, say), syl = layOut(words, { sung }), lines = []; let from = 0;
  syl.forEach((s, i) => { if (s.eol || s.punct === '/' || i === syl.length - 1) { lines.push([from, i + 1]); from = i + 1; } });
  return { words: words.map(({ w, from: a, to, phones, how, punct, hold }) => ({ w, from: a, to, phones, how, punct, hold })), syl, lines, lost, unsure };
}
/** Everything the voice needs. voice: number of the singer, artic -1 to 1 (soft to sharp consonants). */
export async function prepareWords({ text, voice = 0, sung = true, artic = 0, say = null }) {
  const read = readWords(text, { sung, say }), m = await mouthOf(sung), made = new Map();
  const of = (voice) => {
    if (made.has(voice)) return made.get(voice); const { who } = SINGERS[voice], pieces = piecesOf(m, who, read.syl, { artic: 0.6 + 0.4 * artic, loop: sung, sung, seed: 1 + voice });
    pieces.push({ start: { ...breathOf(m, who, 5 + voice), said: !sung } }); made.set(voice, pieces); return pieces; // the last one is a breath
  };
  const cast = castOf(voice); return cast ? { ...read, pieces: of(cast[0].voice), cast: cast.map((x) => of(x.voice)) } : { ...read, pieces: of(voice) }; // a choir: the pieces of every singer
}
/** All that a worker has made of a text (buffersOf for one voice or every singer of a choir). */
export const allBuffers = (r) => [...new Set((r.cast ?? [r.pieces]).flatMap(buffersOf))];
/** The buffers inside, to hand them over instead of copying them (not `stay`: the mouth keeps that for the next text). */
export function buffersOf(pieces) {
  const out = new Set(); for (const l of pieces) for (const k of ['start', 'end', 'join', 'again']) if (l[k]) for (const [n, x] of Object.entries(l[k])) if (n !== 'stay' && ArrayBuffer.isView(x)) out.add(x.buffer);
  return [...out];
}
