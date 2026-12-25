// TAKE (from BAND): the last two whole bars, as they were heard. Listen to one, lock a player to it, or
// take it: the notes become phrases, linked by a new chain at the same place of the song; what was there
// stays in the song's pool. Planning, writing and locking: ensemble/take.js.
import { LH } from '../ui/grid.js';
import { hex } from '../state/notes.js';
import { bankTracks } from '../state/tracks.js';
import { heardBars, planTake, applyTake, roomyCopy, lockOf } from '../ensemble/take.js';
import { rowsPage, choice } from './rows.js';
import { instHere } from './turing.js';

const PICKS = ['LAST', 'BEFORE', 'BOTH'];
function picked(app) {
  const c = (app.ui.band ??= {}).btake ??= { row: 0 }, list = heardBars(app.player.band);
  c.pick ??= 'LAST';
  const pick = list.length < 2 ? 'LAST' : c.pick;
  return { c, list, pick, bars: pick === 'BOTH' ? [...list].reverse() : list.length ? [list[pick === 'BEFORE' ? 1 : 0]] : [] };
}
/** Tracks of the bars that sounded: those with a player, or any with notes. */
const tracksOf = (app, bars, all = false) => app.project.tracks.map((_, i) => i).filter((tr) => bars.some((w) => { const t = w.tracks[tr]; return t && t.loud && (all || t.steps.some((x) => x?.gen) || [...t.insts].some((i) => app.project.band?.players[i])); }));

function take(app, tracks) {
  const { project: p, ui, player } = app, { bars, c } = picked(app);
  if (!bars.length) { app.msg('NOTHING TO KEEP YET. PLAY THE SONG FIRST'); return; }
  const at = { row: ui.song.row, chain: ui.chainId, crow: ui.chain.row };
  let plan = planTake(p, bars, tracks, at);
  if (plan.error) {
    if (!plan.copy) { app.msg(plan.error); return; }
    // no room: a copy of the song without the phrases nobody plays has some
    if (!(performance.now() - (c.sure ?? -1e9) < 3000)) { c.sure = performance.now(); app.msg(`${plan.error}. EDIT AGAIN MAKES A COPY`); return; }
    const copy = roomyCopy(p);
    plan = planTake(copy, bars, tracks, at);
    if (plan.error) { app.msg(plan.error); return; }
    applyTake(copy, plan);
    app.openBand(copy);
    return;
  }
  applyTake(p, plan);
  // a track that loops a chain of its own (PERFORM) goes on with the new one
  for (const x of plan.cells) if (x.live && player.playing && player.live[x.tr] && !player.live[x.tr].stop) player.cueChain(x.tr, x.chain, x.row);
  const mine = plan.tracks.find((x) => x.tr === ui.track);
  if (mine) { ui.chainId = mine.chain; const i = mine.phrases.findIndex((id) => plan.fixed.includes(id)); ui.chain.row = Math.max(0, i); ui.phraseId = mine.phrases[Math.max(0, i)]; }
  const n = plan.phrases.length;
  app.msg(`TAKEN: ${n} PHRASE${n > 1 ? 'S' : ''} ${plan.phrases.slice(0, 4).map((x) => hex(x.id)).join(' ')}${n > 4 ? ' ..' : ''}`);
}

