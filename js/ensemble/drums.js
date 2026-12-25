// The drummer and the percussionist. A kit is asked by parts, so any kit can be played: k kick, s snare,
// g ghost notes, p rim or clave, h closed hat, o open hat, r ride, c percussion, t toms (high to low), x crash.
// DEEP: another section gets another cymbal, a bigger end a bigger fill (now and then in the rhythm of the melody),
// the one after it a crash; before the biggest end of a dance beat the kick is taken away.
import { grid } from './profiles.js';
import { figure, logit, bits, clamp01 } from './choose.js';

export const PARTS = ['k', 's', 'g', 'p', 'h', 'o', 'r', 'c', 't', 'x'];
export const PART_NAMES = { k: 'KICK', s: 'SNARE', g: 'GHOST', p: 'RIM', h: 'HAT', o: 'OPEN HAT', r: 'RIDE', c: 'PERC', t: 'TOMS', x: 'CRASH' };
const FIND = {
  k: /^(KICK|KIK|808|PUNCH|BD|SURDO)/, s: /^(SNARE|SNR|SD)/, g: /^(GHOST|BRUSH)/, p: /^(RIM|CLAVE|WOODBL|STICK)/, h: /^(CL HH|HAT|HH|CH)/, o: /^(OP HH|OH)/, r: /^(RIDE|CYMB)/,
  c: /^(CONGA|CNG|LO CNG|BONGO|TIMB|AGO|SHAKE|MARACA|TAMB|COWBL|TRIANG)/, t: /^(TOM|SYNTOM)/, x: /^(CRASH)/,
};
/** Which pads of a kit play which part, from the pads' names (null: the kit has none). */
export function kitParts(inst) {
  const out = {};
  const pads = inst?.pads ?? [];
  for (const part of PARTS) out[part] = pads.map((p, i) => (FIND[part].test(p?.name ?? '') ? i : -1)).filter((i) => i >= 0);
  if (!out.s.length) out.s = pads.map((p, i) => (/^(CLAP|SNAP)/.test(p?.name ?? '') ? i : -1)).filter((i) => i >= 0);
  out.t.sort((a, b) => (pads[b].p?.tune ?? 0) - (pads[a].p?.tune ?? 0));
  if (!out.k.length && pads[0]) out.k = [0];
  return out;
}
/** Stand-ins where a kit lacks a part. */
const STAND = { g: 's', p: 'c', o: 'h', r: 'h', c: 'p', t: 's', x: 'o', h: 'c' };
export const padsOf = (parts, part) => (parts[part]?.length ? parts[part] : parts[STAND[part]] ?? []);
/** The part a pad belongs to (the first that names it), for listening to a kit someone else plays. */
export function partOfPad(parts, pad) {
  for (const part of PARTS) if (parts[part]?.includes(pad)) return part;
  return 'c';
}

const LEAD_PART = ['x', 's', 'k', 'g', 'p', 't', 'r', 'o', 'c', 'h']; // whose timing a step takes
const pos = (x) => Math.max(0, x);
const HAND = { h: [1, .62, .8, .66], r: [1, .7, .72, .84], c: [1, .7, .85, .74], o: [1, 1, 1, 1] };

