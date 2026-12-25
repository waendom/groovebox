// Chords: keys and guitar (hits), pads and strings (long chords), arpeggios. A chord is voiced from the
// shortest way the hand has to go from the one before; the low root is left to a bass that plays.
// DEEP: a comping figure is remembered like a riff and broken where the band agrees; the chords stand still under a
// drum fill; when it is their turn to lead, a line of single notes goes on top of fewer chords.
import { grid } from './profiles.js';
import { figure, best, logit, bits, lerp } from './choose.js';
import { mod12, nearest, snap } from './harmony.js';
import { recall, keep, firm } from './memory.js';
import { solo } from './lead.js';

const uniq = (list) => [...new Set(list.filter((x) => x !== null && x !== undefined))];
/** The pitch classes a voicing kind wants, most important first. */
function wanted(kind, ch, bassOn) {
  const nine = ch.scale.includes(mod12(ch.root + 2)) ? mod12(ch.root + 2) : null;
  const six = ch.scale.includes(mod12(ch.root + 9)) ? mod12(ch.root + 9) : null;
  const third = ch.third ?? ch.tones[1] ?? ch.root, seven = ch.seventh;
  const root = bassOn ? null : ch.root;
  switch (kind) {
    case 'shell': return uniq([third, seven ?? ch.root, ch.fifth, nine]);
    case 'rootless': return uniq([third, seven ?? six, nine ?? ch.fifth, ch.fifth, root]);
    case 'ninth': return uniq([third, seven ?? nine, nine, ch.fifth, root]);
    case 'open': return uniq([ch.fifth, third, seven ?? ch.root, nine, root]);
    case 'triad': return uniq([ch.root, third, ch.fifth, seven]);
    default: return uniq([...ch.tones]);
  }
}
/** Close positions of a set of pitch classes from every note in lo..hi upwards, and the open ones (drop 2). */
function positions(pcs, lo, hi) {
  const out = [];
  const set = [...pcs].sort((a, b) => a - b);
  for (let i = 0; i < set.length; i++) {
    for (let b = lo; b <= hi; b++) {
      if (mod12(b) !== set[i]) continue;
      const notes = [b];
      for (let j = 1; j < set.length; j++) { let n = notes.at(-1) + 1; while (mod12(n) !== set[(i + j) % set.length]) n++; notes.push(n); }
      if (notes.at(-1) <= hi) out.push(notes);
      if (notes.length >= 3) {
        const drop = [...notes]; drop[drop.length - 2] -= 12; drop.sort((x, y) => x - y);
        if (drop[0] >= lo && drop.at(-1) <= hi) out.push(drop);
      }
    }
  }
  return out;
}
const travel = (a, b) => (b?.length ? a.reduce((s, n) => s + Math.min(...b.map((m) => Math.abs(m - n))), 0) / a.length : 0);

/** Notes for a chord, given where the hand was. */
export function voice(c, ch, { kind, count, lo, hi }) {
  const { S, L } = c;
  const bassOn = c.bassOn;
  // TENSION (jam.js): low, a chord is its three notes; the shape of a held one is found again when it moves
  const t = Math.round((c.J?.t ?? 0) * 3);
  if (t < 0 && kind !== 'block') kind = 'triad';
  if (S.shape && (S.shapeT ?? 0) !== t) S.shape = null;
  S.shapeT = t;
  if (kind === 'block' && S.shape) {
    // the first chord's shape moved as it is: the sound of one chord held down on a sampler
    const root = nearest(ch.root, S.shapeRoot ?? Math.round((lo + hi) / 2) - 5);
    const notes = S.shape.map((o) => root + o);
    if (notes[0] >= lo - 3 && notes.at(-1) <= hi + 4) return notes;
  }
  const pcs = wanted(kind === 'block' ? (t < 0 ? 'triad' : 'ninth') : kind, ch, bassOn).slice(0, Math.max(1, count));
  const list = positions(pcs, lo, hi).filter((v) => !(bassOn && v[0] < 55 && mod12(v[0]) === ch.root));
  const mid = (lo + hi) / 2, id = ch.root * 16;
  if (!list.length) return pcs.map((pc) => nearest(pc, Math.round(mid))).sort((a, b) => a - b);
  const under = L.room && L.leadNote ? L.leadNote - 2 : null; // somebody sings: stay below
  const v = best(c, `voicing${id}`, list, (x) => {
    let s = -.9 * travel(x, S.hand) - (S.hand ? .12 * Math.abs(x.at(-1) - S.hand.at(-1)) : 0);
    s -= .05 * Math.abs((x[0] + x.at(-1)) / 2 - mid);
    if (x[1] - x[0] < 3 && x[0] < 55) s -= 1.5;
    if (x.at(-1) - x.at(-2) < 2) s -= .6;
    if (under !== null && x.at(-1) > under) s -= .25 * L.room * (x.at(-1) - under);
    return s;
  }, (x) => x[0] * 7 + x.at(-1), Math.min(c.T, .5));
  if (kind === 'block') { const root = nearest(ch.root, v[0]); S.shape = v.map((n) => n - root); S.shapeRoot = root; }
  return v;
}

