// The ear (LISTENING: DEEP): what a musician notices without a connection having been set up for it. That the drummer
// plays a fill, also one that is written in the phrase or played on the pads; that somebody plays live; that the piano
// needs the room; that the band is getting too full; that somebody has asked something and who is going to answer.
import { stepsOf, PAGE } from '../state/phrases.js';
import { instOn } from '../state/steps.js';
import { NOTE_OFF } from '../state/notes.js';
import { partOfPad } from './drums.js';
import { ENGINE } from './profiles.js';
import { roll } from './random.js';
import { clamp01, lerp } from './choose.js';

const isNote = (st) => st && st.n !== null && st.n !== NOTE_OFF;
const HANDS = 'stg'; // the parts a fill is played on

/**
 * What is written in this bar, as musicians with the notes in front of them know it: { list: inst → [{ s, n, part }],
 * on: the instruments that have a track to play on }.
 */
export function chart(band, pl) {
  const { p } = band, out = new Map(), on = new Set(), add = (inst, x) => { let l = out.get(inst); if (!l) out.set(inst, l = []); l.push(x); };
  for (let tr = 0; tr < p.tracks.length; tr++) {
    if (!band.audible(p, tr) || p.turing?.[tr]?.mode === 2) continue;
    const at = band.phraseIn(tr, 0), ph = at && p.phrases[at.p];
    if (!ph) continue;
    const len = stepsOf(ph), c = len % PAGE ? pl.cur[tr] : null;
    let lanes = null;
    for (let s = 0; s < 16; s++) {
      const abs = band.bar * 16 + s, i = c?.p === at.p ? (((c.ps + abs - band.abs) % len) + len) % len : (at.page * PAGE + s) % len;
      const inst = instOn(ph, i, null) ?? p.band.home[tr];
      if (inst === null || inst === undefined) continue;
      on.add(inst);
      const m = p.machines?.[inst], kit = band.isKit(inst);
      if (m?.mode && m.src === 'LANES') { if (kit && (lanes === null || lanes === inst)) { lanes = inst; for (const h of pl.lanes(inst).hits(m, abs)) add(inst, { s, n: 60 + h.pad, part: partOfPad(band.parts(inst), h.pad) }); } continue; }
      if (!isNote(ph[i])) continue;
      for (const y of [ph[i], ...(ph[i].notes ?? [])]) { const n = y.n + (at.t ?? 0); add(inst, { s, n, part: kit ? partOfPad(band.parts(inst), n - 60) : null }); }
    }
  }
  return { list: out, on };
}

/** Remembers how a written drum part usually goes, and so knows a fill when it comes. */
export class DrumReader {
  constructor() { this.usual = new Map(); }
  /** Hits of one kit in this bar → the step its fill begins at, or null. */
  read(inst, hits) {
    const hands = hits.filter((x) => HANDS.includes(x.part)), steps = new Set(hands.filter((x) => x.s >= 8).map((x) => x.s)), was = this.usual.get(inst);
    const toms = new Set(hands.filter((x) => x.part === 't' && x.s >= 8).map((x) => x.s)).size;
    let run = 0, most = 0;
    for (let s = 8; s < 16; s++) { run = steps.has(s) ? run + 1 : 0; most = Math.max(most, run); }
    const more = was ? [...steps].filter((s) => !was.has(s)) : [...steps];
    const fill = was ? more.length >= 3 || (toms >= 2 && more.length >= 2) : toms >= 3 || most >= 4;
    if (!fill) { this.usual.set(inst, steps); return null; }
    return Math.min(...more) & ~1;
  }
}

/** Room a role gives to whoever stands in front, without having been told. */
const ROOM = { DRUMS: 32, PERC: 45, BASS: 30, KEYS: 66, GUITAR: 55, PAD: 40, STRINGS: 62, ARP: 60, LEAD: 92, WINDS: 92, TEXTURE: 30 };
/** The connections that follow from who stands in front now; those the user made stay and count for themselves. */
export function follow(band, me, role, P) {
  // (whoever plays a riff plays it under a solo as well)
  const { front, p } = band, own = role === 'BASS' ? 1.1 - .8 * (P.riff ?? .3) : 1, out = [], links = p.band.links;
  const has = (a, how) => links.some((l) => l.a === a && l.b === me && l.how === how && l.on && l.amt);
  if (front !== null && front !== me) {
    if (!has(front, 1)) out.push({ a: front, b: me, how: 1, amt: (ROOM[role] ?? 40) * own, win: 0, on: 1, own: 1 });
    if (!links.some((l) => l.a === front && l.how === 2 && l.on && l.amt) && ['LEAD', 'WINDS', 'KEYS', 'GUITAR'].includes(role)) out.push({ a: front, b: me, how: 2, amt: role === 'WINDS' || role === 'LEAD' ? 80 : 60, win: 1, on: 1, own: 1 });
  }
  // the bass hears when the hands of a chord player are full
  if (role === 'BASS') for (const x of band.playersNow) if (['KEYS', 'GUITAR'].includes(x.role) && x.inst !== front && !has(x.inst, 1)) out.push({ a: x.inst, b: me, how: 1, amt: (x.role === 'KEYS' ? 34 : 22) * (.5 + .5 * own), win: 1, on: 1, own: 1 });
  return out;
}

