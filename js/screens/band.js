// BAND (map: B below RHYTHM), the musicians: a ready-made band, whether it plays and listens, and one page further
// PLAYER (who plays the instrument of this track, musician.js), TAKE (keep what was heard, take.js) and its parts:
// CONNECTIONS (one at a time), HARMONY (chords per song row), FORM (what is agreed per song row), CONDUCTOR.
// State: p.band (state/band.js). Nothing on these pages decides a note: they only change what the band
// goes by from the next beat on.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { NOTE_NAMES } from '../state/scale.js';
import { bandOf } from '../state/band.js';
import { PLAY_MODES } from '../ensemble/random.js';
import { HOWS, WINDOWS } from '../ensemble/listen.js';
import { STYLES, planBand, applyBand, bandSong, roster, rowBars, chordsFor } from '../ensemble/setup.js';
import { styleOf } from '../ensemble/styles.js';
import { CHORD_NAMES, chordLabel, chordRow } from '../ensemble/harmony.js';
import { voicing } from '../state/chords.js';
import { heardBars } from '../ensemble/take.js';
import { BREAKS, conduct } from '../ensemble/form.js';
import { setKnob, knobOf, knobState, TM_LENGTHS } from '../state/turing.js';
import { rowsPage, number, choice, door, marks, tapped, willEdit } from './rows.js';
import { instHere } from './turing.js';

const nameOf = (p, inst) => (inst == null ? '--' : `${hex(inst)} ${(p.instruments[inst]?.name ?? '').slice(0, 8)}`);
const roleOf = (p, inst) => p.band?.players[inst]?.role ?? 'WRITTEN';
/** Everyone who can be heard: the players and the other instruments of the song. */
const voices = (p) => [...new Set([...roster(p).map((x) => x.inst), ...Object.keys(p.instruments).map(Number)])];

