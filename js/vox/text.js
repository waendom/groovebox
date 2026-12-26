// From what somebody types to the words that are spoken: numbers, short forms, slang, sounds, stretched letters.
// Nothing here knows how a word is pronounced (g2p.js does), except for sounds that are no words at all.

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const BIG = ['', 'thousand', 'million', 'billion', 'trillion'];

export function numberWords(n) {
  n = String(n).replace(/^0+(?=\d)/, '');
  if (n.length > 15) return [...n].map((d) => ONES[+d]);
  const under = (v) => v < 20 ? (v ? [ONES[v]] : []) : v < 100 ? [TENS[v / 10 | 0], ...(v % 10 ? [ONES[v % 10]] : [])]
    : [ONES[v / 100 | 0], 'hundred', ...(v % 100 ? ['and', ...under(v % 100)] : [])];
  if (/^0*$/.test(n)) return ['zero'];
  const out = [];
  for (let g = Math.ceil(n.length / 3) - 1; g >= 0; g--) {
    const v = +n.slice(Math.max(0, n.length - 3 * (g + 1)), n.length - 3 * g);
    if (v) out.push(...(g === 0 && out.length && v < 100 ? ['and'] : []), ...under(v), ...(g ? [BIG[g]] : []));
  }
  return out;
}
const pair = (v) => v < 10 ? ['oh', ONES[v]] : numberWords(v);
/** 1999, 2024, 808 the way people say them. */
function yearOrName(n) {
  const v = +n;
  if (/^[1-9]0[1-9]$/.test(n)) return [ONES[+n[0]], 'oh', ONES[+n[2]]];         // 808, 303, 909
  if (/^\d{4}$/.test(n) && ((v >= 1100 && v < 2000) || (v > 2009 && v < 2100))) return v % 100 ? [...numberWords(v / 100 | 0), ...pair(v % 100)] : [...numberWords(v / 100 | 0), 'hundred'];
  return numberWords(n);
}
const ORD = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const ordinal = (n) => { const w = numberWords(n), l = w.pop(); return [...w, ORD[l] ?? (l.endsWith('y') ? l.slice(0, -1) + 'ieth' : l + 'th')]; };
const decade = (n) => { const w = n.length === 4 ? yearOrName(n) : numberWords(n), l = w.pop(); return [...w, l.endsWith('y') ? l.slice(0, -1) + 'ies' : l === 'hundred' ? 'hundreds' : l + 's']; };

const SHORT = {
  mr: 'mister', mrs: 'missus', ms: 'miz', dr: 'doctor', prof: 'professor', st: 'saint', jr: 'junior', sr: 'senior', vs: 'versus', etc: 'et cetera', feat: 'featuring', ft: 'featuring',
  approx: 'approximately', pt: 'part', vol: 'volume', nr: 'number', wiz: 'wizard',
  u: 'you', ur: 'your', r: 'are', b4: 'before', gr8: 'great', m8: 'mate', l8r: 'later', l8: 'late', '2nite': 'tonight', '2day': 'today', '4ever': 'forever', '4u': 'for you', '2u': 'to you', thx: 'thanks', pls: 'please', plz: 'please',
  luv: 'love', tho: 'though', thru: 'through', nite: 'night', nites: 'nights', tonite: 'tonight', lite: 'light', cuz: "'cause", cos: "'cause", coz: "'cause", til: 'till', "'til": 'till', "o'er": 'over', "e'er": 'ever', "'em": 'em', em: 'em',
  im: "i'm", ive: "i've", dont: "don't", cant: "can't", wont: "won't", aint: "ain't", didnt: "didn't", doesnt: "doesn't", isnt: "isn't", wasnt: "wasn't", arent: "aren't", werent: "weren't", havent: "haven't", hasnt: "hasn't",
  couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", youre: "you're", youll: "you'll", youve: "you've", theyre: "they're", theyll: "they'll", weve: "we've", thats: "that's", whats: "what's", theres: "there's", yall: "y'all",
  omg: '*OMG', lol: '*LOL', wtf: '*WTF', dj: '*DJ', mc: '*MC', tv: '*TV', bpm: '*BPM', dnb: 'drum and bass', rnb: '*R and *B', ok: 'okay', idk: '*IDK', btw: 'by the way', asap: '*ASAP', nyc: '*NYC', uk: '*UK', usa: '*USA', la: 'la',
};
const UNITS = { km: 'kilometers', kg: 'kilos', cm: 'centimeters', mm: 'millimeters', m: 'meters', g: 'grams', hz: 'hertz', khz: 'kilohertz', db: 'decibels', ms: 'milliseconds', mph: 'miles an hour', kmh: 'kilometers an hour', bpm: '*BPM', h: 'hours', hrs: 'hours', min: 'minutes', sec: 'seconds', s: 'seconds', x: 'times', k: 'thousand', am: '*AM', pm: '*PM', '%': 'percent', '°': 'degrees', c: '*C', f: '*F' };
const MONEY = { $: ['dollar', 'cent'], '€': ['euro', 'cent'], '£': ['pound', 'penny'], '¥': ['yen', ''] };
const SIGNS = { '&': 'and', '+': 'plus', '=': 'equals', '@': 'at', '%': 'percent', '#': 'number', '°': 'degrees', '×': 'times', '<3': 'love', '♥': 'love', '❤': 'love', '♡': 'love' };

