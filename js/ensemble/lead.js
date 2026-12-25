// Lines: lead and winds. A line thinks in phrases, not in steps: an idea (onsets, steps of the scale,
// accents) is stated, answered, shortened, moved, and comes back; between phrases the player breathes.
// A call from the user or from another player is taken up with its rhythm and contour. Silence is a plan.
// DEEP: the idea everybody has in the ear is the one that is played with; a section that comes back brings its idea
// back; the more often it was said, the further it is developed, and before a big end only its head is left and climbs.
import { grid } from './profiles.js';
import { figure, logit, bits, lerp, clamp01 } from './choose.js';
import { mod12, nearest, snap, walk } from './harmony.js';
import { ideaOf, head, inverted, longer, climbing, contrast } from './motifs.js';
import { plans as planned } from './jam.js';

const CONTOUR = [[1, 1, -1, -1], [1, 1, 1, -1], [-1, -1, -1, 1], [1, -1, 1, -1], [-1, 1, -1, -1]];

/** A new idea of this player: on (steps from its start), deg (steps of the scale from the first note), len, acc. */
function invent(c, letter) {
  const { P } = c, g = grid(P.grid);
  const u = (name, i = 0) => c.once(`idea${letter}${name}`, i);
  const span = Math.round(lerp(P.span[0], P.span[1], u('span')));
  const want = Math.round(lerp(P.notes[0], P.notes[1], clamp01(u('count') * .7 + c.E * .4)));
  // where it starts in the bar: the profile's strong places of the first beat, or a pickup
  let start = 0, top = -1;
  for (let s = 0; s < 6; s++) { const w = g[s] * (.35 + u('start', s)); if (w > top) { top = w; start = s; } }
  const places = [];
  for (let s = start + 1; s < start + span; s++) places.push([g[s % g.length] * (.3 + u('place', s)), s]);
  const on = [start, ...places.sort((a, b) => b[0] - a[0]).slice(0, want - 1).map((x) => x[1])].sort((a, b) => a - b);
  const way = CONTOUR[Math.floor(u('way') * CONTOUR.length)];
  const deg = [0];
  for (let i = 1; i < on.length; i++) {
    let r = u('step', i) * P.steps.reduce((a, b) => a + b, 0), size = 0;
    while (size < P.steps.length - 1 && r >= P.steps[size]) r -= P.steps[size++];
    const dir = way[Math.min(3, Math.floor((i / on.length) * 4))] * (u('turn', i) < .15 ? -1 : 1);
    deg.push(deg.at(-1) + dir * size);
  }
  return { on: on.map((x) => x - start), start, deg, acc: on.map((s, i) => (s % 4 === 0 ? .12 : 0) + (i === on.length - 1 ? -.05 : 0)) };
}

/** Notes of an idea from step `from` on: pitches of the chord there, the strong ones and the last on chord tones. */
function sing(c, idea, from, { shift = 0, near = null, close = false, limit = Infinity, up = 0 } = {}) {
  const { P } = c;
  const { lo, hi } = c.range(P.lo, P.hi);
  const mid = (lo + hi) / 2;
  const first = c.chordFar(from);
  const good = [first.third, first.fifth, first.seventh, first.root].filter((x) => x !== null);
  // it starts on a chord tone close to where the last phrase ended, not at the edge of the range
  const want = (near ?? lerp(mid, c.S.n ?? mid, .5)) + up;
  const anchor = good.map((pc) => nearest(pc, Math.round(want))).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[Math.min(good.length - 1, Math.floor(c.once('anchor', c.rel(from)) * 2))];
  let notes = [];
  idea.on.forEach((o, i) => {
    const at = from + o;
    if (at >= limit) return;
    const ch = c.chordFar(at), last = i === idea.on.length - 1;
    let n = idea.iv ? anchor + idea.iv[i] : walk(anchor, idea.deg[i] + shift, ch.scale);
    n = snap(n, last || at % 4 === 0 ? ch.tones : ch.scale);
    // the contour stays: a step up stays a step up
    const p = notes.at(-1), was = idea.iv ? Math.sign(idea.iv[i] - idea.iv[i - 1]) : Math.sign(idea.deg[i] - idea.deg[i - 1]);
    if (p && was && Math.sign(n - p.n) !== was) n = walk(p.n, was, last || at % 4 === 0 ? ch.tones : ch.scale);
    notes.push({ at, n, acc: idea.acc?.[i] ?? 0 });
  });
  if (!notes.length) return notes;
  while (Math.max(...notes.map((x) => x.n)) > hi) notes = notes.map((x) => ({ ...x, n: x.n - 12 }));
  while (Math.min(...notes.map((x) => x.n)) < lo) notes = notes.map((x) => ({ ...x, n: x.n + 12 }));
  notes = notes.map((x) => ({ ...x, n: x.n > hi ? x.n - 12 : x.n }));
  if (close) { const x = notes.at(-1), ch = c.chordFar(x.at); x.n = snap(x.n, [ch.root, ch.third ?? ch.fifth]); }
  notes.forEach((x, i) => {
    const gap = i + 1 < notes.length ? notes[i + 1].at - x.at : idea.len?.[i] ?? (close ? 5 : 2.2);
    x.len = Math.max(.3, i + 1 < notes.length ? gap * P.len : gap * Math.max(.7, P.len));
    x.last = i + 1 === notes.length;
  });
  return notes;
}

