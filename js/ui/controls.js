// The other things a hand moves on an instrument, beside the knobs (knob.js), in the same 2 px pixels: a fader in its
// slot, a slide switch with the picture of a wave over each place, lamps, and the wiring of an FM sound. All are
// pictures only; what they do stands in screens/front.js and screens/envelope.js.
import { CW, LH } from './grid.js';
const P = 2, snap = (v) => Math.round(v / P) * P;
const r = (cls, x, y, w, h) => `<rect class="${cls}" x="${snap(x)}" y="${snap(y)}" width="${w}" height="${h}"/>`;

export const CAP = 10; // px a fader's cap is high: it travels the slot less this
/** A fader in w x h px. The slot is lit from the bottom (bipolar: from the middle) to the cap. */
export function faderSvg(frac, { w = 3 * CW, h = 4 * LH, active = false, bipolar = false } = {}) {
  const f = Math.max(0, Math.min(1, frac)), cx = snap(w / 2), run = h - CAP, y = snap((1 - f) * run), mid = y + CAP / 2, foot = bipolar ? snap(h / 2) : h - 2;
  let out = '';
  for (let i = 0; i <= 4; i++) out += r('px-e', cx - 10, CAP / 2 + (run * i) / 4 - 1, 4, 2);
  out += r('px-d', cx - 1, 2, 2, h - 4) + r('px-a', cx - 1, Math.min(mid, foot), 2, Math.abs(foot - mid));
  const x = cx - 8;
  return out + (active ? r('px', x, y, 16, CAP) + r('px-bg', x + 2, y + 4, 12, 2) : r('px-d', x, y, 16, CAP) + r('px-bg', x + 2, y + 2, 12, CAP - 4) + r('px', x + 2, y + 4, 12, 2));
}

const WAVE = [
  ['.#...', '#.#..', '#.#.#', '..#.#', '...#.'], // sine
  ['..#..', '.#.#.', '.#.#.', '#...#', '#...#'],
  ['...##', '..#.#', '.#..#', '.#..#', '#...#'],
  ['###..', '#.#..', '#.#..', '#.#..', '#.###'],
];
/** One period of SIN, TRI, SAW or SQR, 10 x 10 px, at x, y. */
export const waveIcon = (i, x, y, cls) => WAVE[i].flatMap((line, dy) => [...line].map((c, dx) => (c === '#' ? r(cls, x + dx * 2, y + dy * 2, 2, 2) : ''))).join('');

/** A slide switch with n places over w px, one line high: the groove, and the cap at place at. */
export function slideSvg(at, n, w, active) {
  const pitch = w / n, y = 4; let out = r('px-d', pitch / 2 - 6, y + 4, w - pitch + 12, 2);
  for (let i = 0; i < n; i++) out += r('px-d', pitch * (i + 0.5) - 1, y + 2, 2, 6);
  const x = pitch * (at + 0.5) - 7;
  return out + (active ? r('px', x, y, 14, 10) + r('px-bg', x + 6, y + 2, 2, 6) : r('px-d', x, y, 14, 10) + r('px-bg', x + 2, y + 2, 10, 6) + r('px-a', x + 6, y + 2, 2, 6));
}

/** A lamp, 8 px: lit or a ring. */
export const lampSvg = (on, x = 0, y = 4) => (on ? r('px-a', x + 2, y, 4, 8) + r('px-a', x, y + 2, 8, 4) : r('px-d', x + 2, y, 4, 2) + r('px-d', x + 2, y + 6, 4, 2) + r('px-d', x, y + 2, 2, 4) + r('px-d', x + 6, y + 2, 2, 4));

const DIGIT = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'] };
/** How the four tones of an FM sound are wired: who stands on top bends who is below; the ones at the bottom (dark) are heard. */
export function wiringSvg({ mods, car }, w, h) {
  const depth = {}, deep = (o) => (depth[o] ??= car.includes(o) ? 0 : 1 + Math.max(...mods.filter(([m]) => m === o).map(([, t]) => deep(t)))), at = {}, BH = 12, pitch = 18;
  const top = Math.max(...[1, 2, 3, 4].map(deep)), foot = snap((h + top * pitch + BH) / 2) - BH;
  // from the bottom up: carriers side by side; a modulator over the middle of what it bends, beside the others of its row
  for (let d = 0; d <= top; d++) {
    const row = [1, 2, 3, 4].filter((o) => depth[o] === d), want = row.map((o) => { const t = mods.filter(([m]) => m === o).map(([, x]) => at[x].x); return [o, d ? t.reduce((a, b) => a + b, 0) / t.length : null]; });
    want.forEach(([o, x], i) => { const same = want.filter((q) => q[1] === x), k = same.findIndex((q) => q[0] === o); at[o] = { x: snap(x === null ? (w * (i + 0.5)) / want.length : x + (k - (same.length - 1) / 2) * 18), y: foot - d * pitch }; });
  }
  let out = '';
  for (const [m, t] of mods) { const a = at[m], b = at[t], y = b.y - 4; out += r('px-a', a.x - 1, a.y + BH, 2, Math.max(2, y - a.y - BH + 2)) + r('px-a', Math.min(a.x, b.x) - 1, y, Math.abs(a.x - b.x) + 2, 2) + r('px-a', b.x - 1, y, 2, 4); }
  for (const o of [1, 2, 3, 4]) {
    const { x, y } = at[o], own = car.includes(o); if (own) out += r('px', x - 6, y - 1, 12, BH + 2);
    DIGIT[o].forEach((line, j) => [...line].forEach((c, i) => { if (c === '#') out += `<rect class="${own ? 'px-bg' : 'px'}" x="${x - 3 + i * 2}" y="${y + 1 + j * 2}" width="2" height="2"/>`; }));
  }
  return out;
}
