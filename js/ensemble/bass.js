// The bass. First the rhythm of the beat (with the kick, in its gaps or against it), then a note for each
// onset: the chord's root where the chord changes, a way into the next chord just before, lines or a
// figure that stays in between.
import { grid } from './profiles.js';
import { figure, best, logit, bits } from './choose.js';
import { mod12, nearest } from './harmony.js';

const IV = (d) => (d === 0 ? 0 : d <= 2 ? 1 : d <= 4 ? 2 : d <= 7 ? 3 : d <= 11 ? 4 : 5);

export function bass(c) {
  const { P, L, S, step0 } = c;
  const g = grid(P.grid);
  const base = [0, 0, 0, 0], rel = [0, 0, 0, 0];
  const resting = P.rest && c.noise('rest', 1) < P.rest * (1.3 - c.E) && step0 >= 4 && !c.cue.entry;
  for (let k = 0; k < 4; k++) {
    const p = g[(c.pos * 16 + step0 + k) % g.length], core = p > .9;
    base[k] = logit(p) + (core ? 0 : (c.E - .55) * 2.6 + (c.K.skill - .6) * 1.2) - (resting ? 4 : 0);
    // PLAY WITH: the kick's places pull, the others let go; MAKE ROOM: play in its gaps; AGAINST: around it
    rel[k] += 7 * L.with[k] - (L.hasWith ? (core && step0 + k === 0 ? .4 : 1.9) * L.hasWith * (1 - Math.min(1, L.with[k] / (L.hasWith || 1))) : 0);
    rel[k] -= 4.6 * L.busy[k] + (core ? .4 : 1.5) * L.act;
    rel[k] -= 4.8 * L.against[k];
    if (L.hasAgainst && !L.against[k] && (L.against[(k + 3) % 4] || L.against[(k + 2) % 4])) rel[k] += 1.9 * L.hasAgainst;
    if (!c.open[k]) base[k] = -40;
  }
  if (c.cue.entry && step0 === 0 && c.open[0]) base[0] += 6;
  if (L.call) L.call.on.forEach((at) => { const k = L.call.start + at - c.now; if (k >= 0 && k < 4) rel[k] += 4.5 * L.callAmt; });
  const f = c.cue.fill, filling = f && f.by === c.m.inst && step0 + 3 >= f.from;
  if (filling) for (let k = 0; k < 4; k++) if (step0 + k >= f.from && c.open[k]) base[k] += 3.2;
  const { mask, changed, plain } = figure(c, 'bass', base, rel);
  if (changed) {
    const moved = bits(mask & ~plain);
    c.say(moved.length ? `ONSET AT ${moved.map((k) => c.place(k)).join(' ')}` : `LEAVES OUT ${bits(plain & ~mask).map((k) => c.place(k)).join(' ')}`, L.call && !L.with.some(Boolean) ? L.callBy : L.withBy ?? L.againstBy ?? L.actBy);
  }

  const at = bits(mask), out = [];
  const natural = c.range(P.lo, P.hi);
  at.forEach((k, i) => {
    const { chord, next, left, fresh, id } = c.chordAt(k, P.antic ? 2 : 0);
    const gapEnd = i + 1 < at.length ? at[i + 1] - k : 4 - k;
    const last = i + 1 === at.length;
    const changeSoon = next && left <= gapEnd + (last ? 1 : 0);
    const first = S.chord !== id;
    const prev = S.n ?? nearest(chord.root, natural.lo + 7);
    const home = nearest(chord.root, Math.round(natural.lo * .55 + natural.hi * .45));
    const aim = changeSoon ? nearest(next.root, prev) : null;
    // approach is a player's own way, but nobody approaches without knowing where the song goes
    const into = aim !== null && !first && c.noise('into', step0 + k) < P.appr * (.5 + .5 * c.K.skill);
    const list = [];
    for (let n = natural.lo; n <= natural.hi; n++) {
      const pc = mod12(n);
      if (chord.tones.includes(pc) || chord.scale.includes(pc) || (into && Math.abs(n - aim) <= 1)) list.push(n);
    }
    const n = best(c, `tone${step0 + k}`, list, (x) => {
      const pc = mod12(x), d = Math.abs(x - prev);
      let s = 0;
      if (pc === chord.root) s += first || (step0 + k === 0 && P.one) ? 5.5 * P.root : 1.1 + .4 * P.riff;
      else if (pc === chord.fifth) s += first ? 1 : 1;
      else if (chord.tones.includes(pc)) s += first ? .6 : .8;
      else if (chord.scale.includes(pc)) s += first ? -2 : (step0 + k) % 4 === 0 ? -.6 + P.line * .6 : -.2 + P.line * .6;
      else s -= 5;
      if (into) {
        const a = x - aim;
        s += a === -1 ? 6 : a === 1 ? 4.6 : Math.abs(a) === 2 && chord.scale.includes(pc) ? 3.6 : a === 7 || a === -5 ? 2.6 : a === 0 ? -1.5 : -1;
      }
      const w = P.iv[IV(d)] ?? .1;
      s += (first ? .5 : 1.5) * Math.log(w + .04);
      if (step0 + k === 0) s -= .13 * Math.abs(x - home);
      if (d === 0 && P.line > .5) s -= 1.5;
      // a line keeps its direction until it runs out of room
      if (P.line && S.dir && d && d <= 4) s += (Math.sign(x - prev) === S.dir ? .9 : -.5) * P.line;
      s -= (((x - home) / ((natural.hi - natural.lo) * .5)) ** 2) * 1.5;
      return s;
    }, (x) => x - home + 64, Math.min(c.T, .75));
    const ghost = P.dead && c.orn > .3 && !first && gapEnd === 1 && c.noise('dead', step0 + k) < P.dead * 2 * c.K.expr;
    const tie = last ? Math.max(0, P.len - 1) * 4 : 0;
    // the length: a share of the way to the next note; the next one cuts it anyway (one voice)
    const reach = last ? Math.max(gapEnd, 4 - k + (P.len >= .9 ? 1.5 : 0)) : gapEnd;
    let len = ghost ? .35 : Math.max(.25, reach * Math.min(1, P.len * (1.12 - .35 * L.act)) + tie);
    if (c.K.expr > .3 && !ghost) len *= 1 + .18 * c.K.expr * c.wobble('len', k);
    const v = P.vel * (step0 + k === 0 ? 1.12 : L.with[k] > .3 ? 1.08 : (step0 + k) % 4 ? .9 : 1) * (ghost ? .42 : 1) * (.76 + .44 * c.E) * (1 + .16 * c.K.expr * c.wobble('v', k));
    const fx = [];
    if (!ghost && S.n != null && n !== S.n && Math.abs(n - S.n) <= 7 && S.to >= c.now + k - .3 && c.noise('glide', step0 + k) < P.glide * (.5 + c.K.expr)) fx.push({ c: 'GLD', a: 0x10 });
    out.push({ ...c.time(k), n, v, len, fx, why: into ? 'INTO NEXT CHORD' : first ? 'ROOT' : L.with[k] > .3 ? 'WITH' : null });
    if (into) c.say(`${c.place(k)} LEADS INTO THE NEXT CHORD`, null);
    S.dir = Math.sign(n - prev) || S.dir;
    S.n = n; S.chord = id; S.to = c.now + k + len;
  });
  return out;
}
