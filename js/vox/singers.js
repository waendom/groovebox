// The six voices. Each is one of the trained singers of VocalSet (f1, f8, m1, m5, m6, m11), whose held vowels taught the
// mouth's network how they sound; how they get from sound to sound it knows from the people who sang whole songs.
const AT = [150, 400, 1000, 2000, 3500, 5500, 8000, 12000, 18000];
/** sex 'f' | 'm', note = where the voice is at home, low and high = its range, who = singers and their shares, tune = whose way to a note, hold = whose long tones,
  * db = balance at the frequencies AT and
  * level = loudness, both set by tools/voice/g/calibrate.py; even = how loud its vowels are on average, for core.js; use = its habits (controls.js). */
export const SINGERS = [
  { name: 'SOUL F', sex: 'f', note: 60, low: 50, high: 79, who: [['f1', 1]], tune: 'aid', hold: 'f1', db: [6.0, -6.0, 1.2, 6.0, 6.0, 0.2, 5.5, 2.7, 2.7], level: -5.7, even: -2.11, use: { vibdelay: 0.35 } },
  { name: 'EDGE F', sex: 'f', note: 62, low: 52, high: 81, who: [['f8', 1]], tune: 'aid', hold: 'f8', db: [6.0, -3.6, 2.8, 0.8, 5.2, 6.0, 0.6, -3.1, -3.1], level: -4.4, even: -2.34, use: { vibdelay: 0.3 } },
  { name: 'SOUL M', sex: 'm', note: 50, low: 40, high: 69, who: [['m1', 1]], tune: 'acv', hold: 'm1', db: [-6.0, -4.0, 1.6, 2.2, -2.8, 6.0, -4.2, -0.2, -0.2], level: 11.3, even: -3.83, use: { vibdelay: 0.35 } },
  { name: 'VELVET M', sex: 'm', note: 47, low: 36, high: 65, who: [['m5', 1]], tune: 'acv', hold: 'm5', db: [4.1, -2.0, 4.1, -2.1, 3.3, 1.8, -6.0, 6.0, 6.0], level: 2.6, even: -3.21, use: { vibdelay: 0.45 } },
  { name: 'CLEAR M', sex: 'm', note: 52, low: 40, high: 71, who: [['m6', 1]], tune: 'acv', hold: 'm6', db: [-6.0, -5.3, 5.7, 1.7, 6.0, -6.0, 3.9, 0.6, 0.6], level: -2.0, even: -2.53, use: { vibdelay: 0.35 } },
  { name: 'SMOKE M', sex: 'm', note: 45, low: 34, high: 63, who: [['m11', 1]], tune: 'acv', hold: 'm11', db: [-5.1, -4.0, 6.0, -5.7, 1.4, -2.7, -2.8, 0.4, 0.4], level: 2.5, even: -3.19, use: { vibdelay: 0.5 } },
].map((s) => {
  const M = (f) => 1127 * Math.log(1 + f / 700), tone = Float32Array.from({ length: 80 }, (_, j) => { const f = 700 * (Math.exp(j * M(18000) / 79 / 1127) - 1); let i = 1; while (i < AT.length - 1 && AT[i] < f) i++; const u = Math.min(1, Math.max(0, Math.log(Math.max(f, 1) / AT[i - 1]) / Math.log(AT[i] / AT[i - 1]))); return (s.db[i - 1] + (s.db[i] - s.db[i - 1]) * u) / 8.686; });
  return { ...s, tone, gain: 10 ** (s.level / 20) };
});
