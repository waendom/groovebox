// Encoder knobs, drawn in 2 px pixels like the rest of the display: a ring of dots over 270°
// lit up to the value, a round body and a pointer. One knob covers 4 x 2 character cells.
const P = 2;
const snap = (v) => Math.round(v / P) * P;
const dot = (x, y, cls) => `<rect class="${cls}" x="${snap(x)}" y="${snap(y)}" width="2" height="2"/>`;

function body(cx, cy, r, cls) {
  let out = '';
  for (let y = -r; y <= r; y += P) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - y * y)) / P) * P;
    if (half <= 0) continue;
    out += `<rect class="${cls}" x="${cx - half}" y="${cy + y}" width="${half * 2}" height="2"/>`;
  }
  return out;
}

/** frac 0..1; bipolar draws the lit arc from the top centre. R: radius of the ring (the body and the pointer go along). */
export function knobSvg(frac, { w = 32, h = 34, active = false, dim = false, bipolar = false, R = 14 } = {}) {
  const cx = w / 2, cy = h / 2 + 1;
  const N = R < 14 ? 11 : 15;
  const f = Math.max(0, Math.min(1, frac));
  let out = '';
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const a = (-135 + t * 270) * (Math.PI / 180);
    const lit = bipolar ? (f >= 0.5 ? t >= 0.5 && t <= f + 1e-6 : t <= 0.5 && t >= f - 1e-6) : t <= f + 1e-6;
    out += dot(cx + R * Math.sin(a) - 1, cy - R * Math.cos(a) - 1, lit ? (dim ? 'px' : 'px-a') : 'px-d');
  }
  const big = R < 14 ? 6 : 9;
  out += body(cx, cy, big, active ? 'px' : 'px-d');
  if (!active) out += body(cx, cy, big - 2, 'px-bg');
  const a = (-135 + f * 270) * (Math.PI / 180);
  for (let r = 0; r <= big - 2; r += 1.5) out += dot(cx + r * Math.sin(a) - 1, cy - r * Math.cos(a) - 1, active ? 'px-bg' : 'px');
  return out;
}

/**
 * One encoder: knob, label and value, with a touch zone that can be dragged.
 * def: { get(), set(v), max, fmt(v), label, active, dim, mark, bipolar, focus() }
 */
export function encoder(g, x, y, w, def) {
  const v = def.get();
  const kx = x + Math.floor((w - 4) / 2);
  g.gfx(kx, y, 4, 2, knobSvg(v / def.max, { active: def.active, dim: def.dim, bipolar: def.bipolar }));
  const label = def.label.slice(0, w - 1);
  const val = String(def.fmt(v)).slice(0, w - 1);
  g.put(x + Math.floor((w - [...label].length) / 2), y + 2, label, def.active ? 'i c' : def.dim ? 'd' : '');
  g.put(x + Math.floor((w - [...val].length) / 2), y + 3, val, def.active ? 'h' : 'd');
  if (def.mark) g.put(x + w - 2, y, def.mark, 'a');
  g.enc(x, y, w, 4, def);
}

/** Compact encoder for strips: 4 cells wide, knob plus a short label below (3 lines). */
export function encoderCompact(g, x, y, def) {
  g.gfx(x, y, 4, 2, knobSvg(def.get() / def.max, { active: def.active, dim: def.dim, bipolar: def.bipolar }));
  g.put(x, y + 2, def.label.slice(0, 4), def.active ? 'i c' : def.dim ? 'd' : '');
  if (def.mark) g.put(x + 3, y, def.mark, 'a');
  g.enc(x, y, 4, 3, def);
}

/** A value in at most four cells: without its unit, then with fewer digits (the info line has it whole). */
function short(text) {
  let s = text.trim().replace('WHOLE', 'ALL');
  if (s.length > 4) s = s.replace(/(MS|HZ|DB|ST)$/, '');
  const m = s.length > 4 && /^([+-]?[\d.]+)(\D*)$/.exec(s);
  if (m) s = `${Math.abs(m[1]) >= 10 ? Math.round(m[1]) : (+m[1]).toFixed(1)}${m[2]}`;
  return s.slice(0, 4);
}
/** Small encoder for dense pages: 7 x 2 cells, the knob with its short name and its value beside it. */
export function encoderSmall(g, x, y, def) {
  g.gfx(x, y, 3, 2, knobSvg(def.get() / def.max, { w: 24, active: def.active, dim: def.dim, bipolar: def.bipolar, R: 10 }));
  g.put(x + 3, y, def.short, def.active ? 'i c' : def.dim ? 'd' : '').put(x + 3, y + 1, short(String(def.fmt(def.get()))), def.active ? 'h' : 'd');
  if (def.mark) g.put(x + 3 + def.short.length, y, def.mark, 'a');
  g.enc(x, y, 7, 2, def);
}