const CHD = { MAJ: 1, MIN: 2, SUS4: 3, MAJ7: 4, MIN7: 5, DOM7: 6, MIN9: 5, MAJ9: 4, ADD9: 1, '6TH': 1, SUS2: 3, M7B5: 2, DIM: 2, '5TH': 0 };
const SHAPES = [[0, 12], [0, 4, 7], [0, 3, 7], [0, 5, 7], [0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 10]];
/** A strummed chord on a plucked model: root, CHD command and what sounds. */
function grip(c, ch, lo, hi) {
  const shape = CHD[ch.name] ?? 1, list = [];
  for (let inv = 0; inv < 4; inv++) {
    if (inv >= SHAPES[shape].length) break;
    for (let r = lo - 8; r <= hi; r++) {
      if (mod12(r) !== ch.root) continue;
      let notes = SHAPES[shape].map((o) => r + o);
      for (let i = 0; i < inv; i++) notes = [...notes.slice(1), notes[0] + 12];
      if (Math.min(...notes) >= lo && Math.max(...notes) <= hi) list.push({ r, a: shape * 16 + inv, notes: notes.sort((x, y) => x - y) });
    }
  }
  if (!list.length) return null;
  return best(c, `grip${ch.root}`, list, (x) => -1.1 * travel(x.notes, c.S.hand) - .05 * Math.abs(x.notes[0] - (lo + hi) / 2 + 5), (x) => x.r * 4 + (x.a & 3), Math.min(c.T, .5));
}