export const band = rowsPage({
  id: 'band', path: 'BAND',
  help: {
    about: 'THE MUSICIANS. A BAND SET LOOKS FOR PARTS YOU HAVE AND ADDS THE MISSING ONES. THEN PLAY.',
    keys: [['A ON BAND SET', 'PUT IT INTO THIS SONG'], ['PLAYER', 'WHO PLAYS THIS TRACK'], ['TAKE', 'KEEP THE BARS YOU HEARD'], ['LISTENING OFF', 'EVERYBODY PLAYS ALONE'], ['REPEAT', 'THE SAME EVERY TIME'], ['EVOLVE', 'CHANGES BIT BY BIT'], ['FREE JAM', 'NEW EVERY TIME'],
      ['A ON NEW DICE', 'ANOTHER VERSION OF ALL'], ['A ON NEW SONG', 'YOUR SONG IS SAVED'], ['B+LEFT/RIGHT', 'PREV/NEXT TRACK'], ['SHIFT+LEFT', 'JAM: ALL AT ONCE']],
  },
  rows(app) {
    const { project: p, ui } = app, b = p.band, c = (ui.band ??= {}).band ??= { row: 0 };
    c.style ??= b?.style ?? STYLES[0].id;
    const style = styleOf(c.style);
    const n = b ? Object.keys(b.players).length : 0;
    const rows = [choice('BAND SET', style.about, STYLES.map((s) => s.id), c.style, (v) => { c.style = v; }, String, {
      act: () => {
        const plan = planBand(p, c.style, ui.song.row);
        if (plan.error) { app.msg(plan.error); return; }
        applyBand(p, plan);
        app.engine.reload?.();
        const lost = plan.left.length;
        app.msg(lost ? `NO TRACK FOR ${plan.left.map((x) => x.role).join(' ')}${p.tracks.length > 8 ? '' : ': TRY 16 (PROJECT)'}` : `${plan.use.length} OF YOUR PARTS, ${plan.add.length} NEW. PRESS PLAY`);
      }, hint: [['A', 'PUT IT IN'], ['A+←→', 'WHICH']],
    })];
    rows.push(choice('PLAYERS', n ? `${n} INSTRUMENTS HAVE A PLAYER` : 'NOBODY HAS A ROLE YET', [0, 1], b?.on ?? 0, (v) => { bandOf(p).on = v; }, (v) => (v ? 'PLAY' : 'OFF'), { cls: b?.on ? 'a' : 'd', gap: 1 }));
    rows.push(choice('LISTENING', b?.play ?? 1 ? 'THEY GO BY EACH OTHER (SEE CONNECTIONS)' : 'EACH PLAYS THE SAME WITHOUT THE OTHERS', [0, 1], b?.play ?? 1, (v) => { bandOf(p).play = v; }, (v) => (v ? 'ON' : 'OFF')));
    rows.push(choice('EVERY PASS', { REPEAT: 'THE SAME NOTES EVERY TIME ROUND', EVOLVE: 'IDEAS CHANGE A LITTLE, PASS BY PASS', 'FREE JAM': 'NEVER THE SAME TWICE. TAKE WHAT YOU LIKE' }[b?.mode ?? 'REPEAT'], PLAY_MODES, b?.mode ?? 'REPEAT', (v) => { bandOf(p).mode = v; }));
    rows.push({ label: 'NEW DICE', value: `NO. ${b?.seed ?? p.seed ?? 1}`, about: 'ANOTHER VERSION OF EVERYTHING THEY PLAY', act: () => { const x = bandOf(p); x.seed = (x.seed % 9999) + 1; }, edit: (dir) => { const x = bandOf(p); x.seed = clamp(x.seed + { left: -1, right: 1, up: 10, down: -10 }[dir], 1, 9999); }, hint: [['A', 'NEXT'], ['A+←→', '±1']] });
    const row = ui.song.row, chords = chordRow(p, row), links = b?.links.length ?? 0;
    const mine = b?.players[instHere(app)];
    rows.push({ ...door(app, 'PLAYER', 'WHO PLAYS THIS TRACK, AND HOW FREELY', 'plr', `T${ui.track + 1} ${mine?.role ?? 'NOBODY'}`), gap: 1, cls: mine ? 'h' : 'd' });
    rows.push({ ...door(app, 'CAST', 'WHO PLAYS WHERE: ALL TRACKS AND ROLES', 'bcast', n ? `${n} IN THE BAND` : 'NOBODY YET'), cls: n ? 'h' : 'd' });
    rows.push({ ...door(app, 'CONNECTIONS', 'WHO LISTENS TO WHOM, AND HOW MUCH', 'blinks', links ? String(links) : 'NONE'), cls: links ? 'h' : 'd' });
    rows.push({ ...door(app, 'HARMONY', 'THE CHORDS OF A SONG ROW', 'bchords', chords === null ? 'YOUR KEY' : `ROW ${hex(chords)}`), cls: chords === null ? 'd' : 'h' });
    rows.push({ ...door(app, 'FORM', 'BREAKS, FILLS, SOLOS, PER SONG ROW', 'bform', b?.form[row] ? `ROW ${hex(row)} SET` : 'FREE'), cls: b?.form[row] ? 'h' : 'd' });
    rows.push({ ...door(app, 'CONDUCTOR', 'A TURING MACHINE THAT LEADS THE FORM', 'bcond', b?.cond.on ? 'ON' : 'OFF'), cls: b?.cond.on ? 'a' : 'd' });
    const heard = heardBars(app.player.band).length;
    rows.push({ ...door(app, 'TAKE', 'KEEP THE BARS YOU JUST HEARD', 'btake', heard ? `${heard} BAR${heard > 1 ? 'S' : ''} HEARD` : 'NOTHING YET'), gap: 1, cls: heard ? 'h' : 'd' });
    rows.push({ label: 'NEW SONG', value: `WITH ${c.style}`, gap: 1, about: 'YOUR SONG IS SAVED FIRST, THEN IT OPENS', hint: [['A ×2', 'OPEN']],
      act: () => { if (!(performance.now() - (c.sure ?? -1e9) < 2500)) { c.sure = performance.now(); app.msg('EDIT AGAIN: SAVE THIS SONG AND OPEN THE BAND'); return; } c.sure = null; app.openBand(bandSong(c.style)); } });
    return rows;
  },
});

