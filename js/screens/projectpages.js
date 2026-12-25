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
import { LENGTHS } from '../tape/tape.js';
import { BEFORE, AFTER_BARS } from '../tape/recorder.js';
import { PARENT } from './map.js';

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

/* ---------- RECORDING: how notes are written (the song's), and JAM HISTORY (this device's, js/tape/) ---------- */
export const recordingName = (p) => (strength(p.rec) ? `QUANTIZE ${strength(p.rec)}%` : 'FREE TIMING');
export const prec = page({
  id: 'prec', path: 'PROJECT/RECORDING', parent: 'project',
  help: {
    about: 'HOW NOTES ARE RECORDED, AND HOW MUCH IS REMEMBERED WHEN REC IS OFF.',
    keys: [['CLICK', 'OFF, WITH REC, OR ALWAYS'], ['COUNT-IN', 'PRESS REC TWICE TO USE IT'], ['QUANTIZE', '0% AS PLAYED, 100% EXACT'], ['HISTORY', 'HOLD REC TO OPEN IT'], ['MARK', 'A+REC KEEPS A MOMENT'], ['PERFORMANCE', 'RECORD A WHOLE SESSION'], ['A+ARROWS', 'CHANGE'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => { const { project: { rec }, recorder: r } = app, s = r.settings, own = { quiet: true }, off = { ...own, cls: s.on ? 'h' : 'd' }, n = r.list().length, live = r.perf ? 'RECORDING' : r.takes.some((t) => t.loose) ? 'NOT SAVED YET' : 'READY'; return [
    choice('CLICK', 'ONLY WITH REC, OR ALWAYS', [0, 1, 2], rec.click, (v) => { rec.click = v; }, (v) => ['OFF', 'REC', 'ON'][v]),
    choice('COUNT-IN', 'PRESS REC TWICE TO USE IT', [0, 1, 2], rec.countIn, (v) => { rec.countIn = v; }, (v) => ['OFF', '1 BAR', '2 BARS'][v] ?? 'OFF'),
    number('QUANTIZE', '100%: EXACTLY IN TIME', { get: () => strength(rec), set: (v) => { rec.strength = v; }, fmt: (v) => (v ? `${v}%` : 'FREE TIMING') }),
    // the history belongs to this device: no undo, nothing in the song
    { ...choice('HISTORY', 'REMEMBERS WITHOUT REC', [true, false], s.on, (v) => { r.set('on', v); app.msg(v ? 'HISTORY ON: HOLD REC TO SEE IT' : 'HISTORY OFF'); }, (v) => (v ? 'ON' : 'OFF')), ...own, gap: 1 },
    { ...choice('LENGTH', 'HOW FAR BACK IT GOES', LENGTHS, s.length, (v) => r.set('length', v), (v) => `${v} BARS`), ...off },
    { ...choice('MOTION', 'KNOBS AND MACROS TOO', [true, false], s.motion, (v) => r.set('motion', v), (v) => (v ? 'ON' : 'OFF')), ...off },
    { ...choice('MARK BEFORE', 'EDIT+REC KEEPS SO MUCH', BEFORE, s.before, (v) => r.set('before', v), (v) => `${v} BAR${v > 1 ? 'S' : ''}`), ...off },
    { ...choice('MARK AFTER', 'AND SO MUCH MORE', AFTER_BARS, s.after, (v) => r.set('after', v), (v) => (v ? `${v} BAR${v > 1 ? 'S' : ''}` : 'NOTHING')), ...off },
    { ...door(app, 'PERFORMANCE', 'RECORD A WHOLE SESSION', 'perf', live), gap: 1, cls: r.perf ? 'r' : 'h' },
    { ...door(app, 'MOMENTS', 'WHAT YOU KEPT', 'takes', n ? `${n} KEPT` : 'NONE YET'), act: () => { PARENT.takes = 'prec'; app.go('takes'); } },
  ]; },
});

/* ---------- TRANSFER ---------- */
/** The export window with one kind of WAV. as: 1 the whole mix, 2 one track each (export.js). */
const wav = (app, as) => { Object.assign(app.ui.export, { as, row: 0 }); app.go('export'); };
export const transfer = page({
  id: 'transfer', path: 'PROJECT/TRANSFER', parent: 'project',
  help: {
    about: 'SAVE YOUR SONG AS A FILE OR AS AUDIO, OR BRING IN A SONG FILE FROM ANOTHER DEVICE.',
    keys: [['EXPORT WAV MIX', 'THE WHOLE SONG AS AUDIO'], ['EXPORT WAV STEMS', 'EVERY TRACK AS AUDIO'], ['EXPORT PROJECT', 'A FILE TO GO ON WORKING'], ['IMPORT PROJECT', 'ADDS A FILE TO LOAD'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => [
    { label: 'IMPORT', about: 'ADDS A SONG FILE TO LOAD', value: 'PROJECT', quiet: true, act: () => app.requestProjectFile(), hint: [['A', 'CHOOSE A FILE']] },
    { label: 'EXPORT', about: 'THE SONG WITH ITS SAMPLES', value: 'PROJECT', quiet: true, act: () => app.exportProject(), hint: [['A', 'SAVE THE FILE']] },
    { label: 'EXPORT', about: 'THE WHOLE SONG AS AUDIO', value: 'WAV MIX', opens: true, act: () => wav(app, 1), hint: [['A', 'OPEN']] },
    { label: 'EXPORT', about: 'EVERY TRACK AS AUDIO', value: 'WAV STEMS', opens: true, act: () => wav(app, 2), hint: [['A', 'OPEN']] },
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
    about: 'SETTINGS FOR THIS DEVICE. THEY ARE THE SAME FOR EVERY SONG.',
    keys: [['A ON STORAGE', 'ASK THE BROWSER TO KEEP IT'], ['A ON AUDIO', 'IF THE SOUND IS BROKEN'], ['BUFFER', 'LONG IF THE SOUND DROPS OUT'], ['A ON SELF TEST', 'CHECKS SOUND AND SPEED'], ['DISPLAY', 'COLOURS OF THE SCREEN'], ['VIBRATE', 'A SHORT BUZZ ON EACH KEY'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => [
    choice('DISPLAY', 'COLOURS OF THE SCREEN', SKINS, app.skin(), (v) => app.setSkin(v), (v) => v.toUpperCase(), { quiet: true }),
    app.vibrateSupported()
      ? choice('VIBRATE', 'A SHORT BUZZ ON EACH KEY', [false, true], app.vibrateOn(), (v) => { app.setVibrate(v); if (v) navigator.vibrate(30); }, (v) => (v ? 'ON' : 'OFF'), { quiet: true })
      : { label: 'VIBRATE', about: 'WORKS ON ANDROID ONLY', value: 'NOT AVAILABLE', cls: 'd', quiet: true, act: () => app.msg('THIS BROWSER CANNOT VIBRATE') },
    { label: 'STORAGE', gap: 1, about: storage.info.persisted ? 'NOT CLEARED AUTOMATICALLY' : 'ASK THE BROWSER TO KEEP IT', value: storageName(), cls: storage.info.persisted === false ? 'a' : 'h', quiet: true, hint: [['A', 'ASK']],
      act: () => storage.persist(true).then(async (kept) => { await storage.refreshInfo(); app.msg(kept ? 'THE BROWSER KEEPS THIS DATA' : 'NOT GRANTED: EXPORT YOUR SONGS TO BE SAFE'); }) },
    choice('BUFFER', app.buffer.mode === 'auto' ? 'GROWS WHEN SOUND DROPS OUT' : app.buffer.mode === 'long' ? 'STEADY. KEYS REACT LATER' : 'KEYS REACT FAST. MAY CLICK', MODES, app.buffer.mode, (v) => { app.buffer.setMode(v); app.msg('CHANGES WITH THE NEXT PLAY'); }, (v) => `${v.toUpperCase()}${app.bufferMs() ? `, ${app.bufferMs()} MS NOW` : ''}`, { quiet: true }),
    { label: 'AUDIO', about: 'IF THE SOUND IS BROKEN', value: 'RESTART ENGINE', quiet: true, act: () => app.audioReset(), hint: [['A', 'RESTART']] },
    // a fresh address each time: GitHub Pages lets browsers keep files 10 minutes, the test page must be the current one
    { label: 'SELF TEST', about: 'CHECKS SOUND AND SPEED', value: 'RUN', opens: true, hint: [['A', 'OPEN']], act: () => { app.player.stop(); location.href = new URL(`tests/index.html?v=${Date.now()}`, location.href).href; } },
  ],
});

/* ---------- LEARN and its DEMOS ---------- */
/**
 * The band's own song, sixteen bars to hear what LISTENING does (OFF and SIMPLE), one that is all LANES and simulated
 * drums, and one of long phrases and grains on two banks. Not among DEMOS: the tour and START never pick them.
 */
const SHOWN = [
  { name: 'FIRST CALL', make: () => firstCall(), what: 'BAND', about: 'MUSICIANS PLAYING TOGETHER' },
  { name: 'MOVING PARTS', make: () => movingParts(), what: 'LANES', about: 'RHYTHMS THAT KEEP CHANGING' },
  { name: 'LONG TIDES', make: () => longTides(), what: 'LONG PHRASES', about: '16 TRACKS, GRAIN SOUNDS' },
];
const WHAT = { 'DUSTY CRATES': ['BOOM BAP, 89', 'CHOPPED SAMPLES, LO-FI'], 'VELVET HOUR': ['FUNK, 108', 'ORGAN, ARPEGGIO, TURING'], 'ROLLING SOUL': ['JUNGLE, 172', 'A SLICED BREAK, REESE BASS'], 'NIGHT BUS': ['HOUSE, 118', 'ACID BASS, CHORDS, MARIMBA'] };
async function openDemo(app, which) {
  if (!await app.loadProject(which)) return;
  app.msg(`OPENED "${app.project.name}"`);
  app.go('song');
}
/** first: it asks once more, because one press would replace the song. */
const demoRow = (app, c, d, first, gap = 0) => ({ label: d.name, about: d.about, value: d.what, cls: first ? 'a' : 'h', gap, quiet: true, hint: [['A', first ? 'OPEN (×2)' : 'OPEN IT']],
  act: () => { if (!first || sure(app, c, d.name, 'EDIT AGAIN REPLACES YOUR SONG')) openDemo(app, d.make()); } });
export const learn = page({
  id: 'learn', path: 'PROJECT/LEARN', parent: 'project', width: 14,
  help: {
    about: 'NEW HERE? START WITH THE TOUR. THE SONGS BELOW SHOW WHAT THE GROOVEBOX CAN DO.',
    keys: [['TOUR', '2 MINUTES, YOUR SONG STAYS'], ['MANUAL', 'EVERYTHING, BY TOPIC'], ['DEMOS', 'FINISHED SONGS TO EXPLORE'], ['A A ON SONG', 'OPENS IT, REPLACING YOURS'], ['B', 'BACK TO PROJECT']],
  },
  rows: (app) => {
    const c = learn.cursor(app);
    return [
      { label: 'TOUR', about: '2 MINUTES, YOUR SONG STAYS', value: 'GET STARTED', opens: true, act: () => app.startTour(true), hint: [['A', 'START']] },
      { label: 'MANUAL', about: 'ALSO UNDER THE ? KEY', value: 'ALL TOPICS', opens: true, act: () => app.openManual(), hint: [['A', 'OPEN']] },
      { ...door(app, 'DEMOS', 'FINISHED SONGS TO EXPLORE', 'demos', 'ALL SONGS'), gap: 1 },
      ...SHOWN.map((d) => demoRow(app, c, d, true)),
    ];
  },
});
export const demos = page({
  id: 'demos', path: 'PROJECT/LEARN/DEMOS', parent: 'learn', width: 14,
  help: { about: 'FINISHED SONGS TO EXPLORE. OPENING ONE REPLACES YOUR SONG, SO SAVE YOURS FIRST.', keys: [['A', 'OPEN'], ['RANDOM', 'OPENS ONE OF FOUR'], ['B', 'BACK TO LEARN']] },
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
    about: 'YOUR SAVED SONGS, NEWEST FIRST. OPENING ONE REPLACES THE CURRENT SONG, SO SAVE THAT FIRST.',
    keys: [['A', 'OPEN'], ['A+B TWICE', 'DELETE'], ['DEMO SONGS', 'FINISHED SONGS TO EXPLORE'], ['B', 'BACK TO PROJECT']],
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
      else g.put(0, y, list.length > 1 ? 'DEMO SONGS' : 'NOTHING SAVED. DEMO SONGS', on ? 'h b' : 'd').put(list.length > 1 ? 11 : 27, y, '▸', on ? 'i c' : 'a');
      g.zone(0, y, 28, 1, x?.name ?? 'Demo songs', `data-tap="${i}"`);
    });
    rightPanel(g, app, 'projects');
    info(g, app, statusLine(app, list[s.row] ? 'REPLACES THE CURRENT SONG' : 'FINISHED SONGS TO EXPLORE'));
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
