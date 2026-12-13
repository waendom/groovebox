// PROJECT (above SONG): name, tempo, swing, display, save / load / new / demo.  PROJECTS: saved list.
import { Grid } from '../ui/grid.js';
import { keyName, SCALES } from '../state/scale.js';
import { DEMOS } from '../state/demos.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { storage } from '../state/storage.js';
import { wrap } from './common.js';

const SKINS = ['lcd', 'vfd', 'crt'];
const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.#';
const ROWS = ['NAME', 'TEMPO', 'SWING', 'CLICK', 'COUNT-IN', 'QUANTIZE', 'LAUNCH', 'KEY', 'DISPLAY', 'SAVE', 'LOAD', 'EXPORT', 'IMPORT', 'NEW', 'DEMO', 'STORAGE', 'AUDIO', 'SELF TEST'];
const ABOUT = [
  'NAME OF THE SONG (USED WHEN SAVING)', 'TEMPO IN BPM', 'SHIFTS EVERY SECOND STEP',
  'CLICK: OFF, WHILE REC IS ARMED, OR ALWAYS', 'BARS OF CLICKS FIRST. REC×2 STARTS WITH IT',
  'STEP SNAPS NOTES. FINE KEEPS FEEL (D CMD)', 'PERFORM: START AT NEXT BAR OR CHAIN END',
  'SONG KEY: EDIT+←→ ROOT, EDIT+↑↓ SCALE', 'LCD, VFD OR AMBER CRT',
  'SAVE THIS PROJECT IN THE BROWSER', 'OPEN A SAVED PROJECT',
  'SAVES THE SONG AND ITS SAMPLES AS A FILE', 'OPENS A SONG FILE, ADDS IT TO YOUR LIST',
  'START AN EMPTY PROJECT', 'ONE OF THE DEMO SONGS, AT RANDOM',
  'KEPT = BROWSER KEEPS IT. EDIT ASKS AGAIN',
  'SOUND CRACKLES? EDIT RESTARTS THE AUDIO',
  'CHECKS SOUND, TIMING AND LOAD HERE',
];
const CLICK = ['OFF', 'REC', 'ON'];

