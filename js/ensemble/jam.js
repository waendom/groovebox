// JAM: eight sliders for the whole band. Each is 0..100; at 50 nothing is different from what the profiles, the knobs
// and the connections of the players say, so a song without them (or with all of them in the middle) plays as it
// always did. Away from the middle every musician reads them for the own role: this file holds what a slider means
// for whom, band.js and the players ask it.
//   p.band.jam   { energy, density, tension, space, complex, human, surprise, cohere, glide (bars), rows: { row: {the eight} } }
// The sliders belong to the song: what they say is in a WAV as well. A BREAK is played by hand and is not.
import { mod12 } from './harmony.js';
import { roll, bell } from './random.js';

export const JAM = [
  { key: 'energy', k: 'e', name: 'ENERGY', about: 'LOUDER, BRIGHTER, BIGGER FILLS', low: 'SOFTER AND DARKER' },
  { key: 'density', k: 'd', name: 'DENSITY', about: 'MORE NOTES, FIRST ON THE HATS', low: 'FEWER NOTES, THE KICK STAYS' },
  { key: 'tension', k: 't', name: 'TENSION', about: 'RICHER, MORE TENSE CHORDS', low: 'SIMPLE CHORDS' },
  { key: 'space', k: 's', name: 'SPACE', about: 'MORE RESTS, SHORTER NOTES', low: 'FEWER RESTS, LONGER NOTES' },
  { key: 'complex', k: 'x', name: 'COMPLEXITY', about: 'OFFBEATS, WIDE LEAPS, GHOST NOTES', low: 'STRAIGHT AND SIMPLE' },
  { key: 'human', k: 'h', name: 'HUMAN', about: 'LOOSER TIMING, BUT TOGETHER', low: 'EXACTLY IN TIME, LIKE A MACHINE' },
  { key: 'surprise', k: 'u', name: 'SURPRISE', about: 'UNEXPECTED IDEAS, PAUSES AND SOLOS', low: 'KEEPS TO THE SAME IDEAS' },
  { key: 'cohere', k: 'o', name: 'COHESION', about: 'PLAYERS REACT MORE TO EACH OTHER', low: 'PLAYERS REACT LESS TO EACH OTHER' },
];
export const GLIDES = [0, 1, 2, 4, 8, 16]; // bars
export const STOPS = [0, 1, 2, 4, -1];     // bars of a BREAK: up to the next bar line, so many bars, until asked again
const MID = 50;

export const defaultJam = () => ({ ...Object.fromEntries(JAM.map((x) => [x.key, MID])), glide: 0, rows: {} });
/** The eight values that count in a song row: its own, else the song's. */
export const jamAt = (band, row) => band?.jam?.rows?.[row] ?? band?.jam ?? null;
export function sanitizeJam(b, clean) {
  if (b.jam === undefined) return;
  if (!b.jam || typeof b.jam !== 'object' || Array.isArray(b.jam)) { delete b.jam; return; }
  const eight = (x) => Object.fromEntries(JAM.map(({ key }) => [key, clean(x?.[key], 0, 100, MID)]));
  const rows = {};
  for (const [r, x] of Object.entries(b.jam.rows ?? {})) if (r >= 0 && r < 64 && x && typeof x === 'object') rows[r] = eight(x);
  b.jam = { ...eight(b.jam), glide: GLIDES.includes(b.jam.glide) ? b.jam.glide : 0, rows };
}

export const STILL = Object.freeze({ e: 0, d: 0, t: 0, s: 0, x: 0, h: 0, u: 0, o: 0, any: false });
/** Stored values as -1..1 around the middle. */
export function levels(v) {
  if (!v) return STILL;
  const out = { any: false };
  for (const { key, k } of JAM) { out[k] = ((v[key] ?? MID) - MID) / MID; if (out[k]) out.any = true; }
  return out.any ? out : STILL;
}
const same = (a, b) => JAM.every(({ k }) => a[k] === b[k]);

/** Where the band is on its way to what the sliders say: asked once per beat, in order. */
export class Glide {
  constructor() { this.reset(); }
  reset() { this.now = null; this.from = this.to = null; this.at = 0; }
  next(target, beat, bars) {
    if (!this.now || !bars) { this.now = this.to = target; return target; }
    if (!same(target, this.to)) { this.from = this.now; this.to = target; this.at = beat - 1; }
    if (same(this.now, this.to)) return this.now = this.to;
    const f = (beat - this.at) / (bars * 4);
    if (f >= 1) return this.now = this.to;
    const out = { any: false };
    for (const { k } of JAM) { out[k] = this.from[k] + (this.to[k] - this.from[k]) * f; if (Math.abs(out[k]) > 1e-9) out.any = true; }
    return this.now = out;
  }
}

