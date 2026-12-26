// How a word is pronounced, whatever the word: own spelling in the song, dictionary, its parts, or a guess that was
// learned from the dictionary (g2p-data.js, trained offline: tools/voice). No word is ever skipped or spelled out.
import { lexicon, phoneCodes } from '../audio/english-words.js';
import { G2P } from './g2p-data.js';
import { readText, scatOf, soundOf } from './text.js';
import { bare, isVowel, phonesFrom, stressOf } from './phones.js';

export const LETTERS = ['EY1', 'B IY1', 'S IY1', 'D IY1', 'IY1', 'EH1 F', 'JH IY1', 'EY1 CH', 'AY1', 'JH EY1', 'K EY1', 'EH1 L', 'EH1 M', 'EH1 N', 'OW1', 'P IY1', 'K Y UW1', 'AA1 R', 'EH1 S', 'T IY1', 'Y UW1', 'V IY1', 'D AH1 B AH0 L Y UW0', 'EH1 K S', 'W AY1', 'Z IY1'];
// words the dictionary lacks or says in a way nobody sings
const LIST = { every: 'EH1 V R IY0', different: 'D IH1 F R AH0 N T', favorite: 'F EY1 V R IH0 T', "y'all": 'Y AO1 L', gonna: 'G AH1 N AH0', wanna: 'W AA1 N AH0', gotta: 'G AA1 T AH0', gimme: 'G IH1 M IY0', lemme: 'L EH1 M IY0', dunno: 'D AH0 N OW1', kinda: 'K AY1 N D AH0', finna: 'F IH1 N AH0', imma: 'AY1 M AH0', ima: 'AY1 M AH0', "'em": 'AH0 M', em: 'AH0 M', "'cause": 'K AH1 Z', "ain't": 'EY1 N T', "i'm": 'AY1 M', "'tis": 'T IH1 Z', "'twas": 'T W AH1 Z', a: 'AH0', the: 'DH AH0', yeah: 'Y EH1 AH0', baby: 'B EY1 B IY0', dubstep: 'D AH1 B S T EH2 P', techno: 'T EH1 K N OW0', bassline: 'B EY1 S L AY2 N', bass: 'B EY1 S', groovebox: 'G R UW1 V B AA2 K S', synth: 'S IH1 N TH', vocoder: 'V OW1 K OW2 D ER0', tempo: 'T EH1 M P OW0', waendom: 'W AE1 N D AH0 M', live: 'L IH1 V', alive: 'AH0 L AY1 V', skrrt: 'S K ER1 T', supercalifragilisticexpialidocious: 'S UW2 P ER0 K AE2 L AH0 F R AE2 JH AH0 L IH2 S T IH0 K EH2 K S P IY0 AE2 L AH0 D OW1 SH AH0 S', 'com': 'K AA1 M' };

// common words with a double letter: 'feeeel' is feel, while 'soooo' is so
const DOUBLE = new Set('all ball call fall hall small tall wall well bell cell hell sell shell spell tell yell bill chill fill hill ill kill skill still thrill till will doll roll troll full pull bull been bee beep deep feel feet free freeze green greed keep knee meet need peel queen see seed seek seem seen sheep sleep speed steel street sweet tree three week wheel agree bleed breeze book boom boot cool door doom fool food foot good groove hook loose look loop moon mood noon pool poor proof roof room school shoot smooth soon spoon stood tool too tooth zoo bass boss class cross dress glass grass guess kiss less loss mess miss pass press stress add off stuff staff cliff buzz jazz fizz egg happy funny sunny hello yellow follow hollow below little middle bubble apple better letter butter bitter summer hammer dinner runner winner lesson'.split(' '));
const known = new Map();
/** Sounds of a word in the dictionary, or null. */
export function lookup(w) {
  if (known.has(w)) return known.get(w);
  let out = null;
  const at = lexicon.indexOf(` ${w}=`);
  if (at >= 0) { const i = at + w.length + 2; out = Array.from(lexicon.slice(i, lexicon.indexOf(' ', i)), (c) => phoneCodes[c]); }
  if (known.size > 4000) known.clear();
  known.set(w, out);
  return out;
}

