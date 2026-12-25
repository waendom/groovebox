// PROJECT (above SONG): the current song. What belongs to its music stands here, everything else behind a door:
// RECORDING, TRANSFER, SYSTEM and LEARN (projectpages.js), LOAD, and VERSIONS (versions.js). It fits without scrolling:
// 14 rows and three empty lines fill the 17 lines, so a new setting goes onto one of those pages.
import { openVersions, renderVersions, versionInput } from './versions.js';
import { versionCount } from '../state/history.js';
import { Grid } from '../ui/grid.js';
import { keyName, SCALES } from '../state/scale.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { storage } from '../state/storage.js';
import { wrap } from './common.js';
import { randomName } from '../state/names.js';
import { rowsPage, number, choice, door, sure } from './rows.js';
import { recordingName, statusLine } from './projectpages.js';

const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.#';

/* ---------- the name window: EDIT on NAME opens it; under the name RANDOM, under that a keyboard ----------
   Arrows move (with EDIT held too: EDIT+↓ goes to RANDOM, EDIT+↓↓ into the keyboard). EDIT types the key
   or rolls a RANDOM name; OPT+EDIT deletes the letter before the cursor; OPT or OK closes. A computer
   keyboard types straight into the name while the window is open. */
const NAME_MAX = 12;
const KB = [[...'1234567890'], [...'QWERTYUIOP'], [...'ASDFGHJKL-'], [...'ZXCVBNM._#'], ['SPACE', 'DEL', 'OK']];
const KB_X = (r, c) => (r === 4 ? [2, 10, 16][c] : 2 + c * 2);
const KB_Y = (r) => 6 + r * 2;
const SPECIAL_UP = [1, 5, 8]; // row 4 keys sit under these columns of the row above

function nameTarget(app) { return app.ui.nameKb?.draft ?? app.project; }
function openName(app) {
  const p = nameTarget(app);
  app.snapshot?.({ type: 'edit' });
  app.ui.nameKb = { focus: 0, kr: 1, kc: 0, pos: Math.min(p.name.length, NAME_MAX) };
}
export function closeName(app) {
  const p = nameTarget(app);
  if (!app.ui.nameKb) return;
  const { draft, back } = app.ui.nameKb;
  p.name = p.name.trim() || (back ? '' : 'UNTITLED');
  app.ui.nameKb = null;
  if (draft && back) back(); // (a name for something that is no song: back to its page)
}
/** Type one character (or SPACE, DEL, OK) at the cursor. */
export function nameType(app, key) {
  const p = nameTarget(app), n = app.ui.nameKb;
  if (!n) return;
  let s = p.name;
  if (key === 'OK' && n.draft) {
    if (!p.name.trim() && !n.back) { app.msg('ENTER A VERSION NAME'); return; }
    n.back = null;
    closeName(app);
    n.done(p.name);
    return;
  }
  if (key === 'OK') { closeName(app); app.msg(`NAME "${p.name}"`); return; }
  if (key === 'DEL') { if (n.pos > 0) { s = s.slice(0, n.pos - 1) + s.slice(n.pos); n.pos--; } }
  else {
    const ch = key === 'SPACE' ? ' ' : key;
    if (!CHARS.includes(ch)) return;
    if (s.length < NAME_MAX) { s = s.slice(0, n.pos) + ch + s.slice(n.pos); n.pos++; }
    else if (n.pos < NAME_MAX) { s = s.slice(0, n.pos) + ch + s.slice(n.pos + 1); n.pos++; }
    else app.msg(`A NAME HAS AT MOST ${NAME_MAX} LETTERS`);
  }
  p.name = s;
}
/** RANDOM: a new name each time. */
export function nameRandom(app) {
  const p = nameTarget(app), n = app.ui.nameKb;
  p.name = randomName(p.name);
  if (n) { n.focus = 1; n.pos = p.name.length; }
  app.msg(`RANDOM NAME "${p.name}"`);
}
/** A key of a computer keyboard while the window is open; true when it was used. */
export function nameKeyboard(app, key) {
  if (!app.ui.nameKb) return false;
  if (key === 'Escape' && app.ui.nameKb.draft) { closeName(app); return true; }
  if (key === 'Escape' || key === 'Enter') { nameType(app, 'OK'); return true; }
  if (key === 'Backspace') { nameType(app, 'DEL'); return true; }
  if (key === 'Delete') { const n = app.ui.nameKb, s = nameTarget(app).name; nameTarget(app).name = s.slice(0, n.pos) + s.slice(n.pos + 1); return true; }
  if (key.length !== 1) return false; // arrows, Shift ... work as usual
  const ch = key === ' ' ? 'SPACE' : key.toUpperCase();
  if (ch === 'SPACE' || CHARS.includes(ch)) nameType(app, ch);
  return true; // any other letter (Ä, ß ...) is swallowed, so it does not play the piano
}
/** A tap on the window: the name, RANDOM or a key. */
export function nameTap(app, what) {
  const n = app.ui.nameKb;
  if (!n) return;
  if (what === 'name') { n.focus = 0; return; }
  if (what === 'random') { nameRandom(app); return; }
  const [r, c] = what.split(',').map(Number);
  n.focus = 2 + r; n.kr = r; n.kc = c;
  nameType(app, KB[r][c]);
}
function nameMove(app, dir) {
  const n = app.ui.nameKb, p = nameTarget(app);
  if (dir === 'down' || dir === 'up') {
    const f = clamp(n.focus + (dir === 'down' ? 1 : -1), 0, 2 + KB.length - 1);
    if (f >= 2) {
      const r = f - 2;
      if (n.focus >= 2) n.kc = r === 4 && n.kr === 3 ? Math.min(2, Math.floor((n.kc * 3) / 10)) : r === 3 && n.kr === 4 ? SPECIAL_UP[n.kc] : n.kc;
      n.kr = r;
      n.kc = clamp(n.kc, 0, KB[r].length - 1);
    }
    n.focus = f;
    return;
  }
  const s = dir === 'left' ? -1 : 1;
  if (n.focus === 0) n.pos = clamp(n.pos + s, 0, Math.min(p.name.length, NAME_MAX));
  if (n.focus >= 2) n.kc = wrap(n.kc + s, KB[n.kr].length);
}
function renderName(g, app) {
  const p = nameTarget(app), n = app.ui.nameKb;
  g.put(0, 1, n.path ? 'NAME' : n.draft ? 'VERSION' : 'NAME', n.focus === 0 ? 'h' : 'd');
  const s = p.name.padEnd(NAME_MAX).slice(0, NAME_MAX);
  [...s].forEach((ch, k) => g.put(9 + k, 1, ch === ' ' ? '·' : ch, k === n.pos && n.focus === 0 ? 'i c' : k === n.pos ? 'a' : ch === ' ' ? 'd' : 'h'));
  if (n.pos >= NAME_MAX && n.focus === 0) g.put(9 + NAME_MAX, 1, '▏', 'a');
  g.zone(9, 1, NAME_MAX, 1, 'Song name', 'data-nname="1"');
  g.put(0, 3, 'RANDOM', n.focus === 1 ? 'h b' : 'd').put(9, 3, ' NEW NAME ', n.focus === 1 ? 'i c' : 'a');
  g.zone(9, 3, 10, 1, 'Random name', 'data-nrand="1"');
  g.put(0, 5, 'KEYBOARD', n.focus >= 2 ? 'h b' : 'd');
  KB.forEach((row, r) => row.forEach((key, c) => {
    const x = KB_X(r, c), y = KB_Y(r), on = n.focus === 2 + r && n.kc === c;
    g.put(x, y, key, on ? 'i c' : key.length > 1 ? 'a' : 'h');
    g.zone(x, y, Math.max(2, key.length), 1, `Key ${key}`, `data-nkey="${r},${c}"`);
  }));
}

