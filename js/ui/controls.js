// What stands on an instrument beside its knobs (knob.js), in the same 2 px pixels: the picture on a knob that chooses
// (a wave, how an FM sound is wired, the lamps of MODELS) and the envelope as a line one can take by its corners.
// Pictures only; what they do stands in screens/front.js and screens/envelope.js.
const P = 2, snap = (v) => Math.round(v / P) * P;
const r = (cls, x, y, w, h) => `<rect class="${cls}" x="${snap(x)}" y="${snap(y)}" width="${w}" height="${h}"/>`;

/** A line through pixels: fn(x) = y in px for every column from 0 to w. dotted(x): leave gaps there. */
function trace(fn, w, cls, dotted = () => false) {
  let out = '', last = null;
  for (let x = 0; x < w; x += P) {
    const y = snap(fn(x)), from = last === null ? y : Math.min(last + (last < y ? P : 0), y), to = last === null ? y : Math.max(last - (last > y ? P : 0), y);
    if (!dotted(x) || (x / P) % 3 === 0) out += r(cls, x, from, P, to - from + P);
    last = y;
  }
  return out;
}

const WAVES = [(t) => Math.sin(2 * Math.PI * t), (t) => 1 - 4 * Math.abs(((t + 0.25) % 1) - 0.5), (t) => 2 * ((t + 0.5) % 1) - 1, (t) => (t % 1 < 0.5 ? 1 : -1)];
/** SIN, TRI, SAW or SQR as on a scope, one and a half turns in w x h px. */
export const waveSvg = (i, w, h) => `<g transform="translate(${snap(w / 2 - 20)} ${snap(h / 2 - 9)})">${trace((x) => 9 - 9 * WAVES[i]((x / 40) * 1.5), 40, 'px')}</g>`;

/** Eight lamps in two rows, one of them lit. */
export function lampsSvg(at, w, h) {
  const x0 = w / 2 - 25, y0 = h / 2 - 11; let out = '';
  for (let i = 0; i < 8; i++) { const x = x0 + (i % 4) * 14, y = y0 + (i >> 2) * 14; out += i === at ? r('px-a', x + 2, y, 4, 8) + r('px-a', x, y + 2, 8, 4) : r('px-d', x + 2, y + 2, 4, 4); }
  return out;
}

/** How the four tones of an FM sound are wired: a block bends the one below it; the dark ones at the foot are heard. */
export function wiringSvg({ mods, car }, w, h) {
  const depth = {}, deep = (o) => (depth[o] ??= car.includes(o) ? 0 : 1 + Math.max(...mods.filter(([m]) => m === o).map(([, t]) => deep(t)))), at = {}, B = 6, pitch = 9;
  const top = Math.max(...[1, 2, 3, 4].map(deep)), foot = snap((h + top * pitch + B) / 2) - B, step = 14;
  for (let d = 0; d <= top; d++) {
    const row = [1, 2, 3, 4].filter((o) => depth[o] === d), want = row.map((o) => { const t = mods.filter(([m]) => m === o).map(([, x]) => at[x].x); return [o, d ? t.reduce((a, b) => a + b, 0) / t.length : null]; });
    want.forEach(([o, x], i) => { const same = want.filter((q) => q[1] === x), k = same.findIndex((q) => q[0] === o); at[o] = { x: snap(x === null ? w / 2 + (i - (want.length - 1) / 2) * step : x + (k - (same.length - 1) / 2) * step), y: foot - snap(d * pitch) }; });
  }
  let out = '';
  for (const [m, t] of mods) { const a = at[m], b = at[t], y = b.y - 2; out += r('px-d', a.x - 1, a.y + B, 2, Math.max(2, y - a.y - B + 2)) + r('px-d', Math.min(a.x, b.x) - 1, y, Math.abs(a.x - b.x) + 2, 2); }
  for (const o of [1, 2, 3, 4]) { const { x, y } = at[o]; out += r(car.includes(o) ? 'px' : 'px-d', x - B / 2, y, B, B) + (car.includes(o) ? '' : r('px-bg', x - 1, y + 2, 2, 2)); }
  return out;
}

/**
 * An envelope as one line. pts: [{ x, y, k, dotted }], x and y 0..1 (y up), from left to right; k: this corner is a value one
 * can move; dotted: the way there lasts as long as the key is held. at: the k under the cursor.
 */
export function contourSvg(pts, w, h, at = null) {
  const X = (p) => 4 + p.x * (w - 10), Y = (p) => 4 + (1 - p.y) * (h - 10), last = pts.at(-1);
  const seg = (x) => { let i = 1; while (i < pts.length - 1 && x > X(pts[i])) i++; return i; };
  const line = (x) => { const i = seg(x), a = pts[i - 1], b = pts[i], t = X(b) > X(a) ? Math.max(0, Math.min(1, (x - X(a)) / (X(b) - X(a)))) : 1; return Y(a) + (Y(b) - Y(a)) * t; };
  let out = ''; const from = snap(X(pts[0])), end = snap(X(last));
  for (let x = end + 6; x < w; x += 6) out += r('px-e', x, h - 6, 2, 2);
  out += `<g transform="translate(${from} 0)">${trace((x) => line(x + from), Math.max(2, end - from + 2), 'px', (x) => !!pts[seg(x + from)].dotted)}</g>`;
  for (const p of pts) if (p.k) { const on = p.k === at, s = on ? 10 : 6, x = X(p) + 1 - s / 2, y = Y(p) + 1 - s / 2; out += r(on ? 'px-a' : 'px', x, y, s, s) + (on ? '' : r('px-bg', x + 2, y + 2, 2, 2)); }
  return out;
}
