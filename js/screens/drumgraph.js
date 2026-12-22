// The picture on top of DRUM SYNTH: the hit itself (rendered, js/audio/drumview.js) in the back, and in front of
// it what the knob under the cursor does, with handles to pull. Which picture a knob gets:
//   TUNE PITCH     the pitch over time: it starts at PITCH above TUNE and falls there (the handle also moves P.TIME)
//   DECAY LEVEL    the loudness over time
//   CUTOFF         the filter over the sound's spectrum (the handle also moves RESO)
//   DRIVE          a few cycles of the sound, close up
//   NOISE TONE     the noise over the spectrum
// A handle is two axes, each { k: the knob, at(byte) → its place in px }: pulling looks for the byte whose place
// is under the finger, so a handle follows it whatever the curve of the knob.
import { conv, DRUM_MODELS, DRUM_PARAMS, DRUM_SAMPLE, drumAttack, drumHold } from '../state/schema.js';
import { drumHit, hitSeconds } from '../audio/drumview.js';

export const GRAPH_W = 28, GRAPH_H = 7; // cells
const W = GRAPH_W * 8, H = GRAPH_H * 17, COLS = W / 2, MID = 58, HALF = 54;
const even = (v) => Math.round(v / 2) * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const ms = (s) => (s < 1 ? `${Math.round(s * 1000)}MS` : `${s.toFixed(s < 10 ? 1 : 0)}S`);
const hz = (f) => (f < 1000 ? `${Math.round(f)}HZ` : `${(f / 1000).toFixed(1)}K`);

/** Which picture shows a knob. */
const VIEW = { tune: 'pitch', pitch: 'pitch', decay: 'hit', level: 'hit', cutoff: 'filter', drive: 'cycle', noise: 'noise', tone: 'noise' };
export const viewOf = (k) => VIEW[k] ?? null;
/** Knobs that do nothing on a model (drums.js playDrum). */
const IDLE = { HAT: ['pitch'], CLAP: ['pitch', 'noise'], FM: ['noise', 'tone'], NOISE: ['tune', 'noise'], SAMPLE: ['pitch', 'noise', 'tone'] };
export const idleKnob = (pad, k) => (IDLE[DRUM_MODELS[pad.model]]?.includes(k) ? `NOTHING TO DO ON ${DRUM_MODELS[pad.model]}` : null);

/* ---------- places ---------- */
const yHz = (f) => even(4 + (1 - Math.log10(clamp(f, 20, 20000) / 20) / 3) * (H - 12)); // 20 Hz at the bottom, 20 kHz on top
const xHz = (f) => even((Math.log10(clamp(f, 20, 20000) / 20) / 3) * (W - 2));
const soft = (a) => Math.sqrt(clamp(a, 0, 1)); // quiet tails stay visible
const longer = (s) => [0.05, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2, 1.6, 2.4, 3.2].find((t) => t >= s * 1.12) ?? 3.2;
const toneHz = (b) => Math.min(18000, 200 * 2 ** (b / 32));

/** The parts of a hit in seconds and Hz, for these knob values. */
function shape(pad, v) {
  const model = DRUM_MODELS[pad.model], f = conv.drumFreq(v.tune), semis = (v.pitch / 255) * 48, dec = conv.drumDecay(v.decay) / 1000;
  const atk = drumAttack(v), hold = drumHold(v), pt = (1 + v.ptime * 0.8) / 1000;
  // where the pitch starts and how long it falls
  const move = model === 'NOISE' ? { rest: toneHz(v.tone), start: (b) => Math.min(16000, toneHz(v.tone) * 2 ** ((b / 255) * 4)), time: dec, end: 'tone' }
    : model === 'FM' ? { rest: f, start: (b) => f * (1.5 + ((b / 255) * 48) / 6), time: Math.max(pt * 4, 0.02), end: 'tune' }
      : { rest: f, start: (b) => f * 2 ** ((b / 255) * 4), time: pt, end: 'tune' };
  return { model, f, semis, dec: model === 'CLAP' ? dec + 0.033 : model === 'SNARE' && v.noise < 3 ? dec * 0.5 : dec, atk, hold, pt, move };
}

