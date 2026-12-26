// How a sentence is spoken: when each syllable comes and how the voice rises and falls. Times are those of the vowels.
import { lengthsOf } from './lengths.js';

const PAUSE = { ',': 0.2, '/': 0.32, '.': 0.42, '!': 0.42, '?': 0.42 };
const sum = (a) => a.reduce((x, y) => x + y, 0);

/**
 * Syllables → { beats: [{ t, syl, off? }], end, melody: [t, semitones, …] }. rate 1 = calm; lively = how far the voice moves.
 */
export function speak(syl, { rate = 1, lively = 1, seed = 1 } = {}) {
  const beats = [], tune = []; const L = syl.map(lengthsOf); let t = 0.06 + sum(L[0]?.on ?? []) / rate, s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // groups between pauses
  let g0 = 0;
  while (g0 < syl.length) {
    let g1 = g0; while (g1 < syl.length - 1 && !syl[g1].punct) g1++;
    const group = syl.slice(g0, g1 + 1), mark = group.at(-1).punct || '.', ask = mark === '?', wh = ask && /^(who|what|where|when|why|how|which|whose)$/.test(group[0].text ?? ''), n = group.length;
    let focus = -1; group.forEach((x, i) => { if (x.stress >= 1) focus = i; });
    const start = tune.length ? 0.6 : 1.6;
    group.forEach((x, i) => {
      const last = i === n - 1, k = g0 + i, dur = L[k].core / rate;
      beats.push({ t, syl: k, gain: x.stress > 1 ? 1.12 : x.stress === 1 ? 1 : x.stress ? 0.95 : 0.88 });
      const down = start - 2.6 * i / Math.max(4, n - 1);
      const acc = x.stress > 1 ? 4 : x.stress === 1 ? (i === focus ? 2 : 1.2 + 0.9 * rnd()) : x.stress ? 0.6 : -0.2;
      const p = down + acc * lively;
      if (last) {
        if (ask && !wh) tune.push(t - 0.05, p - 1.5, t + dur * 0.35, p - 1, t + dur, p + 5.5 * lively, t + dur + 0.1, p + 6 * lively);
        else if (mark === ',' || mark === '/') tune.push(t, p, t + dur * 0.5, p - 0.8, t + dur, p + 0.9 * lively);
        else tune.push(t - 0.02, p + 0.4, t + dur * 0.45, p - 1.4 * lively, t + dur, p - 4 * lively, t + dur + 0.1, p - 4.6 * lively);
      } else tune.push(t + 0.25 * dur, p);
      const off = sum(L[k].off) / rate, nx = L[k + 1];
      if (last) { beats.at(-1).off = t + dur; t += dur + off + PAUSE[mark] / Math.sqrt(rate) + (nx ? sum(nx.on) / rate : 0); }
      else t += dur + off + sum(nx.on) / rate;
    });
    g0 = g1 + 1;
  }
  return { beats, end: t + 0.2, melody: tune };
}
