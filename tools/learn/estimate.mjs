// What one role does in one context, in numbers: where it plays, how loud, how far from the grid, how long,
// where it rests, which intervals it takes, how much it repeats. Every number is pulled towards the role's
// general value by `keep` bars, so a few bars never make a style.
import { gridText } from '../../js/ensemble/profiles.js';

export const KEEP = [2, 6, 16, 40]; // how many bars of "everybody" are mixed in; the training material chooses
const sum = (l) => l.reduce((a, b) => a + b, 0);
export const mean = (l) => (l.length ? sum(l) / l.length : 0);
export const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const quant = (l, q) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))] : 0; };
/** Spread without the outliers. */
const spread = (l) => (l.length > 2 ? 1.4826 * median(l.map((x) => Math.abs(x - median(l)))) : 0);
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
export const isKit = (role) => role === 'DRUMS' || role === 'PERC';
const PARTS = ['k', 's', 'g', 'p', 'h', 'o', 'r', 'c'];

/** Bars of a role that count: from its first note to its last one, in every session. */
export function barsOf(sessions, role) {
  const out = [];
  for (const s of sessions) {
    const ev = s.events.filter((e) => e.role === role);
    if (!ev.length) continue;
    for (let b = ev[0].bar; b <= ev.at(-1).bar; b++) out.push({ s, bar: b, ev: [] });
    const from = out.length - (ev.at(-1).bar - ev[0].bar + 1);
    for (const e of ev) out[from + e.bar - ev[0].bar].ev.push(e);
  }
  return out;
}

/** How uneven the eighths are, the long one to the short one. null: straight or sixteenth music; undefined: too few to say. */
export function swingOf(sessions, role) {
  const at = [];
  let on2 = 0, on13 = 0;
  for (const s of sessions) for (const e of s.events) {
    if (e.role !== role || e.part === 'g') continue;
    const x = (e.pos % 4) + e.off / 96;
    if (x > 1.7 && x < 3.5) at.push(x);
    if (x > 1.7 && x < 2.2) on2++;
    if ((x > .6 && x < 1.4) || (x > 2.8 && x < 3.4)) on13++;
  }
  // straight sixteenths fill the places around the eighth; swung eighths leave one single cloud there
  if (at.length < 8) return undefined;
  if (spread(at) > .3 || (on2 > at.length * .1 && on13 > on2 * .35)) return null;
  const m = median(at);
  return m > 2.12 ? round(m / (4 - m)) : null;
}
const swungAt = (ratio) => (4 * ratio) / (1 + ratio);

/**
 * Swung eighths moved to the place the tracker's profiles give them (the step after), the rest as it is.
 * each: every session with its own ratio (a band swings less the faster it plays), else all with `ratio`.
 */
export function settle(sessions, role, ratio, each = false) {
  if (!ratio) return sessions;
  return sessions.map((s) => {
    const mid = swungAt((each && (swingOf([s], role) ?? swingOf([s], 'DRUMS'))) || ratio);
    return { ...s, events: s.events.map((e) => {
      if (e.role !== role) return e;
      const x = (e.pos % 4) + e.off / 96;
      return x > 1.6 && x < 3.5 ? { ...e, pos: e.pos - (e.pos % 4) + 3, off: Math.round((x - mid) * 96), swung: true } : e;
    }) };
  });
}
/** The swing of a role; one that plays too few off-beats to tell takes the drummer's. */
export const swingIn = (sessions, role) => { const own = swingOf(sessions, role); return own === undefined && role !== 'DRUMS' ? swingOf(sessions, 'DRUMS') ?? null : own ?? null; };
/** Many contexts at once, each one settled with its own swing. */
const settleAll = (all, role) => [...new Set(all.map((s) => s.context))].flatMap((c) => { const l = all.filter((s) => s.context === c); return settle(l, role, swingIn(l, role), true); });

/** Chance of an onset on each of `size` places: counts per place and how many bars were seen. */
function places(bars, size, test = () => true) {
  const on = Array(size).fill(0), seen = Array(size).fill(0);
  for (const b of bars) {
    const half = size === 32 ? (b.bar % 2) * 16 : 0, hit = new Set();
    for (const e of b.ev) if (test(e)) hit.add(e.pos);
    for (let i = 0; i < 16; i++) { seen[half + i]++; if (hit.has(i)) on[half + i]++; }
  }
  return { on, seen };
}
/** Pulled towards what the role does in general (`base`, 16 or 32 places). */
const pull = ({ on, seen }, base, keep) => on.map((n, i) => (n + keep * base[i % base.length]) / (seen[i] + keep));
const flat = (bars, test) => { const p = places(bars, 16, test); return Array(16).fill((sum(p.on) + .5) / (sum(p.seen) + 1)); };