// Sounds that are no words. [pattern, sounds, which sound carries the length]
const SOUNDS = [
  [/^a+h+$|^a{2,}$/, 'AA1'], [/^o+h$|^o$/, 'OW1', /^oh+$|^o$/], [/^o{2,}h*$/, 'UW1'], [/^u+h+$/, 'AH1'], [/^e+h+$/, 'EH1'], [/^e{2,}k$/, 'IY1 K'], [/^e{3,}h*$|^i{2,}h*$/, 'IY1'], [/^u{2,}h*$/, 'UW1'],
  [/^h+m+$/, 'HH M'], [/^m{2,}h*m*$/, 'M'], [/^m+h+m+$/, 'M HH M'], [/^n{3,}$/, 'N'], [/^u+h+m+$|^u+m+$/, 'AH1 M'], [/^e+r+m+$/, 'ER1 M'],
  [/^s+h{2,}$|^sh+$/, 'SH'], [/^s{3,}$/, 'S'], [/^z{3,}$/, 'Z'], [/^f{3,}$/, 'F'], [/^p+s+t+$/, 'P S T'], [/^p+f+t*$/, 'P F T'], [/^t+s+$|^t+s+s+$/, 'T S'], [/^t+s+k+$/, 'T IH1 S K'], [/^k+s+h+$/, 'K SH'], [/^b+z+t*$/, 'B Z T'],
  [/^b+r{2,}$/, 'B ER1'], [/^g+r{2,}$/, 'G ER1'], [/^r{3,}$/, 'ER1'], [/^v+r{2,}o+m+$/, 'V R UW1 M'], [/^s+k+r{1,}t+$/, 'S K ER1 T'], [/^p+r{2,}$/, 'P ER1'],
  [/^w+o+a+h*$|^w+h+o+a+h*$/, 'W OW1 AH0'], [/^y+e+a+h*$/, 'Y EH1 AH0'], [/^a+y{1,}$|^e+y{1,}$/, 'EY1'], [/^a+y+o+$/, 'EY1 OW1'], [/^h+e+y+$/, 'HH EY1'], [/^h+a+h+$|^h+a+$/, 'HH AA1'], [/^h+u+h+$/, 'HH AH1'], [/^h+o+$/, 'HH OW1'], [/^h+o{2,}$/, 'HH UW1'],
  [/^n+a+h+$/, 'N AA1'], [/^y+u+p+$/, 'Y AH1 P'], [/^y+o+$/, 'Y OW1'], [/^y+a+y+$/, 'Y EY1'], [/^u+g+h+$/, 'AH1 G'], [/^a+r+g+h*$/, 'AA1 R G'], [/^o+w+$/, 'AW1'], [/^o+u+c+h+$/, 'AW1 CH'], [/^w+o+w+$/, 'W AW1'],
  [/^h?a?(ha){2,}h?$/, null], [/^(la){2,}h?$/, null], [/^(na){2,}h?$/, null], [/^(da){2,}h?$/, null],
];
/** Sounds of a word that is only a noise ('mmm', 'ooooh', 'shh'), or null. */
export function soundOf(w) {
  for (const [re, ph, but] of SOUNDS) {
    if (!re.test(w)) continue;
    if (ph === null) { const c = { h: 'HH', l: 'L', n: 'N', d: 'D' }[w.match(/[hlnd]a/)[0][0]], n = w.match(/[hlnd]a/g).length; return { phones: Array.from({ length: n }, (_, i) => [c, i ? 'AA2' : 'AA1']).flat(), hold: 0 }; }
    if (but && !but.test(w)) continue;
    let run = 0; for (const m of w.matchAll(/(.)\1*/g)) run = Math.max(run, m[0].length);
    return { phones: ph.split(' '), hold: Math.max(0, run - 2) };
  }
  return null;
}

