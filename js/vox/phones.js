// The sounds of the language, one format for everything that speaks or sings (see README, "The voice").
//
// id     ARPAbet without stress, as the dictionary writes it; AX, DX and Q are ours: the reduced vowel, the
//        American tapped T, the catch in the throat
// ipa    the same sound for people who read phonetic spelling
// type   vowel, diph(thong), stop, affr(icate), fric(ative), nasal, liquid, glide, asp(irate), rest
// ms     its own share of its length in fluent speech (lengths.js multiplies by where it stands), min and max: the limits
//        within which it keeps its character
// voiced the vocal folds swing; noise = share of hiss (0 to 1); hold = how well a long note can stand on it (0 to 1)
// f      first three resonances of an adult female voice in Hz (male about 0.86 of it), for vowels and what is like them
// up     the vowel a singer drifts to when the note is higher than the first resonance
export const PHONES = {};
const add = (id, ipa, type, ms, min, max, o = {}) => { PHONES[id] = { id, ipa, type, ms, min, max, voiced: true, noise: 0, hold: 0, ...o }; };

add('AA', 'ɑ', 'vowel', 80, 44, Infinity, { hold: 1, f: [900, 1300, 2700] });
add('AE', 'æ', 'vowel', 82, 45, Infinity, { hold: 1, f: [880, 1800, 2850], up: 'AA' });
add('AH', 'ʌ', 'vowel', 62, 34, Infinity, { hold: 1, f: [740, 1450, 2750], up: 'AA' });
add('AX', 'ə', 'vowel', 51, 28, Infinity, { hold: 0.8, f: [560, 1550, 2750], up: 'AH' });
add('AO', 'ɔ', 'vowel', 80, 44, Infinity, { hold: 1, f: [720, 1100, 2650], up: 'AA' });
add('EH', 'ɛ', 'vowel', 65, 36, Infinity, { hold: 1, f: [690, 1950, 2850], up: 'AE' });
add('ER', 'ɝ', 'vowel', 81, 45, Infinity, { hold: 0.9, f: [540, 1500, 1850], up: 'AH' });
add('IH', 'ɪ', 'vowel', 53, 29, Infinity, { hold: 0.9, f: [480, 2150, 2950], up: 'EH' });
add('IY', 'i', 'vowel', 83, 46, Infinity, { hold: 1, f: [360, 2750, 3300], up: 'IH' });
add('UH', 'ʊ', 'vowel', 47, 26, Infinity, { hold: 0.9, f: [500, 1250, 2650], up: 'AO' });
add('UW', 'u', 'vowel', 71, 39, Infinity, { hold: 1, f: [390, 1200, 2650], up: 'UH' });
add('AW', 'aʊ', 'diph', 85, 47, Infinity, { hold: 1, f: [900, 1450, 2700], to: 'UH' });
add('AY', 'aɪ', 'diph', 90, 50, Infinity, { hold: 1, f: [900, 1450, 2700], to: 'IH' });
add('EY', 'eɪ', 'diph', 73, 40, Infinity, { hold: 1, f: [560, 2300, 2950], to: 'IY', up: 'EH' });
add('OW', 'oʊ', 'diph', 75, 41, Infinity, { hold: 1, f: [600, 1250, 2700], to: 'UW', up: 'AO' });
add('OY', 'ɔɪ', 'diph', 98, 54, Infinity, { hold: 1, f: [640, 1050, 2650], to: 'IH' });

add('M', 'm', 'nasal', 46, 25, Infinity, { hold: 0.7 });
add('N', 'n', 'nasal', 63, 32, Infinity, { hold: 0.7 });
add('NG', 'ŋ', 'nasal', 61, 34, Infinity, { hold: 0.7 });
add('L', 'l', 'liquid', 57, 31, 400, { hold: 0.6 });
add('R', 'ɹ', 'liquid', 55, 30, 400, { hold: 0.5 });
add('W', 'w', 'glide', 49, 27, 160, { hold: 0.2 });
add('Y', 'j', 'glide', 54, 30, 160, { hold: 0.2 });

const un = (noise, o) => ({ voiced: false, noise, ...o }), vo = (noise, o) => ({ noise, ...o });
add('HH', 'h', 'asp', 44, 24, 220, un(1));
add('F', 'f', 'fric', 75, 41, 600, un(1, { hold: 0.2 }));
add('TH', 'θ', 'fric', 61, 34, 400, un(1, { hold: 0.2 }));
add('S', 's', 'fric', 71, 39, Infinity, un(1, { hold: 0.3 }));
add('SH', 'ʃ', 'fric', 81, 45, Infinity, un(1, { hold: 0.3 }));
add('V', 'v', 'fric', 64, 32, 500, vo(0.35, { hold: 0.3 }));
add('DH', 'ð', 'fric', 46, 24, 300, vo(0.3, { hold: 0.2 }));
add('Z', 'z', 'fric', 73, 40, Infinity, vo(0.6, { hold: 0.4 }));
add('ZH', 'ʒ', 'fric', 78, 42, Infinity, vo(0.6, { hold: 0.4 }));
// shut = how long the mouth stays closed, open = burst and breath until the next sound starts
add('P', 'p', 'stop', 98, 54, 260, un(1, { shut: 38, open: 42 }));
add('T', 't', 'stop', 75, 41, 260, un(1, { shut: 26, open: 40 }));
add('K', 'k', 'stop', 96, 53, 260, un(1, { shut: 30, open: 54 }));
add('B', 'b', 'stop', 71, 39, 260, vo(0.2, { shut: 25, open: 25 }));
add('D', 'd', 'stop', 66, 36, 260, vo(0.25, { shut: 22, open: 33 }));
add('G', 'ɡ', 'stop', 73, 40, 260, vo(0.25, { shut: 24, open: 34 }));
add('DX', 'ɾ', 'stop', 30, 16, 70, vo(0.1, { shut: 16, open: 14 }));
add('Q', 'ʔ', 'stop', 50, 20, 120, un(0, { shut: 50, open: 0 }));
add('CH', 'tʃ', 'affr', 133, 73, 320, un(1, { shut: 22, open: 85 }));
add('JH', 'dʒ', 'affr', 116, 58, 320, vo(0.6, { shut: 20, open: 75 }));
add('_', '', 'rest', 0, 0, Infinity, un(0));

export const isVowel = (id) => { const t = PHONES[id]?.type; return t === 'vowel' || t === 'diph'; };
export const isStop = (id) => { const t = PHONES[id]?.type; return t === 'stop' || t === 'affr'; };
export const bare = (token) => token.replace(/[012]$/, '');
export const stressOf = (token) => { const s = token.at(-1); return s === '1' ? 1 : s === '2' ? 2 : 0; };

/** 'HH AH0 L OW1' and the like: true when every part is a sound of the list. */
export function phonesFrom(text) {
  const out = String(text).trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (!out.length) return null;
  for (const t of out) {
    const id = bare(t);
    if (!PHONES[id] || id === '_' || (!isVowel(id) && id !== t)) return null;
  }
  return out.map((t) => (isVowel(t) ? t + (t === 'AX' ? '0' : '1') : t));
}

export const ipaOf = (tokens) => tokens.map((t) => {
  const id = bare(t), s = stressOf(t);
  return (s === 1 ? 'ˈ' : s === 2 ? 'ˌ' : '') + (id === 'AH' && !s ? 'ə' : id === 'ER' && !s ? 'ɚ' : PHONES[id]?.ipa ?? '');
}).join('');
