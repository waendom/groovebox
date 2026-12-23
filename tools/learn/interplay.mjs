// Who answers whom? Only sessions with all players on one clock count. Every question is asked twice: once
// of the recording, and many times with the listener's bars in another order. A shuffled bar still has the
// same pulse, the same habits and the same density at every place of the bar; what is lost is only that it
// happened at the same time. What stays above the shuffled bars is reaction (or a common plan: a written
// arrangement cannot be told from listening, and the numbers do not say who of two began).
import { phrases, isKit, mean, median } from './estimate.mjs';
import { ORDER } from '../../js/ensemble/profiles.js';

const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
/** Numbers for shuffling that are the same every time. */
export function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Onsets of a role as one line of 16ths, 1 where it plays. Drums are heard by what stands out, not the time keeping. */
const LOUD = 'kspct';
const heard = (s, role) => (!isKit(role) ? () => true : s.events.some((e) => e.role === role && LOUD.includes(e.part)) ? (e) => LOUD.includes(e.part) : () => true);
function onsets(s, role) {
  const line = new Uint8Array(s.bars * 16), ok = heard(s, role);
  for (const e of s.events) if (e.role === role && ok(e)) line[e.bar * 16 + e.pos] = 1;
  return line;
}
function levels(s, role) {
  const v = Array.from({ length: s.bars }, () => []);
  for (const e of s.events) if (e.role === role) v[e.bar].push(e.v);
  return v.map((l) => (l.length ? mean(l) : null));
}
/** Signals of a player: a phrase of at least two notes is over and a real pause follows. */
function signals(s, role) {
  const ok = heard(s, role), l = phrases({ ...s, events: s.events.filter((e) => e.role !== role || ok(e)) }, role, 3), out = [];
  l.forEach((p, i) => { const end = p.at(-1).at, back = l[i + 1]?.[0].at ?? Infinity; if (p.length >= 2 && back - end >= 5) out.push({ end, back, on: p.map((x) => x.at - p[0].at), at: p[0].at }); });
  return out;
}
const shuffled = (n, rnd, block) => { const l = Array.from({ length: Math.ceil(n / block) }, (_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l.flatMap((b) => Array.from({ length: block }, (_, i) => b * block + i)).filter((x) => x < n); };
const reorder = (line, order) => { const out = new Uint8Array(line.length); order.forEach((from, to) => out.set(line.subarray(from * 16, from * 16 + 16), to * 16)); return out; };

const WINDOW = 8; // an answer begins within eight 16ths

/** One pass over a pair: sums for all questions. a: lines of the one heard, b: lines of the listener. */
function count(list) {
  const c = { sig: 0, ans: 0, exp: 0, delay: [], like: [], withOn: 0, withAll: 0, soloOn: 0, soloAll: 0, busyOn: 0, busyAll: 0, freeOn: 0, freeAll: 0, xs: [], ys: [] };
  for (const { a, b, sig, la, lb, order } of list) {
    const n = b.length, dens = (line, from, to) => { let k = 0; for (let i = Math.max(0, from); i < Math.min(n, to); i++) k += line[i]; return k; };
    // how often the listener begins something at each place of the bar, when nobody has just called: by
    // place and by how dense it was playing before
    const calls = new Uint8Array(n);
    for (const x of sig) for (let i = x.end + 1; i <= Math.min(n - 1, x.end + WINDOW); i++) calls[i] = 1;
    const base = new Map(), key = (i) => (i & 15) * 4 + Math.min(3, Math.ceil(dens(b, i - 8, i) / 2));
    for (let i = 8; i + 4 < n; i++) if (!calls[i]) { const k = key(i), e = base.get(k) ?? [0, 0]; e[0] += b[i]; e[1]++; base.set(k, e); }
    let all = 0; for (let i = 0; i < n; i++) all += b[i];
    for (const x of sig) {
      const to = Math.min(x.end + WINDOW, x.back - 1, n - 1);
      if (to - x.end < 3) continue;
      let first = null, none = 1;
      for (let i = x.end + 1; i <= to; i++) {
        const e = base.get(key(i)) ?? [0, 0];
        none *= 1 - (e[0] + 4 * all / n) / (e[1] + 4);
        if (b[i] && first === null) first = i;
      }
      c.sig++; c.exp += 1 - none;
      if (first !== null) {
        c.ans++; c.delay.push(first - x.end);
        // does it take up the rhythm? the last idea of the call, laid over the answer from its first note on,
        // against how much is played there anyway
        const tail = x.on.slice(-4), lag = first;
        let hit = 0; for (const o of tail) if (b[lag + o - tail[0]]) hit++;
        c.like.push(hit / tail.length / Math.max(.25, dens(b, lag, lag + tail.at(-1) - tail[0] + 1) / tail.length));
      }
    }
    for (let i = 0; i < n; i++) {
      if (a[i]) { c.withAll++; c.withOn += b[i]; } else { c.soloAll++; c.soloOn += b[i]; }
      if (i & 3) continue;
      // a beat where the other one plays much, against one where it is quiet
      const d = dens(a, i, i + 4) + dens(a, i - 4, i) * .5, on = dens(b, i, i + 4);
      if (d >= 2.5) { c.busyAll++; c.busyOn += on; } else if (d <= .5) { c.freeAll++; c.freeOn += on; }
    }
    order.forEach((from, bar) => { if (la[bar] !== null && lb[from] !== null) { c.xs.push(la[bar]); c.ys.push(lb[from]); } });
  }
  return c;
}
const corr = (x, y) => { const mx = mean(x), my = mean(y); let a = 0, b = 0, c = 0; x.forEach((v, i) => { a += (v - mx) * (y[i] - my); b += (v - mx) ** 2; c += (y[i] - my) ** 2; }); return b && c ? a / Math.sqrt(b * c) : 0; };
const QUESTIONS = {
  // more answers after a call than at the same places, equally dense, without one
  ANSWER: (c) => (c.sig ? (c.ans - c.exp) / c.sig : 0),
  'TAKES THE RHYTHM': (c) => mean(c.like),
  'PLAY WITH': (c) => (c.withAll && c.soloAll ? c.withOn / c.withAll - c.soloOn / c.soloAll : 0),
  'MAKE ROOM': (c) => (c.busyAll && c.freeAll ? (c.freeOn / c.freeAll - c.busyOn / c.busyAll) / 4 : 0),
  'FOLLOW LOUDNESS': (c) => corr(c.xs, c.ys),
};
const ENOUGH = { ANSWER: (c) => c.sig >= 8, 'TAKES THE RHYTHM': (c) => c.like.length >= 6, 'PLAY WITH': (c) => c.withAll >= 40, 'MAKE ROOM': (c) => c.busyAll >= 10 && c.freeAll >= 10, 'FOLLOW LOUDNESS': (c) => c.xs.length >= 16 };

/**
 * Does role b react to role a? Returns null without synchronous material, else per question: seen (the
 * value), shuffled (its mean over shuffled bars), effect (the difference), p (how often shuffled bars reach
 * it), n; and delay, the usual number of 16ths from the end of a call to the answer.
 */
export function relation(sessions, a, b, { rounds = 200, seed = 1, block = 1 } = {}) {
  const list = sessions.filter((s) => s.sync && s.bars >= 6 && s.roles.includes(a) && s.roles.includes(b));
  if (!list.length) return null;
  const rnd = dice(seed), all = list.map((s) => ({ a: onsets(s, a), b: onsets(s, b), sig: signals(s, a), la: levels(s, a), lb: levels(s, b), order: Array.from({ length: s.bars }, (_, i) => i) }));
  const real = count(all), out = {}, chance = Object.fromEntries(Object.keys(QUESTIONS).map((q) => [q, []]));
  for (let r = 0; r < rounds; r++) {
    const c = count(all.map((x) => { const order = shuffled(x.order.length, rnd, block); return { ...x, b: reorder(x.b, order), order }; }));
    for (const q of Object.keys(QUESTIONS)) chance[q].push(QUESTIONS[q](c));
  }
  for (const [q, f] of Object.entries(QUESTIONS)) {
    if (!ENOUGH[q](real)) continue;
    const seen = f(real), m = mean(chance[q]);
    out[q] = { seen: round(seen, 3), shuffled: round(m, 3), effect: round(seen - m, 3), p: round((1 + chance[q].filter((x) => x >= seen).length) / (rounds + 1), 3), low: round((1 + chance[q].filter((x) => x <= seen).length) / (rounds + 1), 3) };
  }
  return { a, b, sessions: list.length, groups: new Set(list.map((s) => s.group)).size, calls: real.sig, answered: real.ans, delay: real.delay.length ? median(real.delay) : null, out };
}

const HOW = { 'PLAY WITH': 0, 'MAKE ROOM': 1, ANSWER: 2, 'FOLLOW LOUDNESS': 3 };
/** Effects that count (p under `alpha`, big enough) as connections of a band. How strong is our own scale. */
export function toLinks(relations, { alpha = .02, min = { ANSWER: .12, 'PLAY WITH': .08, 'MAKE ROOM': .05, 'FOLLOW LOUDNESS': .25 }, scale = { ANSWER: 190, 'PLAY WITH': 260, 'MAKE ROOM': 420, 'FOLLOW LOUDNESS': 110 } } = {}) {
  const links = [];
  for (const r of relations) {
    if (!r) continue;
    for (const [q, how] of Object.entries(HOW)) {
      const x = r.out[q];
      // two who play together say nothing about who follows whom: here the one who decides later follows
      if (how === 0 && ORDER.indexOf(r.a) > ORDER.indexOf(r.b)) continue;
      if (x && x.p <= alpha && x.effect >= min[q]) links.push({ a: r.a, b: r.b, how, amt: Math.max(20, Math.min(100, Math.round(x.effect * scale[q] / 5) * 5)), win: how === 2 || how === 3 ? 1 : 0, effect: x.effect, p: x.p });
      if (q === 'PLAY WITH' && x && x.low <= alpha && -x.effect >= min[q]) links.push({ a: r.a, b: r.b, how: 4, amt: Math.max(20, Math.min(100, Math.round(-x.effect * scale[q] / 5) * 5)), win: 0, effect: x.effect, p: x.low });
    }
  }
  return links.sort((x, y) => y.amt - x.amt);
}