/* ---------- drawing ---------- */
/** The hit in the back: a bar of 2 px per column, left up and right down. */
function wave(hit, seconds, full) {
  if (!hit) return '';
  const [l, r] = hit.peaks(seconds, COLS);
  let d = '';
  for (let i = 0; i < COLS; i++) {
    const up = even(soft(l[i] / full) * HALF), down = even(soft(r[i] / full) * HALF);
    if (up + down) d += `M${i * 2} ${MID - up}h2v${up + down}h-2z`;
  }
  return `<path class="px-e" d="${d}"/>`;
}
/** The spectrum in the back: 66 dB from the loudest partial down. */
function bars(hit) {
  if (!hit) return '';
  const s = hit.spectrum(COLS), top = Math.max(...s);
  let d = '';
  s.forEach((v, i) => { const h = even(clamp((v - top + 66) / 66, 0, 1) * (H - 22)); if (h) d += `M${i * 2} ${H - 4 - h}h2v${h}h-2z`; });
  return `<path class="px-e" d="${d}"/>`;
}
/** A line y(x) in px, 2 px thick, without gaps. */
function line(fn, { from = 0, to = W, cls = 'px', dots = false, thick = 2 } = {}) {
  let d = '', prev = null;
  for (let x = even(from); x < to; x += 2) {
    const y = even(fn(x)), a = prev === null ? y : Math.min(prev, y), b = prev === null ? y : Math.max(prev, y);
    if (!dots || (x / 2) % 4 < 2) d += `M${x} ${a}h2v${b - a + thick}h-2z`;
    prev = y;
  }
  return `<path class="${cls}" d="${d}"/>`;
}
const level = (y, to = W) => { let d = ''; for (let x = 0; x < to; x += 6) d += `M${x} ${y}h2v2h-2z`; return `<path class="px-d" d="${d}"/>`; };
/** A square to pull, always whole inside the picture. */
function handle(h, on) {
  const x = clamp(even(h.px) - 4, 2, W - 12), y = clamp(even(h.py) - 4, 2, H - 12);
  return rect('px-bg', x - 2, y - 2, 14, 14) + rect(on ? 'px-a' : 'px', x, y, 10, 10) + (on ? '' : rect('px-bg', x + 2, y + 2, 6, 6));
}

/**
 * The picture for knob k of a pad: { svg, axis: [[x, text, class]…] for the line below it, handles }.
 * v: the knobs' values to draw (a curve may move them). keep: { id, T, held }, the seconds across: they stay while a
 * finger pulls (held) and as long as the hit fits, so the picture does not jump with every turn.
 */
