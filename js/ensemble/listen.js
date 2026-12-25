// What a musician hears of the others in a beat. A link { a, b, how, amt, win, on } means: b listens to a.
// What a has written ahead or has already decided for this beat counts at once; everything else only once
// it is over, so two players never chase each other inside the same beat.
import { motifOf, line } from './memory.js';
import { mod12 } from './harmony.js';
import { bond } from './jam.js';
import { follow, answerer } from './ear.js';

export const HOWS = ['PLAY WITH', 'MAKE ROOM', 'ANSWER', 'FOLLOW LOUDNESS', 'AGAINST'];
export const WINDOWS = ['BEAT', 'BAR', '2 BARS'];
const SPAN = [4, 16, 32];
/** The part of a drum kit another role goes with. */
const PART = { BASS: 'k', KEYS: 'ks', GUITAR: 's', PAD: 'k', STRINGS: 'k', ARP: 'k', LEAD: 'ks', WINDS: 'ks', DRUMS: 'ksgc', PERC: 'k', TEXTURE: 'ks' };

export const blank = () => ({
  with: [0, 0, 0, 0], hasWith: 0, withBy: null, busy: [0, 0, 0, 0], act: 0, room: 0, gap: 0, actBy: null, leadNote: null, need: 0, needBy: null,
  against: [0, 0, 0, 0], hasAgainst: 0, againstBy: null, call: null, callAmt: 0, callBy: null, loud: null, loudAmt: 0,
});

export function listen(band, c) {
  const L = blank();
  if (!band.interplay) return L;
  // (DEEP: who stands in front is listened to as well, and gives way less to the others)
  const links = c.B ? [...band.links, ...follow(band, c.m.inst, c.m.role, c.P)] : band.links;
  for (const link of links) {
    if (link.b !== c.m.inst || link.a === c.m.inst || !link.on || !link.amt || c.J.o <= -1) continue;
    const w = bond(link.amt / 100, c.J) * (link.own ? c.B.w : 1) * (c.B?.mine && link.how === 1 ? .35 : 1), by = { from: link.a, how: HOWS[link.how], amt: link.amt };
    const part = band.isKit(link.a) ? PART[c.m.role] ?? 'ks' : null;
    if (link.how === 0 || link.how === 4) {
      const on = band.onsets(link.a, part);
      const list = link.how ? L.against : L.with;
      let any = 0;
      on.forEach((x, k) => { list[k] = Math.max(list[k], x * w); any = Math.max(any, x); });
      if (link.how) { if (any) { L.hasAgainst = Math.max(L.hasAgainst, w); } L.againstBy = by; }
      else { if (any || band.sure(link.a)) L.hasWith = Math.max(L.hasWith, w); L.withBy = by; }
    } else if (link.how === 1) {
      const { act, busy, gap, mean } = band.activity(link.a, SPAN[link.win] ?? 4, part);
      L.room = Math.max(L.room, w);
      L.gap = Math.max(L.gap, gap * w);
      busy.forEach((x, k) => { L.busy[k] = Math.max(L.busy[k], x * w); });
      if (act * w > L.act) { L.act = act * w; L.leadNote = mean; }
      if (!L.actBy || act * w >= L.act) L.actBy = by;
      if (!part && act * w > L.need) { L.need = act * w; L.needBy = link.a; } // (who needs the room: not the drums)
    } else if (link.how === 2) {
      const call = band.callOf(link, c);
      if (call && link.own && call.at < band.stood.since * 16) continue; // (that was not said in front yet)
      if (call && c.B && answerer(band, link.a, call) !== c.m.inst) continue; // (DEEP: one question, one answer)
      if (call && w > L.callAmt) { L.call = call; L.callAmt = w; L.callBy = by; }
    } else if (link.how === 3) {
      const v = band.loudness(link.a, SPAN[link.win] ?? 16);
      if (v !== null && w > L.loudAmt) { L.loud = v; L.loudAmt = w; }
    }
  }
  // (DEEP: the one in front pauses, for more than a moment: that is where the others have room)
  if (c.B && band.front !== null && !c.B.mine && c.J.o > -1) L.gap = Math.max(L.gap, .85 * c.B.w * band.activity(band.front, 32).gap);
  return L;
}
export { motifOf, line, mod12 };