const count = (n, one, more) => (n === null ? '...' : n ? `${n} ${n === 1 ? one : more}` : 'NONE YET');
const page = rowsPage({
  id: 'project', path: 'PROJECT', width: 12, flush: true,
  cursor: (app) => app.ui.project,
  info: (app, row) => statusLine(app, row?.about),
  help: {
    about: 'SETTINGS OF THE CURRENT SONG. IT SAVES ITSELF IN THIS BROWSER; THE LINE AT THE BOTTOM SHOWS WHEN.',
    keys: [['A+ARROWS', 'CHANGE A VALUE'], ['A ON ▸', 'OPEN (B GOES BACK)'], ['A ON SAVE', 'PUT THE SONG INTO LOAD'], ['A A ON NEW', 'START AN EMPTY SONG'], ['A ON NAME', 'TYPE A NAME'],
      ['TRANSFER', 'AUDIO (WAV), SONG FILES'], ['SYSTEM', 'SETTINGS FOR THIS DEVICE'], ['LEARN', 'TOUR, MANUAL, DEMO SONGS'], ['SHIFT+DOWN', 'SONG']],
  },
  rows(app) {
    const { project: p, ui } = app, c = ui.project;
    return [
      { label: 'NAME', about: 'EDIT OPENS A KEYBOARD', value: p.name || 'UNTITLED', act: () => openName(app), hint: [['A', 'CHANGE THE NAME']] },
      number('TEMPO', '60 TO 240 BPM', { get: () => p.bpm, set: (v) => { p.bpm = v; app.engine.retime(); }, lo: 60, hi: 240, fmt: (v) => `${v.toFixed(1)} BPM` }),
      { label: 'KEY', about: 'ROOT AND SCALE OF THE SONG', value: keyName(p.key), hint: [['A+←→', 'ROOT'], ['A+↑↓', 'SCALE']], edit: (dir) => {
        if (dir === 'left' || dir === 'right') p.key.root = wrap(p.key.root + (dir === 'left' ? -1 : 1), 12);
        else p.key.scale = wrap(p.key.scale + (dir === 'up' ? 1 : -1), SCALES.length);
      } },
      number('SWING', 'DELAYS EVERY SECOND STEP', { get: () => p.swing, set: (v) => { p.swing = v; }, lo: 50, hi: 75, big: 5, fmt: (v) => `${v}%` }),
      choice('TRACKS', '16: TWO BANKS OF 8', [8, 16], p.tracks.length, (n) => app.setTracks(n), (n) => (n > 8 ? '16 IN TWO BANKS' : '8'), { hint: [['A', p.tracks.length > 8 ? 'BACK TO 8' : 'MAKE IT 16']] }),
      { ...door(app, 'RECORDING', 'CLICK, COUNT-IN, QUANTIZE', 'prec', recordingName(p)), gap: 1 },
      choice('LAUNCH', 'WHEN PERFORM CHANGES PARTS', [0, 1], p.rec.launch ? 1 : 0, (v) => { p.rec.launch = v; }, (v) => (v ? 'CHAIN END' : 'NEXT BAR')),
      { label: 'NEW', gap: 1, about: 'REPLACES THE CURRENT SONG', value: 'EMPTY SONG', quiet: true, hint: [['A', 'CONFIRM ×2']], act: () => { if (sure(app, c, 'NEW')) { app.loadProject('new'); app.msg('NEW EMPTY PROJECT'); } } },
      { ...door(app, 'LOAD', 'YOUR SAVED SONGS', 'projects', count(storage.projects().length, 'PROJECT', 'PROJECTS')), act: () => { ui.projects = { row: 0 }; app.go('projects'); } },
      { label: 'SAVE', about: storage.hasProject(p.name) ? 'UPDATES IT IN LOAD' : 'PUTS THE SONG INTO LOAD', value: 'SAVE NOW', quiet: true, act: () => app.saveCurrent(), hint: [['A', 'SAVE']] },
      { label: 'VERSIONS', about: 'EARLIER STATES OF THE SONG', value: count(versionCount(p.name, app.dirty), 'SAVED', 'SAVED'), opens: true, act: () => openVersions(app), hint: [['A', 'OPEN']] },
      door(app, 'TRANSFER', 'AUDIO (WAV), SONG FILES', 'transfer', 'IMPORT / EXPORT'),
      { ...door(app, 'SYSTEM', storage.info.persisted === false ? 'OPEN: KEEP YOUR SONGS SAFE' : 'DISPLAY, STORAGE, AUDIO', 'system', app.skin().toUpperCase()), gap: 1 },
      door(app, 'LEARN', 'NEW HERE? START WITH THIS', 'learn', 'TOUR / DEMOS'),
    ];
  },
});