/* ---------- the learned guess: letters around, sounds said so far → next sounds ---------- */
let net = null;
function weights() {
  if (net) return net;
  const s = atob(G2P.data), raw = new Int8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
  net = { labels: G2P.labels.map((l) => (l ? l.split(' ') : [])) }; let at = 0;
  for (const [k, rows, cols, scale] of G2P.parts) {
    const m = new Float32Array(rows * cols); for (let i = 0; i < m.length; i++) m[i] = raw[at + i] * scale[scale.length > 1 ? i % cols : 0];
    net[k] = m; at += rows * cols;
  }
  net.prim = net.labels.map((l) => l.some((p) => p.endsWith('1')) ? 1 : 0); net.vow = net.labels.map((l) => l.some((p) => /\d$/.test(p)) ? 1 : 0);
  return net;
}
const guessed = new Map();
export function guess(w, beam = 5) {
  const hit = guessed.get(w); if (hit) return hit.slice();
  const N = weights(), { W, EC, EQ, H1, H2, PREV } = G2P.size, NL = N.labels.length, L = 2 * W + 1, NI = EC * L + EQ * PREV + 5;
  const letter = (i) => (i < 0 || i >= w.length ? 0 : w.charCodeAt(i) - 96);
  let B = [{ s: 0, y: Array(PREV).fill(NL), st: 0, nv: 0 }];
  const a0 = new Float32Array(H1), a = new Float32Array(H1), b = new Float32Array(H2), o = new Float32Array(NL);
  const into = (acc, row, v) => { if (!v) return; const at = row * H1; for (let k = 0; k < H1; k++) acc[k] += v * N.w1[at + k]; };
  for (let i = 0; i < w.length; i++) {
    a0.set(N.b1);
    for (let j = 0; j < L; j++) { const c = letter(i - W + j); for (let e = 0; e < EC; e++) into(a0, j * EC + e, N.ec[c * EC + e]); }
    const C = [];
    for (const h of B) {
      a.set(a0); const base = EC * L;
      for (let j = 0; j < PREV; j++) { const q = h.y[h.y.length - PREV + j]; for (let e = 0; e < EQ; e++) into(a, base + j * EQ + e, N.eq[q * EQ + e]); }
      into(a, NI - 5, h.st); into(a, NI - 4 + Math.min(3, h.nv), 1);
      b.set(N.b2); o.set(N.b3);
      for (let k = 0; k < H1; k++) { const v = a[k]; if (v > 0) { const at = k * H2; for (let m = 0; m < H2; m++) b[m] += v * N.w2[at + m]; } }
      for (let k = 0; k < H2; k++) { const v = b[k]; if (v > 0) { const at = k * NL; for (let m = 0; m < NL; m++) o[m] += v * N.w3[at + m]; } }
      let top = -Infinity, sum = 0; for (const v of o) top = Math.max(top, v); for (const v of o) sum += Math.exp(v - top);
      const lz = top + Math.log(sum);
      for (let m = 0; m < NL; m++) { const lp = o[m] - lz; if (lp > -9 && !(N.prim[m] && h.st)) C.push({ s: h.s + lp, h, m }); }
    }
    C.sort((x, y) => y.s - x.s);
    B = C.slice(0, beam).map(({ s, h, m }) => ({ s, y: [...h.y, m], st: h.st | N.prim[m], nv: h.nv + N.vow[m] }));
  }
  const best = B.find((h) => h.st) ?? B.find((h) => h.nv) ?? B[0];
  const out = best.y.slice(PREV).flatMap((m) => N.labels[m]);
  if (guessed.size > 500) guessed.clear();
  guessed.set(w, out);
  return out.slice();
}