/** One connection per view: who hears whom, what it does with it, how much, over how long. */
export const blinks = rowsPage({
  id: 'blinks', path: 'BAND/CONNECTIONS', parent: 'band',
  help: {
    about: 'ONE CONNECTION: A PLAYER LISTENS TO ANOTHER ONE, OR TO A PART YOU WROTE.',
    keys: [['PLAY WITH', 'HITS TOGETHER'], ['MAKE ROOM', 'LESS WHILE THE OTHER PLAYS'], ['ANSWER', 'TAKES UP WHAT WAS PLAYED'], ['FOLLOW LOUDNESS', 'LOUD WITH IT, SOFT WITH IT'], ['AGAINST', 'BETWEEN ITS HITS'], ['HOW MUCH 0', 'AS IF IT WERE NOT THERE'], ['A+B', 'REMOVE THE CONNECTION'], ['B', 'BACK']],
  },
  sub: (app) => { const n = app.project.band?.links.length ?? 0, c = app.ui.band?.blinks; return n ? `${clamp(c?.at ?? 0, 0, n - 1) + 1} OF ${n}` : ''; },
  rows(app) {
    const { project: p } = app, b = bandOf0(p), c = (app.ui.band ??= {}).blinks ??= { row: 0 };
    const links = b.links, l = links[c.at = clamp(c.at ?? 0, 0, Math.max(0, links.length - 1))];
    const add = () => { const x = bandOf(p), list = voices(p), who = instHere(app) ?? list[0]; const from = list.find((i) => i !== who); if (who == null || from == null) { app.msg('TWO INSTRUMENTS ARE NEEDED'); return; } x.links.push({ a: from, b: who, how: 0, amt: 60, win: 1, on: 1 }); c.at = x.links.length - 1; c.row = 1; };
    if (!l) return [{ label: 'NEW', value: 'A CONNECTION', about: 'NOBODY LISTENS TO ANYBODY YET', act: add, hint: [['A', 'MAKE ONE']] }];
    const all = voices(p);
    const who = (k, label, text) => choice(label, text, all, l[k], (v) => { const o = k === 'a' ? 'b' : 'a'; if (v === l[o]) l[o] = l[k]; l[k] = v; }, (v) => `${roleOf(p, v)}`, { info: () => [[nameOf(p, l[k]), 'h'], [k === 'b' && !p.band.players[l.b] ? '  HAS NO PLAYER, SO IT CANNOT LISTEN' : `  ${text}`, k === 'b' && !p.band.players[l.b] ? 'a' : 'd']] });
    const rows = [
      choice('SHOW', 'WHICH CONNECTION. EDIT+←→ THE NEXT ONE', links.map((_, i) => i), c.at, (v) => { c.at = v; }, (v) => `NO. ${v + 1}`),
      { ...who('b', 'LISTENER', 'WHO REACTS'), gap: 5 }, who('a', 'HEARS', 'WHO IS LISTENED TO'),
      choice('DOES', ['HITS WHERE THE OTHER ONE HITS', 'PLAYS LESS AND SHORTER WHILE IT PLAYS', 'TAKES UP ITS RHYTHM WHEN IT IS OVER', 'LOUD WHEN IT IS LOUD, SOFT WHEN SOFT', 'PLAYS WHERE THE OTHER ONE DOES NOT'][l.how], HOWS.map((_, i) => i), l.how, (v) => { l.how = v; }, (v) => HOWS[v]),
      number('HOW MUCH', '0: AS IF THIS CONNECTION WERE NOT THERE', { get: () => l.amt, set: (v) => { l.amt = v; }, picture: true }),
      choice('OVER', 'HOW MUCH OF THE PAST COUNTS', WINDOWS.map((_, i) => i), l.win, (v) => { l.win = v; }, (v) => WINDOWS[v]),
      choice('SWITCH', 'OFF KEEPS IT, BUT NOBODY REACTS', [0, 1], l.on, (v) => { l.on = v; }, (v) => (v ? 'ON' : 'OFF'), { cls: l.on ? 'a' : 'd' }),
      { label: 'NEW', value: 'A CONNECTION', about: 'FOR THE INSTRUMENT OF THIS TRACK', act: add, gap: 1, hint: [['A', 'MAKE ONE']] },
      { label: 'REMOVE', value: 'THIS ONE', about: 'IT GOES, THE OTHERS STAY', act: () => { links.splice(c.at, 1); c.row = 0; app.msg('CONNECTION REMOVED'); }, hint: [['A', 'REMOVE']] },
    ];
    for (const r of rows) r.del ??= () => { links.splice(c.at, 1); app.msg('CONNECTION REMOVED'); };
    return rows;
  },
  draw(app, g) {
    const { project: p } = app, l = p.band?.links[app.ui.band?.blinks?.at ?? 0];
    if (!l) return;
    // the picture: who is heard, the way, who reacts
    const from = roleOf(p, l.a), to = roleOf(p, l.b), on = l.on && l.amt && p.band.play;
    g.put(0, 4, from, 'h').put(28 - to.length, 4, to, 'h b');
    const w = 28 - from.length - to.length - 2, n = Math.max(1, Math.round((l.amt / 100) * (w - 1)));
    g.put(from.length + 1, 4, '─'.repeat(w - 1), 'd').put(from.length + 1, 4, '─'.repeat(on ? n : 0), on ? 'a' : 'd').put(28 - to.length - 2, 4, '▸', on ? 'a' : 'd');
    g.put(0, 5, nameOf(p, l.a), 'd').put(28 - nameOf(p, l.b).length, 5, nameOf(p, l.b), 'd');
  },
});
const bandOf0 = (p) => p.band ?? { links: [], chords: {}, form: {}, players: {}, cond: {} };