const count4 = (m) => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
const TOLD = { 'NEW END': 'GIVES IT A NEW END', LEAVE: 'LEAVES THE END OPEN', HOLD: 'LETS A CHORD RING', QUOTE: 'PLAYS THE IDEA TOO' };
/** The rhythm of chord hits, thinned out while somebody sings and welcome in the rests. */
function hits(c, name = 'keys') {
  const { P, L, S, B, step0 } = c, fig = B && recall(c, name), turn = B?.turn ?? null, inTurn = (k) => turn && step0 + k >= turn.from && step0 + k < B.fill;
  const quote = turn?.kind === 'QUOTE' && B.idea ? B.idea : null;
  const g = grid(P.grid);
  const base = [0, 0, 0, 0], rel = [0, 0, 0, 0];
  const resting = P.rest && c.noise('rest', 1) < P.rest * (1.4 - c.E) && !c.cue.entry;
  for (let k = 0; k < 4; k++) {
    const p = g[(c.pos * 16 + step0 + k) % g.length], core = p > .9;
    base[k] = logit(p) + (core ? 0 : (c.E - .55) * 2.6) - (resting ? 3.2 : 0);
    if (c.chordAt(k).fresh && S.chord !== c.chordAt(k).id) base[k] += 1.6;
    rel[k] += 3 * L.with[k] - (L.hasWith ? .8 * L.hasWith * (1 - Math.min(1, L.with[k] / (L.hasWith || 1))) : 0);
    rel[k] -= (core ? 2.6 : 3.3) * L.act + (core ? 1 : 2.4) * L.busy[k];
    if (L.gap) rel[k] += (core ? .3 : 1.7) * L.gap;
    rel[k] -= 3.6 * L.against[k];
    if (B) {
      base[k] -= 2.4 * B.over; // too many at once: this one lets go first
      // the only one who says where the harmony is: it stays there, just less
      if (B.sole && !turn) { rel[k] *= rel[k] < 0 ? .55 : 1; base[k] += .3; }
      if (inTurn(k)) base[k] += turn.kind === 'LEAVE' ? -9 : turn.kind === 'HOLD' ? (step0 + k === turn.from ? 6 : -9) : quote ? (quote.on.includes(step0 + k - turn.from) ? 3 - base[k] : -4 - base[k]) : core ? 0 : 1.3;
      if (step0 + k >= B.fill) { base[k] -= (B.hits[k] > .75 && c.E > .6 ? -1 : 6) * B.w; rel[k] = Math.min(0, rel[k]); }
      if (B.push === k) base[k] = 9;
      if (k === 0 && B.pushed) base[k] = -9;
      else if (k === 0 && B.land) base[k] += 3.5 * Math.min(1, p * 3); // (an offbeat player stays off the beat)
      if (B.alone && k === 0) base[k] += .8;
    }
    if (!c.open[k]) base[k] = -40;
  }
  if (L.call) L.call.on.forEach((at) => { const k = L.call.start + at - c.now; if (k >= 0 && k < 4) rel[k] += 4 * L.callAmt; });
  if (c.cue.entry && step0 === 0 && c.open[0]) base[0] += 5;
  const f = c.cue.fill;
  if (f && f.by === c.m.inst) for (let k = 0; k < 4; k++) if (step0 + k >= f.from && c.open[k]) base[k] += 2.4;
  const loose = !B || turn || step0 + 3 >= B.fill || L.call || c.cue.entry, hold = fig && !loose ? (1.2 + 1.5 * (1 - c.vary)) * firm(c) : 0, more = B ? hold * (1.15 - .9 * B.st.t) * (1 - .8 * L.gap) : 0; // (its places are the soloist's pauses)
  const r = figure(c, name, base, rel, { bonus: hold ? (m) => -hold * (1 - .6 * L.need) * count4(fig.mask & ~m) - more * count4(m & ~fig.mask) : null });
  if (B) {
    if (!fig && !loose) keep(c, name, { mask: r.mask, notes: [] });
    if (f && f.by === c.m.inst && step0 <= f.from && step0 + 4 > f.from) c.tell('LEADS INTO THE NEXT');
    if (B.fill >= step0 && B.fill < step0 + 4) c.tell('WAITS FOR THE FILL');
    else if (turn && step0 + 3 < B.fill && step0 <= turn.from && step0 + 4 > turn.from) c.tell(TOLD[turn.kind]);
    else if (L.call && r.mask) c.tell('ANSWERS WITH CHORDS');
    else if (L.need > .5 && !S.gives) c.tell(B.front === L.needBy ? 'STAYS BEHIND A SOLO' : 'LEAVES ROOM');
    S.gives = L.need > (S.gives ? .25 : .5);
  }
  if (r.changed) {
    const less = bits(r.plain & ~r.mask).length, more = bits(r.mask & ~r.plain).length;
    c.say(less > more ? `LEAVES OUT ${less} HIT${less > 1 ? 'S' : ''}` : `HIT AT ${bits(r.mask & ~r.plain).map((k) => c.place(k)).join(' ')}`,
      less > more ? L.actBy ?? L.againstBy : L.gap && !L.with.some(Boolean) ? L.actBy : L.withBy ?? L.callBy);
  }
  return bits(r.mask);
}

