// The bass. First the rhythm of the beat (with the kick, in its gaps or against it), then a note for each
// onset: the chord's root where the chord changes, a way into the next chord just before, lines or a
// figure that stays in between.
// DEEP: a riff is remembered and played again over the next chord, until the band agrees to break it; while the drummer
// fills the bass holds, catches the accents or simply keeps time, and lands with him on the one; when the pianist's
// hands are full it goes back to the root and stays low.
import { grid } from './profiles.js';
import { figure, best, logit, bits, clamp01 } from './choose.js';
import { mod12, nearest, snap } from './harmony.js';
import { recall, keep, firm } from './memory.js';
import { solo } from './lead.js';

const count4 = (m) => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
/** How a bass player gets through somebody else's fill: walking goes on, else hold, catch the accents or leave it alone. */
function wayThrough(c, g) {
  if ([0, 4, 8, 12].every((s) => g[(c.pos * 16 + s) % g.length] > .85)) return 'TIME';
  const r = c.ever('through'), hot = clamp01((c.E - .35) * 1.6);
  return r < .2 + .4 * hot ? 'CATCH' : r < .84 ? 'HOLD' : 'LEAVE';
}
const IV = (d) => (d === 0 ? 0 : d <= 2 ? 1 : d <= 4 ? 2 : d <= 7 ? 3 : d <= 11 ? 4 : 5);

/** In front: its own line high up, and the root on the one. */
export function bass(c) {
  if (!c.B?.mine) return under(c);
  const sung = solo(c, 'BASS'), line = c.S.solo;
  if (sung.length || (line.to ?? 0) > c.now + 1) { c.S.n = sung.at(-1)?.n ?? c.S.n; return sung.length && c.step0 === 0 && sung[0].k > 1 ? [...under(c).filter((e) => e.k === 0), ...sung] : sung; }
  return under(c);
}