/* ---------- what a slider means for whom ---------- */
// how far a role goes along: ENERGY (loudness, activity), REST (how readily it leaves a hole)
const LIFT = { DRUMS: .34, PERC: .42, BASS: .3, KEYS: .36, GUITAR: .38, PAD: .4, STRINGS: .42, ARP: .45, LEAD: .36, WINDS: .38, TEXTURE: .4 };
const REST = { DRUMS: 0, PERC: .5, BASS: .3, KEYS: .5, GUITAR: .5, PAD: .45, STRINGS: .5, ARP: .5, LEAD: .3, WINDS: .5, TEXTURE: .4 };
const PUSH = [-.3, 1.15, .45, 1.05]; // COMPLEXITY: the four 16ths of a beat, the offbeats gain
const pos = (x) => Math.max(0, x), neg = (x) => Math.max(0, -x);
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export const lift = (role, J) => J.e * (LIFT[role] ?? .35);
export const push = (J) => (J.x ? PUSH.map((w) => w * J.x) : null);
/** A connection counts for more or less. */
export const bond = (w, J) => (J.o ? clamp01(w * (1 + J.o) + pos(J.o) * .08) : w);

/** A player's profile as the sliders bend it: a copy, or the profile itself with everything in the middle. */
export function bent(P, J, role) {
  if (!J.s && !J.x && !J.d && !J.e) return P;
  const q = { ...P };
  const rest = (P.rest ?? 0) * (1 - neg(J.s)) + pos(J.s) * (REST[role] ?? .4);
  if (rest || P.rest !== undefined) q.rest = clamp01(rest);
  if (P.len !== undefined && J.s) q.len = Math.max(.12, J.s > 0 ? P.len * (1 - .38 * J.s) : P.len + (Math.max(1, P.len) - P.len) * -J.s * .7);
  if (P.breath !== undefined && J.s) q.breath = Math.max(0, P.breath * (1 + (J.s > 0 ? 1.4 : .8) * J.s));
  if (P.count && (J.d || J.x > 0)) { const more = Math.round(J.d * 1.2); q.count = [Math.max(1, P.count[0] + more), Math.max(2, Math.min(6, P.count[1] + more))]; }
  if (J.x) {
    if (P.appr !== undefined) q.appr = clamp01(P.appr + J.x * .4);
    if (P.line !== undefined) q.line = clamp01(P.line + J.x * .5);
    // wider steps, or none that jump
    if (P.iv) q.iv = P.iv.map((w, i) => Math.max(0, w * (1 + J.x * [-.45, -.1, .5, .7, .9, .6][i])));
    if (P.steps) q.steps = P.steps.map((w, i) => Math.max(0, w * (1 + J.x * Math.min(.9, (i - 1) * .45))));
    if (P.fill && J.x > .3) q.fill = P.fill.map((c) => [...c].map((y, i) => (y === 'x' || (i & 1 && J.x > .6) ? 'x' : '.')).join(''));
  }
  // a line: DENSITY and COMPLEXITY are how many notes an idea has
  if (P.notes) { const more = J.d * 2.4 + J.x * 1; q.notes = P.notes.map((n) => Math.max(2, Math.round(n + more))); if (P.span) q.span = P.span.map((n, i) => Math.max(q.notes[i] , Math.round(n + pos(more)))); }
  return q;
}
/** The plan of a line's four bars: SPACE and DENSITY take phrases out or fill the empty bars. */
export function plans(plan, J, u) {
  const w = J.d * .55 - J.s * .75;
  if (!w) return plan;
  return [...plan].map((op, i) => {
    if (w > 0 && op === '-' && u(i) < w) return i === 3 ? 'C' : i ? 'Q' : 'S';
    if (w < 0 && op !== '-' && i && u(i) < -w * .8) return '-';
    return op;
  }).join('');
}

/** The holes SPACE leaves: agreed ones, where everybody but the one who leads is silent, late in every other bar. */
export function hole(J, { seed, at, step0, turn }) {
  if (J.s <= 0) return false;
  const half = step0 >> 3, odd = at % 2 === 1;
  return roll(seed, 'air', at, half, turn) < J.s * (half ? (odd ? .7 : .3) : .1);
}