/** In front: the right hand plays a line, the left hand fewer chords below it. */
export function keys(c) {
  if (!c.B?.mine || c.kit) return chords(c);
  const role = c.m.role === 'GUITAR' ? 'GUITAR' : 'KEYS', line = solo(c, role), T = c.S.solo, rings = (T.to ?? 0) > c.now + 1;
  if (c.plucked) return line.length || rings ? line : chords(c); // (one pair of hands on the strings)
  const busy = [0, 1, 2, 3].map((k) => (line.some((e) => e.k === k) ? .6 : 0)), under = chords({ ...c, P: { ...c.P, hi: Math.min(c.P.hi, 67), vel: c.P.vel * .86 }, L: { ...c.L, act: Math.max(c.L.act, line.length || rings ? .42 : 0), busy } });
  const out = [];
  for (let k = 0; k < 4; k++) {
    const a = under.filter((e) => e.k === k), b = line.filter((e) => e.k === k);
    if (a.length && b.length) { const notes = [a[0].n, ...(a[0].notes ?? [])].filter((n) => n < b[0].n - 2); out.push({ ...b[0], notes: notes.slice(0, 4) }); } else out.push(...a, ...b);
  }
  return out;
}

function chords(c) {
  const { P, L, S, B, step0 } = c;
  const at = hits(c), out = [];
  const { lo, hi } = c.range(P.lo, P.hi);
  if (step0 === 0) S.nth = 0;
  const strings = c.plucked && P.strum;
  const dampGrid = P.mute ? grid(P.mute) : null;
  at.forEach((k, i) => {
    const { chord, id } = c.chordAt(k, B?.push === k ? 2 : 1);
    const gap = i + 1 < at.length ? at[i + 1] - k : 4 - k;
    const v0 = P.vel * ((step0 + k) % 4 === 0 ? 1 : .88) * (.72 + .5 * c.E) * (1 + .2 * c.K.expr * c.wobble('v', k)) * (1 - .22 * L.act);
    let len = Math.max(.2, (i + 1 === at.length && P.len >= 1 ? gap + 2 : gap) * P.len * (1 - .5 * L.act) * (1 + .2 * c.K.expr * c.wobble('len', k)));
    // it rings to the end of the bar, over the bar line, or while the drummer fills
    if (B?.turn?.kind === 'HOLD' && step0 + k >= B.turn.from) len = 16 - step0 - k + 1;
    else if (B?.push === k) len = Math.max(len, 16 - step0 - k + 2);
    else if (B && step0 + 4 >= B.fill && step0 + k < B.fill && i === at.length - 1 && P.len >= .5) len = Math.max(len, 15 - step0 - k);
    const e = { ...c.time(k), v: v0, len, fx: [], why: null };
    if (P.voice === 'single' || P.voice === 'octave') {
      // a figure of chord tones, the same way every bar
      const tones = uniq([chord.root, chord.third ?? chord.fifth, chord.fifth, chord.third ?? chord.root, chord.seventh ?? chord.fifth]);
      const mid = Math.round((lo + hi) / 2) - (P.voice === 'octave' ? 6 : 0);
      const n = nearest(tones[Math.floor(c.noise('tone', step0 + k) * tones.length) % tones.length], S.nth ? S.top ?? mid : mid);
      const x = Math.min(hi, Math.max(lo, n < lo ? n + 12 : n > hi ? n - 12 : n));
      S.nth = (S.nth ?? 0) + 1; S.top = Math.abs(x - mid) > 9 ? mid : x;
      Object.assign(e, { n: x, notes: P.voice === 'octave' && x + 12 <= hi + 6 ? [x + 12] : [] });
      S.hand = [x];
    } else if (strings) {
      const g = grip(c, chord, lo, hi);
      if (!g) return;
      const mute = dampGrid && c.noise('mute', step0 + k) < dampGrid[(c.pos * 16 + step0 + k) % dampGrid.length] * .9;
      const up = (step0 + k) % 2 === 1 || (P.grid.length === 16 && (step0 + k) % 4 === 2);
      e.fx = [{ c: 'CHD', a: g.a }, { c: 'STR', a: (up ? 0x80 : 0) + (mute ? 1 : 2) }, { c: 'DMP', a: mute ? 0xe0 : Math.round(lerp(0x60, 0x10, Math.min(1, P.len))) }];
      Object.assign(e, { n: g.r, notes: [], auto: true, off: mute ? 1 : Math.max(1, Math.round(len)), v: v0 * (mute ? .55 : 1) });
      if (g.a >> 4 === 0) e.fx[0].a = 0;
      S.hand = g.notes;
    } else {
      const count = Math.max(1, Math.round(lerp(P.count[0], P.count[1], c.E)) - (L.act > .55 && P.count[1] > 3 ? 1 : 0) + (B && B.st.t > .85 && P.count[1] < 5 ? 1 : 0));
      // a chord that stays keeps its hand: the same notes again, a new grip only now and then
      const same = S.chord === id && S.hand?.length === count && c.noise('grip', step0 + k) > .3 + .5 * c.vary;
      const notes = same ? S.hand : voice(c, chord, { kind: P.voice, count, lo, hi });
      S.hand = notes;
      Object.assign(e, { n: notes[0], notes: notes.slice(1) });
    }
    if (L.with[k] > .3) e.why = 'WITH';
    S.chord = id;
    out.push(e);
  });
  return out;
}

