// The six voices of the SINGER. A speaker's mouth (voice-f.js, voice-m.js) gives the consonants and every movement, a
// singer's vowels (singers-data.js) give the colour of what is held, and the rest is how somebody uses the voice:
// breath, tension, roughness, vibrato. Nothing here depends on the note, so a singer stays the same singer.
import { BANDS, GRID, loudness } from './tract.js';
import { SHAPES } from './singers-data.js';
import { isVowel, PHONES } from './phones.js';
import { open } from './clean.js';

const like = (tension, breath, rough, bright, o = {}) => ({ tension, breath, rough, bright, ...o });
/** name, sex, note = where the voice is at home, low/high = where it still sounds like itself,
 * hue = how far the vowels are the singer's own and not the speaker's (more: more colour, harder to understand), use = its habits (core.js CONTROLS),
 * tone = dB at the frequencies of TONE: what the speaker's mouth lacks against studio recordings of the singer the voice comes from
 * (VocalSet f1, f8, m1, m5, m6, m11; tools/voice/tone.py), most of it, so that a dark voice stays dark. */
const CRISP = { f: 0.12, m: 0.18 };
const TONE = [250, 500, 1000, 2000, 3000, 4500, 6500, 9000, 11000];
export const SINGERS = [
  { name: 'SOUL F', of: 0, hue: 0.65, note: 60, low: 50, high: 79, tone: [0, 0, 1.5, 3, 2, 3, 3, 1, 0], use: like(0.42, 0.3, 0.03, 0.5, { vibdelay: 0.35 }) },
  { name: 'EDGE F', of: 1, hue: 0.5, note: 62, low: 52, high: 81, tone: [0, 0, 1, 0, -3, -4, -4, -4, -4], use: like(0.62, 0.16, 0.08, 0.6, { vibdelay: 0.3 }) },
  { name: 'SOUL M', of: 2, hue: 0.8, note: 50, low: 40, high: 69, tone: [-1, 1, 1.5, 1, 1.5, 3, 4, 4.5, 4.5], use: like(0.42, 0.24, 0.05, 0.5, { vibdelay: 0.35 }) },
  { name: 'VELVET M', of: 3, hue: 0.7, note: 47, low: 36, high: 65, tone: [-1, 1, 1.5, 1, 2, 3, 4, 5, 5], use: like(0.3, 0.36, 0, 0.42, { vibdelay: 0.45 }) },
  { name: 'CLEAR M', of: 4, hue: 0.65, note: 52, low: 40, high: 71, tone: [-2, -1.5, 0, -1, -1.5, -1.5, -1.5, -2, -2], use: like(0.5, 0.16, 0, 0.56, { vibdelay: 0.35 }) },
  { name: 'SMOKE M', of: 5, hue: 0.75, note: 45, low: 34, high: 63, tone: [-1, 0, 1, 1.5, 2, 3, 4, 4, 4], use: like(0.36, 0.4, 0.08, 0.42, { vibdelay: 0.5 }) },
].map((s) => ({ ...s, sex: SHAPES[s.of].sex }));

// which of the five sung vowels a sound is nearest to, and the sound of the speaker that vowel is compared with
export const NEAR = { AA: 0, AE: 0, AH: 0, AW: 0, AY: 0, EH: 1, EY: 1, AX: 1, ER: 1, IH: 2, IY: 2, AO: 3, OW: 3, OY: 3, UH: 4, UW: 4 }, REF = ['AA', 'EH', 'IY', 'OW', 'UW'];

/** Colours pieces (pieces.js `tidy`) with a singer: `much` 0 to 1, all of his hue when singing, half of it when speaking.
 * full: how far a sung vowel opens to its own loudness, also where speech would swallow it ('up', 'a'). */