export const btake = rowsPage({
  id: 'btake', path: 'BAND/TAKE', parent: 'band', inst: instHere,
  help: {
    about: 'KEEPS WHAT THE BAND JUST PLAYED. THE LAST TWO FULL BARS ARE REMEMBERED EXACTLY AS YOU HEARD THEM.',
    keys: [['BAR', 'WHICH BAR, OR BOTH'], ['LISTEN', 'HEAR IT AGAIN (STOP FIRST)'], ['LOCK', 'THE PLAYER REPEATS IT'], ['TAKE THIS', 'WRITE THIS TRACK'], ['TAKE ALL', 'WRITE EVERY PLAYER'], ['OLD PHRASES', 'STAY. NEW ONES REPLACE THEM'], ['CTRL+Z, TWO FINGERS', 'UNDO'], ['B', 'BACK']],
  },
  rows(app) {
    const { project: p, ui, player } = app, { c, list, pick, bars } = picked(app), inst = instHere(app), tr = ui.track;
    const names = (v) => { if (!list.length) return 'NONE YET'; const w = v === 'BEFORE' ? list[1] : list[0]; return v === 'BOTH' ? `${list[1].bar + 1} AND ${list[0].bar + 1}` : `NO. ${w.bar + 1}, PASS ${w.round + 1}`; };
    const none = !bars.length, about = 'NOTHING TO KEEP YET. PLAY THE SONG FIRST';
    const locked = p.band?.players[inst]?.lock, voices = tracksOf(app, bars), here = bars.some((w) => w.tracks[tr]);
    const listen = (tracks, what) => { if (none) { app.msg(about); return; } if (player.playing) { app.msg('STOP THE SONG FIRST. NOTHING IS LOST'); return; } app.hearTake(bars, tracks); app.msg(`PLAYING ${what}`); };
    return [
      choice('BAR', none ? about : ui.play ? 'THE BAR PLAYING NOW IS NOT FINISHED YET' : 'WHICH OF THE REMEMBERED BARS', list.length > 1 ? PICKS : ['LAST'], pick, (v) => { c.pick = v; }, names, { cls: none ? 'd' : 'h' }),
      { label: 'LISTEN', value: `TRACK ${tr + 1}`, gap: 10, about: none ? about : 'PLAYS THIS TRACK ONLY', act: () => listen([tr], `TRACK ${tr + 1}`), hint: [['A', 'HEAR']], cls: none ? 'd' : 'h' },
      { label: 'LISTEN', value: 'ALL', about: none ? about : 'PLAYS ALL TRACKS', act: () => listen(tracksOf(app, bars, true), 'ALL TRACKS'), hint: [['A', 'HEAR']], cls: none ? 'd' : 'h' },
      { label: 'LOCK', value: locked ? 'LOCKED. EDIT UNLOCKS' : 'THIS PLAYER', about: locked ? 'THE PLAYER REPEATS THE LOCKED BARS' : 'THE PLAYER REPEATS THESE BARS FROM NOW ON', cls: locked ? 'a' : none ? 'd' : 'h', hint: [['A', locked ? 'UNLOCK' : 'LOCK']],
        act: () => {
          const x = p.band?.players[inst];
          if (!x) { app.msg('THIS INSTRUMENT HAS NO PLAYER'); return; }
          if (x.lock) { delete x.lock; app.msg(`${x.role} UNLOCKED`); return; }
          const l = bars.length ? lockOf(bars, tr, inst) : null;
          if (!l) { app.msg(none ? about : 'THE PLAYER ADDED NOTHING IN THIS BAR'); return; }
          x.lock = l;
          app.msg(`${x.role} REPEATS ${l.bars.length} BAR${l.bars.length > 1 ? 'S' : ''}`);
        } },
      { label: 'TAKE THIS', value: `T${tr + 1} ${inst === null ? '' : p.instruments[inst]?.name ?? ''}`, about: none ? about : here ? 'WRITES IT INTO A NEW PHRASE IN THE SONG' : 'THIS TRACK WAS SILENT', act: () => take(app, [tr]), hint: [['A', 'TAKE']], cls: none || !here ? 'd' : 'h' },
      { label: 'TAKE ALL', value: none ? 'THE BAND' : `BAND, ${voices.length} TRACK${voices.length === 1 ? '' : 'S'}`, about: none ? about : 'WRITES ALL PLAYERS. ONE UNDO REVERSES IT', act: () => take(app, voices), hint: [['A', 'TAKE']], cls: none ? 'd' : 'h' },
    ];
  },
  draw(app, g) {
    const { bars } = picked(app), { ui } = app;
    if (!bars.length) { g.put(0, 4, 'NOTHING HEARD YET', 'd').put(0, 5, 'PLAY A SONG WITH PLAYERS OR', 'd').put(0, 6, 'LANES, THEN COME BACK', 'd'); return; }
    // one line per track: what sounded in the chosen bar (the last of the two)
    const w = bars.at(-1), shown = bankTracks(app.project, app.ui.track).filter((tr) => w.tracks[tr]);
    shown.slice(0, 8).forEach((tr, i) => {
      const t = w.tracks[tr], y = 3 + i;
      g.put(0, y, `${tr + 1}`, tr === ui.track ? 'i' : t.loud ? '' : 'd');
      let s = '';
      t.steps.forEach((x, k) => {
        const px = k * 13, on = x?.fired && !x.fired.skip && x.fired.n >= 0 && x.fired.n !== undefined && x.st.n !== null && x.st.n >= 0;
        if (on) { const h = Math.max(2, Math.round((x.fired.vel * 12) / 2) * 2); s += `<rect class="${x.gen ? 'px-a' : 'px'}" x="${px}" y="${LH - 3 - h}" width="9" height="${h}"/>`; } else s += `<rect class="${k % 4 ? 'px-e' : 'px-d'}" x="${px + 3}" y="${LH - 5}" width="2" height="2"/>`;
      });
      g.gfx(2, y, 26, 1, s);
    });
  },
});
