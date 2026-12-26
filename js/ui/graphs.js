// Pixel graphics (2 px pixels) for module and voice screens. Each returns SVG markup.
import { conv } from '../state/schema.js';
import { CONTROL_KEYS } from '../vox/controls.js';
import { controlsInto } from '../vox/express.js';

const px = (x, y, cls = 'px') => `<rect class="${cls}" x="${x}" y="${y}" width="2" height="2"/>`;
const snap = (v) => Math.round(v / 2) * 2;

/** Plot a function y(x) in [0..1] as a connected pixel line with dithered fill below. */
function plot(w, h, fn, { fill = true, cls = 'px' } = {}) {
  let out = '';
  let prev = null;
  for (let x = 0; x < w; x += 2) {
    const y = snap(4 + (1 - Math.max(0, Math.min(1, fn(x / w)))) * (h - 10));
    const a = prev === null ? y : Math.min(prev, y);
    const b = prev === null ? y : Math.max(prev, y);
    for (let yy = a; yy <= b; yy += 2) out += px(x, yy, cls);
    if (fill) for (let yy = y + 4; yy < h - 4; yy += 4) out += px(x, yy + ((x / 2) % 2) * 2, 'px-d');
    prev = y;
  }
  return out;
}

export function filterGraph(mode, cutoff, reso, w, h) {
  const fc = conv.cutoff(cutoff);
  const q = mode === 2 ? 0.7 + (reso / 255) * 14 : 0.707 * 10 ** (((reso / 255) * 20) / 20);
  const dbTop = 18, dbBottom = -42;
  const fn = (t) => {
    const f = 20 * 10 ** (3 * t);
    const r = f / fc;
    let db;
    if (mode === 3) { const s = (1 - r * r) ** 2 + (r / q) ** 2; db = 20 * Math.log10((r * r) / Math.sqrt(s)); }
    else if (mode === 2) { const s = (1 - r * r) ** 2 + (r / q) ** 2; db = 20 * Math.log10((r / q) / Math.sqrt(s)); }
    else {
      const s1 = (1 - r * r) ** 2 + (r / q) ** 2;
      db = -10 * Math.log10(s1);
      if (mode === 0) db += -10 * Math.log10((1 - r * r) ** 2 + (r / 0.707) ** 2);
    }
    return (db - dbBottom) / (dbTop - dbBottom);
  };
  const y0 = snap(4 + (1 - (0 - dbBottom) / (dbTop - dbBottom)) * (h - 10));
  let axis = '';
  for (let x = 0; x < w; x += 6) axis += px(x, y0, 'px-d');
  const xc = snap((Math.log10(fc / 20) / 3) * w);
  let mark = '';
  for (let y = 0; y < h - 4; y += 6) mark += `<rect class="px-a" x="${xc}" y="${y}" width="2" height="4"/>`;
  return axis + mark + plot(w, h, fn);
}

export function envGraph({ a, d, s, r }, w, h) {
  const A = conv.time(a), D = conv.time(d), R = conv.time(r);
  const hold = Math.max(A + D, 300) * 0.6;
  const total = A + D + hold + R;
  const fn = (t) => {
    const ms = t * total;
    if (ms < A) return ms / A;
    if (ms < A + D) return 1 - (1 - s / 255) * (1 - Math.exp(-3 * (ms - A) / D));
    if (ms < A + D + hold) return s / 255 + (1 - s / 255) * Math.exp(-3);
    return (s / 255) * Math.exp(-3 * (ms - A - D - hold) / R);
  };
  return plot(w, h, fn);
}

export function waveGraph(wave, w, h, cycles = 2) {
  const fn = (t) => {
    const ph = (t * cycles) % 1;
    if (wave === 0) return 0.5 + 0.45 * Math.sin(2 * Math.PI * ph);
    if (wave === 1) return ph < 0.5 ? 0.05 + ph * 1.8 : 0.95 - (ph - 0.5) * 1.8;
    if (wave === 2) return 0.95 - ph * 0.9;
    return ph < 0.5 ? 0.92 : 0.08;
  };
  return plot(w, h, fn, { fill: false });
}

/** Any level over time: fn(ms) in 0..1, drawn from 0 to totalMs; mark: a time to show as a dotted line. */
export function levelGraph(fn, totalMs, w, h, { mark = null } = {}) {
  let out = '';
  if (mark !== null) { const x = snap((mark / totalMs) * w); for (let y = 0; y < h - 4; y += 6) out += `<rect class="px-a" x="${x}" y="${y}" width="2" height="4"/>`; }
  return out + plot(w, h, (t) => fn(t * totalMs));
}

/** Drum preview: amplitude envelope (filled) and pitch drop (accent line). */
export function drumGraph(pad, w, h) {
  const p = pad.p;
  const dec = conv.drumDecay(p.decay);
  const atk = p.attack ? conv.time(p.attack) : 0, hold = p.hold ? conv.time(p.hold) : 0;
  const span = Math.max(150, (atk + hold + dec) * 1.2);
  const semis = (p.pitch / 255) * 48;
  const pt = 1 + p.ptime * 0.8;
  const amp = (t) => { const ms = t * span; return ms < atk ? ms / atk : ms < atk + hold ? 1 : Math.exp(-((ms - atk - hold) / dec) * 4.5); };
  const pitch = (t) => (semis ? 0.15 + 0.8 * (Math.max(0, 1 - (t * span) / pt) ** 2) : 0.15);
  return plot(w, h, amp) + (semis ? plot(w, h, pitch, { fill: false, cls: 'px-a' }) : '');
}

