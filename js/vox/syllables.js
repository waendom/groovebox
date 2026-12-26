// Words → syllables. Each syllable has one kernel (a vowel, or in 'mmm' and 'shh' the sound that carries the length),
// the consonants before it and those after it. A consonant between two vowels goes to the later one if English
// can begin a syllable with it.
import { PHONES, bare, isVowel, stressOf } from './phones.js';

const STARTS = new Set('P L|P R|P Y|B L|B R|B Y|T R|T W|T Y|D R|D W|D Y|K L|K R|K W|K Y|G L|G R|G W|F L|F R|F Y|TH R|TH W|V Y|HH Y|HH W|M Y|N Y|S P|S T|S K|S F|S M|S N|S L|S W|SH R|SH M|SH N|SH L|S P L|S P R|S P Y|S T R|S K R|S K W|S K Y|S T Y'.split('|'));
export const canStart = (cons) => cons.length === 0 || (cons.length === 1 ? cons[0] !== 'NG' : STARTS.has(cons.join(' ')));
// the small words that are said weakly, unless they stand alone or at the end
const WEAK = new Set("a an the and but or nor of to for in on at by from with as is was are were be been am has have had do does did can could will would shall should may might must that than then so if it its he she we me him her them us you your my our their his i i'm it's there's just".split(' '));

// said weakly in a sentence, their vowel is hardly there: 'and' is nearly ''n'
const REDUCED = { and: 'AX', an: 'AX', at: 'AX', as: 'AX', than: 'AX', can: 'AX', of: 'AX', from: 'AX', was: 'AX', but: 'AX', them: 'AX', to: 'AX', us: 'AX', must: 'AX', for: 'ER', are: 'ER', your: 'ER', were: 'ER', her: 'ER' };

/** @returns {{ on: string[], core: string, off: string[], stress: number, word: number, first: boolean, last: boolean }[]} */
export function syllablesOf(phones, word = 0) {
  const ids = phones.map(bare); let cores = ids.map((p, i) => (isVowel(p) ? i : -1)).filter((i) => i >= 0);
  if (!cores.length) { // no vowel: the sound that can be held best
    let b = 0; ids.forEach((p, i) => { if ((PHONES[p]?.hold ?? 0) > (PHONES[ids[b]]?.hold ?? 0)) b = i; }); cores = [b];
  }
  const out = []; let from = 0;
  cores.forEach((c, k) => {
    const next = cores[k + 1] ?? ids.length; let cut = ids.length;
    if (k < cores.length - 1) { cut = c + 1; while (cut < next && !canStart(ids.slice(cut, next))) cut++;
      // a short stressed vowel keeps one consonant ('bet-ter', 'mel-o-dy' is said me-lo-dy when sung: only for S + stop)
      if (next - cut > 1 && ids[cut] === 'S' && /^(IH|EH|AE|AH|UH)1$/.test(phones[c])) cut++; }
    out.push({ on: ids.slice(from, c), core: ids[c] === 'AH' && phones[c].endsWith('0') ? 'AX' : ids[c], off: ids.slice(c + 1, cut), stress: stressOf(phones[c]) || (cores.length === 1 ? 1 : 0), word, first: k === 0, last: k === cores.length - 1 });
    from = cut;
  });
  return out;
}

/** The syllables of a spoken text (sayText().words), with what the sentence does to them: weak words, tapped T, linking. */
export function layOut(words, { sung = false } = {}) {
  const out = [];
  words.forEach((w, i) => {
    const alone = i === words.length - 1 || !!w.punct || w.loud || w.how === 'own';
    const s = syllablesOf(w.phones, i), weak = !alone && WEAK.has(w.w) && s.length === 1;
    if (weak) for (const x of s) { x.stress = 0; const r = !sung && REDUCED[w.w]; if (r) { x.core = r; if (r === 'ER' && x.off[0] === 'R') x.off = x.off.slice(1); } }
    if (w.loud) for (const x of s) if (x.stress === 1) x.stress = 1.4;
    if (w.hold && s.length) s[Math.min(w.at ?? 0, s.length - 1)].hold = w.hold;
    s.forEach((x) => { x.weak = weak; x.punct = ''; x.text = w.w; });
    s.at(-1).punct = w.punct ?? ''; s.at(-1).eol = !!w.eol;
    out.push(...s);
  });
  for (let i = 0; i < out.length; i++) {
    const s = out[i], n = out[i + 1], w = words[s.word];
    // 'the' before a vowel
    if (n && w.w === 'the' && !s.punct && !n.on.length && isVowel(n.core)) s.core = 'IY';
    if (!n || s.punct) continue;
    // water, get it: T and D between vowels are tapped, inside a word only before a weak one
    const tap = (c) => c === 'T' || c === 'D';
    if ((n.stress < 1 || n.word !== s.word) && isVowel(s.core) && isVowel(n.core)) {
      if (n.word === s.word && n.stress < 1 && !s.off.length && n.on.length === 1 && tap(n.on[0])) n.on = ['DX'];
      else if (n.word !== s.word && !n.on.length && s.off.length === 1 && tap(s.off[0])) s.off = ['DX'];
      else if (n.word === s.word && n.stress < 1 && s.off.length === 1 && s.off[0] === 'R' && n.on.length === 1 && tap(n.on[0])) n.on = ['DX'];
    }
    // linking: a last consonant moves over to a word that begins with a vowel ('feel alive' → fee-la-live), when sung
    if (sung && n.word !== s.word && !n.on.length && s.off.length && s.off.at(-1) !== 'NG' && isVowel(n.core)) { n.on = [s.off.at(-1)]; s.off = s.off.slice(0, -1); n.linked = true; }
  }
  return out;
}
/** How it is written on the screen: 'zor-a-VEL-li-an' cannot be known from the spelling, so the sounds are shown. */
export const shown = (s) => [...s.on, s.core, ...s.off].join(' ');