/* ---------- DEEP: a phrase knows where in the piece it is ---------- */
const OPEN = ['S-VC', 'SQ-C', 'S-QC']; // plans for one who otherwise only answers
/**
 * The plan of a section. Who leads states the idea where a kind of section is new, brings it back with another end the
 * second time, and develops it from then on; before a big end it climbs with the head of it. Who does not lead leaves
 * the room, and at most leads over at a bigger end. In this alphabet too: F the head climbs, L the phrase goes on longer,
 * I turned over.
 */
function thought(c) {
  const { P, B } = c, st = B.st, own = P.waits ? OPEN : P.plans.filter((x) => x !== '----' && x[0] !== '-');
  if (B.front === null && P.waits) return P.plans[Math.floor(c.ever('plan') * P.plans.length)];
  if (B.front !== null && !B.mine) return P.waits || st.bound < 2 || c.ever('over') < .5 ? '----' : '---H';
  const list = own.length ? own : OPEN, base = list[Math.floor(c.once('plan', st.letter.charCodeAt(0)) * list.length) % list.length];
  let plan = [...base];
  const put = (i, op) => { plan[i] = op; };
  if (st.nth === 1 || (st.nth === 0 && st.round > 0 && c.ever('fresh') < .5)) {
    // said before: the same way in, another way out
    if (plan[1] === 'R') put(1, 'Q');
    put(3, plan[3] === 'C' ? 'V' : c.ever('way') < .5 ? 'I' : 'L');
  } else if (st.nth > 1) plan = [...(st.t > .62 ? ['SQFC', 'SLFC', 'SFQC'] : ['SL-I', 'D-LC', 'S-IC'])[Math.floor(c.ever('grow') * 3)]];
  if (st.bound === 3 && st.t > .55) { put(2, 'F'); put(3, st.L > 4 || c.ever('top') < .6 ? 'F' : 'C'); }
  // a breath belongs to every four bars, but for the very top
  if (!plan.includes('-') && st.t < .8) put(st.bound === 3 ? 1 : 2, '-');
  // the drummer has the last word: a short phrase before it
  const f = c.cue.fill;
  if (f && f.by !== c.m.inst && f.from <= 8 && 'SQRVDL'.includes(plan[3])) put(3, 'H');
  return plan.join('');
}
/** The idea a section is made of: what is in everybody's ear, else the player's own; another section turns it over. */
function subject(c, idea, S) {
  const { B } = c, letter = B.st.letter, key = c.turn(`idea${letter}`);
  const kept = (S.themes ??= {})[letter];
  const theirs = B.idea && B.idea.src !== 'G' && B.idea.inst !== c.m.inst ? B.idea : null;
  // what the user plays or has written comes first, and stays the idea of this section until there is a newer one
  if (theirs && kept?.from !== theirs) { S.themes[letter] = { from: theirs, idea: made(c, theirs, letter) }; }
  else if (!kept || (!kept.from && kept.key !== key)) {
    const heard = letter !== 'A' && B.idea && B.idea.inst !== c.m.inst && c.once('others', letter.charCodeAt(0)) < .75 ? B.idea : null;
    const first = S.themes.A?.idea;
    S.themes[letter] = { from: null, key, idea: heard ? made(c, heard, letter) : letter !== 'A' && first && c.once('others', letter.charCodeAt(0)) < .8 ? contrast(first, c.once('contrast', letter.charCodeAt(0))) : idea(letter) };
  }
  return S.themes[letter].idea;
}
/** Somebody's motif as this player would say it, in this chord. */
function made(c, m, letter) {
  const { lo, hi } = c.range(c.P.lo, c.P.hi), x = ideaOf(m, c.chordFar(c.now).scale, Math.round((lo + hi) / 2));
  const y = x.on.length > c.P.notes[1] + 2 ? head(x, c.P.notes[1]) : x;
  return letter === 'A' ? y : contrast(y, c.once('contrast', letter.charCodeAt(0)));
}
/** What an answer makes of a call. open: it ended in the air. nth: how many answers this player has given. */
function reply(c, what, call, nth) {
  const ch = c.chordFar(call.at + call.on.at(-1)), end = call.kit ? null : mod12((call.n0 ?? 0) + call.iv.at(-1));
  const open = !call.kit && call.n0 != null && (![ch.root, ch.third].includes(end) || call.iv.at(-1) > call.iv.at(-2));
  if (call.kit || nth % 3 === 0) return { what, close: open, text: open ? 'ANSWERS THE QUESTION' : 'SAYS IT AGAIN' };
  if (nth % 3 === 1) return { what: { ...what, iv: what.iv.map((x) => -x) }, close: open, text: 'ANSWERS TURNED OVER' };
  return { what: what.on.length > 3 ? { ...what, on: what.on.slice(-3).map((x, _, l) => x - l[0]), iv: what.iv.slice(-3).map((x, _, l) => x - l[0]), acc: what.acc.slice(-3), len: what.len.slice(-3) } : what, close: true, text: 'ANSWERS THE LAST BIT' };
}
const WHY = { S: 'IDEA', R: 'AGAIN', Q: 'MOVED', H: 'SHORTENED', D: 'SHIFTED', V: 'NEW END', C: 'CLOSES', F: 'CLIMBS', L: 'GOES ON', I: 'TURNED OVER' };
const TOLD = { S: 'STATES THE IDEA', R: 'REPEATS THE IDEA', Q: 'MOVES THE IDEA', H: 'SHORTENS THE IDEA', D: 'THE IDEA COMES LATE', V: 'GIVES IT A NEW END', C: 'BRINGS IT TO REST', F: 'BUILDS WITH ITS HEAD', L: 'GOES ON WITH IT', I: 'TURNS THE IDEA OVER' };

