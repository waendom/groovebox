// STORY (from BAND): what the band has in mind while it plays with LISTENING: DEEP. The round as it is planned (tension,
// kinds of sections, who leads), the idea everybody has in the ear, who waits, and what the players just did for a
// reason. The page only looks: ensemble/story.js says what is planned, ensemble/band.js keeps what was done.
import { CW, LH } from '../ui/grid.js';
import { rowsPage } from './rows.js';
import { listening } from './band.js';
import { roster } from '../ensemble/setup.js';
import { readSong, roundPlan } from '../ensemble/story.js';
import { levels, jamAt } from '../ensemble/jam.js';

const W = 28, CURVE = 3, DID = 6;
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

/** The plan while nothing plays: the song block the cursor is in, from its start. */
function ahead(app) {
  const { project: p, ui } = app, has = (r) => (p.song[r] ?? []).some((c) => c !== null), b = p.band;
  let from = ui.song.row;
  if (!has(from)) return null;
  while (from > 0 && has(from - 1)) from--;
  let to = from;
  while (has(to + 1)) to++;
  const map = readSong(p, from, to, (tr) => !p.tracks[tr].mute), ctx = { sects: map.letters.length, map, repeat: b.mode === 'REPEAT' };
  return { ctx, n: 0, players: roster(p).filter((x) => b.players[x.inst].auto > 33), J: levels(jamAt(b, from)) };
}

export const bstory = rowsPage({
  id: 'bstory', path: 'BAND/STORY', parent: 'band',
  help: {
    about: 'WHAT THE BAND HAS IN MIND: HOW THE TENSION RISES, WHO LEADS, WHICH IDEA IT PLAYS WITH, AND WHAT IT JUST DID.',
    keys: [['A+LEFT/RIGHT', 'OFF, SIMPLE OR DEEP'], ['A, B, C', 'KINDS OF SECTIONS (4 BARS)'], ['IDEA', 'THE RHYTHM THEY PLAY WITH'], ['WAITS', 'JOINS IN LATER'], ['B', 'BACK']],
  },
  extra: (app) => { const st = app.player.playing ? app.player.band.story : null; return st && !st.repeat ? [['ROUND ', 'd'], [`${st.round % 4 + 1} OF 4`, 'h']] : null; },
  rows: (app) => [listening(app)],
  draw(app, g) {
    const { project: p, player } = app, b = p.band, live = player.playing && b?.on ? player.band : null, st = live?.story ?? null;
    const say = (y, text) => g.put(0, y, text, 'd');
    if (!b || !Object.keys(b.players).length) { say(4, 'NO PLAYERS YET. ADD A BAND'); say(5, 'SET ON BAND.'); return; }
    if (b.play < 2) { say(4, 'CHOOSE DEEP: THE BAND THEN'); say(5, 'KEEPS IDEAS, LEAVES ROOM,'); say(6, 'BUILDS UP OVER MANY BARS'); say(7, 'AND TAKES TURNS IN FRONT.'); return; }
    const at = st ? { ctx: st.ctx, n: st.n, players: live.able, J: live.J } : ahead(app);
    if (!at) { say(4, 'NOTHING IN THIS SONG ROW'); return; }
    const plan = roundPlan(at.n, at.ctx, at.players, b.seed, at.J), here = st ? st.at * 4 + st.inSect : -1, bars = plan.length * 4;
    const who = (i) => (i === null ? 'ALL' : b.players[i]?.role ?? 'YOU');
    // the tension, bar by bar
    const step = W * CW / bars, wide = Math.max(2, Math.floor(step / 2) * 2 - 2), high = CURVE * LH - 4;
    g.gfx(0, 4, W, CURVE, plan.flatMap((s, i) => s.t.map((t, k) => { const n = i * 4 + k, h = Math.max(2, Math.round(t * high / 2) * 2); return rect(n === here ? 'px-a' : here < 0 || n < here ? 'px' : 'px-d', Math.round((n * step) / 2) * 2, CURVE * LH - 2 - h, wide, h); })).join(''));
    // what kind of section it is and who leads it
    const cell = W / plan.length;
    plan.forEach((s, i) => {
      const on = st && s.at === st.at, x = Math.floor(i * cell), front = on ? live.front : s.front;
      g.put(x, 7, cell >= 3 ? `${s.letter}${s.nth ? s.nth + 1 : ''}` : s.letter, on ? 'i' : 'h');
      if (cell >= 6) g.put(x, 8, who(front).slice(0, Math.floor(cell) - 1), on ? 'a' : 'd');
    });
    if (cell < 6 && st) g.put(0, 8, `${who(live.front)} LEADS`, 'a');
    const idea = live?.idea ?? null;
    g.put(0, 10, 'IDEA', 'd');
    if (idea) { const by = who(idea.inst); g.put(6, 10, Array.from({ length: 16 }, (_, i) => (idea.on.includes(i) ? '●' : '·')).join(''), idea.src === 'G' ? 'h' : 'a').put(23, 10, idea.src === 'G' ? by.slice(0, 5) : 'YOURS', 'd'); }
    else g.put(6, 10, st ? 'NOT YET' : 'PRESS PLAY', 'd');
    const out = live ? live.cue.out : [];
    g.put(0, 11, 'WAITS', 'd').put(6, 11, out.length ? out.map(who).join(' ').slice(0, 22) : st ? 'NOBODY' : '--', out.length ? 'h' : 'd');
    // the last things they did for a reason, the newest on top
    const did = live ? live.said.slice(-DID).reverse() : [];
    did.forEach((x, i) => g.put(0, 13 + i, x.role.slice(0, 7), i ? 'd' : 'h b').put(8, 13 + i, x.text.slice(0, 20), i ? 'd' : 'h'));
  },
});