function under(c) {
  const { P, L, S, B, step0 } = c;
  const g = grid(P.grid);
  const base = [0, 0, 0, 0], rel = [0, 0, 0, 0];
  const fig = B && recall(c, 'bass'), turn = B?.turn ?? null, w = B?.w ?? 0;
  const inTurn = (k) => turn && step0 + k >= turn.from && step0 + k < B.fill, inFill = (k) => B && step0 + k >= B.fill;
  const through = B && step0 + 3 >= B.fill ? wayThrough(c, g) : null;
  const quote = turn?.kind === 'QUOTE' && B.idea ? B.idea : null;
  const resting = P.rest && c.noise('rest', 1) < P.rest * (1.3 - c.E) && step0 >= 4 && !c.cue.entry;
  for (let k = 0; k < 4; k++) {
    const p = g[(c.pos * 16 + step0 + k) % g.length], core = p > .9;
    base[k] = logit(p) + (core ? 0 : (c.E - .55) * 2.6 + (c.K.skill - .6) * 1.2) - (resting ? 4 : 0);
    // PLAY WITH: the kick's places pull, the others let go; MAKE ROOM: play in its gaps; AGAINST: around it
    rel[k] += 7 * L.with[k] - (L.hasWith ? (core && step0 + k === 0 ? .4 : 1.9) * L.hasWith * (1 - Math.min(1, L.with[k] / (L.hasWith || 1))) : 0);
    rel[k] -= 4.6 * L.busy[k] + (core ? .4 : 1.5) * L.act;
    rel[k] -= 4.8 * L.against[k];
    if (L.hasAgainst && !L.against[k] && (L.against[(k + 3) % 4] || L.against[(k + 2) % 4])) rel[k] += 1.9 * L.hasAgainst;
    if (B) {
      // the soloist takes a breath: here is room to lead on
      if (L.gap && !core) rel[k] += 1.1 * L.gap * (step0 >= 8 ? 1 : .4);
      // nobody else keeps time: the bass does
      if (B.alone && k === 0) base[k] += 1.4;
      if (inTurn(k)) {
        if (turn.kind === 'LEAVE') base[k] -= 9;
        else if (quote) base[k] = quote.on.includes(step0 + k - turn.from) ? 3.5 : -4;
        else if (!core) base[k] += turn.kind === 'HIGH' ? 1.6 : 1.2;
      }
      if (inFill(k)) {
        // what the drummer has just decided is known: his loud hits, or nothing of it
        const h = B.hits, hit = h[k] > (k ? h[k - 1] + .06 : 0) ? h[k] : 0; // (his accents, not every stroke)
        if (through === 'CATCH') { base[k] = hit > .55 ? 2.6 : -5; rel[k] = 0; } else if (through === 'TIME') { if (!core) base[k] -= 7 * w; }
        else { base[k] = through === 'HOLD' && (step0 + k === Math.ceil(B.fill / 4) * 4 || step0 + k === B.fill) && (S.to ?? 0) <= c.now + k ? 3 : -8 * w - 1; rel[k] = 0; }
      }
      if (B.push === k) base[k] = 9;
      else if (B.push !== null && k > B.push - 2 && k < B.push) base[k] -= 2;
      if (k === 0 && B.pushed) base[k] = -9;
      else if (k === 0 && B.land) base[k] += 5 * clamp01(p * 3); // (a player who never plays the one does not begin now)
    }
    if (!c.open[k]) base[k] = -40;
  }
  if (c.cue.entry && step0 === 0 && c.open[0]) base[0] += 6;
  if (L.call) L.call.on.forEach((at) => { const k = L.call.start + at - c.now; if (k >= 0 && k < 4) rel[k] += 4.5 * L.callAmt; });
  const f = c.cue.fill, filling = f && f.by === c.m.inst && step0 + 3 >= f.from;
  if (filling) for (let k = 0; k < 4; k++) if (step0 + k >= f.from && c.open[k]) base[k] += 3.2;
  // the riff once more, as far as this player likes riffs; in a break of it anything but that
  // (what belongs to it stays; more may join it as the tension rises)
  const hold = fig && !through && !filling ? (.5 + 1.9 * P.riff) * firm(c) : 0, more = B ? hold * clamp01(1.15 - 1.1 * B.st.t) * (1 - .5 * L.gap) : 0;
  const { mask, changed, plain } = figure(c, 'bass', base, rel, { bonus: !hold ? null : turn && turn.from <= step0 + 1 ? (m) => (quote ? 0 : .5 * count4(m ^ fig.mask)) : (m) => -hold * count4(fig.mask & ~m) - more * count4(m & ~fig.mask) });
  if (changed) {
    const moved = bits(mask & ~plain);
    c.say(moved.length ? `ONSET AT ${moved.map((k) => c.place(k)).join(' ')}` : `LEAVES OUT ${bits(plain & ~mask).map((k) => c.place(k)).join(' ')}`, L.call && !L.with.some(Boolean) ? L.callBy : L.withBy ?? L.againstBy ?? L.actBy);
  }

  const at = bits(mask), out = [];
  const natural = c.range(P.lo, P.hi), notes = [];
  // low and simple while the pianist's hands are full, higher up as the tension rises
  const give = B ? clamp01(L.need * 1.4) * w : 0, rise = B ? (B.st.t - .45) * 5 * (1 - give) - 4 * give : 0;
  at.forEach((k, i) => {
    const { chord, next, left, fresh, id } = c.chordAt(k, P.antic ? 2 : B?.push != null && k >= B.push ? 2 : 0);
    const gapEnd = i + 1 < at.length ? at[i + 1] - k : 4 - k;
    const last = i + 1 === at.length;
    const changeSoon = next && left <= gapEnd + (last ? 1 : 0);
    const first = S.chord !== id;
    const prev = S.n ?? nearest(chord.root, natural.lo + 7);
    const home = nearest(chord.root, Math.round(natural.lo * .55 + natural.hi * .45 + rise));
    const aim = changeSoon ? nearest(next.root, prev) : null;
    // approach is a player's own way, but nobody approaches without knowing where the song goes
    const into = aim !== null && !first && B?.push !== k && c.noise('into', step0 + k) < P.appr * (.5 + .5 * c.K.skill) * (inTurn(k) ? 1.6 : 1);
    // what was played here the last time, seen from the root
    const was = fig && !inTurn(k) && !into ? fig.notes.find((x) => x.k === k) : null, again = was ? snap(home + was.d, chord.tones.concat(chord.scale)) : null;
    const said = quote && inTurn(k) ? quote.on.indexOf(step0 + k - turn.from) : -1, sung = said >= 0 ? snap(home + 7 + quote.iv[said], chord.scale) : null;
    const down = B && step0 + k === 0 && (B.land || c.cue.entry);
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
      if (again !== null) s += x === again ? (1 + 3.4 * P.riff) * (1 - .6 * give) : 0;
      if (sung !== null) s += x === sung ? 7 : 0;
      if (down && pc === chord.root) s += 4;
      if (give && !into) s += (pc === chord.root ? 1.6 : pc === chord.fifth ? .9 : -.8) * give - .24 * give * Math.max(0, x - home); // (simple, and out of the piano's left hand)
      if (B?.bare && !first && (pc === chord.third || pc === chord.seventh)) s += .9; // nobody else says which chord it is
      if (turn?.kind === 'HIGH' && inTurn(k)) s += .16 * (x - prev);
      return s;
    }, (x) => x - home + 64, Math.min(c.T, .75));
    const ghost = P.dead && c.orn > .3 && !first && gapEnd === 1 && c.noise('dead', step0 + k) < P.dead * 2 * c.K.expr;
    const tie = last ? Math.max(0, P.len - 1) * 4 : 0;
    // the length: a share of the way to the next note; the next one cuts it anyway (one voice)
    const reach = last ? Math.max(gapEnd, 4 - k + (P.len >= .9 ? 1.5 : 0)) : gapEnd;
    let len = ghost ? .35 : Math.max(.25, reach * Math.min(1, P.len * (1.12 - .35 * L.act)) + tie);
    if (c.K.expr > .3 && !ghost) len *= 1 + .18 * c.K.expr * c.wobble('len', k);
    if (through === 'HOLD' && inFill(k)) len = Math.max(len, 15 - step0 - k);
    if (B && turn?.kind === 'LEAVE' && step0 + 4 >= turn.from && last && !inTurn(k)) len = Math.min(len, Math.max(.5, turn.from - step0 - k));
    if (B?.push === k) len = 16 - step0 - k + 2.5;
    const v = P.vel * (step0 + k === 0 ? 1.12 : L.with[k] > .3 ? 1.08 : (step0 + k) % 4 ? .9 : 1) * (ghost ? .42 : 1) * (.76 + .44 * c.E) * (1 + .16 * c.K.expr * c.wobble('v', k));
    const fx = [];
    if (!ghost && S.n != null && n !== S.n && Math.abs(n - S.n) <= 7 && S.to >= c.now + k - .3 && c.noise('glide', step0 + k) < P.glide * (.5 + c.K.expr)) fx.push({ c: 'GLD', a: 0x10 });
    out.push({ ...c.time(k), n, v, len, fx, why: into ? 'INTO NEXT CHORD' : first ? 'ROOT' : L.with[k] > .3 ? 'WITH' : null });
    if (into) c.say(`${c.place(k)} LEADS INTO THE NEXT CHORD`, null);
    notes.push({ k, d: n - home });
    S.dir = Math.sign(n - prev) || S.dir;
    S.n = n; S.chord = id; S.to = c.now + k + len;
  });
  if (B) {
    if (!fig && !turn && !through && !filling && !c.cue.entry) keep(c, 'bass', { mask, notes });
    if (through && step0 <= B.fill && step0 + 4 > B.fill) c.tell({ TIME: 'KEEPS TIME IN A FILL', CATCH: 'CATCHES THE FILL', HOLD: 'HOLDS FOR THE FILL', LEAVE: 'LEAVES THE FILL FREE' }[through]);
    else if (turn && !through && step0 <= turn.from && step0 + 4 > turn.from) c.tell({ 'NEW END': 'NEW END TO THE RIFF', LEAVE: 'LEAVES THE END OPEN', HIGH: 'CLIMBS TO THE CHANGE', QUOTE: 'TAKES UP THE MELODY' }[turn.kind]);
    else if (give > .4 && !S.gives) c.tell(B.front === L.needBy ? 'STAYS LOW UNDER SOLO' : `ROOM FOR THE ${B.role(L.needBy)}`);
    S.gives = give > (S.gives ? .2 : .4);
    if (B.land && step0 === 0 && at.includes(0)) c.tell('LANDS ON THE ONE');
    if (B.push !== null) c.tell('EARLY INTO THE CHORD');
    if (filling && step0 <= f.from) c.tell('LEADS INTO THE NEXT');
  }
  return out;
}
