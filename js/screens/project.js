// PROJECT (above SONG): name, tempo, swing, display, save / load / new / demo.  PROJECTS: saved list.
import { openVersions, renderVersions, versionInput } from './versions.js';
import { Grid } from '../ui/grid.js';
import { keyName, SCALES } from '../state/scale.js';
import { DEMOS } from '../state/demos.js';
import { firstCall } from '../ensemble/firstcall.js';
import { longTides } from '../state/tides.js';
import { movingParts } from '../ensemble/moving.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { storage } from '../state/storage.js';
import { wrap } from './common.js';
import { randomName } from '../state/names.js';
import { strength } from '../state/steps.js';

const SKINS = ['lcd', 'vfd', 'crt'];
const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.#';
const ROWS = ['NAME', 'TEMPO', 'SWING', 'CLICK', 'COUNT-IN', 'QUANTIZE', 'LAUNCH', 'KEY', 'TRACKS', 'DISPLAY', 'VIBRATE', 'SAVE', 'LOAD', 'EXPORT', 'IMPORT', 'NEW', 'DEMO', 'TOUR', 'STORAGE', 'AUDIO', 'SELF TEST', 'VERSIONS'];
const ABOUT = [
  'NAME OF THE SONG (USED WHEN SAVING)', 'TEMPO IN BPM', 'SHIFTS EVERY SECOND STEP',
  'CLICK: OFF, WHILE REC IS ARMED, OR ALWAYS', 'BARS OF CLICKS FIRST. REC×2 STARTS WITH IT',
  '0% FREE TIMING. 100% SNAPS TO THE GRID', 'PERFORM: START AT NEXT BAR OR CHAIN END',
  'SONG KEY: EDIT+←→ ROOT, EDIT+↑↓ SCALE', '8, OR 16 IN TWO BANKS (A 1-8, B 9-16)', 'LCD, VFD OR AMBER CRT', 'SHORT BUZZ ON EACH KEY (THIS DEVICE)',
  'SAVE THIS PROJECT IN THE BROWSER', 'OPEN A SAVED PROJECT',
  'AS A FILE, A WAV OR SINGLE CHANNELS', 'OPENS A SONG FILE, ADDS IT TO YOUR LIST',
  'START AN EMPTY PROJECT', 'ONE OF THE DEMO SONGS, AT RANDOM', 'A SHORT TOUR ON A DEMO, YOUR SONG STAYS',
  'KEPT = BROWSER KEEPS IT. EDIT ASKS AGAIN',
  'SOUND CRACKLES? EDIT RESTARTS THE AUDIO',
  'CHECKS THIS DEVICE, SOUND AND LOAD', 'SAVE A VERSION OR RESTORE AS A COPY',
];
const CLICK = ['OFF', 'REC', 'ON'];
/** KEPT when the browser promised to keep this site's data, AT RISK when it may clear it. */
function storageLabel() {
  const { persisted, usage } = storage.info;
  const mb = usage === null ? '' : `, ${(usage / 1048576).toFixed(1)} MB`;
  return (persisted ? 'KEPT' : persisted === false ? 'AT RISK' : 'UNKNOWN') + mb;
}
const R = Object.fromEntries(ROWS.map((r, i) => [r, i]));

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
  p.name = p.name.trim() || 'UNTITLED';
  app.ui.nameKb = null;
}
/** Type one character (or SPACE, DEL, OK) at the cursor. */
export function nameType(app, key) {
  const p = nameTarget(app), n = app.ui.nameKb;
  if (!n) return;
  let s = p.name;
  if (key === 'OK' && n.draft) {
    if (!p.name.trim()) { app.msg('ENTER A VERSION NAME'); return; }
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
  g.put(0, 1, n.draft ? 'VERSION' : 'NAME', n.focus === 0 ? 'h' : 'd');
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

function confirm(app, row) {
  const c = app.ui.project;
  if (c.confirm === row && performance.now() < c.until) { c.confirm = null; return true; }
  c.confirm = row; c.until = performance.now() + 2500;
  app.msg('PRESS EDIT AGAIN TO CONFIRM');
  return false;
}

export const project = {
  help: {
    about: 'SONG SETTINGS AND STORAGE. YOUR WORK IS ALSO AUTOSAVED IN THIS BROWSER.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A+ARROWS', 'CHANGE VALUE'], ['A ON NAME', 'NAME: RANDOM, KEYBOARD'],
      ['CLICK, COUNT-IN', 'LIVE RECORDING HELPERS'], ['A ON SAVE/LOAD', 'SAVE / OPEN LIST'], ['A ON EXPORT', 'EXPORT WINDOW'],
      ['A ON VERSIONS', 'SAVE / RESTORE COPIES'], ['A ON IMPORT', 'OPEN A SONG FILE'], ['A A ON NEW/DEMO', 'CONFIRM'], ['A ON TOUR', 'SHOW THE TOUR AGAIN'], ['SHIFT+DOWN', 'SONG']],
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.project;
    const g = new Grid();
    if (ui.versions && !ui.nameKb) return renderVersions(g, app);
    title(g, 'PROJECT');
    who(g, app);
    g.oy = 1;
    if (ui.nameKb) {
      renderName(g, app);
      rightPanel(g, app, 'project');
      info(g, app, [[ui.nameKb.draft ? 'OK SAVES, OPT CANCELS' : 'EDIT TYPES, OPT+EDIT DELETES, OPT CLOSES', 'd']]);
      hints(g, [['ARROWS', 'MOVE'], ['A', ui.nameKb.focus === 1 ? 'NEW NAME' : 'TYPE'], ['B', 'CLOSE']]);
      return g;
    }
    const vals = [null, p.bpm.toFixed(1), `${p.swing}%`, CLICK[p.rec.click], ['OFF', '1 BAR', '2 BARS'][p.rec.countIn] ?? 'OFF', strength(p.rec) + '%',
      p.rec.launch ? 'CHAIN END' : 'NEXT BAR', keyName(p.key), p.tracks.length > 8 ? '16 IN TWO BANKS' : '8', p.skin.toUpperCase(), app.vibrateSupported?.() ? (app.vibrateOn() ? 'ON' : 'OFF') : 'NOT ON THIS DEVICE', 'SAVE NOW', `${storage.projects().length} SAVED + DEMOS ▸`, 'FILE OR WAV ▸', 'OPEN A FILE', 'EMPTY SONG', 'RANDOM', 'START',
      storageLabel(), 'RESTART ENGINE', 'EDIT OPENS', 'SAVE / RESTORE'];
    // 22 rows, 17 lines: the list scrolls with the cursor
    const VIS = 17;
    c.top = clamp(c.top ?? 0, Math.max(0, c.row - VIS + 1), Math.min(c.row, ROWS.length - VIS));
    ROWS.forEach((label, i) => {
      if (i < c.top || i >= c.top + VIS) return;
      const y = 1 + i - c.top;
      const cur = c.row === i;
      g.put(0, y, label, cur ? 'h b' : 'd');
      if (i === 0) {
        const s = p.name.padEnd(12).slice(0, 12);
        [...s].forEach((ch, k) => g.put(9 + k, y, ch === ' ' ? '·' : ch, cur ? 'i c' : ch === ' ' ? 'd' : 'h'));
      } else g.put(9, y, vals[i], cur ? 'i c' : 'h');
    });
    rightPanel(g, app, 'project');
    if (c.row === R.STORAGE) {
      // on STORAGE the info line tells how the autosave is doing
      const ok = storage.available();
      if (!ok) info(g, app, [['NO STORAGE HERE: EXPORT TO KEEP SONGS', 'r']]);
      else if (ui.saveError) info(g, app, [['AUTOSAVE FAILED: EXPORT YOUR SONG', 'r']]);
      else if (ui.versionError) info(g, app, [[ui.versionError, 'r']]);
      else info(g, app, [[ui.savedAt ? `AUTOSAVED ${new Date(ui.savedAt).toTimeString().slice(0, 5)}. ` : 'AUTOSAVE ON. ', 'd'], ['EDIT: ASK TO KEEP', 'd']]);
    } else info(g, app, [[ABOUT[c.row], 'd']]);
    hints(g, c.row === R.TRACKS ? [['A', p.tracks.length > 8 ? 'BACK TO 8' : 'MAKE IT 16']] : c.row === 0 ? [['A', 'NAME, RANDOM, KEYBOARD']] : c.row === R.KEY ? [['A+←→', 'ROOT'], ['A+↑↓', 'SCALE']] : c.row < R.SAVE ? [['A+←→', 'CHANGE']] : c.row === R.EXPORT ? [['A', 'EXPORT WINDOW']] : [['A', c.row === R.NEW || c.row === R.DEMO ? 'TWICE TO CONFIRM' : 'DO IT']]);
    return g;
  },
  /** Leaving the page closes the name window. */
  context(app) { closeName(app); app.ui.versions = null; },
  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.project;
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
      if (ev.type === 'aUp') return true;
      return false;
    }
    if (ui.versions) return versionInput(app, ev, done => {
      ui.nameKb = { focus: 0, kr: 1, kc: 0, pos: 0, draft: { name: '' }, done };
    });
    if (ev.type === 'move') {
      if (ev.dir === 'up' || ev.dir === 'down') c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), ROWS.length);
      return true;
    }
    if (ev.type === 'edit') {
      const d = { left: -1, right: 1, up: 10, down: -10 }[ev.dir];
      if (c.row === R.TEMPO) { p.bpm = clamp(p.bpm + d, 60, 240); app.engine.retime(); }
      if (c.row === R.SWING) p.swing = clamp(p.swing + Math.sign(d) * (Math.abs(d) > 1 ? 5 : 1), 50, 75);
      if (c.row === R.CLICK) p.rec.click = clamp(p.rec.click + Math.sign(d), 0, 2);
      if (c.row === R['COUNT-IN']) p.rec.countIn = clamp(p.rec.countIn + Math.sign(d), 0, 2);
      if (c.row === R.QUANTIZE) p.rec.strength = clamp(strength(p.rec) + (Math.abs(d) > 1 ? Math.sign(d) * 10 : d), 0, 100);
      if (c.row === R.LAUNCH) p.rec.launch = p.rec.launch ? 0 : 1;
      if (c.row === R.KEY) {
        if (ev.dir === 'left' || ev.dir === 'right') p.key.root = wrap(p.key.root + d, 12);
        else p.key.scale = wrap(p.key.scale + (ev.dir === 'up' ? 1 : -1), SCALES.length);
      }
      if (c.row === R.TRACKS) app.setTracks(d > 0 ? 16 : 8);
      if (c.row === R.DISPLAY) { p.skin = SKINS[wrap(SKINS.indexOf(p.skin) + Math.sign(d), 3)]; app.applySkin(); }
      if (c.row === R.VIBRATE) { if (app.vibrateSupported()) { app.setVibrate(!app.vibrateOn()); if (app.vibrateOn()) navigator.vibrate(30); } else app.msg('THIS BROWSER CANNOT VIBRATE'); }
      return true;
    }
    if (ev.type === 'a' || ev.type === 'aDouble') {
      if (c.row === 0) { openName(app); return true; }
      if (c.row === R.TRACKS) { app.setTracks(p.tracks.length > 8 ? 8 : 16); return true; }
      if (c.row === R.VERSIONS) { openVersions(app); return true; }
      if (c.row === R.SAVE) { app.saveCurrent(); return true; }
      if (c.row === R.EXPORT) { ui.export.row = 0; app.go('export'); return true; }
      if (c.row === R.IMPORT) { app.requestProjectFile(); return true; }
      if (c.row === R.STORAGE) {
        storage.persist(true).then(async (kept) => {
          await storage.refreshInfo();
          app.msg(kept ? 'THE BROWSER KEEPS THIS DATA' : 'NOT GRANTED: EXPORT YOUR SONGS TO BE SAFE');
        });
        return true;
      }
      if (c.row === R.LOAD) { ui.projects = { row: 0 }; app.go('projects'); return true; }
      if (c.row === R.NEW && confirm(app, R.NEW)) { app.loadProject('new'); app.msg('NEW EMPTY PROJECT'); }
      if (c.row === R.DEMO && confirm(app, R.DEMO)) { app.loadProject('demo'); app.msg('DEMO LOADED'); }
      if (c.row === R.TOUR) app.startTour(true);
      if (c.row === R.AUDIO) app.audioReset();
      // a fresh address each time: GitHub Pages lets browsers keep files 10 minutes, the test page must be the current one
      if (c.row === R['SELF TEST']) { app.player.stop(); location.href = new URL(`tests/index.html?v=${Date.now()}`, location.href).href; }
      return true;
    }
    return false;
  },
};