/** Lines for those who usually play chords or the bass, when it is their turn to lead. */
const SOLO = {
  KEYS: { grid: '6.4.5.4.6.4.5.54', notes: [3, 6], span: [6, 11], len: .6, steps: [.1, 1, .65, .25, .1], plans: ['S-VC', 'SQ-C', 'SR-C', 'S-QC'], breath: 3, lo: 64, hi: 86 },
  GUITAR: { grid: '5.45.4.65.4.45.4', notes: [3, 6], span: [5, 10], len: .7, steps: [.25, 1, .7, .3, .1], plans: ['SR-C', 'S-QC', 'SQ-C'], breath: 3, lo: 57, hi: 79 },
  BASS: { grid: '7..45.4.6.45.4.5', notes: [3, 5], span: [5, 9], len: .7, steps: [.3, 1, .6, .4, .15], plans: ['S-V-', 'S-QC', '-S-C'], breath: 4, lo: 38, hi: 60 },
};
const SW = { KEYS: '6..54..63..54..5', GUITAR: '5..54..63..54..4', BASS: '7..45..44..45..4' };
export function solo(c, role) {
  const { P } = c, S = c.S.solo ??= {};
  S.n ??= null;
  return lead({ ...c, S, P: { ...SOLO[role], ...(P.sw8 ? { sw8: P.sw8, grid: SW[role] } : P.sw16 ? { sw16: P.sw16 } : {}), lag: P.lag, human: P.human, vel: Math.min(.94, (P.vel ?? .6) * 1.12 + .15) } }); // (whoever leads steps forward)
}