/* ---------- chords per song row ---------- */
const SHOWN = 8;
export const bchords = {
  help: {
    about: 'CHORDS OF A SONG ROW, A BAR A LINE, ONE OR TWO A BAR. ROWS BELOW GO ON WITH THEM.',
    keys: [['A', 'THE CHORD BEFORE AGAIN'], ['A+LEFT/RIGHT', 'ROOT'], ['A+UP/DOWN', 'KIND OF CHORD'], ['A+B', 'THE LAST ONE GOES ON'], ['B+UP/DOWN', 'PREV/NEXT SONG ROW'], ['NOTE PAGE, CHD', 'WRITE CHORDS INTO A PHRASE'], ['B', 'BACK']],
  },
  ...(() => {
    const rows = (app) => {
      const { project: p, ui } = app, c = (ui.band ??= {}).bchords ??= { row: 0, col: 0, top: 0 };
      const row = ui.song.row, own = p.band?.chords[row], from = chordRow(p, row), at = own ?? (from === null ? null : p.band.chords[from]);
      return { p, ui, c, row, own, from, at, len: own?.len ?? at?.len ?? Math.max(1, Math.min(16, rowBars(p, row))) };
    };
    /** The row's own chords, made from what counts there when it is changed first. */
    const edit = (app) => { const { p, row, at, len } = rows(app); return bandOf(p).chords[row] ??= at ? JSON.parse(JSON.stringify(at)) : { len, list: [] }; };
    const HEAD = 3; // ROW, BARS, FROM
    return {
      mergeEdits: true,
      edits: (app, ev) => willEdit(rows(app).c, ev),
      render(app) { return drawChords(app, rows(app), HEAD); },
      input(app, ev) {
        const x = rows(app), { c, p, ui } = x, n = HEAD + x.len;
        c.row = clamp(c.row, 0, n - 1);
        const bar = c.row - HEAD, at = bar * 16 + c.col * 8;
        const find = (l) => l.list.find((y) => y.at === at), before = (l) => [...l.list].filter((y) => y.at < at).at(-1) ?? l.list.at(-1);
        switch (ev.type) {
          case 'move':
            if (ev.dir === 'left' || ev.dir === 'right') { if (bar >= 0) c.col = ev.dir === 'left' ? 0 : 1; } else c.row = (c.row + (ev.dir === 'up' ? n - 1 : 1)) % n;
            return true;
          case 'opt':
            if (ev.dir === 'up' || ev.dir === 'down') { ui.song.row = clamp(ui.song.row + (ev.dir === 'up' ? -1 : 1), 0, 63); return true; }
            app.nextTrack(ev.dir === 'left' ? -1 : 1);
            return true;
          case 'edit': {
            const s = ev.dir === 'left' || ev.dir === 'down' ? -1 : 1, lr = ev.dir === 'left' || ev.dir === 'right';
            if (c.row === 0) { ui.song.row = clamp(ui.song.row + s, 0, 63); return true; }
            if (c.row === 1) { const l = edit(app); l.len = clamp(l.len + s, 1, 16); if (!l.list.length) delete p.band.chords[x.row]; return true; }
            if (c.row === 2) { const b = bandOf(p), list = [null, 0, 1, 2, 3, 4, 5, 6, 7]; b.part = list[(list.indexOf(b.part) + s + 9) % 9]; return true; }
            const l = edit(app), y = find(l) ?? (() => { const z = { at, ...(({ r, n: k }) => ({ r, n: k }))(before(l) ?? { r: p.key?.root ?? 0, n: 'MIN7' }) }; l.list.push(z); l.list.sort((a, b) => a.at - b.at); return z; })();
            if (lr) y.r = (y.r + s + 12) % 12; else y.n = CHORD_NAMES[(CHORD_NAMES.indexOf(y.n) + (ev.dir === 'up' ? 1 : CHORD_NAMES.length - 1)) % CHORD_NAMES.length];
            hearChord(app, y);
            return true;
          }
          case 'a': case 'aDouble': case 'aUp': {
            if (!tapped(c, ev)) return true;
            if (c.row === 2 || c.row === 0) return true;
            if (c.row === 1) { const s = styleOf(bandOf(p).style ?? app.ui.band.band?.style ?? 'JAZZ'); p.band.chords[x.row] = chordsFor(s, p.key); app.msg(`CHORDS OF ${s.id}`); return true; }
            const l = edit(app), y = find(l);
            if (y) { hearChord(app, y); return true; }
            const z = before(l) ?? { r: p.key?.root ?? 0, n: 'MIN7' };
            l.list.push({ at, r: z.r, n: z.n }); l.list.sort((a, b) => a.at - b.at);
            hearChord(app, z);
            return true;
          }
          case 'del': {
            if (bar < 0) { if (c.row === 1 && p.band?.chords[x.row]) { delete p.band.chords[x.row]; app.msg('NO CHORDS OF ITS OWN: THE ROW GOES ON'); } return true; }
            const l = edit(app); l.list = l.list.filter((y) => y.at !== at);
            if (!l.list.length) delete p.band.chords[x.row];
            return true;
          }
          case 'b': app.go('band'); return true;
          default: return false;
        }
      },
      tap(app, id) {
        const x = rows(app), [r, col] = id.split('.').map(Number);
        if (x.c.row === r && (col === undefined || Number.isNaN(col) || x.c.col === col)) { app.snapshot(); x.c.pressed = true; this.input(app, { type: 'aUp', tap: true }); } else Object.assign(x.c, { row: r, ...(Number.isNaN(col) || col === undefined ? {} : { col }) });
      },
    };
  })(),
};
/** A chord as the keys of the band would hold it, short, on the preview track. */
function hearChord(app, c) {
  const { project: p } = app;
  const inst = roster(p).find((x) => ['KEYS', 'PAD', 'GUITAR', 'STRINGS'].includes(x.role))?.inst;
  if (inst == null) return;
  const at = 60 + ((c.r + 6) % 12) - 6;
  app.hearNotes(inst, voicing(c.n, at));
}
function drawChords(app, x, HEAD) {
  const { p, ui, c, row, own, from, at, len } = x, g = new Grid();
  c.row = clamp(c.row, 0, HEAD + len - 1);
  title(g, 'BAND/HARMONY', `ROW ${hex(row)}`);
  who(g, app, { extra: p.key?.scale ? [['KEY ', 'd'], [NOTE_NAMES[p.key.root], '']] : [['NO KEY', 'd']] });
  const put = (i, y, label, value, cls = 'h') => { const on = c.row === i; g.put(0, y, label, on ? 'h b' : 'd').put(11, y, value, on ? 'i c' : cls).zone(0, y, 28, 1, label, `data-tap="${i}"`); };
  put(0, 2, 'SONG ROW', `${hex(row)}  ${rowBars(p, row)} BAR${rowBars(p, row) > 1 ? 'S' : ''}`);
  put(1, 3, 'LENGTH', `${len} BAR${len > 1 ? 'S' : ''}`, own ? 'h' : 'd');
  const part = p.band?.part ?? null;
  put(2, 4, 'IN PERFORM', part === null ? 'THE SONG LEADS' : `T${part + 1} LEADS`, 'd');
  const e = ui.play, here = app.player.playing && e && e.mode === 'song' && e.row === row ? (app.player.band.here?.bar ?? e.crow) % len : -1;
  const bar = Math.max(0, c.row - HEAD);
  c.top = clamp(c.top, Math.max(0, bar - SHOWN + 1), Math.min(bar, Math.max(0, len - SHOWN)));
  g.put(0, 6, 'BAR', 'd').put(5, 6, 'BEAT 1', 'd').put(17, 6, 'BEAT 3', 'd');
  for (let i = 0; i < Math.min(SHOWN, len); i++) {
    const b = c.top + i, y = 7 + i;
    g.put(0, y, String(b + 1).padStart(2), b === here ? 'i' : b === bar && c.row >= HEAD ? 'h b' : 'd');
    for (let col = 0; col < 2; col++) {
      const z = at?.list.find((q) => q.at === b * 16 + col * 8), on = c.row === HEAD + b && c.col === col;
      g.put(5 + col * 12, y, z ? chordLabel(z) : '---', on ? 'i c' : z ? (own ? 'h' : '') : 'd').zone(5 + col * 12, y, 11, 1, `Bar ${b + 1}`, `data-tap="${HEAD + b}.${col}"`);
    }
  }
  if (len > SHOWN) g.put(0, 15, `${c.top + 1}-${c.top + SHOWN} OF ${len}`, 'd');
  rightPanel(g, app, 'bchords');
  const line = c.row === 0 ? 'WHICH ROW OF THE SONG (ALSO OPTION+↑↓)' : c.row === 1 ? 'BARS UNTIL THEY START AGAIN' : c.row === 2 ? 'WHOSE CHAIN SAYS WHERE WE ARE, IN PERFORM'
    : !at ? 'NO CHORDS: THE KEY OF THE SONG COUNTS' : own ? 'EMPTY PLACES GO ON WITH THE CHORD BEFORE' : `FROM ROW ${hex(from)}. A CHANGE MAKES THEM ITS OWN`;
  info(g, app, [[line, 'd']]);
  hints(g, c.row === 0 ? [['A+←→', 'ROW']] : c.row === 1 ? [['A+←→', 'BARS'], ['A', 'SET'], ['A+B', 'NONE']] : c.row === 2 ? [['A+←→', 'TRACK']] : [['A+←→', 'ROOT'], ['A+↑↓', 'KIND'], ['A+B', 'EMPTY']]);
  return g;
}