/**
 * The band's own song, sixteen bars to hear what LISTENING does (off and on), and one that is all LANES and simulated
 * drums, and one of long phrases and grains on two banks. Not among DEMOS: the tour and START never pick them.
 */
const MORE = [{ name: 'FIRST CALL', make: () => firstCall() }, { name: 'MOVING PARTS', make: () => movingParts() }, { name: 'LONG TIDES', make: () => longTides() }];
/** Your saved songs (newest first), then the demo songs that come with the app. */
function songList() {
  return [...storage.projects(), ...[...DEMOS, ...MORE].map((d) => ({ name: d.name, factory: true, make: d.make }))];
}

export const projects = {
  help: {
    about: 'YOUR SONGS (NEWEST FIRST), THEN THE DEMO SONGS.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A', 'OPEN'], ['A+B TWICE', 'DELETE'], ['B', 'BACK']],
  },
  render(app) {
    const list = songList();
    const s = app.ui.projects;
    s.row = clamp(s.row, 0, Math.max(0, list.length - 1));
    const g = new Grid();
    title(g, 'PROJECT/LOAD');
    who(g, app);
    s.top ??= 0;
    if (s.row < s.top) s.top = s.row;
    if (s.row > s.top + 15) s.top = s.row - 15;
    list.slice(s.top, s.top + 16).forEach((x, k) => {
      const i = s.top + k;
      g.put(0, 2 + k, x.name.slice(0, 16), i === s.row ? 'i c' : 'h')
        .put(18, 2 + k, x.factory ? 'DEMO' : new Date(x.saved).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }), x.factory ? 'a' : 'd');
    });
    rightPanel(g, app, 'projects');
    info(g, app, [['OPENING REPLACES THE CURRENT PROJECT', 'd']]);
    hints(g, [['A', 'OPEN'], ['A+B ×2', 'DELETE']]);
    return g;
  },
  input(app, ev) {
    const list = songList();
    const s = app.ui.projects;
    const it = list[s.row];
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { s.row = clamp(s.row + (ev.dir === 'up' ? -1 : 1), 0, Math.max(0, list.length - 1)); return true; }
    if (ev.type === 'b') { app.go('project'); return true; }
    if (ev.type === 'a' && it) { app.loadProject(it.factory ? it.make() : it.name).then((ok) => { if (ok) { app.msg(`OPENED "${it.name}"`); app.go('song'); } }); return true; }
    if (ev.type === 'del' && it?.factory) { app.msg('DEMO SONGS CANNOT BE DELETED'); return true; }
    if (ev.type === 'del' && it) {
      // a deleted song is gone for good: the first EDIT+OPT only asks
      if (s.confirm === it.name && performance.now() < s.until) { s.confirm = null; storage.deleteProject(it.name).then(() => app.msg(`DELETED "${it.name}"`)); }
      else { s.confirm = it.name; s.until = performance.now() + 2500; app.msg(`EDIT+OPT AGAIN DELETES "${it.name}"`); }
      return true;
    }
    return false;
  },
};