export function lead(c) {
  const { P, L, S, B, step0 } = c;
  S.queue ??= [];
  S.queue = S.queue.filter((x) => x.at >= c.now);
  const free = () => Math.max(S.free ?? 0, 0);
  const leads = c.cue.lead === c.m.inst, follows = c.cue.lead != null && !leads;

  /* the plan of four bars, made where they begin: what is said in each */
  const sect = c.sect;
  if (B) {
    const st = B.st, mine = B.front === null || B.mine;
    if (S.plan?.n !== st.n || S.plan?.mine !== mine) S.plan = { n: st.n, mine, letter: st.letter, plan: planned(thought(c), c.J, (i) => c.once('jam', sect * 4 + i)) };
  } else if (S.plan?.sect !== sect || S.plan?.pass !== c.pass) {
    const letter = 'AABA'[sect % 4];
    const plans = P.plans.filter((x) => !leads || x !== '----');
    let plan = plans.length ? plans[Math.floor(c.once('plan', sect) * plans.length)] : 'S-VC';
    if (follows && !P.waits) plan = plan.split('').map((x, i) => (i === 3 ? 'H' : '-')).join('');
    plan = planned(plan, c.J, (i) => c.once('jam', sect * 4 + i));
    S.plan = { sect, pass: c.pass, letter, plan };
  }
  // (the same idea with more or fewer notes in it when DENSITY and COMPLEXITY have moved)
  const size = c.J.d || c.J.x ? `|${Math.round(c.J.d * 4)}|${Math.round(c.J.x * 4)}` : '';
  const idea = (letter) => (S.ideas ??= {})[letter + c.turn(`idea${letter}`) + size] ??= invent(c, letter);

  /* an answer to a call that is over: its rhythm and contour, as much of it as there is room for */
  // (DEEP: who leads answers in its own pauses only, and begins a section with its own idea)
  const op0 = B?.mine ? S.plan.plan[c.inSect] : '-';
  if (B?.mine && step0 === 0 && op0 !== '-') S.queue = [];
  const due = !B || (L.call && (L.call.from == null || L.call.from >= c.now) && !(B.mine && L.callBy.amt < 50)); // (not halfway through it, nor to every chord)
  if (L.call && !S.queue.length && op0 === '-' && due) {
    const call = L.call, room = call.until;
    // a long phrase is not repeated whole: its last idea is, from the last strong place that leaves 3 to 5 notes
    let i0 = 0;
    if (call.on.length > 5) { i0 = call.on.length - 4; for (let i = call.on.length - 3; i >= call.on.length - 5; i--) if ((call.at + call.on[i]) % 4 === 0) { i0 = i; if ((call.at + call.on[i]) % 16 === 0) break; } }
    const part = call.on.slice(i0), iv = call.iv.slice(i0);
    const what = {
      on: part.map((x) => x - part[0]), acc: call.acc.slice(i0), len: call.len.slice(i0),
      ...(call.kit ? { deg: part.map((_, i) => [0, 1, 2, 1, 0][i % 5]) } : { iv: iv.map((x) => x - iv[0]) }),
    };
    // it comes in at the same place in the beat as the part it takes up
    const lag = ((call.at + part[0]) & 3) - (call.start & 3);
    const start = call.from != null ? call.from + ((call.at + part[0]) & 3) : call.start + (lag < 0 ? lag + 4 : lag);
    const how = B ? reply(c, what, { ...call, on: part, iv, at: call.at }, S.replies ?? 0) : null;
    const notes = sing(c, how?.what ?? what, start, { limit: room, close: how ? how.close : c.once('close', c.rel(c.now)) < .5 });
    if (notes.length >= 2) {
      if (B) { S.replies = (S.replies ?? 0) + 1; c.tell(how.text); }
      const v = clamp01(lerp(P.vel, call.v, .5 * L.callAmt));
      S.queue = notes.map((x) => ({ ...x, v: v * (1 + x.acc), why: 'ANSWER' }));
      S.free = notes.at(-1).at + Math.max(2, notes.at(-1).len) + P.breath;
      c.say(`ANSWERS WITH ${notes.length} OF ITS NOTES`, L.callBy);
      if (what.on.length >= 3) S.heard = what;
    }
  }

  /* the plan's phrase for this bar, unless somebody else is singing or the player still needs air */
  if (step0 === 0) {
    let op = S.plan.plan[c.inSect];
    if (c.cue.entry && op === '-' && leads) op = 'S';
    if (op !== '-' && L.act > .3 && L.room) { c.say('LEAVES ROOM FOR OTHERS', L.actBy); op = '-'; }
    if (op !== '-' && !S.queue.length) {
      // what was said to this player comes back in what it says (DEEP: where another section begins)
      const base = B ? subject(c, idea, S) : S.plan.letter === 'B' && S.heard && c.answers ? S.heard : idea(S.plan.letter);
      let what = base, shift = 0, from = c.now + (base.start ?? 0);
      const cut = (k) => ({ ...base, on: base.on.slice(0, k), deg: base.deg?.slice(0, k), iv: base.iv?.slice(0, k), acc: base.acc?.slice(0, k) });
      if (op === 'H') what = cut(Math.max(2, Math.ceil(base.on.length / 2)));
      if (op === 'C') what = cut(Math.max(2, Math.min(3, base.on.length)));
      if (op === 'Q') shift = c.once('seq', c.pos) < .5 ? 1 : c.once('seq', c.pos) < .8 ? -1 : 2;
      if (op === 'D') from += P.sw8 ? 4 : c.once('late', c.pos) < .5 ? 2 : 3;
      if (op === 'V' && base.deg) { const d = [...base.deg]; d[d.length - 1] += c.once('end', c.pos) < .5 ? 2 : -2; what = { ...base, deg: d }; }
      // the bar belongs to the phrase, but for its end where the drummer leads over
      const f = c.cue.fill, end = B && f && f.by !== c.m.inst ? c.now + Math.max(8, f.from) : Infinity;
      if (op === 'F') { shift = c.inSect && S.plan.plan[c.inSect - 1] === 'F' ? 2 : 0; what = climbing({ ...base, deg: base.deg ?? base.on.map(() => 0) }, Math.min(16, end - c.now) - (base.start % 4)); from = c.now + (base.start % 4); }
      if (op === 'L' && base.deg) what = longer(base);
      if (op === 'I' && base.deg) what = inverted(base);
      if (from < free()) from = Math.ceil(free() / 4) * 4;
      if (from < c.now + 12) {
        const up = B ? Math.round((B.st.t - .4) * 9) : 0;
        const notes = sing(c, what, from, { shift, close: op === 'C', near: op === 'R' ? S.start ?? null : null, up, ...(B ? { limit: end } : {}) });
        if (B && notes.length && c.B.mine) c.tell(TOLD[op]);
        if (op === 'S' && notes.length) S.start = notes[0].n;
        S.queue = notes.map((x) => ({ ...x, v: P.vel * (1 + x.acc), why: WHY[op] }));
        if (notes.length) S.free = notes.at(-1).at + Math.max(2, notes.at(-1).len) + P.breath;
      }
    }
  }
  const f = c.cue.fill;
  if (f && f.by === c.m.inst && step0 <= f.from && f.from < step0 + 4 && !S.queue.some((x) => x.at >= c.now + 2)) {
    const notes = sing(c, B ? subject(c, idea, S) : idea(S.plan.letter), c.now - step0 + f.from, { limit: c.now - step0 + 16 });
    S.queue.push(...notes.map((x) => ({ ...x, v: P.vel * 1.05, why: 'FILL' })));
  }

  /* somebody else begins: what was planned but not yet played makes room */
  if (S.queue.length && L.act > .55 && L.room && !S.queue.some((x) => x.why === 'ANSWER')) { S.queue = []; S.free = c.now + 4; c.say('STOPS FOR THE OTHERS', L.actBy); }

  const out = [];
  for (const x of S.queue) {
    const k = x.at - c.now;
    if (k < 0 || k > 3 || !c.open[k]) continue;
    const fx = [];
    // long notes live: a reed gets more air, others a little vibrato; a step up can be slurred
    if (x.len >= 2.5 && c.K.expr > .3) fx.push(c.reed ? { c: 'BRH', a: Math.round(170 + 60 * c.K.expr) } : { c: 'VIB', a: Math.round(4 + 12 * c.K.expr) });
    if (S.n != null && x.n !== S.n && Math.abs(x.n - S.n) <= 2 && S.to >= x.at - .4 && c.noise('slur', step0 + k) < .3 * c.K.expr) fx.push({ c: 'GLD', a: 0x0c });
    out.push({ ...c.time(k), n: x.n, notes: [], v: clamp01(x.v * (.74 + .46 * c.E) * (1 + .2 * c.K.expr * c.wobble('v', k)) * (1 + .12 * L.with[k])), len: x.len, fx, why: x.why });
    S.n = x.n; S.to = x.at + x.len;
  }
  S.queue = S.queue.filter((x) => x.at >= c.now + 4);
  return out;
}