/** Time: a small drift the whole band shares, from beat to beat. In 1/96 step. */
export function drift(J, seed, now, k) {
  if (J.h <= 0) return 0;
  const beat = now / 4, f = k / 4, a = bell(seed, 'drift', beat), b = bell(seed, 'drift', beat + 1);
  return (a + (b - a) * f) * 11 * J.h;
}
/** How much of a player's own timing and looseness is left. own: loose hands go together with COHESION. */
export const timing = (J) => ({ lag: 1 - neg(J.h), loose: (J.h < 0 ? 1 + J.h : 1 + 1.7 * J.h) * (1 - .45 * J.o * (J.o > 0 ? 1 : .5)) });

/** SURPRISE for a bar: { hole: the band stops for its last beat, fill: somebody else fills } */
export function turnOf(J, { seed, at, last, turn, players }) {
  if (J.u <= 0) return null;
  const out = {};
  if (last && roll(seed, 'hole', at, turn) < J.u * .45) out.hole = roll(seed, 'holesize', at, turn) < .3 + J.u * .2 ? 8 : 4;
  if (roll(seed, 'who', at, turn) < J.u * .55) {
    const list = players.filter((x) => ['DRUMS', 'PERC', 'BASS', 'KEYS', 'LEAD', 'WINDS'].includes(x.role));
    if (list.length) out.fill = list[Math.floor(roll(seed, 'who2', at, turn) * list.length) % list.length].inst;
  }
  return out;
}

/* ---------- TENSION ---------- */
const RICH = { '5TH': 'SUS4', MAJ: 'MAJ7', MIN: 'MIN7', MAJ7: 'MAJ9', MIN7: 'MIN9', SUS2: 'SUS4', '6TH': 'MAJ9', ADD9: 'MAJ9' };
const PLAIN = { MAJ9: 'MAJ7', MIN9: 'MIN7', ADD9: 'MAJ', '6TH': 'MAJ', SUS4: 'MAJ', SUS2: 'MAJ', DOM7: 'MAJ', MAJ7: 'MAJ', MIN7: 'MIN', M7B5: 'DIM' };
/** A chord with more or less in it: { r, n }. */
export function colour(r, n, t) {
  if (t > .25) { n = RICH[n] ?? n; if (t > .7) n = RICH[n] ?? n; }
  else if (t < -.25) { n = PLAIN[n] ?? n; if (t < -.7) n = PLAIN[n] ?? n; }
  return { r, n };
}
/**
 * The chords of the coming 16ths, list[i] = { r, n } (null: none), pulled forward: before a change comes the dominant
 * of what follows, or the one a tritone away; a chord that stays gets a neighbour at the end of four bars. barOf(i)
 * names the bar in the form, so a bar gets the same chords whenever it is asked.
 */
export function pull(list, t, { seed, barOf, home, turn }) {
  const out = list.map((x) => (x ? colour(x.r, x.n, t) : null));
  if (t <= .12) return out;
  const size = t > .7 ? 8 : 4;
  const here = (i) => list[i] ?? home;
  for (let i = 16; i <= list.length; i += 16) {
    // the change at the end of this bar (or inside the next one: that one belongs to the next bar)
    const a = here(i - 1), b = here(Math.min(list.length - 1, i)), bar = barOf(i - 1);
    if (!a || !b) continue;
    const moves = a.r !== b.r || a.n !== b.n;
    if (!moves && bar % 4 !== 3) continue;
    if (roll(seed, 'pull', bar, turn) >= .25 + t * .75) continue;
    const minor = /^MIN|^DIM|^M7/.test(b.n), far = roll(seed, 'far', bar, turn) < t - .35;
    const x = far ? (moves || !minor ? { r: mod12(b.r + 1), n: 'DOM7' } : { r: mod12(b.r + 1), n: 'MAJ7' }) : { r: mod12(b.r + 7), n: 'DOM7' };
    if (x.r === a.r && x.n === a.n) continue;
    for (let k = i - size; k < i; k++) out[k] = x;
  }
  return out;
}

/** The byte of a sound's low pass as ENERGY opens or closes it, or null where there is none to move. */
export function filterOf(inst) {
  if (!inst || inst.type === 'kit') return null;
  const m = inst.modules?.find((x) => x.type === 'filter');
  if (m) return (m.p.mode ?? 0) === 0 ? m.p.cutoff ?? null : null;
  if (inst.modules) return null;
  if (['sampler', 'vocoder'].includes(inst.type) && inst.p.fmode !== 1) return null;
  if (inst.p.fmode !== undefined && !['sampler', 'vocoder'].includes(inst.type)) return null;
  return inst.p.cutoff ?? null;
}
export const opened = (cut, J) => Math.max(8, Math.min(255, Math.round(cut + (J.e > 0 ? (255 - cut) * .55 : cut * .38) * J.e)));
