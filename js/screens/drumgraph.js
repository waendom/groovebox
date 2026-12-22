// The picture on top of DRUM SYNTH: the hit itself (rendered, js/audio/drumview.js) in the back, and in front of
// it what the knob under the cursor does, with handles to pull. Which picture a knob gets:
//   TUNE PITCH P.TIME   the pitch over time: it starts at PITCH above TUNE and falls there within P.TIME
//   WAVE DRIVE          a few cycles of the sound, close up
//   CUTOFF RESO         the filter over the sound's spectrum          ENVMOD FDECAY  the cutoff over time
//   DECAY ACCENT LEVEL  the loudness over time                        CHOKE          the same, and who cuts whom
//   NOISE TONE          the noise over the spectrum                   PAN            the hit left (up) and right (down)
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
const VIEW = { tune: 'pitch', pitch: 'pitch', ptime: 'pitch', wave: 'cycle', drive: 'cycle', cutoff: 'filter', reso: 'filter', envmod: 'sweep', fdecay: 'sweep',
  decay: 'hit', accent: 'hit', level: 'hit', choke: 'hit', noise: 'noise', tone: 'noise', pan: 'pan' };
/** Knobs that do nothing on a model (drums.js playDrum). */
const IDLE = { HAT: ['pitch', 'ptime', 'wave'], CLAP: ['pitch', 'ptime', 'wave', 'noise'], FM: ['noise', 'tone'], NOISE: ['tune', 'ptime', 'wave', 'noise'], SAMPLE: ['pitch', 'ptime', 'wave', 'noise', 'tone'] };
export function idleKnob(pad, k) {
  if (IDLE[DRUM_MODELS[pad.model]]?.includes(k)) return `NOTHING TO DO ON ${DRUM_MODELS[pad.model]}`;
  const open = (pad.p.cutoff ?? 255) >= 250 && !(pad.p.envmod > 2);
  if (k === 'reso' && open) return 'LOWER CUTOFF FIRST';
  if (k === 'fdecay' && !(pad.p.envmod > 2)) return 'RAISE ENVMOD FIRST';
  if (k === 'ptime' && !pad.p.pitch) return 'RAISE PITCH FIRST';
  return null;
}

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
function wave(hit, seconds, full, cls = 'px-e') {
  if (!hit) return '';
  const [l, r] = hit.peaks(seconds, COLS);
  let d = '';
  for (let i = 0; i < COLS; i++) {
    const up = even(soft(l[i] / full) * HALF), down = even(soft(r[i] / full) * HALF);
    if (up + down) d += `M${i * 2} ${MID - up}h2v${up + down}h-2z`;
  }
  return `<path class="${cls}" d="${d}"/>`;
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
const level = (y) => { let d = ''; for (let x = 0; x < W; x += 6) d += `M${x} ${y}h2v2h-2z`; return `<path class="px-d" d="${d}"/>`; };
function handle(h, on) {
  const x = clamp(even(h.px), 0, W - 2) - 4, y = clamp(even(h.py), 0, H - 4) - 4;
  return rect('px-bg', x - 2, y - 2, 14, 14) + rect(on ? 'px-a' : 'px', x, y, 10, 10) + (on ? '' : rect('px-bg', x + 2, y + 2, 6, 6));
}

/**
 * The picture for knob k of a pad: { svg, axis: [[x, text, class]…] for the line below it, handles }.
 * v: the knobs' values to draw (a curve may move them). keep: { id, T, held }, the seconds across: they stay while a
 * finger pulls (held) and as long as the hit fits, so the picture does not jump with every turn.
 */
export function drumPicture({ engine, pad, own: real = pad, kit, k, v, keep = {}, gap = 0, done }) {
  const view = VIEW[k] ?? 'hit', s = shape(pad, v), loud = k === 'accent';
  const seconds = hitSeconds(pad, engine.samples, { atk: s.atk, hold: s.hold, dec: s.dec });
  // normal volume (64) has no accent, 7F has all of it
  const vel = loud ? 1 : 0.788, hit = drumHit(engine, pad, kit, { vel, seconds, gap }, done);
  const most = loud ? 1.8 : 1, full = (hit?.full ?? 1) * most; // the top of the picture: LEVEL (and ACCENT) all the way up
  const handles = [], add = (x, y) => { const h = { x, y, px: x?.at ? x.at(v[x.k]) : x.px, py: y?.at ? y.at(v[y.k]) : y.px }; handles.push(h); return h; };
  let svg = '', axis = [], T = null;
  const time = (all) => {
    const id = `${view}:${pad.name}:${pad.model}`, same = keep.id === id && keep.T;
    T = same && (keep.held || (all * 1.03 <= keep.T && all >= keep.T * 0.2)) ? keep.T : longer(all);
    Object.assign(keep, { id, T });
    return (t) => even((t / T) * (W - 2));
  };
  const under = (left, right) => { axis = [[0, left.slice(0, GRAPH_W - 1 - right.length), 'd'], [GRAPH_W - right.length, right, 'd']]; };

  if (view === 'pitch' || view === 'sweep') {
    const sweep = view === 'sweep', nyq = 20000;
    const rest = sweep ? conv.cutoff(v.cutoff) : s.move.rest;
    const fall = sweep ? conv.drumDecay(v.fdecay) / 1000 : s.move.time;
    const start = sweep ? (b) => Math.min(nyq, rest * 2 ** ((b / 255) * 6)) : s.move.start;
    const x = time(sweep ? fall : Math.max(fall, 0.11)), top = start(sweep ? v.envmod : v.pitch), y0 = yHz(rest);
    svg += wave(hit, T, hit?.peak);
    const at = (t) => (sweep ? rest + (top - rest) * Math.exp((-3 * t) / fall) : t >= fall ? rest : top * (rest / top) ** (t / fall));
    svg += level(y0) + line((px) => yHz(at((px / (W - 2)) * T)), { thick: 4 });
    const flat = !sweep && ['HAT', 'CLAP', 'SAMPLE'].includes(s.model);
    if (!flat) add({ px: 4 }, { k: sweep ? 'envmod' : 'pitch', at: (b) => yHz(start(b)) });
    const time2 = sweep ? 'fdecay' : s.model === 'NOISE' ? 'decay' : 'ptime';
    const secs = sweep ? (b) => conv.drumDecay(b) / 1000 : s.model === 'NOISE' ? (b) => conv.drumDecay(b) / 1000 : s.model === 'FM' ? (b) => Math.max((1 + b * 0.8) / 250, 0.02) : (b) => (1 + b * 0.8) / 1000;
    const restHz = sweep ? conv.cutoff : s.move.end === 'tone' ? toneHz : conv.drumFreq;
    add(flat ? { px: W / 2 } : { k: time2, at: (b) => x(secs(b)) }, { k: sweep ? 'cutoff' : s.move.end, at: (b) => yHz(restHz(b)) });
    const says = s.model === 'SAMPLE' && !sweep ? 'SPEED OF THE SAMPLE' : `${flat || top < rest * 1.01 ? '' : `${hz(top)} ▸ `}${hz(rest)}`;
    under(says, ms(T));
  } else if (view === 'cycle') {
    const f = s.model === 'NOISE' || s.model === 'SAMPLE' ? 200 : s.f, from = s.atk + (IDLE[s.model]?.includes('ptime') ? 0.004 : Math.min(s.pt, s.dec * 0.25)), long = 3 / f;
    svg += level(MID);
    if (hit) svg += `<path class="px" d="${hit.cycles(from, long, COLS).map(([lo, hi], i) => { const a = even(MID - hi * HALF), b = even(MID - lo * HALF); return `M${i * 2} ${a}h2v${Math.max(2, b - a)}h-2z`; }).join('')}"/>`;
    under('CLOSE UP', ms(long).replace(/^0MS$/, '<1MS'));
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
    const x = time(seconds), pan = view === 'pan';
    svg += wave(hit, T, full, pan ? 'px-d' : 'px-e');
    if (pan) {
      const xs = W - 14, y = (b) => even(MID + ((b - 128) / 127) * HALF);
      svg += level(MID) + rect('px-d', xs, MID - HALF, 2, HALF * 2) + rect('px', xs - 6, MID, 14, 2);
      add({ px: xs + 1 }, { k: 'pan', at: y });
      axis = [[0, 'UP: LEFT   DOWN: RIGHT', 'd']];
    } else {
      const lv = (b) => conv.level(b) / conv.level(255) / most;
      const y = (a) => even(MID - soft(a) * HALF), whole = pad.model === DRUM_SAMPLE && v.decay >= 250;
      const body = s.dec, env = (t) => (t < s.atk ? t / s.atk : t < s.atk + s.hold || whole ? 1 : Math.exp((-9.2 * (t - s.atk - s.hold)) / body));
      // (DRIVE comes after the envelope and squashes it: the hit gets fuller)
      const push = v.drive > 3 ? Math.round((v.drive / 255) * 50) * 1.2 : 0, fat = (e) => ((1 + push) * e) / (1 + push * e);
      const draw = (a, opt) => line((px) => y(a * fat(env((px / (W - 2)) * T))), { to: x(seconds) + 2, ...opt });
      const own = lv(v.level);
      svg += level(MID);
      if (loud) svg += draw(own, { dots: true }) + draw(clamp(own * (1 + (v.accent / 255) * 0.8), 0, 1), { thick: 4 });
      else svg += draw(own, { thick: 4 });
      const peak = Math.max(4, x(s.atk + s.hold));
      if (loud) add({ px: peak }, { k: 'accent', at: (b) => y(clamp(own * (1 + (b / 255) * 0.8), 0, 1)) });
      else add({ px: peak }, { k: 'level', at: (b) => y(lv(b)) });
      if (!whole) add({ k: 'decay', at: (b) => x(s.atk + s.hold + (conv.drumDecay(b) / 1000) * (s.dec / (conv.drumDecay(v.decay) / 1000))) }, { px: MID });
      under(k === 'choke' ? chokes(kit, real) : loud ? 'DOTS: A NORMAL NOTE' : '0', ms(T));
    }
  }
  if (!hit) axis = [[0, pad.model === DRUM_SAMPLE && !pad.sample ? 'NO SAMPLE YET' : 'LISTENING...', 'd']];
  svg += handles.map((h) => handle(h, h.x.k === k || h.y.k === k)).join('');
  return { svg, axis, handles };
}
/** CHOKE: the pads that cut each other. */
function chokes(kit, pad) {
  if (!pad.choke) return 'RINGS OUT';
  const list = kit.pads.filter((x) => x.choke === pad.choke && x !== pad).map((x) => x.name);
  return list.length ? `CUT BY ${list.join(', ')}`.slice(0, 22) : `ALONE IN GROUP ${pad.choke}`;
}

/** The handle nearest to a finger at (x, y), both 0 to 1 over the picture; keeps the distance between the two. */
export function grabHandle(pic, k, x, y) {
  const px = x * W, py = y * H, far = (h) => Math.hypot(h.px - px, h.py - py);
  const h = [...pic.handles].sort((a, b) => far(a) - far(b))[0];
  if (!h) return null;
  return { h, dx: h.px - px, dy: h.py - py };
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
