// The one who plays with what the others leave behind (role TEXTURE): it waits for the end of a phrase, takes up its
// last moment and makes a chord of it that stands while there is room. The sound does the taking up: a GRAIN
// instrument whose SOURCE is a track of the song hears that track, and the note it was on (audio/grain/). So this
// player follows whoever plays there; with another sound it follows its ANSWER connection, else the lead.
import { voice } from './keys.js';
import { lerp } from './choose.js';
import { nearest } from './harmony.js';

export function cloud(c) {
  const { P, L, S, step0 } = c, out = [], call = L.call ?? c.over;
  const { lo, hi } = c.range(P.lo, P.hi), sung = L.busy.some((x) => x > .5) || c.sings;
  if (P.shards) {
    // short pieces in the rhythm of what was just played, thrown over the octaves
    call?.on.forEach((at, i) => {
      const k = call.start + at - c.now;
      if (k < 0 || k > 3 || !c.open[k] || c.noise('shard', step0 + k) > .55 + .35 * c.E - (c.sparse > 0 ? .1 * c.sparse : 0)) return;
      const { chord } = c.chordAt(k), pc = chord.tones[Math.floor(c.noise('tone', step0 + k) * chord.tones.length) % chord.tones.length];
      const n = nearest(pc, Math.round(lerp(lo + 3, hi - 3, c.noise('high', step0 + k))));
      out.push({ ...c.time(k), n, notes: [], v: P.vel * (.7 + .5 * c.E) * (1 + (call.acc[i] ?? 0)), len: P.len, fx: [], why: 'ANSWER' });
    });
    if (out.length) c.say(`THROWS BACK ${out.length} PIECE${out.length > 1 ? 'S' : ''}`, L.callBy);
    return out;
  }
  // somebody begins again: the cloud lets go (it fades by itself), unless it is one that stays under everything
  if (S.to > c.now && P.yields && sung && c.now - S.from >= 4) {
    S.to = S.end = c.now;
    c.say('FADES WHILE THEY PLAY', L.actBy);
    out.push({ k: 0, m: 0, stop: true });
    return out;
  }
  const fresh = call && S.taken !== call.at && !(P.yields && sung);
  for (let k = 0; k < 4; k++) {
    if (!c.open[k]) continue;
    const { chord, id, left } = c.chordAt(k), rings = S.to > c.now + k, stands = (S.end ?? 0) > c.now + k;
    // a phrase is over: now. Later on while it stands: at every new chord, with what there is to take up by then
    const why = fresh ? 'TAKES UP THE END' : stands && S.chord !== id ? 'NEW CHORD' : P.always && (S.chord !== id || !rings) && (step0 + k) % 4 === 0 ? 'NEW CHORD' : null;
    if (!why) continue;
    if (fresh) { S.taken = call.at; S.end = c.now + k + Math.round(16 * P.hold * (1 - .5 * Math.max(0, -(c.J?.d ?? 0)))); }
    if (P.always) S.end = Math.max(S.end ?? 0, c.now + k + 64);
    const span = Math.min(left, 64, Math.max(4, (S.end ?? c.now + 16) - c.now - k));
    if (span < 2) continue;
    const count = Math.max(2, Math.round(lerp(P.count[0], P.count[1], c.E)) - (L.act > .6 ? 1 : 0));
    const notes = voice(c, chord, { kind: P.voice, count, lo, hi }), len = Math.max(2, span * P.len);
    out.push({ ...c.time(k), n: notes[0], notes: notes.slice(1), v: P.vel * (.7 + .5 * c.E) * (1 - .2 * L.act), len, fx: [], why });
    if (fresh) c.say('MAKES A CHORD OF THE LAST NOTE', L.callBy);
    Object.assign(S, { hand: notes, chord: id, from: c.now + k, to: c.now + k + len });
    break;
  }
  return out;
}
