// PROJECT (above SONG): name, tempo, swing, display, save / load / new / demo.  PROJECTS: saved list.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { storage } from '../state/storage.js';
import { wrap } from './common.js';

const SKINS = ['lcd', 'vfd', 'crt'];
const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.#';
const ROWS = ['NAME', 'TEMPO', 'SWING', 'CLICK', 'COUNT-IN', 'QUANTIZE', 'DISPLAY', 'SAVE', 'LOAD', 'NEW', 'DEMO', 'AUDIO', 'SELF TEST'];
const ABOUT = [
  'NAME OF THE SONG (USED WHEN SAVING)', 'TEMPO IN BPM', 'SHIFTS EVERY SECOND STEP',
  'CLICK: OFF, WHILE REC IS ARMED, OR ALWAYS', 'BARS OF CLICKS FIRST. REC×2 STARTS WITH IT',
  'STEP SNAPS NOTES. FINE KEEPS FEEL (D CMD)', 'LCD, VFD OR AMBER CRT',
  'SAVE THIS PROJECT IN THE BROWSER', 'OPEN A SAVED PROJECT', 'START AN EMPTY PROJECT', 'RELOAD THE NIGHT BUS DEMO',
  'SOUND CRACKLES? EDIT RESTARTS THE AUDIO',
  'CHECKS SOUND, TIMING AND LOAD HERE',
];
const CLICK = ['OFF', 'REC', 'ON'];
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
      ['CLICK, COUNT-IN', 'LIVE RECORDING HELPERS'], ['A ON SAVE/LOAD', 'SAVE / OPEN LIST'], ['A A ON NEW/DEMO', 'CONFIRM'], ['SEL+DOWN', 'SONG']],
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.project;
    const g = new Grid();
    title(g, 'PROJECT');
    const vals = [null, p.bpm.toFixed(1), `${p.swing}%`, CLICK[p.rec.click], ['OFF', '1 BAR', '2 BARS'][p.rec.countIn] ?? 'OFF', p.rec.quant ? 'FINE' : 'STEP',
      p.skin.toUpperCase(), 'SAVE NOW', `${storage.projects().length} SAVED`, 'EMPTY SONG', 'NIGHT BUS', 'RESTART ENGINE', 'EDIT OPENS'];
    ROWS.forEach((label, i) => {
      const y = 2 + i;
      const cur = c.row === i;
      g.put(0, y, label, cur ? 'h' : 'd');
      if (i === 0) {
        const s = p.name.padEnd(12).slice(0, 12);
        [...s].forEach((ch, k) => g.put(9 + k, y, ch === ' ' ? '·' : ch, cur && k === c.char ? 'i' : ch === ' ' ? 'd' : 'h'));
      } else g.put(9, y, vals[i], cur ? 'i' : 'h');
    });
    const ok = storage.available();
    g.put(0, 15, 'STORAGE', 'd').put(9, 15, ok ? 'THIS BROWSER ONLY' : 'NOT AVAILABLE', ok ? '' : 'r');
    g.put(0, 16, 'AUTOSAVE', 'd').put(9, 16, ok ? (ui.savedAt ? `ON, ${new Date(ui.savedAt).toTimeString().slice(0, 5)}` : 'ON') : 'OFF');
    g.put(0, 17, 'CLEARING BROWSER DATA REMOVES', 'd').put(0, 18, 'SONGS, PRESETS AND SAMPLES.', 'd');
    rightPanel(g, app, 'project');
    info(g, app, [[ABOUT[c.row], 'd']]);
    hints(g, c.row === 0 ? [['←→', 'POSITION'], ['A+↑↓', 'LETTER']] : c.row < R.SAVE ? [['A+←→', 'CHANGE']] : [['A', c.row === R.NEW || c.row === R.DEMO ? 'TWICE TO CONFIRM' : 'DO IT']]);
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
      if (c.row === R.DISPLAY) { p.skin = SKINS[wrap(SKINS.indexOf(p.skin) + Math.sign(d), 3)]; app.applySkin(); }
      return true;
    }
    if (ev.type === 'a' || ev.type === 'aDouble') {
      if (c.row === R.SAVE) { app.msg(storage.saveProject(p) ? `SAVED "${p.name}"` : 'SAVING NOT POSSIBLE IN THIS BROWSER'); return true; }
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

export const projects = {
  help: {
    about: 'PROJECTS SAVED IN THIS BROWSER, NEWEST FIRST.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A', 'OPEN'], ['A+B', 'DELETE'], ['B', 'BACK']],
  },
  render(app) {
    const list = storage.projects();
    const s = app.ui.projects;
    s.row = clamp(s.row, 0, Math.max(0, list.length - 1));
    const g = new Grid();
    title(g, 'PROJECT/LOAD');
    if (!list.length) g.put(0, 2, 'NOTHING SAVED YET.', 'd').put(0, 3, 'USE SAVE IN PROJECT FIRST.', 'd');
    list.slice(0, 16).forEach((x, i) => {
      g.put(0, 2 + i, x.name.slice(0, 16), i === s.row ? 'i' : 'h').put(18, 2 + i, new Date(x.saved).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }), 'd');
    });
    rightPanel(g, app, 'projects');
    info(g, app, [['OPENING REPLACES THE CURRENT PROJECT', 'd']]);
    hints(g, [['A', 'OPEN'], ['A+B', 'DELETE'], ['B', 'BACK']]);
    return g;
  },
  input(app, ev) {
    const list = storage.projects();
    const s = app.ui.projects;
    const it = list[s.row];
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { s.row = clamp(s.row + (ev.dir === 'up' ? -1 : 1), 0, Math.max(0, list.length - 1)); return true; }
    if (ev.type === 'b') { app.go('project'); return true; }
    if (ev.type === 'a' && it) { app.loadProject(it.name); app.msg(`OPENED "${it.name}"`); app.go('song'); return true; }
    if (ev.type === 'del' && it) { storage.deleteProject(it.name); app.msg(`DELETED "${it.name}"`); return true; }
    return false;
  },
};