export function drumPicture({ engine, pad, kit, k, v, keep = {}, gap = 0, done }) {
  const view = VIEW[k] ?? 'hit', s = shape(pad, v);
  const seconds = hitSeconds(pad, engine.samples, { atk: s.atk, hold: s.hold, dec: s.dec });
  // (0.788: a note at the normal volume, 64, below the accent)
  const hit = drumHit(engine, pad, kit, { vel: 0.788, seconds, gap }, done);
  const handles = [], add = (x, y) => { const h = { x, y, px: x?.at ? x.at(v[x.k]) : x.px, py: y?.at ? y.at(v[y.k]) : y.px }; handles.push(h); return h; };
  let svg = '', axis = [], T = null;
  const time = (all) => {
    const id = `${view}:${pad.name}:${pad.model}`, same = keep.id === id && keep.T;
    T = same && (keep.held || (all * 1.03 <= keep.T && all >= keep.T * 0.2)) ? keep.T : longer(all);
    Object.assign(keep, { id, T });
    return (t) => even((t / T) * (W - 2));
  };
  const under = (left, right) => { axis = [[0, left.slice(0, GRAPH_W - 1 - right.length), 'd'], [GRAPH_W - right.length, right, 'd']]; };

  if (view === 'pitch') {
    const { rest, start, time: fall, end } = s.move, x = time(Math.max(fall, 0.11)), top = start(v.pitch);
    svg += wave(hit, T, hit?.peak) + level(yHz(rest));
    svg += line((px) => { const t = (px / (W - 2)) * T; return yHz(t >= fall ? rest : top * (rest / top) ** (t / fall)); }, { thick: 4 });
    const flat = ['HAT', 'CLAP', 'SAMPLE'].includes(s.model), swept = s.model === 'NOISE';
    if (!flat) add({ px: 4 }, { k: 'pitch', at: (b) => yHz(start(b)) });
    const secs = swept ? (b) => conv.drumDecay(b) / 1000 : s.model === 'FM' ? (b) => Math.max((1 + b * 0.8) / 250, 0.02) : (b) => (1 + b * 0.8) / 1000;
    add(flat ? { px: W / 2 } : { k: swept ? 'decay' : 'ptime', at: (b) => x(secs(b)) }, { k: end, at: (b) => yHz((end === 'tone' ? toneHz : conv.drumFreq)(b)) });
    under(s.model === 'SAMPLE' ? 'SPEED OF THE SAMPLE' : flat || top < rest * 1.01 ? hz(rest) : `${hz(top)} ▸ ${hz(rest)} IN ${ms(fall)}`, ms(T));
  } else if (view === 'cycle') {
    // three cycles after the pitch has settled; DRIVE is the slider beside them
    const f = ['NOISE', 'SAMPLE'].includes(s.model) ? 200 : s.f, from = s.atk + (['HAT', 'CLAP'].includes(s.model) ? 0.004 : Math.min(s.pt, s.dec * 0.25)), long = 3 / f;
    const xs = W - 14, n = COLS - 14;
    svg += level(MID, n * 2);
    if (hit) svg += `<path class="px" d="${hit.cycles(from, long, n).map(([lo, hi], i) => { const a = even(MID - hi * HALF), b = even(MID - lo * HALF); return `M${i * 2} ${a}h2v${Math.max(2, b - a)}h-2z`; }).join('')}"/>`;
    svg += rect('px-d', xs, MID - HALF, 2, HALF * 2) + rect('px-d', xs - 6, MID - HALF, 14, 2) + rect('px-d', xs - 6, MID + HALF, 14, 2);
    add({ px: xs + 1 }, { k: 'drive', at: (b) => even(MID + HALF - (b / 255) * HALF * 2) });
    axis = [[0, `3 CYCLES, ${ms(long).replace(/^0MS$/, '<1MS')}`, 'd']];
  } else if (view === 'filter') {
    const q = 10 ** ((0.7 + (v.reso / 255) * 17) / 20), fc = conv.cutoff(v.cutoff), open = v.cutoff >= 250 && v.envmod <= 2;
    const yDb = (db) => clamp(8 + ((20 - db) / 56) * (H - 12), 0, H - 4);
    const resp = (f, c) => { const r = f / c; return -10 * Math.log10((1 - r * r) ** 2 + (r / q) ** 2) - 10 * Math.log10((1 - r * r) ** 2 + (r / 1.07) ** 2); };
    const fOf = (px) => 20 * 1000 ** (px / (W - 2));
    svg += bars(hit) + level(even(yDb(0)));
    const top = Math.min(20000, fc * 2 ** ((v.envmod / 255) * 6));
    if (v.envmod > 2) svg += line((px) => yDb(resp(fOf(px), top)), { cls: 'px-d', dots: true }); // where the sweep starts
    svg += line((px) => (open ? yDb(0) : yDb(resp(fOf(px), fc))), { thick: 4 });
    add({ k: 'cutoff', at: (b) => xHz(conv.cutoff(b)) }, { k: 'reso', at: (b) => yDb((b / 255) * 17 + 1.3) });
    axis = [[0, '20', 'd'], [6, '100', 'd'], [15, '1K', 'd'], [25, '10K', 'd']];
  } else if (view === 'noise') {
    const f = toneHz(v.tone), band = ['TOM', 'PERC', 'NOISE'].includes(s.model), hat = s.model === 'HAT', clap = s.model === 'CLAP';
    const amount = clap || s.model === 'NOISE' ? 255 : v.noise, yAmt = (b) => even(8 + (1 - b / 255) * (H - 20));
    const c = hat ? Math.max(3000, f * 0.6) : f;
    // the part of the noise that gets through: a band around TONE, all above it (HAT), or all below
    const pass = (x) => { const r = 20 * 1000 ** (x / (W - 2)) / c; return band ? 1 / (1 + (1.6 * Math.log2(r)) ** 2) : Math.min(1, hat ? r * r : 1 / (r * r)); };
    const y0 = H - 8;
    svg += bars(hit) + line((x) => y0 - (y0 - yAmt(amount)) * pass(x), { thick: 4 });
    const xTone = { k: 'tone', at: (b) => xHz(hat ? Math.max(3000, toneHz(b) * 0.6) : toneHz(b)) };
    if (!IDLE[s.model]?.includes('tone')) add(xTone, IDLE[s.model]?.includes('noise') ? { px: yAmt(255) } : { k: 'noise', at: yAmt });
    axis = [[0, '20', 'd'], [6, '100', 'd'], [15, '1K', 'd'], [25, '10K', 'd']];
  } else {
    const x = time(seconds), whole = pad.model === DRUM_SAMPLE && v.decay >= 250;
    const y = (a) => even(MID - soft(a) * HALF), lv = (b) => conv.level(b) / conv.level(255); // the top: LEVEL all the way up
    const env = (t) => (t < s.atk ? t / s.atk : t < s.atk + s.hold || whole ? 1 : Math.exp((-9.2 * (t - s.atk - s.hold)) / s.dec));
    // (DRIVE comes after the envelope and squashes it: the hit gets fuller)
    const push = v.drive > 3 ? Math.round((v.drive / 255) * 50) * 1.2 : 0, fat = (e) => ((1 + push) * e) / (1 + push * e);
    svg += wave(hit, T, hit?.full ?? 1) + level(MID);
    svg += line((px) => y(lv(v.level) * fat(env((px / (W - 2)) * T))), { to: x(seconds) + 2, thick: 4 });
    add({ px: Math.max(4, x(s.atk + s.hold)) }, { k: 'level', at: (b) => y(lv(b)) });
    if (!whole) add({ k: 'decay', at: (b) => x(s.atk + s.hold + (conv.drumDecay(b) / 1000) * (s.dec / (conv.drumDecay(v.decay) / 1000))) }, { px: MID });
    under('0', ms(T));
  }
  if (!hit) axis = [[0, pad.model === DRUM_SAMPLE && !pad.sample ? 'NO SAMPLE YET' : 'LISTENING...', 'd']];
  svg += handles.map((h) => handle(h, h.x.k === k || h.y.k === k)).join('');
  return { svg, axis, handles };
}
/** The handle nearest to a finger at (x, y), both 0 to 1 over the picture; keeps the distance between the two. */
export function grabHandle(pic, x, y) {
  const px = x * W, py = y * H, far = (h) => Math.hypot(h.px - px, h.py - py);
  const h = [...pic.handles].sort((a, b) => far(a) - far(b))[0];
  return h ? { h, dx: h.px - px, dy: h.py - py } : null;
}
/** The bytes of a handle's knobs with the finger at (x, y): [[knob, byte]…]; now: their bytes, kept where they fit as well. */
export function pullHandle({ h, dx, dy }, x, y, now) {
  const find = (axis, want) => {
    const max = DRUM_PARAMS.find((d) => d.k === axis.k).max;
    let best = now[axis.k], off = Math.abs(axis.at(best) - want);
    for (let b = 0; b <= max; b++) { const d = Math.abs(axis.at(b) - want); if (d < off) { off = d; best = b; } }
    return [axis.k, best];
  };
  return [...(h.x.k ? [find(h.x, x * W + dx)] : []), ...(h.y.k ? [find(h.y, y * H + dy)] : [])];
}