/** Mean loss of a prediction in bits per place (less is better). */
export function loss(bars, grid, test = () => true) {
  let bits = 0, n = 0;
  for (const b of bars) {
    const hit = new Set(b.ev.filter(test).map((e) => e.pos)), half = grid.length === 32 ? (b.bar % 2) * 16 : 0;
    for (let i = 0; i < 16; i++) { const p = Math.min(.985, Math.max(.012, grid[half + i])); bits -= Math.log2(hit.has(i) ? p : 1 - p); n++; }
  }
  return n ? bits / n : 0;
}
/** The grid of one part: size 16 or 32 and how much is pulled, chosen by leaving training groups out. */
function gridFor(bars, everybody, test) {
  const neutral = (list) => { const base = flat(list, test); return pull(places(list, 16, test), base, 4); };
  const names = [...new Set(bars.map((b) => b.s.group))].sort(), of = new Map(names.map((g, i) => [g, i % 5])), groups = [...new Set(of.values())];
  let pick = { size: 16, keep: 16 }, least = Infinity;
  if (groups.length > 1) {
    for (const size of [16, 32]) for (const keep of KEEP) {
      let l = size === 32 ? .004 : 0; // two bars only when they really say more than one
      for (const g of groups) {
        const train = bars.filter((b) => of.get(b.s.group) !== g), all = everybody.filter((b) => of.get(b.s.group) !== g);
        l += loss(bars.filter((b) => of.get(b.s.group) === g), pull(places(train, size, test), neutral(all.length ? all : train), keep), test) / groups.length;
      }
      if (l < least - 1e-9) { least = l; pick = { size, keep }; }
    }
  }
  return { ...pick, grid: pull(places(bars, pick.size, test), neutral(everybody), pick.keep) };
}

const alikeBars = (a, b) => { const A = new Set(a.ev.map((e) => e.pos + (e.part ?? ''))), B = new Set(b.ev.map((e) => e.pos + (e.part ?? ''))); if (!A.size && !B.size) return 1; let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n); };
/** After how many bars it says the same again, against two bars of the session picked without order. */
export function repeats(bars) {
  const by = new Map();
  for (const b of bars) (by.get(b.s.id) ?? by.set(b.s.id, []).get(b.s.id)).push(b);
  const lag = { 1: [], 2: [], 4: [] }, any = [];
  for (const l of by.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const x = alikeBars(l[i], l[j]); any.push(x); if (lag[j - i]) lag[j - i].push(x); }
  const base = mean(any), out = {};
  let loop = 1, top = -1;
  for (const k of [1, 2, 4]) { out[k] = round(mean(lag[k])); if (lag[k].length >= 3 && mean(lag[k]) > top + .03) { top = mean(lag[k]); loop = k; } }
  return { base: round(base), after: out, loop };
}

/** Phrases of a line: notes with less than `gap` empty 16ths between them. */
export function phrases(session, role, gap = 4) {
  const out = [];
  let now = null;
  for (const e of session.events) {
    if (e.role !== role) continue;
    const at = e.bar * 16 + e.pos, last = now?.at(-1);
    if (last && last.at === at) { if (e.n !== null && e.n > (last.n ?? -1)) last.n = e.n; last.v = Math.max(last.v, e.v); continue; }
    if (!last || at - last.at > gap) out.push(now = []);
    now.push({ at, off: e.off, n: e.n, len: e.len, v: e.v, part: e.part });
  }
  return out;
}
const chordAt = (s, bar, pos) => { let c = null; for (const x of s.chords?.[bar] ?? []) if (x.at <= pos) c = x; return c; };
const mod12 = (n) => ((n % 12) + 12) % 12;
const IV = (d) => (d === 0 ? 0 : d <= 2 ? 1 : d <= 4 ? 2 : d <= 7 ? 3 : d <= 11 ? 4 : 5);

/** Counts turned into weights, the most frequent one 1, pulled towards `base` by `keep` observations. */
const weights = (counts, base, keep) => { const n = sum(counts), b = sum(base), w = counts.map((c, i) => (c + keep * base[i] / b) / (n + keep)), top = Math.max(...w); return w.map((x) => round(x / top)); };

/**
 * Everything about a role in a context. sessions: those of the context; all: every session that has the
 * role (the general role values); like: the built-in profile whose missing values are used.
 * Returns { over, facts, got }: what goes into the profile, the numbers behind it, the names of what was measured.
 */