export function colour(mouth, singer, much, full = 0) {
  const { vowels } = SHAPES[SINGERS[singer].of], mean = (s) => { let m = 0; for (let j = 4; j < 28; j++) m += s[j]; return m / 24; };
  const mid = (id) => mouth.mid(id), aim = {}, level = {};
  for (const id of Object.keys(NEAR)) {
    const v = NEAR[id], own = mid(id), ref = mid(REF[v]); if (!own || !ref) continue;
    const a = mean(own), b = mean(ref); level[id] = a; aim[id] = Float32Array.from({ length: BANDS }, (_, j) => vowels[v][j] + 0.85 * ((own[j] - a) - (ref[j] - b)));
    const quiet = loudness(own) - a - loudness(aim[id]); for (let j = 0; j < BANDS; j++) aim[id][j] += quiet; // as loud as the speaker's
    open(aim[id]);
  }
  // what all vowels of the singer have in common colours the rest of the voice a little
  const all = new Float32Array(BANDS); for (const v of [0, 1, 2, 3, 4]) { const r = mid(REF[v]), m = mean(r); for (let j = 0; j < BANDS; j++) all[j] += (vowels[v][j] - (r[j] - m)) / 5; }
  const soft = all.map((_, j) => { let s = 0, n = 0; for (let k = -4; k <= 4; k++) if (j + k >= 0 && j + k < BANDS) { s += all[j + k]; n++; } return Math.max(-1.2, Math.min(1.2, s / n)); });
  // sung high, L, M and N ring louder than the vowels beside them, where speech has them softer
  const rings = (id) => (['nasal', 'liquid', 'glide'].includes(PHONES[id]?.type) ? 0.7 * full : 0);
  const tone = Float64Array.from(GRID, (f) => { const t = SINGERS[singer].tone; let i = 1; while (i < TONE.length - 1 && TONE[i] < f) i++; const u = Math.min(1, Math.max(0, Math.log(Math.max(f, 1) / TONE[i - 1]) / Math.log(TONE[i] / TONE[i - 1]))); return (t[i - 1] + (t[i] - t[i - 1]) * u) / 8.686; });
  const row = new Float32Array(BANDS);
  // A soft nasal side branch. Anticipate closure and keep the murmur as the lips
  // open. Only a small additional notch: the network already models the phone.
  const nasal = {};
  for (const [id, zero] of [['M', 850], ['N', 1650], ['NG', 2450]]) {
    const scale = SINGERS[singer].sex === 'f' ? 1.1 : 1;
    nasal[id] = Float32Array.from(GRID, (f) => {
      const x = f / scale;
      return 0.18 / (1 + ((x - 280) / 130) ** 2) - 0.56 / (1 + ((x - zero) / 240) ** 2);
    });
  }
  return (S, n, who, ids, V) => {
    for (let f = 0; f < n; f++) {
      const id = ids[who[f]], at = f * BANDS;
      // The speech model sometimes devoices a whole vowel at a word boundary.
      // Let the sung nucleus open even then, including the first half of OW/OY.
      if (V[f] < 0.5 && !(full && isVowel(id) && aim[id])) continue;
      let w = 0, aimA = aim[id], aimB = null, mix = 0, soften = rings(id);
      if (isVowel(id) && aimA) {
        let a = f, b = f; while (a > 0 && who[a - 1] === who[f]) a--; while (b < n - 1 && who[b + 1] === who[f]) b++;
        const inA = f - a + (a === 0 ? 9 : 0), inB = b - f + (b === n - 1 ? 9 : 0); w = Math.min(1, inA / 7, inB / 7); soften = (1 - w) * rings(ids[who[f] + (inA < inB ? -1 : 1)]);
        const to = PHONES[id].to; if (to && a === 0 && b < n - 1) { mix = Math.min(1, Math.max(0, (f - a) / (b - a) * 1.5 - 0.35)); aimB = aim[to]; }
      }
      let m = 0; for (let j = 4; j < 28; j++) m += S[at + j]; m /= 24;
      const lift = w > 0 ? full * w * (level[id] - 0.1 - m) - soften : -soften; if (w > 0 && full) V[f] = Math.max(V[f], w); // (its own loudness)
      for (let j = 0; j < BANDS; j++) { const x = S[at + j] + lift, c = w > 0 ? aimA[j] + (aimB ? (aimB[j] - aimA[j]) * mix : 0) + m + lift : 0; S[at + j] = x + much * ((1 - w) * 0.4 * soft[j] + w * (c - x)); }
    }
    for (let f = 0; f < n;) {
      const a = f, unit = who[f], curve = nasal[ids[unit]];
      while (f < n && who[f] === unit) f++;
      if (!curve) continue;
      for (let g = Math.max(0, a - 9); g < Math.min(n, f + 6); g++) {
        const w = Math.min(1, (g - a + 10) / 12, (f + 6 - g) / 9);
        const amount = w * w * (3 - 2 * w) * V[g];
        for (let j = 0; j < BANDS; j++) S[g * BANDS + j] += amount * curve[j];
      }
    }
    // measured through a window as wide as a tone, every resonance looks wider and flatter than it is: hills and valleys get back
    // what they have in the singers' recordings. And the balance of the voice, on what hisses only in part
    for (let f = 0; f < n; f++) {
      const at = f * BANDS, v = Math.min(1, V[f]), k = 0.4 + 0.6 * v, deep = CRISP[SINGERS[singer].sex] * v; for (let j = 0; j < BANDS; j++) row[j] = S[at + j];
      for (let j = 0; j < BANDS; j++) { let s = 0; for (let d = -4; d <= 4; d++) s += row[Math.min(BANDS - 1, Math.max(0, j + d))]; S[at + j] += k * tone[j] + (j > 3 && j < 40 ? deep * (row[j] - s / 9) : 0); }
    }
  };
}
