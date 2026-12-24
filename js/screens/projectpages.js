// The pages behind PROJECT: RECORDING (how playing in works), TRANSFER (files and WAV), SYSTEM (this device), LEARN
// (tour, manual, demo songs) with DEMOS, and LOAD (your saved songs). All are lists of settings (rows.js) but LOAD.
// saveStatus is how the saving is doing; every one of these pages shows it at the right end of the info line.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';
import { storage } from '../state/storage.js';
import { DEMOS } from '../state/demos.js';
import { firstCall } from '../ensemble/firstcall.js';
import { movingParts } from '../ensemble/moving.js';
import { longTides } from '../state/tides.js';
import { MODES } from '../state/buffer.js';
import { strength } from '../state/steps.js';
import { rowsPage, number, choice, door, sure } from './rows.js';

const LINE = 43; // cells of the info line
/** Texts of these pages leave room for the status beside them. */
export const ABOUT_W = 26;
let blocked = null; // whether this browser lets the site store anything (asked once)

/** What to know about saving right now: [text (at most 16), style]. Trouble comes first. */
export function saveStatus(app) {
  const { ui } = app;
  if (ui.saveError || ui.saveFailed) return ['SAVE FAILED', 'r'];
  blocked ??= !storage.readonly && !storage.available();
  if (blocked) return ['NO STORAGE HERE', 'r'];
  if (ui.versionError) return ['VERSION FAILED', 'r'];
  if (app.unsaved()) return ['UNSAVED CHANGES', 'a'];
  if (storage.info.persisted === false) return ['STORAGE AT RISK', 'a'];
  if (!ui.savedAt) return ['AUTOSAVE ON', 'd'];
  const at = new Date(ui.savedAt), today = at.toDateString() === new Date().toDateString();
  return [`AUTOSAVED ${today ? at.toTimeString().slice(0, 5) : at.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}`, 'd'];
}
/** The info line of these pages: what the row does, and the status at the right end. */
export function statusLine(app, about = '') {
  const [text, cls] = saveStatus(app);
  return [[about.slice(0, LINE - text.length - 1).padEnd(LINE - text.length), 'd'], [text, cls]];
}
const page = (def) => rowsPage({ width: 12, flush: true, info: (app, row) => statusLine(app, row?.about), ...def });

/* ---------- RECORDING ---------- */
export const recordingName = (p) => (strength(p.rec) ? `QUANTIZE ${strength(p.rec)}%` : 'FREE TIMING');
export const prec = page({
  id: 'prec', path: 'PROJECT/RECORDING', parent: 'project',
  help: {
    about: 'HOW NOTES THAT YOU PLAY GET INTO THE SONG.',
    keys: [['CLICK', 'OFF, WITH REC, OR ALWAYS'], ['COUNT-IN', 'REC TWICE STARTS WITH IT'], ['QUANTIZE', '0% AS PLAYED, 100% GRID'], ['A+ARROWS', 'CHANGE'], ['B', 'BACK TO PROJECT']],
  },
  rows: ({ project: { rec } }) => [
    choice('CLICK', 'WHILE REC IS ON, OR ALWAYS', [0, 1, 2], rec.click, (v) => { rec.click = v; }, (v) => ['OFF', 'REC', 'ON'][v]),
    choice('COUNT-IN', 'REC×2 STARTS WITH IT', [0, 1, 2], rec.countIn, (v) => { rec.countIn = v; }, (v) => ['OFF', '1 BAR', '2 BARS'][v] ?? 'OFF'),
    number('QUANTIZE', '100% IS ON THE GRID', { get: () => strength(rec), set: (v) => { rec.strength = v; }, fmt: (v) => (v ? `${v}%` : 'FREE TIMING') }),
  ],
});