export function estimate(sessions, all, role, like) {
  const swing = swingIn(sessions, role), ratio = swingIn(sessions, 'DRUMS'), told = swingOf(sessions, role) !== undefined;
  const mine = settle(sessions, role, swing, true), bars = barsOf(mine, role);
  const every = barsOf(settleAll(all, role), role);
  const events = bars.flatMap((b) => b.ev.map((e) => ({ ...e, s: b.s })));
  const over = {}, facts = { bars: bars.length, sessions: new Set(bars.map((b) => b.s.id)).size, groups: new Set(bars.map((b) => b.s.group)).size, events: events.length }, got = [];
  const kit = isKit(role);

  /* where it plays */
  if (kit) {
    const named = PARTS.filter((p) => events.some((e) => e.part === p));
    // how loud a player is depends on the microphone: only the parts against each other are taken over
    const level = (p) => mean(events.filter((e) => e.part === p).map((e) => e.v));
    const known = named.filter((p) => like.vel?.[p]), scale = known.length ? mean(known.map((p) => like.vel[p])) / mean(known.map(level)) : 1;
    over.vel = { ...like.vel };
    for (const p of PARTS) {
      if (!named.includes(p)) { if (like[p]) over[p] = '................'; continue; }
      const g = gridFor(bars, every, (e) => e.part === p);
      over[p] = gridText(g.grid);
      over.vel[p] = round(Math.min(.98, level(p) * scale));
      got.push(p);
    }
    got.push('vel');
  } else {
    const g = gridFor(bars, every, () => true);
    over.grid = gridText(g.grid);
    facts.keep = g.keep;
    got.push('grid');
  }

  /* how far from the grid, place by place; what a place shares with all the others is the player's own lag */
  if (swing) {
    over.sw8 = kit || !ratio || !told ? 1 : round(Math.max(.2, Math.min(1.5, (swing - 1) / Math.max(.05, ratio - 1))));
    if (told) got.push('sw8');
    if (kit) { over.ratio = swing; over.ratioAt = Math.round(median(sessions.map((s) => s.bpm).filter(Boolean)) || 120); got.push('ratio'); }
  } else if (like.sw8) over.sw8 = 0;
  const wide = (list) => { const s = Math.max(6, spread(list)); const m = median(list); return list.filter((x) => Math.abs(x - m) <= 3 * s); };
  const lag = median(events.map((e) => e.off)), mic = [], acc = [], loud = mean(events.map((e) => e.v)) || 1, rest = [];
  const byPart = new Map(PARTS.map((p) => [p, mean(events.filter((e) => e.part === p).map((e) => e.v))]));
  for (let i = 0; i < 16; i++) {
    const here = events.filter((e) => e.pos === i), off = wide(here.map((e) => e.off)), k = 8;
    const m = (sum(off) + k * lag) / (off.length + k);
    mic.push(Math.round(m));
    // against its own part, so that a place with a loud drum is not taken for an accent
    const rel = here.map((e) => e.v / (kit ? byPart.get(e.part) || loud : loud));
    acc.push(round((sum(rel) + k) / (rel.length + k)));
    // looseness inside a session: how a session sits as a whole is not looseness
    for (const id of new Set(here.map((e) => e.s.id))) { const l = here.filter((e) => e.s.id === id).map((e) => e.off); if (l.length > 1) { const c = median(l); rest.push(...l.map((x) => x - c)); } }
  }
  over.mic = mic; over.acc = acc; over.lag = 0; over.sw16 = 0; delete over.down;
  facts.lag = round(lag, 1); facts.spread = round(spread(rest), 1); facts.swing = swing;
  got.push('mic', 'acc');
  // hand-set times have no spread; then the role's usual looseness stays
  if (spread(rest) > .7) { over.human = Math.max(1, Math.min(12, Math.round(spread(rest) * 3))); got.push('human'); }
  if (kit) {
    over.late = {};
    for (const p of ['k', 's', 'h', 'r']) { const l = events.filter((e) => e.part === p).map((e) => e.off - mic[e.pos]); if (l.length >= 8) over.late[p] = Math.round(sum(l) / (l.length + 8)); }
    got.push('late');
  }

  /* what comes back */
  facts.repeats = repeats(bars);
  over.loop = facts.repeats.loop; got.push('loop');

  /* length, rests, intervals */
  if (!kit) {
    const lines = mine.flatMap((s) => phrases(s, role).map((p) => ({ s, p })));
    const share = [];
    for (const { p } of lines) p.forEach((x, i) => { if (p[i + 1]) share.push(Math.min(1.2, x.len / (p[i + 1].at - x.at))); });
    if (share.length >= 8) { over.len = round(median(share)); got.push('len'); }
    const pitched = events.filter((e) => e.n !== null);
    if (pitched.length >= 16) { over.lo = Math.max(24, quant(pitched.map((e) => e.n), .03) - 1); over.hi = Math.max(over.lo + 14, quant(pitched.map((e) => e.n), .97) + 1); got.push('range'); }
    const steps = [];
    for (const { p } of lines) p.forEach((x, i) => { if (i && x.n !== null && p[i - 1].n !== null) steps.push(Math.abs(x.n - p[i - 1].n)); });
    const pauses = [];
    for (const s of mine) { const l = phrases(s, role); l.forEach((p, i) => { if (i) pauses.push(p[0].at - l[i - 1].at(-1).at); }); }
    facts.phrases = lines.length; facts.pause = round(median(pauses), 1);
    if (role === 'BASS') {
      if (steps.length >= 8) { const c = Array(6).fill(0); for (const d of steps) c[IV(d)]++; over.iv = weights(c, like.iv ?? [1, 1, 1, 1, .5, .5], 12); facts.intervals = c; got.push('iv'); }
      // the first note of a chord, and the last one before the next chord
      let first = 0, root = 0, into = 0, near = 0;
      for (const s of mine) {
        const ev = s.events.filter((e) => e.role === role && e.n !== null);
        ev.forEach((e, i) => {
          const c = chordAt(s, e.bar, e.pos), was = i ? chordAt(s, ev[i - 1].bar, ev[i - 1].pos) : null;
          if (!c || (was && was.root === c.root && was.name === c.name)) return;
          first++; if (mod12(e.n) === c.root) root++;
          if (i && was) { into++; const d = Math.min(mod12(ev[i - 1].n - c.root), mod12(c.root - ev[i - 1].n)); if (d === 1 || d === 2 && mod12(ev[i - 1].n) !== was.root) near++; }
        });
      }
      if (first >= 6) { over.root = round((root + 4 * (like.root ?? .8)) / (first + 4)); got.push('root'); facts.root = [root, first]; }
      if (into >= 6) { over.appr = round((near + 4 * (like.appr ?? .3)) / (into + 4)); got.push('appr'); facts.into = [near, into]; }
    }
    if (like.steps) {
      if (steps.length >= 8) { const c = Array(5).fill(0); for (const d of steps) c[d === 0 ? 0 : d <= 2 ? 1 : d <= 4 ? 2 : d <= 6 ? 3 : 4]++; over.steps = weights(c, like.steps, 12); facts.intervals = c; got.push('steps'); }
      if (lines.length >= 6) {
        const n = lines.map(({ p }) => p.length), w = lines.map(({ p }) => p.at(-1).at - p[0].at + 1);
        over.notes = [Math.max(2, quant(n, .25)), Math.max(3, Math.min(12, quant(n, .75)))]; over.span = [Math.max(3, quant(w, .25)), Math.max(5, Math.min(20, quant(w, .75)))];
        over.breath = Math.max(2, Math.min(12, Math.round(median(pauses) - 1))); got.push('notes', 'span', 'breath');
      }
    }
    // beats after the first one that stay empty although the place is a usual one
    if (like.grid && !like.steps) {
      const g = pull(places(bars, 16), flat(bars), 2);
      let empty = 0, all4 = 0, expect = 0;
      for (const b of bars) for (let q = 1; q < 4; q++) { all4++; if (!b.ev.some((e) => e.pos >> 2 === q)) empty++; expect += [0, 1, 2, 3].reduce((x, k) => x * (1 - g[q * 4 + k]), 1); }
      over.rest = round(Math.max(0, Math.min(.5, (empty - expect) / Math.max(1, all4)))); facts.rest = [empty, round(expect, 1), all4]; got.push('rest');
    }
  }
  return { over, facts, got: [...new Set(got)] };
}