// Scat: made of small syllables, read by simple rules and not like English words ('sha-ba-da-doo')
const ON = { sh: 'SH', ch: 'CH', th: 'TH', zh: 'ZH', br: 'B R', dr: 'D R', bl: 'B L', fl: 'F L', gl: 'G L', kl: 'K L', pl: 'P L', sk: 'S K', st: 'S T', sp: 'S P', sl: 'S L', sw: 'S W', tw: 'T W', dw: 'D W', tr: 'T R', kr: 'K R', b: 'B', d: 'D', f: 'F', g: 'G', h: 'HH', j: 'JH', k: 'K', c: 'K', l: 'L', m: 'M', n: 'N', p: 'P', r: 'R', s: 'S', t: 'T', v: 'V', w: 'W', y: 'Y', z: 'Z', '': '' };
const VO = { a: 'AA', ah: 'AA', aa: 'AA', ay: 'EY', ai: 'EY', aw: 'AO', e: 'EY', eh: 'EH', ee: 'IY', ea: 'IY', ey: 'EY', i: 'IY', ie: 'IY', y: 'IY', o: 'OW', oh: 'OW', oe: 'OW', oo: 'UW', ooh: 'UW', ou: 'UW', ow: 'AW', oy: 'OY', oi: 'OY', u: 'UW', uh: 'AH', ue: 'UW' };
const CO = { '': '', b: 'B', p: 'P', t: 'T', d: 'D', k: 'K', m: 'M', n: 'N', ng: 'NG', l: 'L', r: 'R', s: 'S', z: 'Z', f: 'F', v: 'V', g: 'G', w: 'W', sh: 'SH', bs: 'B S', ts: 'T S' };
const SHORT_V = { a: 'AE', e: 'EH', i: 'IH', o: 'AA', u: 'AH' };
export function scatOf(w) {
  const m = w.match(/^([bcdfghjklmnpqrstvwyz]{0,2}?)([aeiou]{1,2}(?:h|w|y)?|y)((?:ng|sh|bs|ts|[bptdkmnlrszfvgw])?)$/);
  if (!m || ON[m[1]] === undefined || CO[m[3]] === undefined) return null;
  const v = m[3] && SHORT_V[m[2]] ? SHORT_V[m[2]] : VO[m[2]];
  return v ? [...ON[m[1]].split(' '), v + '1', ...CO[m[3]].split(' ')].filter(Boolean) : null;
}