/* ---------- words made of words ---------- */
const VOICELESS = new Set(['P', 'T', 'K', 'F', 'TH', 'S', 'SH', 'CH', 'HH']), HISS = new Set(['S', 'Z', 'SH', 'ZH', 'CH', 'JH']);
const endS = (p) => [...p, ...(HISS.has(p.at(-1)) ? ['IH0', 'Z'] : [VOICELESS.has(p.at(-1)) ? 'S' : 'Z'])];
const endD = (p) => [...p, ...(p.at(-1) === 'T' || p.at(-1) === 'D' ? ['IH0', 'D'] : [VOICELESS.has(p.at(-1)) ? 'T' : 'D'])];
const calm = (p) => p.map((t) => t.replace('1', '2'));
const TAILS = [
  ["'s", endS], ["'ll", (p) => [...p, 'AH0', 'L']], ["'ve", (p) => [...p, 'AH0', 'V']], ["'d", endD], ["'re", (p) => [...p, 'ER0']], ["'m", (p) => [...p, 'M']], ["n't", (p) => [...p, 'AH0', 'N', 'T']], ["in'", (p) => [...p, 'IH0', 'N'], 'e'],
  ['es', endS, 'e'], ['s', endS], ['ed', endD, 'e'], ['ing', (p) => [...p, 'IH0', 'NG'], 'e'], ['ings', (p) => [...p, 'IH0', 'NG', 'Z'], 'e'], ['ingly', (p) => [...p, 'IH0', 'NG', 'L', 'IY0'], 'e'], ['er', (p) => [...p, 'ER0'], 'e'], ['ers', (p) => [...p, 'ER0', 'Z'], 'e'], ['est', (p) => [...p, 'AH0', 'S', 'T'], 'e'],
  ['ly', (p) => [...p, 'L', 'IY0']], ['ness', (p) => [...p, 'N', 'AH0', 'S']], ['less', (p) => [...p, 'L', 'AH0', 'S']], ['ful', (p) => [...p, 'F', 'AH0', 'L']], ['ish', (p) => [...p, 'IH0', 'SH'], 'e'], ['y', (p) => [...p, 'IY0'], 'e'], ['able', (p) => [...p, 'AH0', 'B', 'AH0', 'L'], 'e'],
  ['ment', (p) => [...p, 'M', 'AH0', 'N', 'T']], ['hood', (p) => [...p, 'HH', 'UH2', 'D']], ['ship', (p) => [...p, 'SH', 'IH2', 'P']], ['like', (p) => [...p, 'L', 'AY2', 'K']], ['wise', (p) => [...p, 'W', 'AY2', 'Z']], ['ward', (p) => [...p, 'W', 'ER0', 'D']], ['ism', (p) => [...p, 'IH2', 'Z', 'AH0', 'M'], 'e'], ['ist', (p) => [...p, 'IH0', 'S', 'T'], 'e'],
];
const HEADS = { un: 'AH2 N', re: 'R IY0', non: 'N AA2 N', over: 'OW2 V ER0', under: 'AH2 N D ER0', super: 'S UW2 P ER0', mega: 'M EH2 G AH0', ultra: 'AH2 L T R AH0', hyper: 'HH AY2 P ER0', anti: 'AE2 N T IY0', pre: 'P R IY0', mis: 'M IH0 S', out: 'AW2 T', cyber: 'S AY2 B ER0', techno: 'T EH2 K N OW0', electro: 'IH0 L EH2 K T R OW0', micro: 'M AY2 K R OW0', multi: 'M AH2 L T IY0', neo: 'N IY2 OW0', psycho: 'S AY2 K OW0', astro: 'AE2 S T R OW0', inter: 'IH2 N T ER0', trans: 'T R AE2 N Z', semi: 'S EH2 M IY0', self: 'S EH2 L F' };
const far = (a, b) => { // how different two pronunciations are, 0 to 1
  const x = a.map(bare), y = b.map(bare), d = y.map((_, i) => i + 1); let left = 0;
  for (let i = 0; i < x.length; i++) { let diag = i; left = i + 1; for (let j = 0; j < y.length; j++) { const v = Math.min(d[j] + 1, left + 1, diag + (x[i] === y[j] ? 0 : isVowel(x[i]) && isVowel(y[j]) ? 0.6 : 1)); diag = d[j]; d[j] = left = v; } }
  return left / Math.max(x.length, y.length, 1);
};
function parts(w, deep = 0) {
  const say = (x) => LIST[x]?.split(' ') ?? lookup(x);
  for (const [tail, join, e] of TAILS) {
    if (!w.endsWith(tail) || w.length - tail.length < (tail[0] === "'" ? 1 : 3)) continue;
    const stem = w.slice(0, -tail.length);
    const tries = [stem, ...(e ? [stem + 'e'] : []), ...(/([^aeiou])\1$/.test(stem) && e ? [stem.slice(0, -1)] : []), ...(/i$/.test(stem) && /^(es|ed|er|ers|est|ly|ness|ful|less)$/.test(tail) ? [stem.slice(0, -1) + 'y'] : [])];
    if (tail === 'es' && !/([sxz]|ch|sh|i|o)$/.test(stem)) continue;
    for (const s of tries) { const p = say(s); if (p) return join(p); }
    if (tail.includes("'") || /^(ing|ings|ness|less|ful|hood|ship|like)$/.test(tail)) { const p = !deep && (compound(stem) ?? (stem.length > 2 ? guess(stem.replaceAll("'", '')) : null)); if (p) return join(p); }
  }
  for (const h of Object.keys(HEADS)) if (w.startsWith(h) && w.length - h.length > 3) { const p = say(w.slice(h.length)); if (p && far([...HEADS[h].split(' '), ...p], guess(w)) < 0.45) return [...HEADS[h].split(' '), ...p]; }
  return compound(w);
}
/** Two words written as one: believed when both are long, or when the learned guess hears it much the same way. */
function compound(w) {
  if (w.includes("'") || w.length < 6) return null;
  let best = null; const g = guess(w);
  for (let i = 3; i <= w.length - 3; i++) {
    const a = lookup(w.slice(0, i)); if (!a) continue;
    const t = w.slice(i), b = lookup(t) ?? (t.length > 4 ? TAILS.filter(([x]) => x.length > 1 && t.endsWith(x)).map(([x, join]) => { const s = lookup(t.slice(0, -x.length)); return s && t.length - x.length > 2 && join(s); }).find(Boolean) : null); if (!b) continue;
    const p = [...a, ...calm(b)], cost = far(p, g) + 0.5 / Math.min(i, w.length - i);
    if (!best || cost < best.cost) best = { p, cost, d: far(p, g), short: Math.min(i, w.length - i) };
  }
  return best && (best.d <= 0.34 || (best.short >= 4 && best.d <= 0.5)) ? best.p : null;
}

