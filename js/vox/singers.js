// The six voices. Each is one of the trained singers of VocalSet (f1, f8, m1, m5, m6, m11), whose held vowels taught the
// mouth's network how they sound; how they get from sound to sound it knows from the people who sang whole songs.
const AT = [150, 400, 1000, 2000, 3500, 5500, 8000, 12000, 18000];
/** sex 'f' | 'm', note = where the voice is at home, low and high = its range, who = singers and their shares, tune = whose way to a note, hold = whose long tones,
* db = colour taken off or put on at the frequencies AT, on top of what the network says; level = loudness (tools/voice/g/calibrate.py);
  * even = how loud its vowels are on average, for core.js (tools/voice/g/even.mjs); use = its habits (controls.js). */
export const SINGERS = [
  { name: 'SOUL F', sex: 'f', note: 60, low: 50, high: 79, who: [['f1', 1]], tune: 'aid', hold: 'f1', db: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: -4.3, even: -2.12, use: { vibdelay: 0.35 } },
  { name: 'EDGE F', sex: 'f', note: 62, low: 52, high: 81, who: [['f8', 1]], tune: 'aid', hold: 'f8', db: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: -3.5, even: -2.34, use: { vibdelay: 0.3 } },
  { name: 'SOUL M', sex: 'm', note: 50, low: 40, high: 69, who: [['m1', 1]], tune: 'acv', hold: 'm1', db: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: 9.2, even: -3.85, use: { vibdelay: 0.35 } },
  { name: 'VELVET M', sex: 'm', note: 47, low: 36, high: 65, who: [['m5', 1]], tune: 'acv', hold: 'm5', db: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: 3.4, even: -3.21, use: { vibdelay: 0.45 } },
  { name: 'CLEAR M', sex: 'm', note: 52, low: 40, high: 71, who: [['m6', 1]], tune: 'acv', hold: 'm6', db: [0, 0, 0, 0, 0, 0, 0, 0, 0], level: -3.1, even: -2.54, use: { vibdelay: 0.35 } },
  { name: 'SMOKE M', sex: 'm', note: 45, low: 34, high: 63, who: [['m11', 1]], tune: 'acv', hold: 'm11', db: [0, 0, 0, -2, -4, -2, 0, 0, 0], level: 2.1, even: -3.21, use: { vibdelay: 0.5 } },
].map((s) => {
  const M = (f) => 1127 * Math.log(1 + f / 700), tone = Float32Array.from({ length: 80 }, (_, j) => { const f = 700 * (Math.exp(j * M(18000) / 79 / 1127) - 1); let i = 1; while (i < AT.length - 1 && AT[i] < f) i++; const u = Math.min(1, Math.max(0, Math.log(Math.max(f, 1) / AT[i - 1]) / Math.log(AT[i] / AT[i - 1]))); return (s.db[i - 1] + (s.db[i] - s.db[i - 1]) * u) / 8.686; });
  return { ...s, tone, gain: 10 ** (s.level / 20) };
});
/* Choirs: several of the six at once, one instrument, the same words. up: semitones above the played key (in the mixed choir
   that is the men's note, the women sing one octave higher), late: how far behind the first one, cents, size and pan: no two
   alike. Where a chord is sung each of its notes has the first two. Their VOICE numbers go on behind the six. */
const part = (voice, late, cents, pan, up = 0, size = 0) => ({ voice, late, cents, pan, up, size });
export const CHOIRS = [
  { name: 'CHOIR', note: 52, cast: [part(0, 0, -4, -0.6, 12), part(4, 0.011, 4, -0.25), part(1, 0.019, 5, 0.55, 12), part(3, 0.027, -5, 0.7)] },
  { name: 'CHOIR F', note: 62, cast: [part(0, 0, -5, -0.6), part(1, 0.013, 5, 0.5), part(0, 0.024, 7, 0.2, 0, 0.05), part(1, 0.032, -8, -0.3, 0, -0.05)] },
  { name: 'CHOIR M', note: 50, cast: [part(4, 0, -4, -0.5), part(2, 0.012, 5, 0.45), part(3, 0.021, -6, 0.7), part(5, 0.03, 6, -0.75)] },
];
/** Who sings when VOICE says a choir, or null for one singer. */
export const castOf = (voice) => CHOIRS[voice - SINGERS.length]?.cast ?? null;
/** The note a voice or a choir is at home on. */
export const homeOf = (voice) => (SINGERS[voice] ?? CHOIRS[voice - SINGERS.length] ?? SINGERS[0]).note;