const FOLD = { ä: 'e', ö: 'o', ü: 'u', ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', å: 'o', ł: 'w', đ: 'd', ð: 'th', þ: 'th', ı: 'i', ñ: 'ny' };
const GREEK = { α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o',
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const fold = (s) => [...s.normalize('NFC')].map((c) => FOLD[c] ?? GREEK[c] ?? (/[a-z']/.test(c) ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).join('');

/**
 * Splits a text into spoken words. Each: { w, from, to, punct, loud, phones?, hold?, scat?, spell? } where from and to
 * say which letters of the text it comes from, punct is what follows (',', '.', '!', '?', '/' = new line), eol: a line of the verse ends here, phones is set for
 * noises and for sounds written in brackets, spell for letters said one by one. `lost`: signs nobody can say.
 */
export function readText(text) {
  const words = [], lost = [], src = String(text ?? '').replace(/[’‘`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/[–—]/g, '-').replace(/\u2026/g, '\u2026');
  const shouting = !/\p{Ll}/u.test(src);
  const put = (w, from, to, o = {}) => { for (const x of w.split(' ')) if (x) words.push(x[0] === '*' ? { w: x.slice(1).toLowerCase(), from, to, spell: true, punct: '', loud: false } : { w: x, from, to, punct: '', loud: false, ...o }); };
  const mark = (p) => { const l = words.at(-1); if (l && '?!'.includes(p)) l.punct = l.punct === '?' || p === '?' ? '?' : '!'; else if (l && !'?!'.includes(l.punct || ' ')) l.punct = p === '/' || (l.punct !== '/' && (l.punct !== '.' || p === '.')) ? p : l.punct; };
  const re = /\[([^\]]*)\]|(?:https?:\/\/|www\.)\S+|([$€£¥])\s?(\d[\d,]*)(?:\.(\d\d?))?|(\d{1,2}):(\d\d)(?!\d)|(\d+)\/(\d+)|(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(st|nd|rd|th|s|'s)?(?![\p{L}\d])|\d*\p{L}[\p{L}\p{M}\d']*(?:\.\p{L}(?![\p{L}]))*|'\p{L}[\p{L}\p{M}']*|\n+|\u2026|\.{2,}|<3|[^\s]/gu;
  let lastNum = false, m;
  while ((m = re.exec(src))) {
    const s = m[0], from = m.index, to = from + s.length; let num = false;
    if (m[1] !== undefined) { words.push({ w: m[1].toLowerCase(), from, to, punct: '', loud: false, bracket: m[1] }); }
    else if (/^(https?:|www\.)/.test(s)) { for (const x of s.replace(/^https?:\/\//, '').split(/([./-])/)) if (x === '.') put('dot', from, to); else if (/[a-z]/i.test(x)) put(fold(x.toLowerCase()).replace(/[^a-z]/g, '') || 'x', from, to); }
    else if (m[2]) { const v = m[3].replace(/,/g, ''), [big, small] = MONEY[m[2]]; put([...numberWords(v), big + (v === '1' || big === 'yen' ? '' : 's'), ...(m[4] && +m[4] ? ['and', ...numberWords(+m[4].padEnd(2, '0')), small === 'penny' ? 'pence' : 'cents'] : [])].join(' '), from, to); }
    else if (m[5]) put([...numberWords(m[5]), ...(+m[6] ? pair(+m[6]) : ["o'clock"])].join(' '), from, to);
    else if (m[7]) put(s === '24/7' ? 'twenty four seven' : m[7] === '1' && m[8] === '2' ? 'one half' : [...numberWords(m[7]), 'over', ...numberWords(m[8])].join(' '), from, to);
    else if (m[9]) {
      const n = m[9].replace(/,/g, ''); num = true;
      put((m[10] ? [...numberWords(n), 'point', ...[...m[10]].map((d) => ONES[+d])] : /^(st|nd|rd|th)$/.test(m[11] ?? '') ? ordinal(n) : m[11] ? decade(n) : n.length > 1 && n[0] === '0' ? [...n].map((d) => d === '0' ? 'oh' : ONES[+d]) : m[9] === n ? yearOrName(n) : numberWords(n)).join(' '), from, to);
    } else if (/^\n/.test(s)) { mark('/'); if (words.length) words.at(-1).eol = true; }
    else if (/^(\u2026|\.{2,})$/.test(s)) mark(',');
    else if (/[\p{L}]/u.test(s)) {
      const dots = /^(\p{L}\.)+\p{L}$/u.test(s), raw = s.replace(/\./g, ''), low = fold(raw.toLowerCase()).replace(/[^a-z0-9']/g, '');
      const caps = raw.length > 1 && raw === raw.toUpperCase() && /\p{Lu}/u.test(raw) && !shouting;
      if (!/[a-z0-9]/.test(low)) lost.push(s);
      else if (lastNum && UNITS[low]) put(UNITS[low], from, to);
      else if (SHORT[low] && !(low === 'la' || (low === 'r' || low === 'u') && raw !== low)) { put(SHORT[low], from, to, { loud: caps }); if (/^(mr|mrs|ms|dr|prof|st|jr|sr|vs|feat|ft|approx|pt|vol|nr)$/.test(low) && src[to] === '.') re.lastIndex = to + 1; }
      else if (dots || (caps && raw.length <= 5 && !/[aeiouy]/.test(low))) put('*' + low.replace(/[^a-z]/g, ''), from, to);
      else if (/\d/.test(low)) for (const x of low.match(/\d+|[a-z']+/g)) put(/\d/.test(x) ? yearOrName(x).join(' ') : UNITS[x] && /^\d/.test(low) ? UNITS[x] : x.length < 3 && !/[aeiouy]/.test(x) ? '*' + x : x, from, to);
      else { const w = low.replace(/^'+(?!(cause|em|til|tis|twas|round|bout)$)/, '').replace(/'+$/, (q) => /in'$/.test(low) ? q : ''); if (w) words.push({ w, from, to, punct: '', loud: caps, caps }); }
    } else if (/^[.!?]$/.test(s)) mark(s);
    else if (/^[,;:]$/.test(s)) mark(',');
    else if (s === '/' || s === '|') { if (/\s/.test(src[from - 1] ?? ' ')) mark('/'); }
    else if (s === '-') { const joined = /[\p{L}\d]/u.test(src[from - 1] ?? '') && /[\p{L}\d]/u.test(src[to] ?? ''); if (joined && words.length) words.at(-1).join = true; else if (!/[\p{L}]/u.test(src[from - 1] ?? '')) mark(','); }
    else if (/^[()\[\]{}"'*_~^\\<>]$/.test(s)) { if (/[()]/.test(s)) mark(','); }
    else if (SIGNS[s]) put(SIGNS[s], from, to);
    else if (!/[\u200d\ufe0f\u{1f3fb}-\u{1f3ff}]/u.test(s)) lost.push(s);
    lastNum = num;
  }
  // chains of small syllables
  for (let i = 0; i < words.length; i++) {
    let j = i; while (words[j].join && words[j + 1]) j++;
    const run = words.slice(i, j + 1);
    if (run.length > 2 && run.every((x) => x.w.length <= 5 && !x.phones && scatOf(x.w))) for (const x of run) { x.phones = scatOf(x.w); x.scat = true; }
    i = j;
  }
  return { words, lost };
}