/* ---------- the form by hand, per song row ---------- */
export const bform = rowsPage({
  id: 'bform', path: 'BAND/FORM', parent: 'band', sub: (app) => `ROW ${hex(app.ui.song.row)}`,
  help: {
    about: 'WHAT IS AGREED FOR A SONG ROW. AUTO: THE CONDUCTOR DECIDES, OR NOTHING SPECIAL HAPPENS.',
    keys: [['A+LEFT/RIGHT', 'CHANGE'], ['A+B', 'BACK TO AUTO'], ['BREAK', 'ALL STOP BEFORE THE END'], ['FILL', 'ONE PLAYER FILLS THE END'], ['SOLO', 'ONE LEADS, OTHERS MAKE ROOM'], ['RESTS', 'ONE PLAYER SITS THE ROW OUT'], ['B', 'BACK']],
  },
  rows(app) {
    const { project: p, ui } = app, row = ui.song.row, f = p.band?.form[row] ?? {}, list = roster(p).map((x) => x.inst);
    const set = (k, v) => { const b = bandOf(p), x = b.form[row] ??= {}; if (v === undefined) delete x[k]; else x[k] = v; if (!Object.keys(x).length) delete b.form[row]; };
    const names = (v) => (v === undefined ? 'AUTO' : v === -1 ? 'NOBODY' : `${roleOf(p, v)} ${hex(v)}`);
    const auto = (k) => ({ del: () => set(k, undefined) });
    return [
      number('SONG ROW', 'WHICH ROW OF THE SONG', { get: () => row, set: (v) => { ui.song.row = v; }, lo: 0, hi: 63, big: 16, fmt: hex }),
      { ...number('INTENSITY', 'HOW MUCH EVERYBODY PLAYS', { get: () => f.int ?? 60, set: (v) => set('int', v), step: 5, fmt: (v) => (f.int === undefined ? 'AUTO' : String(v)), picture: f.int !== undefined }), gap: 1, ...auto('int') },
      choice('BREAK', f.brk ? 'ONLY YOUR NOTES AND THE FILL ARE LEFT' : 'NOBODY STOPS AT THE END OF THIS ROW', [undefined, ...BREAKS], f.brk, (v) => set('brk', v), (v) => (v === undefined ? 'AUTO' : v ? `LAST ${v} STEPS` : 'NONE'), auto('brk')),
      choice('FILL', 'WHO LEADS OUT OF THE ROW', [undefined, -1, ...list], f.fill, (v) => set('fill', v), names, auto('fill')),
      choice('SOLO', 'WHO LEADS IN THIS ROW', [undefined, ...list], f.lead, (v) => set('lead', v), names, auto('lead')),
      choice('RESTS', 'WHO DOES NOT PLAY IN THIS ROW', [undefined, ...list], f.out?.[0], (v) => set('out', v === undefined ? undefined : [v]), (v) => (v === undefined ? 'NOBODY' : names(v)), auto('out')),
    ];
  },
  input(app, ev) {
    if (ev.type !== 'opt' || (ev.dir !== 'up' && ev.dir !== 'down')) return false;
    app.ui.song.row = clamp(app.ui.song.row + (ev.dir === 'up' ? -1 : 1), 0, 63);
    return true;
  },
});