/* ---------- TRANSFER ---------- */
/** The export window with one kind of WAV. as: 1 the whole mix, 2 one track each (export.js). */
const wav = (app, as) => { Object.assign(app.ui.export, { as, row: 0 }); app.go('export'); };
export const transfer = page({
  id: 'transfer', path: 'PROJECT/TRANSFER', parent: 'project',
  help: {
    about: 'WHAT LEAVES THE GROOVEBOX, AND WHAT COMES IN.',
    keys: [['IMPORT', 'A SONG FILE, INTO YOUR LIST'], ['EXPORT PROJECT', 'THE SONG AND ITS SAMPLES'], ['EXPORT WAV MIX', 'LOOPS, BIT DEPTH, RATE, END'], ['EXPORT WAV STEMS', 'A WAV FOR EVERY TRACK'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => [
    { label: 'IMPORT', about: 'A SONG FILE, TO YOUR LIST', value: 'PROJECT', quiet: true, act: () => app.requestProjectFile(), hint: [['A', 'CHOOSE A FILE']] },
    { label: 'EXPORT', about: 'THE SONG AND ITS SAMPLES', value: 'PROJECT', quiet: true, act: () => app.exportProject(), hint: [['A', 'SAVE THE FILE']] },
    { label: 'EXPORT', about: 'THE WHOLE SONG AS HEARD', value: 'WAV MIX', opens: true, act: () => wav(app, 1), hint: [['A', 'OPEN']] },
    { label: 'EXPORT', about: 'A WAV FOR EVERY TRACK', value: 'WAV STEMS', opens: true, act: () => wav(app, 2), hint: [['A', 'OPEN']] },
  ],
});

/* ---------- SYSTEM: belongs to this device, not to the song ---------- */
export const SKINS = ['lcd', 'vfd', 'crt'];
const storageName = () => {
  const { persisted, usage } = storage.info;
  const mb = usage / 1048576, size = mb < 100 ? `${mb.toFixed(1)} MB` : mb < 1000 ? `${Math.round(mb)} MB` : `${(mb / 1024).toFixed(1)} GB`;
  return `${persisted ? 'KEPT' : persisted === false ? 'AT RISK' : 'UNKNOWN'}${usage === null ? '' : `, ${size}`}`;
};
export const system = page({
  id: 'system', path: 'PROJECT/SYSTEM', parent: 'project',
  help: {
    about: 'SETTINGS OF THIS DEVICE. THEY STAY WHEN YOU OPEN ANOTHER SONG.',
    keys: [['DISPLAY', 'LCD, VFD OR AMBER CRT'], ['VIBRATE', 'A SHORT BUZZ ON EACH KEY'], ['STORAGE', 'KEPT: THE BROWSER KEEPS IT'], ['A ON STORAGE', 'ASK THE BROWSER TO KEEP IT'], ['BUFFER', 'LONG: SAFER. SHORT: QUICKER'], ['A ON AUDIO', 'RESTART IT WHEN IT CRACKLES'], ['A ON SELF TEST', 'SOUND, LOAD, STRESS TEST'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => [
    choice('DISPLAY', 'THIS DEVICE, EVERY SONG', SKINS, app.skin(), (v) => app.setSkin(v), (v) => v.toUpperCase(), { quiet: true }),
    app.vibrateSupported()
      ? choice('VIBRATE', 'ON EACH KEY, THIS DEVICE', [false, true], app.vibrateOn(), (v) => { app.setVibrate(v); if (v) navigator.vibrate(30); }, (v) => (v ? 'ON' : 'OFF'), { quiet: true })
      : { label: 'VIBRATE', about: 'ONLY ANDROID CAN DO THAT', value: 'NOT ON THIS ONE', cls: 'd', quiet: true, act: () => app.msg('THIS BROWSER CANNOT VIBRATE') },
    { label: 'STORAGE', gap: 1, about: storage.info.persisted ? 'THE BROWSER KEEPS IT' : 'EDIT ASKS TO KEEP IT', value: storageName(), cls: storage.info.persisted === false ? 'a' : 'h', quiet: true, hint: [['A', 'ASK TO KEEP']],
      act: () => storage.persist(true).then(async (kept) => { await storage.refreshInfo(); app.msg(kept ? 'THE BROWSER KEEPS THIS DATA' : 'NOT GRANTED: EXPORT YOUR SONGS TO BE SAFE'); }) },
    choice('BUFFER', app.buffer.mode === 'auto' ? 'GROWS IF A SONG DROPS OUT' : app.buffer.mode === 'long' ? 'SAFE SOUND, SLOWER KEYS' : 'QUICK KEYS, MAY CRACKLE', MODES, app.buffer.mode, (v) => { app.buffer.setMode(v); app.msg('FROM THE NEXT PLAY ON'); }, (v) => `${v.toUpperCase()}${app.bufferMs() ? `, ${app.bufferMs()} MS NOW` : ''}`, { quiet: true }),
    { label: 'AUDIO', about: 'WHEN THE SOUND CRACKLES', value: 'RESTART ENGINE', quiet: true, act: () => app.audioReset(), hint: [['A', 'RESTART']] },
    // a fresh address each time: GitHub Pages lets browsers keep files 10 minutes, the test page must be the current one
    { label: 'SELF TEST', about: 'SOUND, LOAD, STRESS TEST', value: 'RUN', opens: true, hint: [['A', 'OPEN']], act: () => { app.player.stop(); location.href = new URL(`tests/index.html?v=${Date.now()}`, location.href).href; } },
  ],
});

/* ---------- LEARN and its DEMOS ---------- */
/**
 * The band's own song, sixteen bars to hear what LISTENING does (off and on), one that is all LANES and simulated
 * drums, and one of long phrases and grains on two banks. Not among DEMOS: the tour and START never pick them.
 */
const SHOWN = [
  { name: 'FIRST CALL', make: () => firstCall(), what: 'BAND', about: 'MUSICIANS WHO LISTEN' },
  { name: 'MOVING PARTS', make: () => movingParts(), what: 'LANES', about: 'RHYTHMS THAT DEVELOP' },
  { name: 'LONG TIDES', make: () => longTides(), what: 'LONG PHRASES', about: 'WITH GRAINS AND TWO BANKS' },
];
const WHAT = { 'DUSTY CRATES': ['BOOM BAP, 89', 'CHOPS, LO-FI, DUCKED BASS'], 'VELVET HOUR': ['FUNK, 108', 'ORGAN, ARPEGGIO, TURING'], 'ROLLING SOUL': ['JUNGLE, 172', 'A SLICED BREAK, REESE BASS'], 'NIGHT BUS': ['HOUSE, 118', 'ACID BASS, CHORDS, MARIMBA'] };
async function openDemo(app, which) {
  if (!await app.loadProject(which)) return;
  app.msg(`OPENED "${app.project.name}"`);
  app.go('song');
}
/** first: it asks once more, because one press would replace the song. */
const demoRow = (app, c, d, first, gap = 0) => ({ label: d.name, about: d.about, value: d.what, cls: first ? 'a' : 'h', gap, quiet: true, hint: [['A', first ? 'OPEN (×2)' : 'OPEN IT']],
  act: () => { if (!first || sure(app, c, d.name, 'EDIT AGAIN: IT REPLACES YOUR SONG')) openDemo(app, d.make()); } });
export const learn = page({
  id: 'learn', path: 'PROJECT/LEARN', parent: 'project', width: 14,
  help: {
    about: 'WHERE TO START, AND WHAT THE NEWER PARTS CAN DO.',
    keys: [['TOUR', '2 MINUTES, YOUR SONG STAYS'], ['MANUAL', 'EVERYTHING, BY TOPIC'], ['DEMOS', 'ALL SONGS THAT COME WITH IT'], ['A A ON SONG', 'OPEN IT INSTEAD OF YOURS'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => {
    const c = learn.cursor(app);
    return [
      { label: 'TOUR', about: 'YOUR SONG COMES BACK', value: 'GET STARTED', opens: true, act: () => app.startTour(true), hint: [['A', 'START']] },
      { label: 'MANUAL', about: 'ALSO BEHIND THE ? KEY', value: 'ALL TOPICS', opens: true, act: () => app.openManual(), hint: [['A', 'OPEN']] },
      { ...door(app, 'DEMOS', 'SONGS TO TAKE APART', 'demos', 'ALL SONGS'), gap: 1 },
      ...SHOWN.map((d) => demoRow(app, c, d, true)),
    ];
  },
});
export const demos = page({
  id: 'demos', path: 'PROJECT/LEARN/DEMOS', parent: 'learn', width: 14,
  help: { about: 'THE SONGS THAT COME WITH THE APP. OPENING ONE REPLACES THE CURRENT SONG: SAVE IT FIRST.', keys: [['A', 'OPEN'], ['RANDOM', 'ONE OF THE FOUR BELOW IT'], ['B', 'BACK TO LEARN']] },
  rows: (app) => [
    { label: 'RANDOM', about: 'REPLACES THE CURRENT SONG', value: 'ONE OF FOUR', quiet: true, act: () => openDemo(app, 'demo'), hint: [['A', 'OPEN ONE']] },
    ...DEMOS.map((d, i) => demoRow(app, null, { ...d, what: WHAT[d.name]?.[0], about: WHAT[d.name]?.[1] }, false, i ? 0 : 1)),
    ...SHOWN.map((d, i) => demoRow(app, null, d, false, i ? 0 : 1)),
  ],
});
/** Every song that comes with the app (tests). */
export const FACTORY = [...DEMOS, ...SHOWN];

/* ---------- LOAD: your saved songs, the newest first ---------- */
const VIS = 16;
export const projects = {
  help: {
    about: 'YOUR SAVED SONGS, THE NEWEST FIRST. OPENING ONE REPLACES THE CURRENT SONG.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A', 'OPEN'], ['A+B TWICE', 'DELETE'], ['DEMO SONGS', 'THE ONES THAT COME WITH IT'], ['B', 'BACK TO PROJECT']],
  },
  render(app) {
    const list = [...storage.projects(), null], s = app.ui.projects, g = new Grid(); // (null: the door to DEMOS)
    s.row = clamp(s.row, 0, list.length - 1);
    title(g, 'PROJECT/LOAD');
    who(g, app);
    s.top = clamp(s.top ?? 0, Math.max(0, s.row - VIS + 1), s.row);
    list.slice(s.top, s.top + VIS).forEach((x, k) => {
      const i = s.top + k, y = 2 + k, on = i === s.row;
      if (x) g.put(0, y, x.name.slice(0, 16), on ? 'i c' : 'h').put(18, y, new Date(x.saved).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }), 'd');
      else g.put(0, y, list.length > 1 ? 'DEMO SONGS' : 'NONE SAVED YET. DEMO SONGS', on ? 'h b' : 'd').put(list.length > 1 ? 11 : 27, y, '▸', on ? 'i c' : 'a');
      g.zone(0, y, 28, 1, x?.name ?? 'Demo songs', `data-tap="${i}"`);
    });
    rightPanel(g, app, 'projects');
    info(g, app, statusLine(app, list[s.row] ? 'REPLACES THE CURRENT SONG' : 'SONGS TO TAKE APART'));
    hints(g, list[s.row] ? [['A', 'OPEN'], ['A+B ×2', 'DELETE']] : [['A', 'OPEN']]);
    return g;
  },
  input(app, ev) {
    const list = [...storage.projects(), null], s = app.ui.projects, it = list[s.row];
    if (ev.type === 'move') { if (ev.dir === 'up' || ev.dir === 'down') s.row = clamp(s.row + (ev.dir === 'up' ? -1 : 1), 0, list.length - 1); return true; }
    if (ev.type === 'b') { app.go('project'); return true; }
    if (ev.type === 'a') {
      if (it) app.loadProject(it.name).then((ok) => { if (ok) { app.msg(`OPENED "${it.name}"`); app.go('song'); } }); else app.goView('demos');
      return true;
    }
    if (ev.type === 'del' && it) {
      // a deleted song is gone for good: the first EDIT+OPT only asks
      if (sure(app, s, it.name, `EDIT+OPT AGAIN DELETES "${it.name}"`)) storage.deleteProject(it.name).then(() => app.msg(`DELETED "${it.name}"`));
      return true;
    }
    return false;
  },
  tap(app, i) { const s = app.ui.projects, again = s.row === Number(i); s.row = Number(i); if (again || !storage.projects()[s.row]) this.input(app, { type: 'a' }); },
};