/** How well a profile predicts onsets it has never seen, in bits per place: it, the general role, no idea at all. */
export function predict(train, all, test, role, like) {
  const { over } = estimate(train, all, role, like), ratio = swingIn(train, role);
  const bars = barsOf(settle(test, role, ratio), role);
  const every = barsOf(settleAll(all, role), role);
  if (!bars.length || !every.length) return null;
  const digits = (t) => Array.from(t, (c) => (c === '.' ? .012 : .03 + (Number(c) / 9) * .95));
  const parts = isKit(role) ? PARTS.filter((p) => over[p] && every.some((b) => b.ev.some((e) => e.part === p))) : [null];
  let own = 0, general = 0, blind = 0;
  for (const p of parts) {
    const t = p ? (e) => e.part === p : () => true;
    own += loss(bars, digits(p ? over[p] : over.grid), t);
    general += loss(bars, pull(places(every, 16, t), flat(every, t), 4), t);
    blind += loss(bars, flat(every, t), t);
  }
  // timing: how far a played note is from where the profile puts it, and from the grid
  const ev = bars.flatMap((b) => b.ev);
  const errOwn = mean(ev.map((e) => Math.abs(e.off - over.mic[e.pos]))), errGrid = mean(barsOf(test, role).flatMap((b) => b.ev).map((e) => Math.abs(e.off)));
  return { own: round(own / parts.length, 3), general: round(general / parts.length, 3), blind: round(blind / parts.length, 3), time: round(errOwn, 1), grid: round(errGrid, 1), bars: bars.length };
}