/* ---------- the conductor ---------- */
export const bcond = rowsPage({
  id: 'bcond', path: 'BAND/CONDUCTOR', parent: 'band',
  help: {
    about: 'A TURING MACHINE THAT MOVES ONCE EVERY FOUR BARS AND LEADS THE FORM. WHAT FORM SAYS COMES FIRST.',
    keys: [['CHANGE', 'HOW FAR IT MAY GO'], ['KNOB LOCKED', 'THE SAME PLAN COMES BACK'], ['A ON KNOB', 'LOCK OR LET IT DRIFT'], ['A ON REGISTER', 'ANOTHER PLAN'], ['B', 'BACK']],
  },
  rows(app) {
    const { project: p } = app, d = p.band?.cond ?? { on: 0, reg: 0, len: 8, knob: 100, rnd: 0, dbl: 0, change: 50 };
    const set = (f) => f(bandOf(p).cond);
    return [
      choice('CONDUCTOR', d.on ? 'CHANGES THE FORM EVERY FOUR BARS' : 'NOBODY LEADS; FORM AND CONNECTIONS COUNT', [0, 1], d.on, (v) => set((x) => { x.on = v; }), (v) => (v ? 'ON' : 'OFF'), { cls: d.on ? 'a' : 'd' }),
      { ...number('CHANGE', 'SMALL: LOUDNESS. LARGE: SOLOS, BREAKS, CHORDS', { get: () => d.change, set: (v) => set((x) => { x.change = v; }), picture: true }), gap: 1 },
      { ...number('KNOB', knobState(knobOf(d)) === 'LOCKED' ? 'ITS PLAN COMES BACK EVERY TIME' : 'ITS PLAN DRIFTS WITH EVERY SECTION', { get: () => knobOf(d), set: (v) => set((x) => setKnob(x, v)), lo: -100, hi: 100, step: 5, big: 20, fmt: (v) => knobState(v) }), act: () => set((x) => setKnob(x, knobOf(x) >= 97 ? 50 : 100)) },
      number('LENGTH', 'SECTIONS BEFORE ITS PLAN COMES AGAIN', { get: () => TM_LENGTHS.indexOf(d.len), set: (v) => set((x) => { x.len = TM_LENGTHS[v]; }), lo: 0, hi: TM_LENGTHS.length - 1, big: 2, fmt: (v) => `${TM_LENGTHS[v] ?? d.len} SECTIONS` }),
      { label: 'REGISTER', value: Array.from({ length: 16 }, (_, i) => ((d.reg >> i) & 1 ? '●' : '○')).join(''), about: 'ITS PLAN. EDIT DEALS ANOTHER ONE', act: () => set((x) => { x.reg = (Math.imul(x.reg, 0x6255) + 0x3619) & 0xffff || 0x5a5a; }), hint: [['A', 'ANOTHER PLAN']] },
    ];
  },
  draw(app, g, y) {
    const { project: p } = app, b = p.band;
    if (!b?.cond.on) return;
    // what it wants in the next sections, as it would come from the start of the song
    g.put(0, y + 1, 'SECTION', 'd').put(9, y + 1, 'HOW MUCH', 'd').put(18, y + 1, 'SOLO', 'd');
    const now = app.player.playing ? app.player.band.here?.form.sect ?? -1 : -1;
    for (let s = 0; s < 4; s++) {
      const x = conduct(b.cond, s, roster(p), b.seed, 0), on = s === now;
      g.put(0, y + 2 + s, `${s + 1}`, on ? 'i' : 'd').put(9, y + 2 + s, marks(x.int, 8), on ? 'a' : 'd').put(18, y + 2 + s, x.lead != null ? hex(x.lead) : '--', on ? 'h' : 'd');
      g.put(23, y + 2 + s, x.brk ? 'BREAK' : x.out != null ? `NO ${hex(x.out)}` : '', on ? 'h' : 'd');
    }
  },
});
