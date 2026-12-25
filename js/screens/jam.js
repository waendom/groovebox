// JAM (map: J below BAND), the band as one instrument to perform on: eight sliders every musician reads for the own
// role, and BREAK, where all stop and come back together. In the middle a slider changes nothing. What they mean is in
// ensemble/jam.js; the band goes there from the next beat on, at once or within GLIDE bars.
import { Grid, CW, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { bandOf } from '../state/band.js';
import { JAM, GLIDES, STOPS, defaultJam, jamAt } from '../ensemble/jam.js';
import { tapped, willEdit } from './rows.js';
import { MOVE, STEP } from './common.js';

const X = [0, 15], W = 14, TOP = 2, H = 3; // two columns of four sliders, three lines each for a finger
const BREAK = 8, SIZE = 9, GLIDE = 10, ROW = 11, HOME = 12; // the places of the cursor after the eight
const PX = W * CW;
const stopName = (n) => (n < 0 ? 'UNTIL TAPPED' : n ? `${n} BAR${n > 1 ? 'S' : ''}` : 'THIS BAR');
const glideName = (n) => (n ? `${n} BAR${n > 1 ? 'S' : ''}` : 'AT ONCE');

/** The song row the sliders stand for: the one that plays, else the one SONG's cursor is on. */
const rowOf = (app) => (app.ui.play?.mode === 'song' && app.player.playing ? app.ui.play.row : app.ui.song.row);
const cur = (app) => (app.ui.band ??= {}).jam ??= { i: 0, size: 1 };
/** The eight values the sliders write into; made when one is moved for the first time. */
function own(app) {
  const b = bandOf(app.project);
  b.jam ??= defaultJam();
  return b.jam.rows[rowOf(app)] ?? b.jam;
}
const read = (app) => jamAt(app.project.band, rowOf(app)) ?? {};
const at = (app, i) => read(app)[JAM[i].key] ?? 50;
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;

/** A slider around its middle: the way from there, the handle, and a small mark where the band is by now. */
function sliderSvg(v, now, active) {
  const to = (x) => Math.round(x / 100 * (PX - 8) / 2) * 2, x = to(v), mid = to(50), fill = active ? 'px-a' : v !== 50 ? 'px' : 'px-d';
  const from = Math.min(x, mid) + 4, long = Math.abs(x - mid);
  return rect('px-d', 0, LH - 8, PX, 2) + rect('px-d', 0, LH - 12, 2, 10) + rect('px-d', PX - 2, LH - 12, 2, 10) + rect('px-d', mid + 3, LH - 12, 2, 10)
    + (long ? rect(fill, from, LH - 10, long, 6) : '') + (now !== null && Math.abs(now - v) > 1 ? rect('px-a', to(now) + 2, LH - 13, 4, 12) : '') + rect(fill, x, 1, 8, LH - 2);
}

export const jam = {
  help: {
    about: 'EIGHT SLIDERS THAT CHANGE HOW THE WHOLE BAND PLAYS WHILE YOU LISTEN. IN THE MIDDLE THEY CHANGE NOTHING.',
    keys: [['FINGER / A+ARROWS', 'MOVE A SLIDER'], ['A ON BREAK', 'ALL STOP, THEN GO ON'], ['A+B', 'SLIDER TO THE MIDDLE'], ['GLIDE', 'HOW LONG A CHANGE TAKES'], ['SONG ROW', 'SLIDERS FOR THIS ROW ONLY'],
      ['ENERGY', 'LOUDER, BRIGHTER'], ['DENSITY', 'MORE NOTES'], ['TENSION', 'RICHER CHORDS'], ['SPACE', 'MORE RESTS'], ['COMPLEXITY', 'TRICKIER RHYTHMS'], ['HUMAN', 'LOOSER TIMING'], ['SURPRISE', 'UNEXPECTED IDEAS'], ['COHESION', 'REACT MORE TO EACH OTHER'], ['B+LEFT/RIGHT', 'TRACK'], ['SHIFT+RIGHT', 'BAND']],
  },
  mergeEdits: true,
  edits: (app, ev) => willEdit(cur(app), ev) && cur(app).i !== BREAK,
  render(app) {
    const { project: p, player } = app, c = cur(app), b = p.band, g = new Grid(), row = rowOf(app);
    const plays = b?.on ? Object.keys(b.players).length : 0, mine = !!b?.jam?.rows[row], moved = JAM.filter((_, i) => at(app, i) !== 50).length;
    title(g, 'JAM', mine ? `ROW ${hex(row)}` : '');
    who(g, app, { inst: false, extra: plays ? `${plays} PLAY` : 'NO BAND YET' });
    // on its way (GLIDE): where the band is now
    const J = player.playing && b?.jam?.glide ? player.band.glide.now : null;
    JAM.forEach((d, i) => {
      const x = X[i >> 2], y = TOP + (i & 3) * H, on = c.i === i, v = at(app, i);
      g.put(x, y, d.name, on ? 'h b' : v !== 50 ? 'h' : 'd').put(x + W - 3, y, String(v).padStart(3), on ? 'i c' : v !== 50 ? 'a' : 'd');
      g.gfx(x, y + 1, W, 1, sliderSvg(v, J ? 50 + 50 * J[d.k] : null, on && plays));
      g.enc(x, y, W, H - 1, { label: d.name, max: 100, absolute: true, edge: .03, fmt: String, get: () => at(app, i), focus: () => { c.i = i; }, set: (nv) => { if (nv !== at(app, i)) own(app)[d.key] = nv; } });
    });
    // BREAK, big enough for a thumb
    const halt = player.band.halt, y = TOP + 4 * H;
    const mid = (t) => { const l = Math.floor((W - 1 - t.length) / 2); return ' '.repeat(l) + t + ' '.repeat(W - 1 - l - t.length); };
    const cls = halt ? 'i a' : c.i === BREAK ? 'i c' : 'i';
    g.put(0, y, mid('BREAK'), cls).put(0, y + 1, mid(!halt ? 'ALL STOP' : halt.from === null ? 'STOPS NOW' : halt.until === Infinity ? 'TAP: BACK' : 'BACK ON 1'), cls).zone(0, y, W, 2, 'Break', `data-tap="${BREAK}"`);
    const line = (i, x, yy, label, value, w = W) => {
      g.put(x, yy, label, c.i === i ? 'h b' : 'd').put(x + label.length + 1, yy, value, c.i === i ? 'i c' : 'h').zone(x, yy, w, 1, label, `data-tap="${i}"`);
    };
    line(SIZE, X[1], y, 'FOR', stopName(STOPS[c.size]));
    line(GLIDE, X[1], y + 1, 'GLIDE', glideName(b?.jam?.glide ?? 0));
    line(ROW, 0, y + 3, `SONG ROW ${hex(row)}`, mine ? 'HAS ITS OWN SLIDERS' : 'AS THE WHOLE SONG', 28);
    line(HOME, 0, y + 4, moved ? 'ALL TO' : 'ALL IN', 'THE MIDDLE', 28);
    rightPanel(g, app, 'jam');
    const d = JAM[c.i];
    info(g, app, [[!plays ? 'NO BAND YET. ADD ONE ON PAGE B' : d ? (at(app, c.i) < 50 ? d.low : d.about)
      : c.i === BREAK ? (player.playing ? 'ALL PLAYERS STOP, THEN COME BACK TOGETHER' : 'WORKS WHILE THE SONG IS PLAYING') : c.i === SIZE ? 'HOW LONG A BREAK LASTS'
        : c.i === GLIDE ? 'HOW LONG A SLIDER CHANGE TAKES' : c.i === ROW ? 'ON: THE SLIDERS CHANGE ONLY THIS SONG ROW' : 'ALL SLIDERS BACK TO THE MIDDLE', d ? 'h' : 'd']]);
    hints(g, d ? [['A+←→', '±1'], ['A+↑↓', '±10'], ['A+B', 'MIDDLE']] : c.i === BREAK ? [['A', halt ? 'BACK' : 'STOP']] : c.i === ROW ? [['A', mine ? 'AS THE SONG' : 'OWN ONES']] : c.i === HOME ? [['A', 'SET']] : [['A+←→', 'CHANGE']]);
    return g;
  },
  input(app, ev) {
    const c = cur(app), [dr, dc] = MOVE[ev.dir] ?? [0, 0], d = JAM[c.i];
    switch (ev.type) {
      case 'move': c.i = walk(c.i, dr, dc); return true;
      case 'opt': if (dc) app.nextTrack(dc); return true;
      case 'edit':
        if (d) own(app)[d.key] = clamp(at(app, c.i) + { left: -1, right: 1, up: 10, down: -10 }[ev.dir], 0, 100);
        else if (c.i === SIZE) c.size = clamp(c.size + Math.sign(STEP[ev.dir]), 0, STOPS.length - 1);
        else if (c.i === GLIDE) { own(app); const j = app.project.band.jam; j.glide = GLIDES[clamp(GLIDES.indexOf(j.glide) + Math.sign(STEP[ev.dir]), 0, GLIDES.length - 1)]; }
        return true;
      case 'a': case 'aDouble': case 'aUp':
        // a break is played: it does not wait for the key to come up
        if (c.i === BREAK) { if (ev.type !== 'aUp') this.press(app, BREAK); c.pressed = false; return true; }
        if (tapped(c, ev)) this.press(app, c.i);
        return true;
      case 'del': if (d && at(app, c.i) !== 50) own(app)[d.key] = 50; return true;
      default: return false;
    }
  },
  press(app, i) {
    const c = cur(app), { player, project: p } = app;
    if (i === BREAK) {
      if (!player.playing || !p.band?.on) { app.msg(p.band?.on ? 'PRESS PLAY FIRST' : 'NO BAND YET. ADD ONE ON PAGE B'); return; }
      player.band.stopAll(STOPS[c.size]);
      app.recorder.press('break', player.band.halt?.back ? 'ENDS' : 'BEGINS');
    } else if (i === SIZE) c.size = (c.size + 1) % STOPS.length;
    else if (i === GLIDE) { own(app); const j = p.band.jam; j.glide = GLIDES[(GLIDES.indexOf(j.glide) + 1) % GLIDES.length]; }
    else if (i === ROW) {
      own(app);
      const { rows, ...song } = p.band.jam, r = rowOf(app);
      if (rows[r]) { delete rows[r]; app.msg(`ROW ${hex(r)} USES THE SONG SLIDERS AGAIN`); }
      else { rows[r] = Object.fromEntries(JAM.map(({ key }) => [key, song[key]])); app.msg(`THE SLIDERS NOW CHANGE ONLY ROW ${hex(r)}`); }
    } else if (i === HOME) { const o = own(app); for (const { key } of JAM) o[key] = 50; }
  },
  /** Touch: BREAK acts at once, the others are chosen first. */
  tap(app, id) {
    const c = cur(app), i = Number(id);
    if (i !== BREAK && c.i !== i) { c.i = i; return; }
    c.i = i;
    if (i > SIZE) app.snapshot();
    this.press(app, i);
  },
};

/** The cursor over the two columns and the lines below them. */
function walk(i, dr, dc) {
  if (i < 8) {
    const col = i >> 2, r = i & 3;
    if (dc) return clamp(col + dc, 0, 1) * 4 + r;
    if (dr < 0) return r ? i - 1 : HOME;
    return r < 3 ? i + 1 : col ? SIZE : BREAK;
  }
  if (dc) return i === BREAK && dc > 0 ? SIZE : (i === SIZE || i === GLIDE) && dc < 0 ? BREAK : i;
  if (dr > 0) return { [BREAK]: ROW, [SIZE]: GLIDE, [GLIDE]: ROW, [ROW]: HOME, [HOME]: 0 }[i];
  return { [BREAK]: 3, [SIZE]: 7, [GLIDE]: SIZE, [ROW]: BREAK, [HOME]: ROW }[i];
}