export function pad(c) {
  const { P, L, S, B, step0 } = c;
  const out = [], up = B ? Math.round((B.st.t - .45) * 6) : 0; // (DEEP: long chords climb with the tension)
  const { lo, hi } = c.range(P.lo + Math.max(0, up), P.hi + up);
  if (step0 === 0) S.sits = (P.rest ?? 0) > 0 && !(B && (B.st.build || B.land)) && !c.cue.entry && c.pos % 4 !== 0 && c.once('sits', c.pos) < P.rest * (1.3 - c.E);
  if (S.sits) return out;
  if (P.gaps && L.room && L.act > .35) { if (S.to > c.now) { S.to = c.now; c.say('STOPS WHILE THE LEAD PLAYS', L.actBy); out.push({ k: 0, m: 0, stop: true }); } return out; }
  for (let k = 0; k < 4; k++) {
    if (!c.open[k]) continue;
    const { chord, id, left } = c.chordAt(k);
    const change = S.chord !== id;
    if (!change && !(P.every && (step0 + k) % P.every === 0) && !(c.cue.entry && step0 + k === 0) && S.to > c.now + k) continue;
    if (!change && (step0 + k) % 4) continue;
    const span = Math.min(64, Math.min(left, P.every ? P.every - ((step0 + k) % P.every) : 64));
    const count = Math.max(2, Math.round(lerp(P.count[0], P.count[1], c.E)) - (L.act > .6 ? 1 : 0));
    const notes = voice(c, chord, { kind: P.voice, count, lo, hi });
    const len = Math.max(1, span * P.len);
    out.push({ ...c.time(k), n: notes[0], notes: notes.slice(1), v: P.vel * (.7 + .5 * c.E) * (1 - .3 * L.act), len, fx: [], why: change ? 'NEW CHORD' : null });
    S.hand = notes; S.chord = id; S.to = c.now + k + len;
    break;
  }
  return out;
}

export function arp(c) {
  const { P, L, S, B, step0 } = c;
  const out = [];
  const { lo, hi } = c.range(P.lo, P.hi);
  if (step0 === 0 && c.pos % 2 === 0) S.i = 0;
  for (const k of hits(c, 'arp')) {
    const { chord } = c.chordAt(k);
    const tones = [];
    for (let n = lo; n <= hi; n++) if (chord.tones.includes(mod12(n))) tones.push(n);
    if (!tones.length) continue;
    // (DEEP: it begins small and opens up as the tension rises)
    const span = Math.min(tones.length, Math.round(lerp(4, 9, B ? c.K.skill * (.25 + 1.25 * B.st.t) : c.K.skill)));
    const i = S.i = S.i ?? 0;
    const at = P.order === 'three' ? (i % 3) * 2 + (Math.floor(i / 12) % 2) : P.order === 'wide' ? [0, 4, 2, 5, 1, 3][i % 6] : i % span;
    S.i++;
    const n = snap(tones[Math.min(tones.length - 1, at)], chord.tones);
    const accent = P.order === 'three' ? i % 3 === 0 : (step0 + k) % 4 === 0;
    out.push({ ...c.time(k), n, notes: [], v: P.vel * (accent ? 1.2 : .85) * (.7 + .5 * c.E) * (1 - .25 * L.act), len: P.len * (1 - .3 * L.act), fx: [], why: null });
  }
  return out;
}