/** Makes sure there is a stressed vowel, or something that can carry a tone ('the' and 'a' keep their weak one). */
function sane(p) {
  p = p.filter((t) => t && t !== '_');
  if (!p.length) p = ['AH1'];
  const v = p.findIndex((t) => stressOf(t) === 1);
  if (v < 0 && p.filter(isVowelToken).join() !== 'AH0') { const i = p.findIndex((t) => stressOf(t) === 2), j = i >= 0 ? i : p.findIndex(isVowelToken); if (j >= 0) p = p.map((t, k) => (k === j ? bare(t) + '1' : t)); }
  return p;
}
const isVowelToken = (t) => isVowel(bare(t));

/**
 * One word → { phones, how }: 'own' (the song's own list), 'sound' (a noise), 'list', 'dict', 'parts', 'guess', 'letters'.
 * `hold` = extra length from repeated letters, `at` = which vowel of the word they belong to.
 */
export function sayWord(w, own = null) {
  w = String(w).toLowerCase();
  const mine = own?.[w] && phonesFrom(own[w]); if (mine) return { phones: mine, how: 'own', hold: 0, at: 0 };
  const noise = /(.)\1\1/.test(w) || !(LIST[w] || lookup(w)) || /^(o+h|a+h|h+m+|u+h+|e+h+|sh+|ha|ho|hey|yeah|yo|ay|ooh|aah|la|na|da|whoa|woah)$/.test(w) ? soundOf(w) : null;
  if (noise) return { phones: noise.phones, how: 'sound', hold: noise.hold, at: 0 };
  const direct = (x) => (LIST[x] ? { phones: LIST[x].split(' '), how: 'list' } : lookup(x) ? { phones: lookup(x), how: 'dict' } : null);
  let hit = direct(w), hold = 0, at = 0, x = w, heldLetter = '';
  if (!hit && /(.)\1\1|(.)\2$/.test(w)) {                         // soooo, looooove; yess and heyy only if that makes a known word
    const long = /(.)\1\1/.test(w), runs = [...w.matchAll(/(.)\1+/g)].filter((m) => (long ? m[0].length > 2 : m.index + m[0].length === w.length));
    const most = runs.reduce((a, b) => (b[0].length > a[0].length ? b : a));
    const few = (n) => w.replace(/(.)\1{2,}/g, (m, c) => c.repeat(n));
    const two = few(2), tries = [...(DOUBLE.has(two) ? [two] : []), few(1), two, few(1).replace(/(.)\1$/, '$1'), two.replace(/(.)\1$/, '$1')];
    let found = tries.find(direct);
    if (!found && long) found = few(1);
    if (found && (long || !parts(w))) { hit = direct(found); x = found; hold = most[0].length - 1; at = Math.max(0, (w.slice(0, most.index + 1).match(/[aeiouy]+/g) ?? []).length - 1); heldLetter = most[1]; }
  }
  if (!hit) {
    const p = parts(x);
    hit = p ? { phones: p, how: 'parts' } : { phones: guess(x.replace(/[^a-z]/g, '') || 'a'), how: 'guess' };
    if (!hit.phones.some(isVowelToken) && hit.phones.length > 1 && !hit.phones.some((t) => /^(M|N|NG|L|R|S|SH|Z|V|F)$/.test(t))) hit.phones = x.split('').flatMap((c) => LETTERS[c.charCodeAt(0) - 97]?.split(' ') ?? []);
  }
  const phones = sane(hit.phones);
  if (hold) { // a weak vowel that is drawn out becomes a full one: beautifuuuul
    const v = phones.map((t, i) => (isVowelToken(t) ? i : -1)).filter((i) => i >= 0), i = v[Math.min(at, v.length - 1)], full = { a: 'AA2', e: 'EH2', i: 'IY2', o: 'OW2', u: 'UH2', y: 'IY2' }[heldLetter];
    if (phones[i] === 'AH0' && full) phones[i] = full;
  }
  return { phones, how: hit.how, hold, at };
}