/** KEPT when the browser promised to keep this site's data, AT RISK when it may clear it. */
function storageLabel() {
  const { persisted, usage } = storage.info;
  const mb = usage === null ? '' : `, ${(usage / 1048576).toFixed(1)} MB`;
  return (persisted ? 'KEPT' : persisted === false ? 'AT RISK' : 'UNKNOWN') + mb;
}
const R = Object.fromEntries(ROWS.map((r, i) => [r, i]));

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
    keys: [['UP/DOWN', 'CHOOSE'], ['A+ARROWS', 'CHANGE VALUE / LETTER'], ['LEFT/RIGHT', 'MOVE IN NAME'],
      ['CLICK, COUNT-IN', 'LIVE RECORDING HELPERS'], ['A ON SAVE/LOAD', 'SAVE / OPEN LIST'], ['A ON EXPORT', 'SONG + SAMPLES AS FILE'],
      ['A ON IMPORT', 'OPEN A SONG FILE'], ['A A ON NEW/DEMO', 'CONFIRM'], ['SHIFT+DOWN', 'SONG']],
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.project;
    const g = new Grid();
    title(g, 'PROJECT');
    const vals = [null, p.bpm.toFixed(1), `${p.swing}%`, CLICK[p.rec.click], ['OFF', '1 BAR', '2 BARS'][p.rec.countIn] ?? 'OFF', p.rec.quant ? 'FINE' : 'STEP',
      p.rec.launch ? 'CHAIN END' : 'NEXT BAR', keyName(p.key), p.skin.toUpperCase(), 'SAVE NOW', `${storage.projects().length} SAVED + DEMOS`, 'FILE WITH SAMPLES', 'OPEN A FILE', 'EMPTY SONG', 'RANDOM',
      storageLabel(), 'RESTART ENGINE', 'EDIT OPENS'];
    ROWS.forEach((label, i) => {
      const y = 1 + i;
      const cur = c.row === i;
      g.put(0, y, label, cur ? 'h' : 'd');
      if (i === 0) {
        const s = p.name.padEnd(12).slice(0, 12);
        [...s].forEach((ch, k) => g.put(9 + k, y, ch === ' ' ? '·' : ch, cur && k === c.char ? 'i' : ch === ' ' ? 'd' : 'h'));
      } else g.put(9, y, vals[i], cur ? 'i' : 'h');
    });
    rightPanel(g, app, 'project');
    if (c.row === R.STORAGE) {
      // on STORAGE the info line tells how the autosave is doing
      const ok = storage.available();
      if (!ok) info(g, app, [['NO STORAGE HERE: EXPORT TO KEEP SONGS', 'r']]);
      else if (ui.saveError) info(g, app, [['AUTOSAVE FAILED: EXPORT YOUR SONG', 'r']]);
      else info(g, app, [[ui.savedAt ? `AUTOSAVED ${new Date(ui.savedAt).toTimeString().slice(0, 5)}. ` : 'AUTOSAVE ON. ', 'd'], ['EDIT: ASK TO KEEP', 'd']]);
    } else info(g, app, [[ABOUT[c.row], 'd']]);
    hints(g, c.row === 0 ? [['←→', 'POSITION'], ['A+↑↓', 'LETTER']] : c.row === R.KEY ? [['A+←→', 'ROOT'], ['A+↑↓', 'SCALE']] : c.row < R.SAVE ? [['A+←→', 'CHANGE']] : [['A', c.row === R.NEW || c.row === R.DEMO ? 'TWICE TO CONFIRM' : 'DO IT']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const c = ui.project;
    if (ev.type === 'move') {
      if (ev.dir === 'up' || ev.dir === 'down') c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), ROWS.length);
      else if (c.row === 0) c.char = clamp(c.char + (ev.dir === 'left' ? -1 : 1), 0, 11);
      return true;
    }
    if (ev.type === 'edit') {
      const d = { left: -1, right: 1, up: 10, down: -10 }[ev.dir];
      if (c.row === 0) {
        const s = p.name.padEnd(12).slice(0, 12).split('');
        const k = CHARS.indexOf(s[c.char]);
        s[c.char] = CHARS[wrap((k < 0 ? 0 : k) + d, CHARS.length)];
        p.name = s.join('').trimEnd() || 'UNTITLED';
      }
      if (c.row === R.TEMPO) { p.bpm = clamp(p.bpm + d, 60, 240); app.engine.retime(); }
      if (c.row === R.SWING) p.swing = clamp(p.swing + Math.sign(d) * (Math.abs(d) > 1 ? 5 : 1), 50, 75);
      if (c.row === R.CLICK) p.rec.click = clamp(p.rec.click + Math.sign(d), 0, 2);
      if (c.row === R['COUNT-IN']) p.rec.countIn = clamp(p.rec.countIn + Math.sign(d), 0, 2);
      if (c.row === R.QUANTIZE) p.rec.quant = p.rec.quant ? 0 : 1;
      if (c.row === R.LAUNCH) p.rec.launch = p.rec.launch ? 0 : 1;
      if (c.row === R.KEY) {
        if (ev.dir === 'left' || ev.dir === 'right') p.key.root = wrap(p.key.root + d, 12);
        else p.key.scale = wrap(p.key.scale + (ev.dir === 'up' ? 1 : -1), SCALES.length);
      }
      if (c.row === R.DISPLAY) { p.skin = SKINS[wrap(SKINS.indexOf(p.skin) + Math.sign(d), 3)]; app.applySkin(); }
      return true;
    }
    if (ev.type === 'a' || ev.type === 'aDouble') {
      if (c.row === R.SAVE) { storage.saveProject(p).then((ok) => app.msg(ok ? `SAVED "${p.name}"` : 'SAVING NOT POSSIBLE IN THIS BROWSER')); return true; }
      if (c.row === R.EXPORT) { app.exportProject(); return true; }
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
      if (c.row === R.AUDIO) app.audioReset();
      if (c.row === R['SELF TEST']) { app.player.stop(); location.href = new URL('tests/index.html', location.href).href; }
      return true;
    }
    return false;
  },
};

/** Your saved songs (newest first), then the demo songs that come with the app. */
function songList() {
  return [...storage.projects(), ...DEMOS.map((d) => ({ name: d.name, factory: true, make: d.make }))];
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
    s.top ??= 0;
    if (s.row < s.top) s.top = s.row;
    if (s.row > s.top + 15) s.top = s.row - 15;
    list.slice(s.top, s.top + 16).forEach((x, k) => {
      const i = s.top + k;
      g.put(0, 2 + k, x.name.slice(0, 16), i === s.row ? 'i' : 'h')
        .put(18, 2 + k, x.factory ? 'DEMO' : new Date(x.saved).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }), x.factory ? 'a' : 'd');
    });
    rightPanel(g, app, 'projects');
    info(g, app, [['OPENING REPLACES THE CURRENT PROJECT', 'd']]);
    hints(g, [['A', 'OPEN'], ['A+B ×2', 'DELETE'], ['B', 'BACK']]);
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