export function drums(c) {
  const { P, L, step0, S, B } = c, st = B?.st;
  const hits = [[], [], [], []];
  const put = (k, part, v, why = null) => { if (!hits[k].some((h) => h.part === part)) hits[k].push({ part, v, why }); };
  const perc = c.m.role === 'PERC', { J } = c;

  /* the fill at the end of a section: only for the one who leads it, and not while somebody sings */
  const f = c.cue.fill;
  let fill = f && f.by === c.m.inst ? f : null;
  const hush = clamp01(L.act * 1.15);
  if (B && fill) {
    // decided where it begins, so that nobody stops in the middle of it, and the others know
    if (step0 <= fill.from && step0 + 4 > fill.from) S.go = hush <= .5 || !!c.cue.stop || st.bound === 3;
    if (step0 + 3 >= fill.from && !S.go) { c.noFill(); if (step0 <= fill.from) c.tell('NO FILL: STILL BUSY'); fill = null; }
  } else if (fill && hush > .5 && !c.cue.stop) { if (step0 + 3 >= fill.from) c.say('NO FILL, LEAVES ROOM', L.actBy); fill = null; }
  const filling = (k) => fill && step0 + k >= fill.from;
  const turn = B?.turn ?? null, inTurn = (k) => turn && step0 + k >= turn.from;
  // another room: the hats' figure on the ride; and the kick is held back before everything comes down again
  const ride = B && !P.r && P.h && c.kit.r?.length > 0 && !c.ownParts.has('r') && (st.letter !== 'A' || st.t > .84);
  const away = B && (P.id === 'four' || P.id === 'break') && st.bound === 3 && st.inSect === 3 && st.t > .7 && c.ever('away') < .65 ? (c.ever('away2') < .5 ? 0 : 8) : 16;
  if (B && step0 === 0 && st.inSect === 0 && ride && !perc) c.tell('MOVES TO THE RIDE');

  for (const part of ['k', 's', 'g', 'p', 'h', 'o', 'r', 'c']) {
    if (!P[part] || !padsOf(c.kit, part).length) continue;
    // a part the user wrote in this phrase is the user's (WRITTEN: FREE gives it back)
    if (c.ownParts.has(part) || (part === 'g' && c.ownParts.has('s') && !c.kit.g?.length && c.orn < .5)) continue;
    const g = grid(P[part]);
    const base = [0, 0, 0, 0], rel = [0, 0, 0, 0];
    const quiet = 'gco'.includes(part);
    for (let k = 0; k < 4; k++) {
      const p = g[(c.pos * 16 + step0 + k) % g.length], core = p > .9;
      base[k] = logit(p) + (core ? 0 : (c.E - .55) * (quiet ? 5 : 2.4));
      if (part === 'g') base[k] += (c.K.skill - .55) * 2 + (c.orn - .8) * 3;
      // the sliders: hats, hands and ghosts thin out or fill up first, kick and snare keep the time
      if (J.any) {
        const heavy = part === 'k' || part === 's';
        if (heavy) base[k] += core ? J.d * -1.5 - (J.x > 0 && c.push ? c.push[k] : 0) : J.d * -.9 + pos(J.e) * .5;
        else base[k] += J.d * .7 + pos(J.e) * .5;
        if (!heavy && !c.cue.entry) base[k] -= J.s > 0 ? J.s * (core ? .9 : 2.2) : 0;
      }
      if (B) {
        if (part === 'k' && step0 + k >= away) base[k] = -20;
        if (part === 'k' && inTurn(k) && turn.kind === 'KICK MOVES' && step0 + k) base[k] += core ? -1.4 : 2;
        if (part === 'k' && B.push === k) base[k] = 9;
        if (quiet && B.front !== null && !B.mine) base[k] -= .5 * L.act; // ghost notes and hands are the first to go under a solo
      }
      if (filling(k) && part !== 'k') base[k] = -20;
      if (part === 'k' || part === 'p') rel[k] += 2.6 * L.with[k] - (L.hasWith && !core ? .7 * L.hasWith * (1 - L.with[k]) : 0);
      rel[k] -= 2.8 * L.against[k];
      if (quiet || (part === 's' && !core)) rel[k] -= 3.2 * L.act + 1.2 * L.busy[k];
      if (!c.open[k]) base[k] = -40;
    }
    const { mask, changed } = figure(c, part, base, rel);
    const vel = (P.vel[part] ?? .5) * (.72 + .5 * c.E);
    for (const k of bits(mask)) {
      const at = HAND[part]?.[k] ?? 1;
      put(k, ride && part === 'h' ? 'r' : part, vel * (1 + (at - 1) * (.6 + .8 * c.K.expr)) * (1 + .22 * c.K.expr * c.wobble(part, k)), changed && rel[k] > .3 ? 'WITH' : null);
    }
    if (changed) c.say(`${PART_NAMES[part]} MOVED`, part === 'k' || part === 'p' ? L.withBy : L.actBy);
  }

  /* an answer: the rhythm of what another player just closed with, on the snare, the rim or the hands */
  if (L.call && !fill) {
    const part = padsOf(c.kit, P.answer ?? 's').length ? P.answer ?? 's' : 's';
    let n = 0;
    L.call.on.forEach((at, i) => {
      const k = L.call.start + at - c.now;
      if (k < 0 || k > 3 || !c.open[k]) return;
      for (const q of [part, 'g']) { const j = hits[k].findIndex((h) => h.part === q && h.v < .6); if (j >= 0) hits[k].splice(j, 1); }
      put(k, part, clamp01((part === 'g' ? .42 : .5) + .5 * L.call.acc[i] + .25 * L.callAmt * c.E), 'ANSWER');
      n++;
    });
    if (n) c.say(`ANSWERS ${n} NOTE${n > 1 ? 'S' : ''}`, L.callBy);
  }

  if (B && fill && step0 + 3 >= fill.from) phraseFill(c, fill, hits, put, perc);
  else if (fill && step0 + 3 >= fill.from) {
    // short gestures from the drums down to the floor, louder towards the next bar
    const from = Math.max(0, fill.from - step0), beats = Math.ceil((16 - step0) / 4);
    const cells = P.fill ?? ['x.xx'];
    const cell = cells[Math.floor(c.once('fill', c.rel(c.now)) * cells.length) % cells.length];
    const way = perc ? 'c' : c.once('fillway', c.pos) < .5 && c.kit.t?.length ? 't' : 's';
    for (let k = from; k < 4; k++) {
      if (cell[k] !== 'x' || !c.open[k]) continue;
      const part = way === 't' && (step0 + k) % 2 === 0 ? 't' : perc ? 'c' : way === 't' && beats < 2 ? 't' : 's';
      hits[k] = hits[k].filter((h) => h.part === 'k');
      put(k, part, clamp01((.42 + .3 * c.E) * (1 + .12 * (step0 + k - 12))));
      hits[k].at(-1).seq = step0 + k;
    }
    c.say('FILL', null);
  }
  if (c.cue.entry && step0 === 0 && c.open[0] && !perc) {
    if (c.kit.x?.length || c.kit.o?.length || c.kit.r?.length) put(0, 'x', .62 + .2 * c.E);
    if (!c.ownParts.has('k')) { put(0, 'k', Math.min(1, (P.vel.k ?? .7) * 1.1)); }
  }

  if (B) {
    if (B.land && c.open[0] && !c.cue.entry && !perc) {
      if (c.kit.x?.length) put(0, 'x', .46 + .1 * st.land + .2 * c.E); else if (st.land > 2 && c.kit.o?.length) put(0, 'o', .55);
      if (!c.ownParts.has('k')) { hits[0] = hits[0].filter((h) => h.part !== 'k'); put(0, 'k', Math.min(1, (P.vel.k ?? .7) * 1.12)); }
    }
    if (turn?.kind === 'OPEN' && step0 === 12 && !fill && !c.ownParts.has('h') && c.kit.o?.length) { const k = P.sw8 ? 3 : 2; if (c.open[k]) put(k, 'o', (P.vel.o ?? .5) * (.7 + .5 * c.E)); }
    if (turn && step0 <= turn.from && step0 + 4 > turn.from) c.tell(turn.kind === 'OPEN' ? 'OPENS THE HAT' : 'MOVES THE KICK');
    if (away < 16 && step0 === (away & 12)) c.tell('TAKES THE KICK AWAY');
  }

  const out = [];
  for (let k = 0; k < 4; k++) {
    let list = hits[k];
    if (!list.length) continue;
    // one hand plays the hats: an open one takes the closed one's place, a full snare its ghost's
    if (list.some((h) => h.part === 'o')) list = list.filter((h) => h.part !== 'h');
    if (list.some((h) => h.part === 's')) list = list.filter((h) => h.part !== 'g');
    const pads = new Map();
    for (const h of list) {
      const choice = padsOf(c.kit, h.part);
      const i = h.part === 't' ? Math.min(choice.length - 1, Math.floor(((h.seq ?? 12) % 8) / 8 * choice.length)) : h.part === 'c' ? Math.floor(c.noise('pad', step0 + k) * Math.min(3, choice.length)) : 0;
      const pad = choice[i] ?? choice[0];
      pads.set(pad, Math.max(pads.get(pad) ?? 0, clamp01(h.v)));
    }
    const lead = LEAD_PART.find((p) => list.some((h) => h.part === p));
    const at = c.time(k, P.late?.[lead] ?? 0);
    out.push({ ...at, pads: [...pads].map(([pad, v]) => ({ pad, v })), parts: list.map((h) => h.part), why: list.find((h) => h.why)?.why ?? null });
  }
  S.last = c.now;
  return out;
}