export const project = {
  ...page,
  // in the name window every key that types is an edit; VERSIONS has its own way (main.js onInput)
  edits: (app, ev) => (app.ui.nameKb ? ['a', 'aDouble', 'edit', 'del'].includes(ev.type) : page.edits(app, ev)),
  render(app) {
    const { ui } = app;
    if (ui.versions && !ui.nameKb) return renderVersions(new Grid(), app);
    if (!ui.nameKb) return page.render(app);
    const g = new Grid();
    title(g, ui.nameKb.path ?? (ui.nameKb.draft ? 'PROJECT/VERSIONS/NAME' : 'PROJECT/NAME'));
    who(g, app);
    g.oy = 1;
    renderName(g, app);
    rightPanel(g, app, 'project');
    info(g, app, [[ui.nameKb.draft ? 'OK SAVES, OPT CANCELS' : 'EDIT TYPES, OPT+EDIT DELETES, OPT CLOSES', 'd']]);
    hints(g, [['ARROWS', 'MOVE'], ['A', ui.nameKb.focus === 1 ? 'NEW NAME' : 'TYPE']]);
    return g;
  },
  /** Leaving the page closes the name window. */
  context(app) { closeName(app); app.ui.versions = null; },
  input(app, ev) {
    const { project: p, ui } = app, c = ui.project;
    if (ui.nameKb) {
      const n = ui.nameKb;
      if (ev.type === 'move' || ev.type === 'edit') { nameMove(app, ev.dir); return true; }
      if (ev.type === 'a' || ev.type === 'aDouble') {
        if (n.focus === 1) nameRandom(app);
        else if (n.focus >= 2) nameType(app, KB[n.kr][n.kc]);
        return true;
      }
      if (ev.type === 'del') { nameType(app, 'DEL'); return true; }
      if (ev.type === 'b') { closeName(app); if (n.draft) return true; app.msg(`NAME "${p.name}"`); return true; }
      return ev.type === 'aUp';
    }
    if (ui.versions) return versionInput(app, ev, (done) => {
      ui.nameKb = { focus: 0, kr: 1, kc: 0, pos: 0, draft: { name: '' }, done };
    });
    // NAME opens as EDIT goes down: held, the arrows already move in the window
    if (c.row === 0 && (ev.type === 'a' || ev.type === 'aDouble')) { openName(app); return true; }
    return page.input(app, ev);
  },
};