const VOICE = { LEAD: 1, WINDS: 1, KEYS: .72, GUITAR: .66, STRINGS: .7, BASS: .5, TEXTURE: .6, PERC: .5, DRUMS: .52 };
/**
 * One question gets one answer: of everybody who could reply to a, the one who does. Who answered last is less likely
 * to do it again. The choice is made when the first of them notices the call.
 */
export function answerer(band, a, call) {
  const given = band.given.get(a);
  if (given && given.end === call.end) return given.by;
  const { p } = band, b = p.band, list = [], can = (i) => i !== a && band.canPlay(i) && !band.cue.out.includes(i);
  for (const l of b.links) if (l.a === a && l.how === 2 && l.on && l.amt && can(l.b)) list.push([l.b, l.amt / 100]);
  if (!list.length && a === band.front) for (const x of band.playersNow) if (['LEAD', 'WINDS', 'KEYS', 'GUITAR'].includes(x.role) && can(x.inst)) list.push([x.inst, .7]);
  let by = null, top = 0;
  for (const [i, amt] of list) {
    const role = b.players[i]?.role, w = amt * (VOICE[role] ?? .5) * (given?.by === i ? .74 : 1) + .28 * roll(b.seed, 'answers', b.players[i]?.uid ?? i, band.story.n, call.end - band.bar * 16 & 63, band.saltNow);
    if (w > top) { top = w; by = i; }
  }
  band.given.set(a, { end: call.end, by, before: given?.by ?? null });
  return by;
}

/** What one player has in mind in this beat: c.B. Everything else in here is the band's, this is its own. */
export function sense(band, c) {
  const { story: st, cue, front } = band, { inst, role } = c.m, engine = ENGINE[role], { J, step0 } = c;
  const w = J.o <= -1 ? 0 : clamp01((.62 + .4 * c.K.skill) * (1 + .3 * J.o)); // how well it listens: SKILL and COHESION
  const f = cue.fill && cue.fill.by !== inst && !band.noFill && ENGINE[p(band, cue.fill.by)] === 'drums' ? cue.fill : null;
  const from = Math.min(f?.from ?? 16, band.written && band.written.by !== inst ? band.written.from : 16, band.handFill >= band.now && !band.isKit(inst) ? step0 : 16);
  const turn = cue.turns?.get(inst) ?? null;
  return {
    st, w, front, mine: front === inst, idea: band.idea,
    // somebody else's fill: from which step of this bar on (16: none), whose
    fill: w > .2 ? from : 16, hits: from < step0 + 4 && !band.isKit(inst) ? strokes(band) : null, fillBy: from === band.written?.from ? band.written.by : f?.by ?? null,
    // a big end has passed, or a fill just now: everybody lands on the one
    land: step0 === 0 && (st.land > 1 || band.filled),
    turn: turn && step0 + 3 >= turn.from ? turn : null,
    push: cue.push && cue.push.by.has(inst) && cue.push.at >= step0 && cue.push.at < step0 + 4 ? cue.push.at - step0 : null,
    pushed: band.pushed.has(inst) && step0 === 0,
    // too much at once: whoever is not in front, does not keep time and does not carry the harmony alone gives way first
    over: front !== inst && engine !== 'drums' && engine !== 'bass' ? band.over * w : 0,
    role: (i) => p(band, i) ?? 'MELODY',
    alone: !band.timed,  // no drummer who keeps time just now
    bare: !band.chordal, // nobody plays chords
    sole: band.sole,     // or just one does
  };
}
const p = (band, inst) => band.p.band.players[inst]?.role;
/** How hard drums and toms are struck in this beat, 0..1 per 16th: what a fill is made of. */
function strokes(band) {
  const out = [0, 0, 0, 0];
  for (const [inst, l] of band.known) if (band.isKit(inst)) for (const x of l) if ('stkg'.includes(x.part)) out[x.k] = Math.max(out[x.k], x.v);
  return out;
}

/** How full the last bar was, in notes per beat without the drums, against what this moment wants: 0 (fine) .. 1. */
export function crowd(band) {
  const all = new Set();
  for (const x of band.mem.between(band.now - 16, band.now, (y) => !y.part && (y.src === 'L' || y.at >= band.horizon))) all.add(x.at * 1000 + x.inst);
  return clamp01((all.size / 4 - lerp(3.6, 8.5, band.story.t)) / 5);
}