/** A whole text → { words: [{ …readText, phones, how, hold, at }], lost, unsure: words that were guessed }. */
export function sayText(text, own = null) {
  const { words, lost } = readText(text), out = [];
  for (const x of words) {
    if (x.bracket !== undefined) { const p = phonesFrom(x.bracket); if (p) out.push({ ...x, w: x.bracket.toLowerCase(), phones: p, how: 'own', hold: 0, at: 0 }); else for (const q of readText(x.bracket).words) out.push({ ...q, ...sayWord(q.w, own), from: x.from, to: x.to, punct: '' }); continue; }
    if (x.spell) { const ls = [...x.w].filter((c) => /[a-z]/.test(c)); ls.forEach((c, i) => out.push({ ...x, w: c, phones: LETTERS[c.charCodeAt(0) - 97].split(' ').map((t) => (i < ls.length - 1 ? t.replace('1', '2') : t)), how: 'letters', hold: 0, at: 0, join: i < ls.length - 1, punct: i === ls.length - 1 ? x.punct : '' })); continue; }
    if (x.phones && !own?.[x.w]) { out.push({ ...x, how: 'sound', hold: 0, at: 0 }); continue; }
    if (x.caps && !lookup(x.w) && !LIST[x.w] && x.w.length < 5 && !/[aeiouy][a-z]*/.test(x.w)) { x.spell = true; out.push(...[...x.w].map((c) => ({ ...x, w: c, phones: LETTERS[c.charCodeAt(0) - 97].split(' '), how: 'letters', hold: 0, at: 0 }))); continue; }
    out.push({ ...x, ...sayWord(x.w, own) });
  }
  return { words: out, lost, unsure: [...new Set(out.filter((x) => x.how === 'guess').map((x) => x.w))] };
}