/**
 * DEEP: a fill of any length. It grows louder towards the one, goes down over the drums, and a longer one speaks: in the
 * rhythm of the idea everybody has in the ear, or in the profile's own short figures.
 */
function phraseFill(c, fill, hits, put, perc) {
  const { P, B, step0 } = c, size = 16 - fill.from, cells = P.fill ?? ['x.xx'];
  const idea = size >= 8 && B.idea && c.ever('fillidea') < .55 ? B.idea : null, toms = !perc && c.kit.t?.length > 0 && c.ever('fillway') < .62;
  const cell = cells[Math.floor(c.ever('fill', step0) * cells.length) % cells.length], span = idea ? (idea.on.at(-1) < 6 ? 8 : 16) : 0;
  for (let k = 0; k < 4; k++) {
    const s = step0 + k - fill.from;
    if (s < 0 || !c.open[k]) continue;
    const on = idea ? idea.on.includes(s % span) || (s >= size - 3 && cell[k] === 'x') : cell[k] === 'x' || (size > 8 && s % 4 === 0);
    if (!on) continue;
    const far = s / size, part = perc ? 'c' : toms && far >= (size > 4 ? .4 : .5) ? 't' : 's';
    hits[k] = hits[k].filter((h) => h.part === 'k');
    put(k, part, clamp01((.36 + .3 * c.E) * (.72 + .66 * far) * (s % 4 === 0 ? 1.12 : 1)), 'FILL');
    hits[k].at(-1).seq = Math.min(7, Math.floor(far * 8));
  }
  if (step0 <= fill.from) c.tell(size > 4 ? (idea ? 'FILLS WITH THE IDEA' : 'A LONG FILL') : 'A SHORT FILL');
}