/** Sample overview: peak bars, play region bright, loop start and slice marks. */
/** cuts: own slice points (SLICES FREE), drawn instead of START/LENGTH; sel: the slice to show solid. */
/** GRAIN: the sound (null: what a track plays), the cloud's place and reach in it, one grain as a hill of its length. */
export function grainGraph(peaks, p, { size, long }, w, h) {
  let out = '';
  const at = (p.pos / 255) * w, reach = (p.spray / 255) ** 2 * w / 2, half = Math.max(6, Math.min(w / 2, (size / long) * w / 2));
  for (let i = 0; i < w / 2; i++) {
    const x = i * 2, v = peaks ? peaks[Math.min(peaks.length - 1, Math.floor((x / w) * peaks.length))] : .18 + .16 * Math.sin(i * .9) * Math.sin(i * .23);
    const tall = Math.max(1, Math.round((v * (h - 6)) / 4)) * 2, near = Math.abs(x - at) <= reach + half;
    out += `<rect class="${near ? 'px' : 'px-d'}" x="${x}" y="${snap(h / 2 - tall / 2)}" width="2" height="${tall}"/>`;
  }
  for (let x = -half; x <= half; x += 2) out += px(Math.max(0, Math.min(w - 2, snap(at + x))), snap((h - 4) * (1 - Math.cos((x / half) * Math.PI / 2) ** 2)), 'px-a');
  return out;
}

export function sampleGraph(peaks, p, slices, w, h, cuts = null, sel = -1) {
  let out = '';
  const cols = w / 2;
  const mid = h / 2;
  const s0 = cuts ? 0 : p.start / 255;
  const s1 = cuts ? 1 : s0 + (p.length / 255) * (1 - s0);
  const loop = p.play >= 2 ? s0 + (p.loopst / 255) * (s1 - s0) : null;
  for (let i = 0; i < cols; i++) {
    const t = i / cols;
    const v = peaks[Math.min(peaks.length - 1, Math.floor(t * peaks.length))];
    const half = Math.max(1, Math.round((v * (h - 6)) / 4)) * 2;
    const inside = t >= s0 && t <= s1;
    out += `<rect class="${inside ? 'px' : 'px-d'}" x="${i * 2}" y="${snap(mid - half / 2)}" width="2" height="${half}"/>`;
  }
  const mark = (t, cls, dotted = false) => {
    const x = Math.min(w - 2, snap(t * w));
    for (let y = 0; y < h; y += dotted ? 4 : 2) out += px(x, y, cls);
  };
  if (cuts) { cuts.forEach((x, k) => mark(x, k === sel ? 'px-a' : 'px-d', k !== sel)); return out; }
  if (slices) for (let k = 1; k < slices; k++) mark(s0 + ((s1 - s0) * k) / slices, 'px-d', true);
  mark(s0, 'px-a'); mark(s1, 'px-a');
  if (loop !== null) mark(loop, 'px-a', true);
  return out;
}

/** SINGER, EXPR: how the tone of one long note moves with these knobs: into it, the swing, out of it. The line is the note. */
export function tonePicture(p, w, h) {
  const c = Object.fromEntries(controlsInto(new Array(CONTROL_KEYS.length), p.voice, p.mood, p.second, p.mix / 255, p.much / 255, CONTROL_KEYS.map((k) => p[k] / 255)).map((v, i) => [CONTROL_KEYS[i], v]));
  const long = 2, y0 = h * 0.42, semi = h * 0.17; let out = '', last = null;
  for (let x = 0; x < w; x += 6) out += px(x, snap(y0), 'px-d');
  for (let x = 0; x < w; x += 2) {
    const t = x / w * long, off = long - 0.28, start = 0.05 + 0.9 * c.vibdelay, vib = t > start ? Math.min(1, (t - start) / 0.5) * c.vib * 1.1 * Math.sin(2 * Math.PI * (t - start) * (4 + 3 * c.vibrate)) : 0;
    const st = -c.scoop * 2.4 * Math.exp(-t / 0.09) + vib + c.drift * 0.35 * Math.sin(t * 5.1 + 1) * Math.sin(t * 2.3) - (t > off ? c.fall * 22 * (t - off) : 0), y = snap(Math.max(2, Math.min(h - 4, y0 - st * semi)));
    for (let a = Math.min(last ?? y, y); a <= Math.max(last ?? y, y); a += 2) out += px(x, a, t > off ? 'px-a' : 'px'); last = y;
  }
  return out;
}
/** SINGER, RHYTHM: the syllables of the first line on the steps of the bars, stressed ones tall. */
export function flowPicture(flow, syl, swing, w, h) {
  const steps = Math.max(16, Math.ceil(flow.steps / 16) * 16), bars = Math.min(4, steps / 16), rows = bars > 2 ? 2 : 1, per = steps / rows / (bars > 4 ? 2 : 1), cw = w / Math.min(per, 32), rh = h / rows; let out = '';
  const all = Math.min(per, 32); for (let r = 0; r < rows; r++) for (let k = 0; k < all; k++) out += `<rect class="${k % 4 ? 'px-d' : 'px'}" x="${snap(k * cw)}" y="${snap((r + 1) * rh - 6)}" width="2" height="${k % 16 ? 2 : 4}"/>`;
  flow.at.forEach((k, i) => { const r = Math.floor(k / all); if (r >= rows) return; const s = syl[i], tall = snap((rh - 14) * (s.stress >= 1 ? 1 : s.weak ? 0.35 : 0.55)), odd = Math.abs(k % 2 - 1) < 0.01 ? swing * 0.5 : 0, x = snap((k - r * all + odd) * cw);
    out += `<rect class="${flow.tight.includes(i) ? 'px-r' : s.stress >= 1 ? 'px-a' : 'px'}" x="${x}" y="${snap((r + 1) * rh - 10 - tall)}" width="${Math.max(4, snap(cw * 0.6))}" height="${Math.max(4, tall)}"/>`; });
  return out;
}
