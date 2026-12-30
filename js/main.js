import { vocalTap } from './screens/vocal-pages.js';
import { syncText } from './ui/textfield.js';
import { SoundBuffer } from './state/buffer.js';
import { SoundWatch } from './audio/soundwatch.js';
import { prepareSingers } from './vox/prepare.js';
import { bySyllable, isSinger, oneMouth } from './sequencer/lyrics.js';
import { singerTap } from './screens/singer.js';
import { auditionKey, pianoBase, limitKey, rangeLabel } from './state/acoustic.js';
// Boot: project state, audio, sequencer, buttons, piano and live recording, menu, autosave,
// touch on the screen and the redraw loop.
import { VIEWS, home, neighbour, hiddenViews, mapViews, KIT_VIEWS } from './screens/map.js';
import { SCREENS } from './screens/index.js';
import { exportDefaults } from './screens/export.js';
import { nameKeyboard, nameTap } from './screens/project.js';
import { SKINS } from './screens/projectpages.js';
import { renderMenu, menuInput, menuTap, menuState, helpState } from './screens/menu.js';
import { createDemo, emptyProject, emptyChain, emptyPhrase } from './state/demo.js';
import { randomDemo } from './state/demos.js';
import { Recorder } from './tape/recorder.js';
import { Preview } from './tape/preview.js';
import { openHistory, historyOpen, markHere } from './screens/history.js';
import { TakePlayer } from './sequencer/takeplay.js';
import { takeSong } from './ensemble/take.js';
import { migrateProject } from './state/migrate.js';
import { hex, clamp, noteName, NOTE_OFF } from './state/notes.js';
import { slotValues } from './state/fxdefs.js';
import { acousticKey, phraseOfChannel } from './state/motion.js';
import { recordPoint, moves } from './state/curves.js';
import { targets, scoped, ofTrack } from './state/steps.js';
import { morphOf, editMorph, between, watch, turned, learn, followKnobs } from './state/morph.js';
import { clearMacro, loadPreset, trimEffects } from './state/macropresets.js';
import { macrosOf } from './state/macros.js';
import { strength, tighten, writeNote } from './state/steps.js';
import { checkpoint } from './state/history.js';
import { planFreeze, cutPart, applyFreeze, unfreeze, UNITY, MOST_SECONDS } from './state/freeze.js';
import { conv } from './state/schema.js';
import { openVersions, versionError } from './screens/versions.js';
import { storage, setStorageReadonly } from './state/storage.js';
import { usedUserSamples, makeProjectFile, readProjectFile, remapSamples, freeName, fileNameFor } from './state/transfer.js';
import { Engine, PREVIEW_TRACK, SKIP_SECONDS } from './audio/engine.js';
import { SKIP_ID } from './audio/samples.js';
import { Player } from './sequencer/player.js';
import { valueAt } from './sequencer/locks.js';
import { Audition } from './sequencer/audition.js';
import { createInput } from './input/buttons.js';
import { gamepadInput } from './input/gamepad.js';
import { renderDeck, deckNeedsLayout, setNoteDown, setNotePlaying, HOME, isWide, PIANO_CODES, keyboardC } from './ui/deck.js';
import { Scope } from './ui/scope.js';
import { ROWS, COLS, LH } from './ui/grid.js';
import { setHintMods } from './ui/panel.js';
import { MASTER_CH, INPUT_CH, chOf, trackOf } from './state/fxdefs.js';
import { MAX_TRACKS, bankFrom, setTracks, swapTracks } from './state/tracks.js';
import { startRoll, stopRoll, padKitId } from './screens/drums.js';
import { toggleFxSlot, openFxList, pickFx, bottomAction } from './screens/fx.js';
import { previewInstrument, useSample, currentInst, clearTypeCache, plays, hearKey, voiceKitId } from './screens/instrument.js';
import { instAt } from './screens/tracker.js';
import { toggleLock } from './screens/turing.js';
import { TOOL_ROW } from './screens/tools.js';
import { startTour, tourSeen, TOUR_KEY } from './ui/tour.js';

const root = document.documentElement;
const params = new URLSearchParams(location.search);
if (params.has('sim')) root.classList.add('sim');
if (params.has('test')) setStorageReadonly(true);

/* ---------- project: last session, else one of the demo songs at random (?test and ?demo: the test fixture, createDemo) ---------- */
const project = params.has('test') || params.has('demo') ? createDemo() : randomDemo();
let restored = false, damagedSession = false, savedBefore = null, oldSkin = null;
if (!params.has('demo')) {
  const saved = storage.loadAutosave();
  try {
    const p = saved?.data;
    if (Array.isArray(p?.song) && p.song.length && p.song.every(row => Array.isArray(row) && row.length === p.tracks?.length)
        && Array.isArray(p.tracks) && [8, 16].includes(p.tracks.length) && p.tracks.every(Boolean)
        && Number.isFinite(p.bpm) && p.bpm > 0 && p.instruments && p.phrases && p.chains) {
      oldSkin = p.skin;
      Object.assign(project, migrateProject(p));
      restored = true;
      savedBefore = saved.saved ?? null;
    }
  } catch { /* The independent version list remains accessible. */ }
  damagedSession = !restored && !params.has('test') && storage.hasSession();
}
migrateProject(project);
/* ---------- the display (LCD, VFD, CRT) belongs to this device, not to a song (until 24.12.2026 each song had one) ---------- */
const SKIN_KEY = 'groovebox.skin';
let skin = 'lcd';
const keepSkin = () => { if (!storage.readonly) try { localStorage.setItem(SKIN_KEY, skin); } catch { /* private mode */ } };
try { skin = localStorage.getItem(SKIN_KEY); } catch { /* private mode */ }
if (!SKINS.includes(skin)) { skin = SKINS.includes(oldSkin) ? oldSkin : 'lcd'; keepSkin(); }
if (SKINS.includes(params.get('skin'))) skin = params.get('skin');

const engine = new Engine(project);
/* the sound buffer of this device: short, and longer for songs that drop out here (state/buffer.js) */
const buffer = new SoundBuffer((() => { try { return localStorage; } catch { return null; } })(), storage.readonly);
engine.wantBuffer = () => buffer.level(project.name);
const player = new Player(project, engine);
const audition = new Audition(engine); // NOTE page: one step heard on its own (app.hearStep)
const taken = new TakePlayer(engine); // TAKE page: bars that were kept, heard while the song is stopped
let hearTimer = 0, hearNext = 0;
/* JAM HISTORY: everything that is played and moved stays on a tape for a while (js/tape/). It only watches. */
const recorder = new Recorder({
  player, engine, project: () => project, song: () => project.name, track: () => ui.track, dragging: () => dragging,
  say: (text) => app.msg(text), redraw: () => { needsDraw = true; }, keep: !storage.readonly,
  // storing waits for a quiet moment, so it never meets the clock of a song that plays
  later: (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 8000 }) : setTimeout(fn, 400)),
});
player.onTempo = () => recorder.tempoSet();
const preview = new Preview(engine, player, { stopped: () => { needsDraw = true; } }); // HISTORY: a moment heard on its own
/** Pages that tell with edits() which events change the song (NOTE, CURVES). */
const screenEdits = () => !!SCREENS[ui.screen].edits;

function initialUi() {
  return {
    screen: 'song',
    song: { row: 0, col: 3, top: 0 }, chain: { row: 0, col: 0 }, phrase: { row: 0, col: 0 },
    chainId: 0x03, phraseId: 0x04, track: 3,
    instId: 0x02, inst: { row: 3, col: 0, char: 0, top: 0 }, cables: { row: 0, col: 2, top: 0 }, moduleId: 'filt', module: { row: 0 },
    pads: { i: 0, zone: 'pads', item: 1, fx: 1 }, roll: 1, rec: false, pad: 0, voice: { row: 2, col: 0 }, voiceKit: null,
    mods: { slot: 0, row: 0 }, clipMod: null,
    env: { k: 0, row: 0 }, cuts: { row: 1, sel: 0 }, fx: { row: 1, col: 0 }, fxCh: 3, fxlist: { slot: 0, row: 0, top: 0 }, mixer: { row: 0 }, project: { row: 1, char: 0 }, projects: { row: 0 }, export: exportDefaults(),
    presets: { cat: 'synth', row: 0, top: 0 }, samples: { row: 3, top: 0, bars: 1, src: 0 }, fxhelp: { src: 'phrase', step: 0, f: 0, inst: 1, open: 'seq', cur: 'g:seq', top: 0 },
    // first input of a session: note C-4, volume 64 (of 7F), instrument 01, chain and phrase 00
    last: { note: 60, vol: 0x64, inst: 0x01, fx: { c: 'CUT', a: 0x40 }, chain: 0x00, phrase: 0x00, cable: null },
    kbdBase: HOME, mon: Array(MAX_TRACKS).fill(null), flash: {}, msg: null, play: null, sel: null, clip: null, clipInst: null, clipFx: null,
    rolling: null, perf: false, menu: { open: false, level: 'map', cur: 'song', mapCur: 'song' }, savedAt: null, resampling: false,
  };
}
const ui = initialUi();
ui.savedAt = savedBefore;

const screenEl = document.getElementById('screen');

// The text screen is 44 x 21 cells of 8 x 17 px (366 px with its frame). On phones narrower than
// that (360 px) the window is zoomed down to fit instead of being cut off at the sides.
const windowEl = screenEl.closest('.window');
const headEl = screenEl.closest('.head');
// Landscape on a tablet or computer (html.wide): the screen with its top bar is scaled up as far
// as it fits between the D-pad and the keys and above the piano, so targets get bigger.
// The cells are 8 x 17 CSS px, snapped to whole device pixels (--cw, --lh), and the screen's corner sits on a
// whole device pixel (alignScreen): with a device pixel ratio like 2.625 (Pixel 9) rows would start at fractions
// of a pixel, and every row would round its highlights and letters a little differently. The row height is also
// chosen so the 16 px letters sit a whole pixel below the row's top (half the room left over is whole), not on a
// half pixel that tiny rounding differences push either way. scale: device pixels per CSS px, zoom included;
// fit: never larger (after a zoom was measured for the room there is).
// The letters are half as wide as the font is high: 8 px of 16. A cell that was rounded alone would be narrower or
// wider than its letter, and a line of 44 would run out of the screen or end before it, away from the pictures and
// touch targets that lie on the cells. So the zoom itself is chosen so that a letter is a whole number of device
// pixels wide (zoomFor). Returns the row height in CSS px.
const zoomFor = (pixels, dpr) => pixels / (8 * dpr);
/** And where a browser rounds its letters on its own, what a cell is wider or narrower than a letter goes between them. */
function fitLetters() {
  const probe = document.createElement('div');
  probe.className = 'ln'; probe.style.cssText = 'visibility:hidden;right:auto;letter-spacing:0'; probe.textContent = '0'.repeat(COLS);
  screenEl.append(probe);
  const cells = screenEl.getBoundingClientRect().width, letters = probe.getBoundingClientRect().width;
  probe.remove();
  const off = cells > 0 && letters > 0 ? 1 - letters / cells : 0; // (of a cell)
  screenEl.style.letterSpacing = Math.abs(off) > 2e-4 && Math.abs(off) < 0.2 ? `calc(var(--cw) * ${off.toFixed(5)})` : '';
}
function snapCells(scale0, fit = false) {
  const whole = (v) => Math.abs(v - Math.round(v)) < 1e-4;
  const scale = whole(scale0) ? Math.round(scale0) : scale0;
  const cw = whole(8 * scale) ? Math.round(8 * scale) : (fit ? Math.floor : Math.round)(8 * scale);
  const font = 2 * cw, want = 17 * scale;
  let lh = want;
  if (!whole(want)) {
    const near = Math.round(want);
    const cands = [near - 2, near - 1, near, near + 1, near + 2].filter((c) => c > font + 1e-3 && (!fit || c <= want));
    const off = (c) => { const h = (c - font) / 2; return Math.abs(h - Math.round(h)); }; // 0: whole, 0.5: half a pixel
    cands.sort((p, q) => off(p) - off(q) || Math.abs(p - want) - Math.abs(q - want) || q - p);
    lh = cands[0] ?? Math.floor(want);
  }
  const root = document.documentElement.style;
  root.setProperty('--cw', `${cw / scale}px`);
  root.setProperty('--lh', `${lh / scale}px`);
  root.setProperty('--half', `${Math.round((lh * 9) / 17) / scale}px`);
  // 1, 2 and 3 px as whole device pixels, and the top of the SHIFT arrows (10 px high at 1, centred on the
  // capitals in rows 4..13): the highlights' edges then fall on whole pixels, the same in every row
  const dev = (px) => Math.max(1, Math.round(px * scale));
  [1, 2, 3].forEach((n) => root.setProperty(`--d${n}`, `${dev(n) / scale}px`));
  root.setProperty('--arrow-top', `${Math.round(9 * scale - dev(2)) / scale}px`);
  return lh / scale;
}
/** Moves the screen by less than a device pixel so its top left corner sits just past a whole one (after layout):
 *  a tenth of a pixel past, so the tiny rounding of row positions never lands just short of it. */
function alignScreen() {
  if (document.fonts?.status !== 'loading') fitLetters();
  screenEl.style.left = screenEl.style.top = '';
  const dpr = window.devicePixelRatio || 1;
  const r = screenEl.getBoundingClientRect();
  const zoom = r.width / (screenEl.offsetWidth || 1); // zoom of the window or the head, as drawn
  if (!(zoom > 0)) return;
  const to = (v) => (Math.round(v * dpr - 0.1) + 0.1 - v * dpr) / dpr / zoom;
  const dx = to(r.left), dy = to(r.top);
  if (Math.abs(dx) > 0.001) screenEl.style.left = `${dx}px`;
  if (Math.abs(dy) > 0.001) screenEl.style.top = `${dy}px`;
}
function fitWindow() {
  if (!windowEl || !window.innerWidth || !window.innerHeight) return;
  const wide = isWide();
  const dpr = window.devicePixelRatio || 1;
  document.documentElement.classList.toggle('wide', wide);
  windowEl.style.zoom = '';
  headEl.style.zoom = '';
  // measured with cells of 8 x 17 px, then fitted
  document.documentElement.style.setProperty('--cw', '8px'); document.documentElement.style.setProperty('--lh', '17px');
  if (wide) {
    // the largest letters with which the screen still fits
    const w = headEl.offsetWidth, rest = headEl.offsetHeight - ROWS * LH;
    const roomW = window.innerWidth - 2 * Math.max(200, window.innerWidth * 0.2);
    const pianoH = (Math.min(760, window.innerWidth * 0.7) * 86) / 620;
    const roomH = window.innerHeight - pianoH - 48;
    let zoom = 1;
    for (let px = Math.floor(8 * dpr * Math.min(3, roomW / w)); ; px--) {
      zoom = zoomFor(px, dpr);
      const fits = (fit) => zoom * (rest + ROWS * snapCells(dpr * zoom, fit)) <= roomH;
      if (zoom <= 0.5 || fits(false) || fits(true)) break;
    }
    headEl.style.zoom = String(zoom); // a phone held sideways gets a smaller screen
    return;
  }
  // upright: the letters nearest to 8 px, or as large as the width allows
  const room = document.documentElement.clientWidth - 6, need = windowEl.offsetWidth;
  let zoom = zoomFor(Math.round(8 * dpr), dpr);
  if (need * zoom > room) zoom = zoomFor(Math.max(1, Math.ceil(4 * dpr), Math.floor(8 * dpr * room / need)), dpr);
  if (Math.abs(zoom - 1) < 1e-4) zoom = 1; else windowEl.style.zoom = String(zoom);
  snapCells(dpr * zoom);
}
fitWindow();
requestAnimationFrame(alignScreen);
window.addEventListener('resize', () => {
  fitWindow();
  requestAnimationFrame(alignScreen);
  // the deck takes a lower drawing on short screens and another one in landscape; redraw on change
  if (deckNeedsLayout(deckEl)) redrawDeck();
});
const deckEl = document.getElementById('deck');
const menuBtn = document.querySelector('[data-menu]');
const helpBtn = document.querySelector('[data-help]');
const scope = new Scope(document.getElementById('scope'));
const scopeLabel = document.getElementById('scopeLabel');
let needsDraw = true;
let lastDraw = 0;
let saveTimer = null;
let tourHold = false; // while the tour is open: no autosave
let inputGate = null; // while the tour is open: which key inputs may reach the app
const undoStack = [];
// redo: each entry is the state an undo left (base) and the state it took back (redo); it stays
// valid only while the project still equals base, so any new edit ends the redo chain by itself
const redoStack = [];
let lastSnap = 0;
let lastSnapType = null;
// an edit since the last undo or redo (a snapshot was taken): only then can the redo chain end
let editedSinceUndo = false;
const EDIT_EVENTS = ['a', 'aDouble', 'edit', 'del', 'paste', 'clone', 'deepClone'];
// what the tour puts back after it ran on a demo (from PROJECT): pages and cursors
const TOUR_UI = ['screen', 'song', 'chain', 'phrase', 'chainId', 'phraseId', 'track', 'instId', 'inst', 'project', 'projects', 'mods', 'pads', 'voice', 'fx', 'fxCh', 'mixer', 'env', 'cuts', 'table', 'groove', 'last', 'kbdBase', 'samples', 'presets'];
const ERASE_VIEWS = ['song', 'chain', 'phrase'];

/** A file to the downloads (project file, WAV). */
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  app.lastDownload = { name, size: blob.size, blob: params.has('test') ? blob : null }; // tests read it back
  if (params.has('test')) (app.downloads ??= []).push(app.lastDownload);
}

/**
 * Undo and redo put a stored state back. Instruments that did not change keep their objects, so
 * their voices play on, and effects are only rebuilt where their type changed: no gap in the sound.
 */
function restoreProject(json) {
  const data = JSON.parse(json);
  const changed = [];
  const old = project.instruments ?? {};
  for (const [id, inst] of Object.entries(data.instruments ?? {})) {
    if (old[id] && JSON.stringify(old[id]) === JSON.stringify(inst)) data.instruments[id] = old[id];
    else changed.push(Number(id));
  }
  for (const id of Object.keys(old)) if (!data.instruments?.[id]) changed.push(Number(id));
  for (const k of Object.keys(project)) delete project[k];
  Object.assign(project, data);
  recorder.forget(); // (no hand turned these knobs)
  // a phrase that is not there any more (one taken from HISTORY): back to the one before
  if (ui.phraseWas != null && !project.phrases[ui.phraseId] && project.phrases[ui.phraseWas]) { if (player.playing && player.mode.mode === 'phrase' && player.mode.phraseId === ui.phraseId) player.mode.phraseId = ui.phraseWas; ui.phraseId = ui.phraseWas; }
  engine.restored(changed);
  lastSnap = 0;
  needsDraw = true;
  scheduleAutosave();
}

const app = {
  focusAcoustic(inst) {
    ui.kbdBase = pianoBase(inst, clamp(Math.floor(auditionKey(inst) / 12) * 12, 12, 108));
    redrawDeck();
  },
  project, ui, engine, player, recorder, preview,
  saveSpeechEdit() { needsDraw = true; scheduleAutosave(); },
  dirty() { needsDraw = true; },
  go(id) { ui.screen = id; ui.sel = null; ui.place = null; needsDraw = true; },
  msg(text) { ui.msg = { text, until: performance.now() + 1900 }; needsDraw = true; },
  ensureChain(id) { if (!project.chains[id]) project.chains[id] = emptyChain(); },
  ensurePhrase(id) { if (!project.phrases[id]) project.phrases[id] = emptyPhrase(); if (id === ui.phraseId) app.fitStep(); },
  /** The cursor's step exists: phrases have 1 to 128 (state/phrases.js), and another one may be shorter. */
  fitStep() { const n = project.phrases[ui.phraseId]?.length; if (n && ui.phrase.row >= n) ui.phrase.row = n - 1; },
  /** 8 or 16 tracks (state/tracks.js). Bank B only goes while nothing is on it. */
  setTracks(n) {
    if (n === project.tracks.length) return;
    if (!setTracks(project, n)) { app.msg('BANK B IS NOT EMPTY: CLEAR 9 TO 16 FIRST'); return; }
    if (ui.track >= n) app.setTrack(ui.track - 8);
    engine.applyAllFx();
    engine.updateTracks();
    app.msg(n > 8 ? '16 TRACKS. TAP BANK A TO SEE 9 TO 16' : '8 TRACKS AGAIN');
  },
  /** Track a and b change places, with everything that is theirs. */
  swapTracks(a, b) {
    swapTracks(project, a, b);
    engine.reload();
    app.setTrack(b);
  },
  /** The next or previous track, round the song's 8 or 16. */
  nextTrack(d) { const n = project.tracks.length; app.setTrack((ui.track + d + n) % n); },
  /** The same place in the other bank (songs with 16 tracks). */
  otherBank() {
    if (project.tracks.length <= 8) return;
    app.setTrack((ui.track + 8) % project.tracks.length);
    if (ui.screen === 'fx') ui.fxCh = chOf(ui.track);
  },
  /** Another track: its chain and phrase at this place of the song come along, as with OPT + arrows on PHRASE. */
  setTrack(t) {
    if (t !== ui.track) {
      ui.song.col = t;
      ui.chainId = project.song[ui.song.row]?.[t] ?? null;
      const ch = project.chains[ui.chainId], pid = ch?.[ui.chain.row]?.p ?? ch?.find((r) => r.p !== null)?.p;
      if (pid != null) ui.phraseId = pid;
    }
    ui.track = t;
    engine.setPreviewTarget(t);
    needsDraw = true;
  },
  skin: () => skin,
  setSkin(name) { skin = name; keepSkin(); app.applySkin(); },
  applySkin() {
    root.dataset.skin = skin;
    const css = getComputedStyle(root);
    const bg = css.getPropertyValue('--bg').trim();
    scope.setColors(css.getPropertyValue('--fg').trim(), css.getPropertyValue('--dim').trim());
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  },
  async saveCurrent() {
    const name = project.name;
    const [saved, point] = await Promise.allSettled([storage.saveProject(project), checkpoint(project, engine.samples, 'SAVE')]);
    ui.saveFailed = !saved.value;
    if (!saved.value) app.msg('SAVE FAILED. EXPORT YOUR SONG');
    else if (point.status === 'rejected') app.msg('SAVED. VERSION FAILED. EXPORT A COPY');
    else app.msg('SAVED "' + name + '"');
  },
  /** which: 'demo' | 'new' | the name of a saved project | a project object (from a file) */
  async loadProject(which) {
    player.stop();
    const fresh = typeof which === 'object' ? which : which === 'demo' ? (params.has('test') ? createDemo() : randomDemo()) : which === 'new' ? emptyProject() : await storage.loadProject(which);
    if (!fresh) { app.msg('PROJECT NOT FOUND'); return false; }
    flushPending();
    lastAuto = 0;
    undoStack.length = redoStack.length = 0;
    lastSnapType = lastRec = touch = ui.learn = null;
    recTake = false;
    useProject(fresh);
    freshView();
    scheduleAutosave();
    needsDraw = true;
    return true;
  },
  /** Download the current project with the user samples it plays, as one file. */
  async exportProject() {
    try {
      const ids = usedUserSamples(project);
      const entries = await Promise.all(ids.map((id) => engine.samples.ensure(id)));
      const samples = entries.filter((e) => e?.ch).map((e) => ({ id: e.id, name: e.name, root: e.root, sr: e.sr, ch: e.ch }));
      const text = makeProjectFile(project, samples);
      saveBlob(new Blob([text], { type: 'application/json' }), fileNameFor(project));
      const mb = (text.length / 1048576).toFixed(text.length < 104858 ? 2 : 1);
      const lost = ids.length - samples.length;
      app.msg(lost ? `EXPORTED, ${lost} SAMPLE(S) MISSING` : `EXPORTED ${samples.length} SAMPLE(S), ${mb} MB`);
      storage.persist();
    } catch (e) {
      app.msg(`EXPORT FAILED: ${String(e.message || e).toUpperCase().slice(0, 24)}`);
    }
  },
  /**
   * Audio export (render.js, the PROJECT/TRANSFER windows): the whole song, loops times in a row, as WAV.
   * o: { loops, end: 'ring' | 'seamless', bits: 16 | 24 | 32 (float), sampleRate, tracks: null (the whole mix,
   * as mute and solo let it through) or the channels chosen, each: one WAV per channel (before the master)
   * or false (the chosen channels together, through the master) }. It renders offline from a copy of the
   * project; live playback stops first.
   */
  /** A song made from a moment (HISTORY) as sound: into the sample list, or into a file. */
  async renderMoment(song, name, as) {
    if (ui.rendering) { app.msg('STILL RENDERING, ONE MOMENT'); return null; }
    const { renderAudio } = await import('./audio/render.js');
    ui.rendering = true;
    needsDraw = true;
    try {
      const r = await renderAudio(song, { loops: 1, end: 'ring', samples: engine.samples, sampleRate: 48000, onProgress: (x) => app.msg(`RENDERING ${name}: ${Math.round(x * 100)}%`) });
      if (r.error) { app.msg(r.error); return null; }
      if (as === 'wav') {
        const { encodeWav } = await import('./state/wav.js'), wav = encodeWav(r.channels, r.sampleRate, { bits: 24 });
        saveBlob(new Blob([wav], { type: 'audio/wav' }), `${fileNameFor({ ...song, name }).replace(/\.groovebox\.json$/, '')}-${Math.round(song.bpm)}bpm.wav`);
        app.msg(`SAVED A WAV, ${(wav.byteLength / 1048576).toFixed(1)} MB`);
        return true;
      }
      const s = await engine.samples.add(name, r.channels, r.sampleRate, 60, MOST_SECONDS);
      app.msg(s.truncated ? `SAMPLE ${s.id}, CUT AFTER ${MOST_SECONDS} SECONDS` : `SAMPLE ${s.id} "${name}"`);
      storage.persist();
      return s.id;
    } catch (e) {
      app.msg(`NOT RENDERED: ${String(e.message || e).toUpperCase().slice(0, 26)}`);
      return null;
    } finally { ui.rendering = false; needsDraw = true; }
  },
  async exportAudio(o) {
    if (ui.rendering) { app.msg('STILL RENDERING, ONE MOMENT'); return; }
    const { renderAudio, renderPlan, heardTracks } = await import('./audio/render.js');
    const { encodeWav } = await import('./state/wav.js');
    const plan = renderPlan(project, { loops: o.loops, end: o.end });
    if (plan.error) { app.msg(plan.error); return; }
    let jobs;
    if (!o.tracks) {
      if (!heardTracks(project).length) { app.msg('ALL TRACKS ARE SILENT: MUTE OR SOLO'); return; }
      jobs = [{ stem: null, only: null, label: 'mix' }];
    } else {
      if (!o.tracks.length) { app.msg('CHOOSE AT LEAST ONE TRACK'); return; }
      jobs = o.each ? o.tracks.map((t) => ({ stem: t, only: null, label: `t${t + 1}` })) : [{ stem: null, only: o.tracks, label: `t${o.tracks.map((t) => t + 1).join('')}` }];
    }
    if (player.playing) { player.stop(); stopRoll(app); }
    ui.rendering = true;
    needsDraw = true;
    const slug = fileNameFor(project).replace(/\.groovebox\.json$/, '');
    const bpm = Math.round(project.bpm);
    const tag = `${o.loops > 1 ? `-x${o.loops}` : ''}${o.end === 'seamless' ? '-loop' : ''}`;
    let files = 0, bytes = 0, clipped = 0;
    try {
      for (const [j, job] of jobs.entries()) {
        const of = jobs.length > 1 ? ` ${j + 1}/${jobs.length}` : '';
        const r = await renderAudio(project, {
          loops: o.loops, end: o.end, stem: job.stem, only: job.only, samples: engine.samples, sampleRate: o.sampleRate, salt: player.band.salt,
          onProgress: (x) => app.msg(`RENDERING ${job.label.toUpperCase()}${of}: ${Math.round(x * 100)}%`),
        });
        if (r.error) { app.msg(r.error); return; }
        // 16 and 24 bit cut what goes over full scale (only channels before the master can): counted for the message
        if (o.bits !== 32 && r.channels.some((d) => d.some((x) => x > 1 || x < -1))) clipped++;
        const wav = encodeWav(r.channels, r.sampleRate, { bits: o.bits });
        saveBlob(new Blob([wav], { type: 'audio/wav' }), `${slug}-${job.label}${tag}-${bpm}bpm.wav`);
        files++; bytes += wav.byteLength;
      }
      const saved = `SAVED ${files} WAV${files > 1 ? 'S' : ''}, ${(bytes / 1048576).toFixed(1)} MB`;
      app.msg(clipped ? `${saved}; ${clipped} CLIPPED: TRY 32 BIT FLOAT` : saved);
    } catch (e) {
      app.msg(`RENDER FAILED: ${String(e.message || e).toUpperCase().slice(0, 24)}`);
    } finally {
      ui.rendering = false;
      needsDraw = true;
    }
  },
  /**
   * FREEZE (state/freeze.js, the page MIXER/FREEZE): render what these tracks play, before the master, and play it from
   * samples from now on. Their instruments, effects and musicians rest. One undo step; UNFREEZE brings everything back.
   */
  async freeze(tracks, name = null) {
    if (ui.rendering) { app.msg('STILL RENDERING, ONE MOMENT'); return false; }
    const { renderAudio } = await import('./audio/render.js');
    const mine = project, plan = planFreeze(project, tracks);
    if (plan.error) { app.msg(plan.error); return false; }
    if (player.playing) { player.stop(); stopRoll(app); }
    ui.rendering = true;
    needsDraw = true;
    const what = name ?? `TRACK ${tracks[0] + 1}`;
    try {
      const marks = [], sr = engine.ctx?.sampleRate ?? 48000;
      const r = await renderAudio(plan.q, { loops: 1, end: 'seamless', stem: tracks, samples: engine.samples, sampleRate: sr, salt: player.band.salt, marks, onProgress: (x) => app.msg(`FREEZING ${what}: ${Math.round(x * 100)}%`) });
      if (r.error) { app.msg(r.error); return false; }
      const gain = plan.scale / conv.level(UNITY) / (tracks.length > 1 ? conv.level(UNITY) : 1), made = [];
      const cuts = plan.parts.map((x) => cutPart(x, marks, r.channels, marks[0]?.t ?? 0, sr, gain));
      if (!cuts.some(Boolean)) { app.msg('THIS TRACK IS SILENT'); return false; }
      if (cuts.some((x) => x?.secs > MOST_SECONDS)) { app.msg(`A PART IS LONGER THAN ${MOST_SECONDS} S`); return false; }
      for (const [i, x] of cuts.entries()) made.push(x && { id: (await engine.samples.add(`FRZ T${tracks[0] + 1} ${i + 1}`, x.ch, sr, 60, MOST_SECONDS)).id, cuts: x.cuts, secs: x.secs });
      if (project !== mine) return false;
      app.snapshot();
      plan.name = name ?? undefined;
      const error = applyFreeze(project, plan, made);
      if (error) { app.msg(error); return false; }
      engine.reload();
      const parts = made.filter(Boolean), secs = Math.round(parts.reduce((a, x) => a + x.secs, 0));
      app.msg(`${what} FROZEN: ${parts.length} PART${parts.length > 1 ? 'S' : ''}, ${secs} S`);
      storage.persist();
      scheduleAutosave();
      return true;
    } catch (e) {
      app.msg(`NOT FROZEN: ${String(e.message || e).toUpperCase().slice(0, 28)}`);
      return false;
    } finally { ui.rendering = false; needsDraw = true; }
  },
  unfreeze(to) {
    app.snapshot();
    if (player.playing) player.stop();
    if (!unfreeze(project, to)) return;
    engine.reload();
    app.msg(`TRACK ${to + 1} IS UNFROZEN`);
  },
  /** Open the file picker for a project file (touch grants it only after the finger lifts). */
  requestProjectFile() {
    const ua = navigator.userActivation;
    if (!ua || ua.isActive) projectInput.click(); else pendingProjectFile = true;
  },
  /** A project file: its samples become user samples, the project is saved and opened. */
  async importProject(text) {
    const { project: data, samples } = readProjectFile(text);
    const map = {};
    for (const smp of samples) {
      const r = await engine.samples.add(smp.name, smp.ch, smp.sr, smp.root, MOST_SECONDS); // (frozen tracks are longer than recordings)
      map[smp.id] = r.id;
    }
    remapSamples(data, map);
    migrateProject(data);
    data.name = freeName(data.name, (n) => storage.hasProject(n));
    await storage.saveProject(data);
    await app.loadProject(JSON.parse(JSON.stringify(data)));
    storage.persist();
    return { name: data.name, samples: samples.length };
  },
  /** Play a pad; vel defaults to the last volume (64 = normal, above = accent). */
  hitPad(kitId, i, vel = null, fromPads = false, live = fromPads) {
    if (fromPads) recordUp();
    engine.unlock();
    const v = vel ?? ui.last.vol / 0x7f;
    const t = engine.now + 0.003;
    engine.drum(PREVIEW_TRACK, kitId, i, t, v);
    // played live (pads, mini piano): the kit's table runs with the hit
    if (live) player.liveNote(kitId, 60 + i, v, t, engine.voice(PREVIEW_TRACK, kitId), i);
    ui.flash[i] = performance.now();
    if (fromPads) { logNote(kitId, 60 + i, Math.round(v * 0x7f), 'kit'); if (!ui.rehearse) recordNote(kitId, 60 + i, Math.round(v * 0x7f), 'kit'); }
    needsDraw = true;
  },
  /**
   * NOTE page: play the step under the cursor as the song does (its notes, locks and commands, the track's
   * effects), up to the next note. plain: without its locks. click: with a click on the grid, to judge an
   * offset. Silent while the song plays: it is heard there. Quick changes in a row are heard once each 0.12 s.
   */
  hearStep(opts = {}) {
    if (player.playing) return;
    const t = project.tracks[ui.track];
    if (t.mute || (!t.solo && project.tracks.some((x) => x.solo))) { app.msg(`TRACK ${ui.track + 1} IS MUTED`); return; }
    clearTimeout(hearTimer);
    const wait = hearNext - performance.now();
    if (wait > 0) { hearTimer = setTimeout(() => app.hearStep(opts), wait); return; }
    hearNext = performance.now() + 120;
    const ph = project.phrases[ui.phraseId];
    audition.play(project, { track: ui.track, phraseId: ui.phraseId, step: ui.phrase.row, inst: instAt(app, ph, ui.phrase.row), ...opts });
  },
  /** TAKE page: hear kept bars (oldest first) of some tracks, on their tracks, as they sounded. */
  hearTake(bars, tracks) {
    if (player.playing) return;
    engine.unlock();
    audition.clear();
    engine.wakeFx?.();
    taken.play(takeSong(project, bars, tracks), bars.length);
  },
  /** HARMONY page: a chord on an instrument that plays chords, on the current track. */
  hearNotes(inst, notes) {
    if (player.playing || !project.instruments[inst]) return;
    const w = { tracks: Array(MAX_TRACKS).fill(null) }, st = { n: notes[0], v: 90, i: inst, fx: [null, null, null], len: 48, notes: notes.slice(1).map((n) => ({ n, v: 84, len: 48 })) };
    w.tracks[ui.track] = { p: 0, t: 0, steps: [{ st, transpose: 0, fired: { n: st.n, vel: 90 / 127 }, inst }, ...Array(15).fill(null)] };
    engine.unlock();
    audition.clear();
    taken.play(takeSong(project, [w], [ui.track]), 0.25);
  },
  /** A song made by BAND or TAKE: the one that is open is saved first, then the new one opens. */
  async openBand(fresh) {
    const page = ui.screen;
    fresh.name = freeName(fresh.name, (n) => n === project.name || storage.hasProject(n));
    const saved = params.has('test') || await storage.saveProject(project).catch(() => false);
    if (!saved) { app.msg('YOUR SONG WAS NOT SAVED, SO IT STAYS OPEN'); return false; }
    const old = project.name;
    if (!await app.loadProject(fresh)) return false;
    app.go(page);
    app.msg(`"${old}" IS SAVED. PLAY STARTS "${project.name}"`);
    return true;
  },
  /** For developers: say why every player does what it does (on: true), or read what was said. */
  bandLog(on) { if (on !== undefined) player.band.debug = !!on; return player.band.log.map((x) => `${x.bar}.${x.beat} ${x.role} ${x.text}${x.because ? ` <- ${x.because} (${player.band.p?.band?.players[x.of]?.role ?? 'INST ' + hex(x.of)})` : ''}`); },
  buffer,
  bufferMs: () => Math.round((engine.ctx?.baseLatency ?? 0) * 1000),
  audioReset() {
    audition.stop();
    taken.stop();
    player.stop();
    stopRoll(app);
    engine.restart();
    engine.unlock();
    app.msg('AUDIO ENGINE RESTARTED');
  },
  goView(id) {
    if (KIT_VIEWS.includes(id) && hiddenViews(app).includes(id)) { app.msg('THIS PAGE NEEDS A DRUM KIT ON PAGE I'); return; }
    if (id === 'skip') { if (!engine.samples.hasSkip()) { app.msg('NOTHING KEPT YET: PRESS SHIFT+REC'); return; } ui.skipNew = false; }
    if (!SCREENS[id]) { app.msg(VIEWS[id]?.soon ? `${VIEWS[id].name} COMES IN A LATER VERSION` : 'NO SUCH VIEW'); return; }
    if (id === 'cables' && project.instruments[ui.instId]?.type !== 'synth') { app.msg('ONLY SYNTHS HAVE CABLES'); return; }
    const from = ui.screen;
    // CHAIN only from a song cell that holds a chain, PHRASE only from a chain row that holds a phrase
    if (from === 'song' && id === 'chain' && (project.song[ui.song.row]?.[ui.song.col] ?? null) === null) { app.msg('NO CHAIN HERE. EDIT TWICE MAKES ONE'); return; }
    if (from === 'chain' && id === 'phrase' && (ui.chainId == null ? null : project.chains[ui.chainId]?.[ui.chain.row]?.p ?? null) === null) { app.msg('NO PHRASE HERE. EDIT TWICE MAKES ONE'); return; }
    SCREENS[from].context?.(app);
    app.go(id);
    SCREENS[id].enter?.(app, from);
  },
  closeMenu() { ui.menu.open = false; needsDraw = true; },
  /** The manual's topics (LEARN); OPT leads back to the page. */
  openManual() { ui.menu = { ...helpState(ui.screen), level: 'manual', mcat: 0 }; needsDraw = true; },
  /**
   * The tour (speech bubbles). It always runs on a demo song: the first visit has one already and
   * keeps it afterwards; started from PROJECT it opens a demo and puts your song, your pages and your
   * undo back when it ends. Nothing is autosaved while it runs. Seen once = not again by itself.
   */
  startTour(fromProject = false) {
    if (document.querySelector('.tour')) return null;
    flushPending();
    tourHold = true;
    ui.rec = false; ui.menu.open = false; ui.nameKb = null;
    const keep = { undo: [...undoStack], redo: [...redoStack], project: null, ui: null };
    if (fromProject) {
      keep.project = JSON.stringify(project);
      keep.ui = Object.fromEntries(TOUR_UI.filter((k) => ui[k] !== undefined).map((k) => [k, JSON.parse(JSON.stringify(ui[k]))]));
      player.stop();
      if (ui.perf) app.togglePerf();
      const demo = randomDemo();
      useProject(demo);
      freshView();
    }
    needsDraw = true;
    return startTour(app, {
      fromProject,
      end: () => {
        tourHold = false;
        inputGate = null;
        undoStack.length = 0; undoStack.push(...keep.undo);
        redoStack.length = 0; redoStack.push(...keep.redo);
        if (keep.project) {
          player.stop();
          useProject(JSON.parse(keep.project));
          Object.assign(ui, keep.ui, { mon: Array(MAX_TRACKS).fill(null), sel: null, play: null });
          app.msg('TOUR DONE, YOUR SONG IS BACK');
        } else scheduleAutosave(); // the first visit keeps the demo as its song
        if (!params.has('test')) { try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* private mode */ } }
        needsDraw = true;
      },
    });
  },
  /** One input event as if it came from the keys (the tests: snapshots and guards as for a key). */
  input(ev) { onInput(ev); needsDraw = true; },
  /** The tour: a test for every key input (null: all go through). */
  setInputGate(fn) { inputGate = fn; },
  /** The piano keys (deck, computer keyboard, tests). */
  pianoDown(n) { pianoDown(n); }, pianoUp(n) { pianoUp(n); },
  /** One input event straight to the current view (tests, keyboard). */
  screenInput(ev) { app.fitStep(); const r = SCREENS[ui.screen].input?.(app, ev); needsDraw = true; return r; },
  /** For the tests: the cursor of a settings page on the row called so (and with this value); EDIT pressed and let go. */
  pick(label, value = null) { needsDraw = true; return SCREENS[ui.screen].find(app, label, value); },
  press() { app.screenInput({ type: 'a' }); app.screenInput({ type: 'aUp', tap: true }); },
  /** Performance mode of the song view: tracks play chains of their own instead of the row. */
  togglePerf() {
    ui.perf = !ui.perf;
    if (ui.perf && player.playing) { player.stop(); ui.mon.fill(null); }
    const free = player.playing && player.liveActive;
    if (!ui.perf) { if (free) player.cueSong(null); else if (!player.playing) player.liveCue.fill(null); }
    app.msg(ui.perf ? 'PERFORM: PLAY STARTS ONE CHAIN AT A TIME' : free ? 'SONG: ALL TRACKS FOLLOW FROM THE NEXT BAR' : 'SONG MODE: ALL TRACKS TOGETHER');
    needsDraw = true;
  },
  /** START in performance mode: the cued chains start, the other tracks stay silent. Nothing cued: the song row. */
  startPerf() {
    const cues = player.liveCue.map((c) => (c && c.cid !== undefined ? c : null));
    const first = cues.find(Boolean);
    if (!first) { startPlayback({ mode: 'song', row: ui.song.row }, `PLAYING SONG FROM ROW ${hex(ui.song.row)}`); return; }
    const live = cues.map((c) => (c ? { cid: c.cid, row: c.row, crow: 0 } : { stop: true }));
    startPlayback({ mode: 'song', row: first.row, live }, `PERFORM: ${cues.filter(Boolean).length} TRACK(S) PLAY`);
  },
  /** MARK: the last bars, this one and the next stay (EDIT+REC, M, minus on a gamepad). Nothing stops, no page opens. */
  mark() { app.msg(markHere(app) ?? recorder.mark()); needsDraw = true; },
  changed() { scheduleAutosave(); },
  /** The keyboard of PROJECT for the name of something else. done(name) with OK, back() with OPTION. */
  nameSomething(name, path, done, back) { ui.versions = null; ui.nameKb = { focus: 2, kr: 1, kc: 0, pos: Math.min(name.length, 12), draft: { name }, path, done, back }; app.go('project'); },
  /** JAM HISTORY at what this page is about (REC held, plus on a gamepad). */
  openHistory() { ui.menu.open = false; openHistory(app); needsDraw = true; },
  toggleRec() {
    ui.rec = !ui.rec;
    recTake = false;
    lastRec = null;
    redrawDeck();
    if (!ui.rec) app.msg('REC OFF. HOLD REC: WHAT YOU PLAYED');
    else app.msg(player.playing ? `RECORDS T${ui.track + 1}. REC×2: FROM THE NEXT BAR` : `RECORDS T${ui.track + 1}: PLAY STARTS, REC×2 COUNT-IN`);
  },
  /** REH key: rehearsal on or off. The keys and pads still sound; nothing goes into a phrase. */
  toggleRehearsal() {
    ui.rehearse = !ui.rehearse;
    redrawDeck();
    app.msg(ui.rehearse ? 'REHEARSAL: KEYS PLAY BUT WRITE NOTHING' : 'REHEARSAL OFF: KEYS WRITE AGAIN');
  },
  /** REC key: a tap arms or disarms; a quick second tap records after a count-in. */
  recTap(now = performance.now()) {
    const second = ui.rec && now - lastRecTap < 400;
    lastRecTap = now;
    if (!second) { app.toggleRec(); return; }
    lastRecTap = 0;
    const bars = Math.max(1, project.rec.countIn);
    if (!player.playing) { forceCountIn = true; playKey('play'); forceCountIn = false; return; }
    // already playing: clicks on the beats up to the next bar line (at least a beat away), and
    // recording starts there
    const sd = engine.stepDur();
    const start = engine.gridTime(16, engine.now + 4 * sd) + (bars - 1) * 16 * sd;
    for (let t = engine.gridTime(4, engine.now + 0.03); t < start - sd / 2; t += 4 * sd) engine.click(t, Math.round((start - t) / (4 * sd)) % 4 === 0);
    player.countInEnd = start;
    recTake = false;
    app.msg(`COUNT-IN: T${ui.track + 1} RECORDS FROM THE NEXT BAR`);
  },
  /** Skip back (SP-404MKII style): what came out in the last SKIP_SECONDS becomes a sample, silence trimmed. */
  async skipBack() {
    engine.unlock();
    const d = await engine.dumpSkipBack();
    if (!d || !d.ch[0].length) { app.msg('NOTHING TO KEEP YET: PLAY SOMETHING'); return null; }
    const [l, r] = d.ch;
    const loud = (i) => Math.abs(l[i]) > 0.001 || Math.abs(r[i]) > 0.001;
    let a = 0, b = l.length - 1;
    while (a < l.length && !loud(a)) a++;
    while (b > a && !loud(b)) b--;
    if (a >= l.length) { app.msg(`NOTHING HEARD IN THE LAST ${SKIP_SECONDS} SECONDS`); return null; }
    a = Math.max(0, a - Math.round(d.sr * 0.005));
    b = Math.min(l.length, b + Math.round(d.sr * 0.05));
    const ch = [l.slice(a, b), r.slice(a, b)];
    // one recording slot: the skip back before is overwritten; S blinks under INST until you go there
    await engine.samples.setSkip(ch, d.sr);
    ui.skip = { row: 0, from: 0, to: 1 };
    ui.skipNew = true;
    app.msg(`KEPT ${((b - a) / d.sr).toFixed(1)} S: OPEN IT WITH S BELOW I`);
    return SKIP_ID;
  },
  /** Forget the notes kept for capture (tests). */
  forgetCapture() { noteLog.length = 0; },
  /** Capture (Ableton style): the notes played in the last SKIP_SECONDS go into the phrase. */
  captureNotes() {
    const now = performance.now();
    const notes = noteLog.filter((x) => now - x.wall < SKIP_SECONDS * 1000);
    if (!notes.length) { app.msg('NOTHING TO CAPTURE: PLAY SOME NOTES FIRST'); return 0; }
    app.snapshot();
    let n = 0;
    const timed = notes.filter((x) => x.pos && !x.pos.missing);
    if (timed.length) {
      // played along with the song: each note goes where it was played
      let last = null;
      for (const x of timed) {
        const st = project.phrases[x.pos.pid]?.[x.pos.step];
        if (!st) continue;
        // keys played together on one step make a chord
        const chord = last?.st === st && last.time === x.pos.stepTime;
        if (writeNote(st, { n: x.n, i: x.inst, v: x.vol, micro: x.pos.micro, len: x.len }, chord)) n++;
        last = { st, time: x.pos.stepTime };
      }
    } else {
      // played while stopped: the last run of notes (gaps under 2 s), timed in steps from step 00
      let i = notes.length - 1;
      while (i > 0 && notes[i].wall - notes[i - 1].wall < 2000) i--;
      const run = notes.slice(i);
      app.ensurePhrase(ui.phraseId);
      const ph = project.phrases[ui.phraseId];
      const sd = engine.stepDur() * 1000;
      let last = null;
      for (const x of run) {
        const step = Math.round((x.wall - run[0].wall) / sd);
        if (step >= ph.length) break;
        if (writeNote(ph[step], { n: x.n, i: x.inst, v: x.vol, len: x.len }, last === step)) n++;
        last = step;
      }
    }
    noteLog.length = 0;
    app.msg(n ? `CAPTURED ${n} NOTE${n > 1 ? 'S' : ''}${timed.length ? '' : ` INTO PHRASE ${hex(ui.phraseId)}`}` : 'CAPTURE: NO PHRASE TO WRITE INTO');
    scheduleAutosave();
    return n;
  },
  /** Open the file picker. Touch only grants it after the finger lifts, so it may wait for that. */
  requestImport() {
    const ua = navigator.userActivation;
    if (!ua || ua.isActive) fileInput.click(); else pendingImport = true;
  },
  async requestSpeech() {
    if (ui.makingSpeech) return;
    const raw = window.prompt('English text, or start with / for ARPAbet. Use | between words.', 'I owe you.');
    if (!raw?.trim()) return;
    const line = raw.trim(), id = ui.instId, source = currentInst(app);
    const original = source?.sample;
    const speechProject = project;
    ui.makingSpeech = true;
    app.msg('MAKING SPEECH...');
    try {
      const { speechSample } = await import('./audio/speechsample.js');
      const phones = line.startsWith('/');
      const { samples, sr, unknown } = await speechSample(line);
      if (project !== speechProject) return;
      const name = phones ? 'PHONES' : line.toUpperCase().slice(0, 12);
      const r = await engine.samples.add(name, [samples], sr, 60);
      if (plays(source) && project === speechProject && id === ui.instId &&
          currentInst(app) === source && source.sample === original && ui.screen === 'samples') {
        app.snapshot();
        useSample(app, r.id);
        engine.paramChanged(id);
        scheduleAutosave();
      } else app.msg('SPEECH SAVED AS ' + r.id);
      if (unknown.length) app.msg('NEW WORD, SAID AS IT LOOKS: ' + unknown[0].toUpperCase().slice(0, 13));
    } catch (e) {
      app.msg(String(e.message || e).toUpperCase().slice(0, 38));
    } finally { ui.makingSpeech = false; needsDraw = true; }
  },
  /** Record the master, a track or the input (after their effects) into a new sample, bar-synced. */
  async resample(bars, src = 'master') {
    if (ui.resampling) return;
    engine.unlock();
    if (src === 'input' && !engine.inputOpen) {
      try { await engine.openInput(); } catch { app.msg('NO INPUT: MICROPHONE BLOCKED OR MISSING'); return; }
    }
    await engine.loadWorklet();
    let started = false;
    let t0;
    if (player.playing) t0 = engine.gridTime(16, engine.now + 0.05);
    else if (src === 'input') t0 = engine.now + 0.1;
    else {
      if (!player.start({ mode: 'song', row: ui.song.row })) { app.msg('NOTHING TO PLAY'); return; }
      started = true;
      t0 = engine.grid.time;
    }
    const dur = bars * 16 * engine.stepDur();
    ui.resampling = true;
    const group = /^g\d$/.test(src) ? `GROUP ${'ABCD'[+src[1]]}` : null;
    const what = group ?? (src === 'input' ? 'INPUT' : typeof src === 'number' ? `TRACK ${src + 1}` : 'MASTER');
    app.msg(`RECORDING ${what}, ${bars} BAR${bars > 1 ? 'S' : ''}`);
    const rec = await engine.record(t0, dur, engine.recordSource(src));
    if (started) player.stop();
    ui.resampling = false;
    try {
      const r = await engine.samples.add(group ?? (src === 'input' ? 'INPUT' : typeof src === 'number' ? `TRACK ${src + 1}` : 'RESAMPLE'), rec.ch, rec.sr);
      const obj = currentInst(app);
      if (plays(obj)) { obj.sample = r.id; if (obj.type === 'grain') { obj.p.src = 0; engine.patchChanged(ui.instId); } app.msg(`RECORDED AS ${r.id}, NOW IN THE SAMPLER`); app.go('inst'); }
      else app.msg(`RECORDED AS ${r.id}`);
    } catch (e) { app.msg(`SAMPLE NOT SAVED: ${String(e.message || e).toUpperCase().slice(0, 24)}`); }
    scheduleAutosave();
  },
  /**
   * The sampler's ●REC: records the microphone (or line in), after the input's effects, until it is
   * pressed again (at most 30 s). The recording becomes a new sample in this sampler.
   */
  async toggleMicRec() {
    if (ui.micRec) { ui.micRec.stop(); return; }
    const obj = currentInst(app);
    if (!plays(obj)) return;
    const instId = ui.instId;
    engine.unlock();
    try { await engine.openInput(); } catch { app.msg('NO INPUT: MICROPHONE BLOCKED OR MISSING'); return; }
    await engine.loadWorklet();
    const rec = engine.startRecording(engine.recordSource('input'), 30);
    ui.micRec = rec;
    app.msg('RECORDING. EDIT ON ■STOP ENDS IT');
    const res = await rec.done;
    ui.micRec = null;
    needsDraw = true;
    const secs = res.ch[0].length / res.sr;
    if (secs < 0.05) { app.msg('TOO SHORT, NOTHING SAVED'); return; }
    try {
      const r = await engine.samples.add('MIC', res.ch, res.sr);
      const inst = project.instruments[instId];
      if (plays(inst)) { app.snapshot(); inst.sample = r.id; engine.paramChanged(instId); }
      app.msg(`RECORDED ${secs.toFixed(1)}S TO ${r.id}${secs >= 29.9 ? ' (30 S MAX)' : ''}`);
    } catch (e) { app.msg(`SAMPLE NOT SAVED: ${String(e.message || e).toUpperCase().slice(0, 24)}`); }
    scheduleAutosave();
  },
  /** Snapshot before each edit; a held A+arrow (repeats, or edits in quick succession) is one step. */
  snapshot(ev = null) {
    const now = performance.now();
    const merge = ev && (ev.repeat || ((!screenEdits() || SCREENS[ui.screen].mergeEdits) && ev.type === 'edit' && lastSnapType === 'edit' && now - lastSnap < 800));
    const snap = merge ? null : asOwn(() => JSON.stringify(project));
    if (snap && snap !== undoStack[undoStack.length - 1]) { undoStack.push(snap); if (undoStack.length > 40) undoStack.shift(); }
    lastSnap = now;
    lastSnapType = ev?.type ?? null;
    editedSinceUndo = true;
  },
  undoCount() { return undoStack.length; },
  redoCount() {
    const top = redoStack[redoStack.length - 1];
    // edited since the undo: a snapshot was taken and the song differs. Values that recorded motion
    // moves while the song plays change the song too, but they are no edit and keep the redo chain
    if (top && editedSinceUndo && top.base !== JSON.stringify(project)) redoStack.length = 0;
    return redoStack.length;
  },
  /** quiet: take back without a message and without a redo entry (the undo gesture's own first tap). */
  undo({ quiet = false } = {}) {
    const s = undoStack.pop();
    if (!s) { app.msg('NOTHING TO UNDO'); return; }
    const before = JSON.stringify(project);
    if (!quiet) app.redoCount(); // drops a redo chain that an edit has ended
    restoreProject(s);
    if (quiet) return;
    redoStack.push({ redo: before, base: JSON.stringify(project) });
    if (redoStack.length > 40) redoStack.shift();
    editedSinceUndo = false;
    app.msg(`UNDONE (${undoStack.length} LEFT)`);
  },
  redo() {
    if (!app.redoCount()) { app.msg('NOTHING TO REDO'); return; }
    const { redo, base } = redoStack.pop();
    if (undoStack[undoStack.length - 1] !== base) { undoStack.push(base); if (undoStack.length > 40) undoStack.shift(); }
    restoreProject(redo);
    editedSinceUndo = false;
    app.msg(`REDONE (${redoStack.length} LEFT)`);
  },
};
window.groovebox = app; // handy in the browser console

engine.samples.onChange = () => { needsDraw = true; };
engine.onFxChange = (c) => { needsDraw = true; scheduleAutosave(); recorder.fxSet(c); };
player.recording = () => ui.rec;
player.onStart = () => { clearTimeout(hearTimer); audition.clear(); taken.stop(); preview.stop(); };
if (params.has('bandlog')) player.band.debug = true;
player.clickOn = () => project.rec.click === 2 || (project.rec.click === 1 && ui.rec);

engine.onSpeechError = e => app.msg(String(e.message || e).toUpperCase().slice(0,41));
function preloadSamples() {
  prepareSingers(project).catch(engine.onSpeechError);
  for (const inst of Object.values(project.instruments)) if (plays(inst)) engine.samples.ensure(inst.sample);
}

/* ---------- live recording (piano and pads) ---------- */
let recTake = false;   // one undo step per take
let lastRec = null;

// Use the nearest actual local grid point, including a future row across
// a bar boundary. Keep the signed residual instead of spending a DEL slot.
function recPosition() {
  const time = engine.heard, tr = ui.track;
  const ev = player.eventAt(time);
  if (ev && ev.phrases[tr] == null) return { missing: true };
  let best = null;
  for (const { grid } of player.events) {
    const point = grid?.[tr];
    if (!point) continue;
    if (!best || Math.abs(point.time-time) < Math.abs(best.time-time)) best = point;
  }
  if (!best || Math.abs(best.time-time) > best.dur) return null;
  const off = clamp((time-best.time) / best.dur * 96, -48, 48);
  return { pid: best.pid, step: best.step, stepTime: best.time, time, dur: best.dur,
    micro: tighten(off, strength(project.rec)) };
}

const noteLog = [];
function logNote(instId, n, vol, kind, tied = false) {
  const now = performance.now();
  // len: the gate in 1/16 step, set when the key comes up (drums are one-shots)
  const x = { n, inst: instId, vol, wall: now, len: kind === 'kit' ? null : 16, pos: player.playing ? recPosition() : null };
  // the band hears what is played by hand
  if (!ui.rehearse) x.heard = player.band.live(player, instId, n, vol / 127, engine.heard);
  noteLog.push(x);
  x.tape = recorder.noteOn(ui.track, instId, n, vol, kind !== 'kit', tied);
  while (noteLog.length && now - noteLog[0].wall > SKIP_SECONDS * 1000) noteLog.shift();
  return x;
}

/** tied: played while the key before was still held, which a singer sings on the same syllable. */
function recordNote(instId, n, vol, kind, tied = false) {
  if (!ui.rec || !player.playing) return null;
  if (engine.heard < (player.countInEnd ?? 0) - engine.stepDur() / 2) return null;
  const pos = recPosition();
  if (!pos) return null;
  if (pos.missing) { app.msg(`TRACK ${ui.track + 1} PLAYS NO PHRASE HERE`); return null; }
  if (!recTake) { app.snapshot(); recTake = true; }
  const st = project.phrases[pos.pid][pos.step];
  const chord = lastRec?.stepTime === pos.stepTime && lastRec.st === st;
  const target = writeNote(st, { n, i: instId, v: vol, micro: pos.micro, len: kind === 'kit' ? null : 16 }, chord);
  if (!target) { app.msg('8 NOTES PER STEP ARE THE MAXIMUM'); return null; }
  if (tied && target === st && st.fx.every((f) => f?.c !== 'SYL')) { const k = st.fx.findIndex((f) => !f); if (k >= 0) st.fx[k] = { c: 'SYL', a: 0 }; }
  const rec = { ...pos, kind, n, target, st };
  lastRec = rec;
  app.msg(`REC ${noteName(n)} → PHRASE ${hex(pos.pid)} STEP ${hex(pos.step)}`);
  scheduleAutosave();
  return rec;
}

/** The Turing machine of the current track plays into the phrase while REC is armed (after the count-in). */
player.onTuring = (x) => {
  if (!ui.rec || x.tr !== ui.track || x.time < (player.countInEnd ?? 0) - engine.stepDur() / 2) return;
  const st = project.phrases[x.pid]?.[x.step];
  if (!st) return;
  if (!recTake) { app.snapshot(); recTake = true; }
  if (x.add) { st.notes = [...(st.notes ?? []), ...x.add].slice(0, 7).map((y) => ({ ...y })); scheduleAutosave(); return; } // (LANES beside a written hit)
  if (x.mode === 1) { st.n = x.n; if (x.notes) st.notes = x.notes.map((y) => ({ ...y })); }
  else {
    // FREE writes one AUTO note per step: a chord or gate that was there goes
    delete st.notes; delete st.len; delete st.micro; delete st.rep; delete st.up;
    if (x.n === NOTE_OFF) { st.n = NOTE_OFF; st.v = null; st.i = null; } else { st.n = x.n; st.v = x.v; st.i = x.inst ?? ui.last.inst; if (x.len) st.len = x.len; if (x.micro) st.micro = x.micro; if (x.notes) st.notes = x.notes.map((y) => ({ ...y })); if (x.rep) st.rep = x.rep; if (x.up) st.up = 1; }
  }
  scheduleAutosave();
};

function recordRelease(rec) {
  if (!rec || rec.kind === 'kit' || !ui.rec || !player.playing) return;
  if (project.phrases[rec.pid]?.[rec.step] !== rec.st || rec.target.n !== rec.n) return;
  rec.target.len = clamp(Math.round((engine.heard-rec.time) * 16 / rec.dur),1,1024);
  scheduleAutosave();
}

/* ---------- curves: knob moves recorded into the phrase of the track ---------- */
// The knob being turned now: { c (track), key, inst, v, until, last (its newest point), s, i (effects), old
// (an acoustic knob's key in old lanes), back (what the turn changed: [object, property, value before]) }.
// While a hand is on it, its curve does not fight it. A turn that was recorded leaves the sound as it was
// before: the curve alone holds the move, and the knob is normal where no curve moves it.
let touch = null;
let dragging = false;
const motionRecording = () => ui.rec && player.playing && !!project.rec.motion && !ui.learn;
const onKnob = () => !!touch && performance.now() < touch.until;
const defOf = (c, key, inst) => targets(project, c, ofTrack(key) ? null : inst, key.startsWith('pad.') ? [Number(key.split('.')[1])] : []).find((d) => d.key === key);

function curveWrite(ev = player.eventAt(engine.heard)) {
  const t = touch, def = defOf(t.c, t.key, t.inst);
  const got = def && recordPoint(project, ev, t.c, def, t.inst, t.v, t.last, () => {
    if (!recTake) app.snapshot();
    recTake = true;
  });
  if (got) { t.last = got; scheduleSession(); }
  return !!got;
}
/** Run fn with the knob in the hand at its own value while it is recorded: undo keeps the sound as it was before the turn. */
function asOwn(fn) {
  const back = touch && (touch.last || motionRecording()) ? touch.back ?? [] : [];
  const now = back.map(([o, k]) => o[k]);
  for (const [o, k, v] of back) o[k] = v;
  const out = fn();
  back.forEach(([o, k], i) => { o[k] = now[i]; });
  return out;
}
/** The hand is off the knob: a recorded turn gives the knob back its own value (what is heard follows the curve). */
function letGo() {
  if (!touch || onKnob()) return;
  if (touch.last) for (const [o, k, v] of touch.back ?? []) { o[k] = v; recorder.watch.acceptOf(o, k, v); }
  touch = null;
}
/** A knob moved by hand to v: remember it, and write it while recording. */
function grab(c, key, inst, v, { back = null, ...more } = {}) {
  letGo();
  const same = touch?.c === c && touch.key === key && (touch.inst ?? null) === (inst ?? null) ? touch : null;
  if (!same && touch) { touch.until = 0; letGo(); }
  touch = { c, key, inst, screen: ui.screen, last: same?.last ?? null, back: same?.back ?? back, ...more, v, until: dragging ? Infinity : performance.now() + 450 };
  return motionRecording() && curveWrite();
}
/** Where a knob of targets() is stored: [object, property]. */
function cellOf(c, key, inst) {
  const [kind, a, b, d] = key.split('.'), obj = project.instruments[inst];
  if (kind === 'fx') { const slot = project.fx[chOf(c)].slots[a]; return slot?.type === b ? [slotValues(slot), d] : null; }
  if (!obj) return null;
  if (kind === 'pad') return obj.pads?.[a] ? [obj.pads[a].p, b] : null;
  const m = obj.modules?.find((x) => x.type === (['cutoff', 'reso'].includes(key) ? 'filter' : 'output'));
  return [m?.p ?? obj.p, kind === 'pm' ? a : key];
}
// While recording an acoustic knob goes into the curve alone: the preset, and other tracks with it, stay.
app.onAcousticEdit = (id, model, k, v) => {
  const m = macrosOf(project.instruments[id])[k], name = m.path.slice(2);
  const key = ['vol', 'cutoff', 'pan', 'reso'].includes(name) ? name : `pm.${name}`;
  const wrote = grab(ui.track, key, id, Math.round(m.lo + (m.hi - m.lo) * v / 255), { old: acousticKey(id, model, k) });
  if (!motionRecording()) return false;
  if (!wrote) { app.msg('NOT RECORDED: THIS SOUND IS NOT PLAYING'); return true; }
  engine.touchAcoustic(ui.track, id, model, k, v);
  return true;
};
app.onAcousticErase = (id, model, k) => {
  if (touch?.old === acousticKey(id, model, k)) touch = null;
  engine.touchAcoustic(ui.track, id, model, k, null);
};
app.onFxEdit = (c, s, i, v, was) => {
  const slot = project.fx[c].slots[s];
  if (trackOf(c) !== null) grab(trackOf(c), `fx.${s}.${slot.type}.${i}`, null, v, { s, i, back: [[slotValues(slot), i, was]] });
};
/** Set a knob of targets() to v: the real one, on the sound or the effect itself. True: the sound's voices need engine.paramChanged. */
app.setKnob = (c, key, inst, v) => {
  const cell = cellOf(c, key, inst), [kind, slot, , k] = key.split('.');
  if (!cell) return false;
  if (kind === 'fx') { engine.setFxValue(chOf(c), Number(slot), Number(k), v); return false; }
  cell[0][cell[1]] = v;
  return kind !== 'pad';
};
/**
 * LEARN of macro k: off to the sound (DRUM SYNTH for a kit). Every knob turned from now on belongs to the
 * macro once one is back on K (endLearn, in the frame loop). A macro that has knobs starts at 100%, the end that is learnt.
 */
app.startLearn = (k) => {
  const tr = ui.track, m = editMorph(project, tr, k);
  if (m.t.length) app.turnMacro(tr, k, 255, false);
  ui.learn = { tr, k, was: watch(project, tr, [ui.instId]) };
  app.goView(project.instruments[ui.instId]?.type === 'kit' ? 'voice' : 'inst');
  app.msg('TURN KNOBS HERE OR ON E, THEN RETURN TO K');
};
function endLearn() {
  const { tr, k, was } = ui.learn, list = turned(project, tr, was);
  ui.learn = null;
  // back to the sound before, so one undo takes the macro's new knobs away and 0% is the sound as it was
  const put = (end) => { for (const i of new Set(list.map((t) => (app.setKnob(tr, t.key, t.i, t[end]) ? t.i : null)))) if (i !== null) engine.paramChanged(i); };
  put('a');
  app.snapshot();
  const n = learn(project, tr, k, list);
  if (n) app.turnMacro(tr, k, 0, false);
  if (ui.track !== tr) app.setTrack(tr);
  Object.assign(ui.macros, { k, row: n ? 0 : 2, col: 0 });
  app.go('macro');
  app.msg(n ? `LEARNT ${n} KNOB${n > 1 ? 'S' : ''}. NOW MOVE THE SLIDER` : 'NOTHING LEARNT: NO SUITABLE KNOB TURNED');
  scheduleAutosave();
}
/** Turn macro k of track c to v: every knob it holds goes along. record: false while the macro is set up. */
app.turnMacro = (c, k, v, record = true) => {
  const m = editMorph(project, c, k), changed = new Set();
  const back = [[m, 'v', m.v], ...m.t.map((t) => cellOf(c, t.key, t.i)).filter(Boolean).map(([o, prop]) => [o, prop, o[prop]])];
  m.v = clamp(Math.round(v), 0, 255);
  for (const t of m.t) if (app.setKnob(c, t.key, t.i, Math.round(between(t, m.v)))) changed.add(t.i);
  for (const i of changed) engine.paramChanged(i);
  if (record && m.t.length) grab(c, `mac.${k}`, null, m.v, { back });
};
/** Macro k of this track back to nothing: the sound as at 0%, without the effects a preset had put in. */
app.clearMacro = (k) => {
  if (morphOf(project, ui.track, k).t.length) app.turnMacro(ui.track, k, 0, false);
  clearMacro(project, ui.track, k, (s) => engine.applySlot(chOf(ui.track), s));
};
/** After a knob was taken out of a macro: effects C and D nobody moves any more go. */
app.trimEffects = () => trimEffects(project, ui.track, (s) => engine.applySlot(chOf(ui.track), s));
/** A preset of macropresets.js into macro k. Returns how many of its parts found no free effect. */
app.loadMacroPreset = (k, x, pads) => {
  app.clearMacro(k);
  return loadPreset(project, ui.track, k, ui.instId, x, pads, (s) => engine.applySlot(chOf(ui.track), s)).missing;
};
/** Where a knob stands in what is heard now, when a curve moves it, else null. */
app.liveKnob = (c, key, inst = null) => {
  const ev = ui.play, q = player.playing && ev?.auto?.[c]?.get(scoped(key, inst));
  if (!q) return null;
  const hand = engine.knobHold(c, key, inst);
  if (hand) return hand.v ?? null;
  return Math.max(0, Math.round(valueAt(q, clamp((engine.now - ev.time) / ev.dur, 0, 1))));
};
/** Does a curve move this knob in the phrase the track plays (or shows)? */
app.knobMoves = (c, key, inst = null) => {
  const pid = phraseOfChannel(app, c);
  if (pid === null) return false;
  return moves(project, pid, key, inst) || !!project.morphs?.[c]?.some((m, k) => m.t.some((t) => t.key === key && t.i === (inst ?? null)) && moves(project, pid, `mac.${k}`, null));
};
engine.knobHold = (c, key, inst) => (onKnob() && touch.c === c && touch.key === key && (touch.inst ?? null) === (inst ?? null) ? touch : null);
engine.acousticHold = (c, key) => onKnob() && touch.c === c && touch.old === key && motionRecording();
engine.motionHold = (c, s, i) => onKnob() && touch.c === c && touch.s === s && touch.i === i;

/** Run an edit of the current page. A knob it turns on the instrument (FILTER, LEVEL, pads ...) is heard at once, over its curve, and recorded. */
function recordTurned(edit, ev = null) {
  const kit = ui.screen === 'voice', inst = kit ? ui.voiceKit : ui.instId, c = ui.track;
  if (!player.playing || (ev && ev.type !== 'edit' && ev.type !== 'del') || !(kit || home(ui.screen) === 'inst') || ui.screen === 'presets') return edit();
  const knobs = () => targets(project, c, inst, kit ? [ui.pad] : []).filter((d) => !ofTrack(d.key));
  const before = new Map(knobs().map((d) => [d.key, { v: d.base, live: ev && !kit ? app.liveKnob(c, d.key, inst) : null }]));
  const sound = () => `${project.instruments[inst]?.type} ${project.instruments[inst]?.p?.model}`, was = sound(), hand = touch, result = edit();
  // (an acoustic knob has told already, app.onAcousticEdit; another kind of sound is no knob turned)
  if (sound() !== was || touch !== hand) return result;
  for (const d of knobs()) {
    const old = before.get(d.key);
    if (!old || old.v === d.base) continue;
    // a step up from where the curve has it now, not from its own value
    const v = old.live === null ? d.base : clamp(old.live + d.base - old.v, 0, d.max);
    if (v !== d.base && app.setKnob(c, d.key, inst, v)) engine.paramChanged(inst);
    if (!grab(c, d.key, inst, v, { back: [[...cellOf(c, d.key, inst), old.v]] }) && motionRecording()) app.msg(`NOT RECORDED: T${c + 1} PLAYS ANOTHER SOUND`);
  }
  return result;
}
/** Switching an effect while recording writes an FXO command, the tracker way. */
app.onFxToggle = (channel, s, on) => {
  const c = trackOf(channel);
  if (c === null || !motionRecording()) return;
  const ev = player.eventAt(engine.heard);
  const pid = ev?.phrases[c];
  if (pid === undefined || pid === null) return;
  if (!recTake) { app.snapshot(); recTake = true; }
  const st = project.phrases[pid][ev.steps?.[c] ?? ev.step];
  const k = st.fx.findIndex((f) => f?.c === 'FXO' && ((f.a >> 4) & 1) === s);
  const slot = k >= 0 ? k : st.fx.findIndex((f) => !f);
  if (slot >= 0) st.fx[slot] = { c: 'FXO', a: (s << 4) | (on ? 1 : 0) };
};

function scheduleAutosave() {
  engine.refreshCmdUse(); // a new MA, CUT or RES command may need nodes the voices do not have yet
  // a macro at 0% or 100% goes along with its knobs (not with values that a take or an old lane moves)
  if (!touch?.back && !ui.learn && !(player.playing && Object.keys(project.motion ?? {}).length)) {
    followKnobs(project, (tr, key, inst) => { const cell = cellOf(tr, key, inst); return cell?.[0][cell[1]]; });
  }
  scheduleSession();
}

// Keep the fast last-session save, even during an uninterrupted take. Keep
// history off the input path and coalesce automatic versions within a minute.
let saveDeadline = null, versionTimer = null, lastAuto = 0;
let savedText = restored ? JSON.stringify(project) : null, differs = null; // what the last autosave wrote; whether the song is another by now (null: not looked yet)
/** Changes that the autosave has not written yet (it waits a moment). Moving about is no change. */
app.unsaved = () => { if (!saveTimer) return false; differs ??= JSON.stringify(project) !== savedText; return differs; };
function scheduleSession() {
  recorder.changed();
  if (tourHold || storage.readonly) return;
  differs = null;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSession, 1500);
  saveDeadline ??= setTimeout(saveSession, 8000);
}

function autoVersion() {
  clearTimeout(versionTimer);
  versionTimer = null;
  if (tourHold || storage.readonly || !project.name.trim() || (ui.nameKb && !ui.nameKb.draft)) return;
  lastAuto = Date.now();
  checkpoint(project, engine.samples).then(() => { ui.versionError = null; if (home(ui.screen) === 'project') needsDraw = true; }).catch(err => {
    const text = versionError(err);
    if (ui.versionError !== text) app.msg(text);
    ui.versionError = text;
    needsDraw = true;
  });
}

function saveSession() {
  clearTimeout(saveTimer);
  clearTimeout(saveDeadline);
  saveTimer = saveDeadline = null;
  if (tourHold || storage.readonly) return;
  const text = JSON.stringify(project), ok = storage.autosave(text);
  if (home(ui.screen) === 'project') needsDraw = true; // (its info line tells)
  if (ok) {
    savedText = text;
    ui.savedAt = Date.now();
    if (ui.saveError) { ui.saveError = false; needsDraw = true; }
  } else if (ok === false) {
    if (!ui.saveError) app.msg('AUTOSAVE FAILED. EXPORT: PROJECT/TRANSFER');
    ui.saveError = true;
    needsDraw = true;
  }
  const wait = lastAuto + 60000 - Date.now();
  if (wait <= 0) autoVersion();
  else versionTimer ??= setTimeout(autoVersion, wait);
}

function flushPending() {
  if (saveTimer) saveSession();
  if (versionTimer) autoVersion();
}

/** Put another project in place of the current one (the object stays the same, the engine rebuilds). */
function useProject(fresh) {
  migrateProject(fresh);
  clearTypeCache();
  for (const k of Object.keys(project)) delete project[k];
  Object.assign(project, fresh);
  taken.stop();
  preview.stop();
  recorder.newSong(); // the tape belongs to the song that is gone
  player.band.forget();
  engine.relief = 0; // a new song may have all its voices again
  engine.reload();
  preloadSamples();
  app.applySkin();
}
/** The cursors of a project just opened: top of the song, its first chain, phrase and instrument. */
function freshView() {
  Object.assign(ui, { mon: Array(MAX_TRACKS).fill(null), sel: null, place: null, play: null });
  ui.song.row = 0; ui.song.top = 0;
  ui.chainId = project.song[0].find((c) => c !== null) ?? null;
  ui.phraseId = Number(Object.keys(project.phrases)[0] ?? 0);
  ui.instId = Number(Object.keys(project.instruments)[0] ?? 1);
}

/* ---------- drawing ---------- */
// The screen keeps one element per text row and one layer for graphics and touch targets.
// A redraw replaces only the rows (and the layer) whose markup changed: while playing, that is
// mostly the playhead row and the panel, not all 21 rows (pointer capture sits on the screen element,
// so drags survive redraws either way).
let rowEls = null, overlayEl = null;
const shownRows = [];
let shownOverlay = null;
app.redrawnRows = 0; app.draws = 0; // rows replaced and redraws since the start, for the tests
function paintScreen(g) {
  if (!rowEls || rowEls.some(el => el.parentNode !== screenEl) || overlayEl.parentNode !== screenEl) {
    shownRows.length = 0;
    shownOverlay = null;
    screenEl.textContent = '';
    // each row placed on its own (top: row x --lh, screen.css), so the rounding of --lh does not add up down the screen
    rowEls = Array.from({ length: ROWS }, (_, i) => { const el = screenEl.appendChild(Object.assign(document.createElement('div'), { className: 'ln' })); el.style.setProperty('--row', i); return el; });
    overlayEl = screenEl.appendChild(Object.assign(document.createElement('div'), { className: 'overlay' }));
  }
  g.lines().forEach((html, y) => {
    if (shownRows[y] === html) return;
    rowEls[y].innerHTML = html;
    shownRows[y] = html;
    app.redrawnRows++;
  });
  app.draws++;
  const ov = g.overlayHtml();
  if (ov !== shownOverlay) { overlayEl.innerHTML = ov; shownOverlay = ov; }
}

function keyboardInstrument() {
  if (ui.screen === 'presets') return previewInstrument(ui.presets);
  if (ui.screen === 'samples' || ui.screen === 'skip') return null;
  return project.instruments[pianoInstrument()];
}
let paintedRange;
function syncKeyRange() {
  const x = keyboardInstrument();
  const base = pianoBase(x, ui.kbdBase);
  if (base !== ui.kbdBase) { ui.kbdBase = base; redrawDeck(); }
  const label = rangeLabel(x);
  if (label === paintedRange) return;
  paintedRange = label;
  for (const key of deckEl.querySelectorAll('[data-note]')) {
    const n = Number(key.dataset.note), disabled = limitKey(x, n) !== n;
    key.style.opacity = disabled ? '0.32' : '';
    key.setAttribute('aria-disabled', String(disabled));
  }
}
function draw() {
  syncText(app);
  syncKeyRange();
  engine.setPreviewTarget(ui.track);
  const screen = SCREENS[ui.screen];
  app.fitStep();
  const g = ui.menu.open ? renderMenu(app, screen, ui.screen) : screen.render(app);
  paintScreen(g);
  encs = g.encs;
  const helpOpen = ui.menu.open && ui.menu.via === 'help';
  menuBtn.setAttribute('aria-current', String(ui.menu.open && !helpOpen));
  helpBtn.setAttribute('aria-current', String(helpOpen));
  needsDraw = false;
  lastDraw = performance.now();
}

let blinkPhase = 0;
let pianoNote = null, pianoUntil = 0;
/** The piano shows the note the current track just played (folded into the octave on screen). */
function showPianoNote(n) {
  if (pianoNote !== null) setNotePlaying(deckEl, pianoNote, false);
  pianoNote = n;
  if (n !== null) setNotePlaying(deckEl, n, true);
}
function pianoKeyFor(n) {
  const base = ui.kbdBase;
  return n >= base && n < base + 12 ? n : base + ((((n - base) % 12) + 12) % 12);
}
let bufferAt = 0;
const sound = new SoundWatch();
/** Nothing right comes out any more (js/audio/soundwatch.js): a new audio context, and the song goes on from the row it is in. */
function healSound() {
  if (!sound.mayHeal(performance.now())) { app.msg('NO SOUND? PROJECT: AUDIO, RESTART ENGINE'); return; }
  const on = player.playing && { ...player.mode, row: player.pos.row, live: player.live.map((x) => x && { ...x }) };
  player.stop();
  engine.restart();
  engine.unlock();
  if (on) player.start(on);
  app.msg('THE SOUND HAD STOPPED. STARTED AGAIN');
}
/** The device cannot keep up: a singer's chords, by far the dearest there is, get fewer notes for as long as this song is open. */
function lighten() {
  if (!engine.lighten()) return false;
  app.msg(`DEVICE TOO SLOW: SINGER CHORDS GET ${engine.mouths} NOTE${engine.mouths > 1 ? 'S' : ''}`);
  return true;
}
/** Twice a second while a song plays: does it drop out on this device? Then its next PLAY gets a longer buffer. */
function watchBuffer(now) {
  if (now - bufferAt < 500) return;
  bufferAt = now;
  const drops = engine.dropouts(), plays = player.playing && !document.hidden, state = sound.look(now, engine.now, engine.ctx, plays, drops);
  // (a browser that counts no dropouts: if starting again has not helped, it is the work after all)
  if (state === 'gone' && !(drops === null && sound.healed.length && lighten())) healSound();
  else if ((sound.strained(now, drops, engine.ctx, plays) || state === 'busy') && !lighten() && state === 'busy') app.msg('TOO MUCH FOR THIS DEVICE: FREEZE A TRACK');
  if (!player.playing) { buffer.seen = null; if (!taken.playing && !preview.playing) engine.rest(now); return; }
  if (buffer.watch(now, drops, project.name, engine.buffer, engine.ctx)) app.msg('SOUND DROPPED OUT. STEADIER ON NEXT PLAY');
}
let frameId;
function frame(now) {
  frameId = requestAnimationFrame(frame);
  pollGamepad(now);
  letGo();
  recorder.frame(now);
  historyOpen(app);
  watchBuffer(now);
  // a drum kit view whose kit is gone (type changed to sampler or synth) falls back to INST
  if (KIT_VIEWS.includes(home(ui.screen)) && hiddenViews(app).includes(home(ui.screen)) && padKitId(app) === null) { app.go('inst'); needsDraw = true; }
  // performance: every track left the rotation, so playback ends with the bar
  if (player.playing && player.outAt !== null && engine.now >= player.outAt) {
    player.stop(); ui.mon.fill(null); app.msg('ALL TRACKS HAVE STOPPED');
  }
  // the F of the performance mode blinks on the maps
  const phase = Math.floor(now / 420) % 2;
  if (ui.skipNew && ui.screen === 'skip') ui.skipNew = false; // seen, however the page was reached
  if (ui.learn && home(ui.screen) === 'macros') endLearn(); // likewise
  if (player.playing !== wakeWanted) holdScreen(player.playing); // screen stays on while playing
  // the drum kit the cursor highlights is the one L and D show, until another kit is highlighted
  if (project.instruments[ui.instId]?.type === 'kit') ui.voiceKit = ui.instId;
  if ((ui.perf || ui.skipNew || ui.learn) && phase !== blinkPhase) needsDraw = true;
  blinkPhase = phase;
  ui.blink = phase === 0;
  if (pianoNote !== null && now > pianoUntil) showPianoNote(null);
  // a knob held while recording keeps writing its value into every step that passes, as heard
  if (onKnob() && touch.v !== undefined && motionRecording()) {
    const at = player.eventAt(engine.heard);
    if (at && at !== touch.at) { touch.at = at; curveWrite(at); }
  }
  if (player.playing) {
    const ev = player.currentEvent();
    if (ev && ev !== ui.play) {
      ui.play = ev;
      ev.notes.forEach((n, t) => { if (n) ui.mon[t] = n.n; });
      const own = ev.notes[ui.track];
      if (own && own.n !== NOTE_OFF) { showPianoNote(pianoKeyFor(own.n)); pianoUntil = now + 200; }
      needsDraw = true;
    }
  } else if (ui.play) { ui.play = null; needsDraw = true; }
  // the mix went over 0 dBFS: the safety clipper caught it, the panel shows CLIP for a moment
  if (engine.running && engine.clipped()) { if (!(ui.clipUntil > now)) needsDraw = true; ui.clipUntil = now + 1500; }
  const t = engine.now;
  const animating = player.playing || ui.resampling || ui.micRec || engine.hits.some((x) => x.time >= 0 && t - x.time < 1)
    || Object.values(ui.flash).some((f) => now - f < 200) || (ui.msg && now < ui.msg.until + 60) || ui.clipUntil > now - 60;
  if (needsDraw || (animating && now - lastDraw > 45)) safeDraw();
  drawScope();
}
/** A view that fails to draw must not stop the app: report it and go to a view that works. */
function safeDraw() {
  try { draw(); } catch (err) {
    console.error(err);
    needsDraw = false;
    // INST is where other views fall back to, so a failing INST goes to SONG with its cursor reset
    if (ui.screen === 'inst') Object.assign(ui.inst, { row: 0, top: 0, col: 0 });
    const back = ui.screen === 'song' ? null : (home(ui.screen) === 'song' || ui.screen === 'inst' ? 'song' : 'inst');
    if (back && back !== ui.screen) { ui.menu.open = false; app.go(back); app.msg(`VIEW FAILED (${String(err.message).slice(0, 18).toUpperCase()}), BACK IN ${back.toUpperCase()}`); needsDraw = true; }
  }
}

/** Which channel the oscilloscope shows: the FX channel in the FX views, else the current track. */
function scopeChannel() {
  if (ui.screen === 'fx' || ui.screen === 'fxlist') return ui.fxCh === MASTER_CH ? 'master' : ui.fxCh === INPUT_CH ? 'input' : ui.fxCh;
  if (ui.screen === 'mixer' && ui.mixer.row >= 8) return 'master';
  return ui.track;
}
// Its text is what no page shows: the loudest level of that channel (held for a second). Which track it is stands
// right below, in line 1 of the screen.
let scopeText = '';
const top = { sel: null, peak: 0, until: 0 };
function drawScope() {
  const sel = scopeChannel(), now = performance.now();
  const peak = scope.draw(engine.running ? engine.scopeTap(sel) : null) ?? 0;
  if (sel !== top.sel || peak >= top.peak || now > top.until) Object.assign(top, { sel, peak, until: now + 1000 });
  const db = top.peak > 0.002 ? `${(20 * Math.log10(top.peak)).toFixed(0).replace('-0', '0')} DB` : '-- DB';
  const text = `${sel === 'master' ? 'MASTER' : sel === 'input' ? 'INPUT' : 'PEAK'} ${db}`;
  if (text !== scopeText) { scopeLabel.textContent = text; scopeText = text; }
}

/* ---------- playback and track keys ---------- */
let forceCountIn = false;
let lastRecTap = 0;
function startPlayback(opts, label) {
  const countIn = ui.rec ? (forceCountIn ? Math.max(1, project.rec.countIn) : project.rec.countIn) : 0;
  if (touch) { touch.until = 0; letGo(); }
  recTake = false;
  lastRec = null;
  if (player.start(opts, countIn)) app.msg(countIn ? `COUNT-IN, THEN ${label}` : label); else app.msg('NOTHING TO PLAY HERE');
}
/** Performance, START: only the chain under the cursor starts, on its own track. */
function perfPlay() {
  const { row, col } = ui.song;
  const cid = project.song[row][col];
  if (cid === null) { app.msg('EMPTY CELL. SHIFT+PLAY STOPS A TRACK'); return; }
  if (!player.playing || player.mode.mode !== 'song') {
    if (player.playing) player.stop();
    player.liveCue.fill(null);
    player.cueChain(col, cid, row);
    app.startPerf();
    return;
  }
  const L = player.live[col], cue = player.liveCue[col];
  if (L && L.cid === cid && L.row === row && !cue) { app.msg(`T${col + 1}: CHAIN ${hex(cid)} IS ALREADY PLAYING`); return; }
  player.cueChain(col, cid, row);
  app.msg(`T${col + 1}: CHAIN ${hex(cid)} ${project.rec?.launch === 1 ? 'AFTER THIS CHAIN' : 'FROM THE NEXT BAR'}`);
}
/** Performance, SEL+START: the track plays its chain to the end and leaves the rotation (again: stays in). */
function perfOut() {
  const col = ui.song.col;
  if (!player.playing) { app.msg('NOTHING IS PLAYING. PLAY STARTS THIS CHAIN'); return; }
  const out = player.cueOut(col);
  app.msg(out ? `T${col + 1} STOPS AFTER THIS CHAIN` : player.live[col]?.stop ? `T${col + 1} IS NOT PLAYING` : `T${col + 1} KEEPS PLAYING`);
}

/* PLAY plays what the page shows: song, chain, phrase, and on the pages of a sound the sound, for as long as the key is held.
   A song that runs is stopped by it, as everywhere; EDIT+PLAY lets one hear the sound even then. */
const SOUND_PAGES = ['inst', 'module', 'cables', 'mods', 'voice'];
app.playHeld = () => input.held.has('start');
function hearSound() {
  const id = ui.screen === 'voice' ? voiceKitId(app) ?? ui.instId : ui.instId, inst = project.instruments[id], hold = app.playHeld();
  if (!inst) { app.msg('NO INSTRUMENT HERE YET'); return; }
  if (inst.type === 'kit') app.hitPad(id, ui.screen === 'inst' ? SCREENS.inst.padAt(app) : ui.pad ?? 0);
  else if (inst.type === 'singer') engine.hearSinger(inst, { hold });
  else engine.preview(id, hearKey(inst), 0.9, undefined, 0, hold);
}
function playKey(type) {
  engine.unlock();
  const v = home(ui.screen);
  const t = project.tracks[ui.track];
  switch (type) {
    case 'play':
      if (v === 'song' && ui.perf) { perfPlay(); return; }
      if (player.playing) { player.stop(); ui.mon.fill(null); app.msg('STOPPED'); return; }
      if (SOUND_PAGES.includes(ui.screen)) { hearSound(); return; }
      if (v === 'chain' && ui.chainId !== null && ui.chainId !== undefined) startPlayback({ mode: 'chain', track: ui.track, chainId: ui.chainId }, `LOOPING CHAIN ${hex(ui.chainId)}`);
      else if (['phrase', 'step', 'curves', 'macros'].includes(v)) startPlayback({ mode: 'phrase', track: ui.track, phraseId: ui.phraseId }, `LOOPING PHRASE ${hex(ui.phraseId)}`);
      else startPlayback({ mode: 'song', row: ui.song.row }, `PLAYING SONG FROM ROW ${hex(ui.song.row)}`);
      return;
    case 'playSong':
      if (v === 'song' && ui.perf) { perfOut(); return; }
      if (player.playing && player.mode.mode === 'song') { player.stop(); app.msg('STOPPED'); return; }
      startPlayback({ mode: 'song', row: ui.song.row }, `PLAYING SONG FROM ROW ${hex(ui.song.row)}`);
      return;
    case 'cue':
      if (v === 'song' && ui.perf) {
        // performance: every track of the row starts its chain (an empty cell stops the track)
        const row = ui.song.row;
        project.song[row].forEach((cid, tr) => { if (cid !== null) player.cueChain(tr, cid, row); else player.cueStop(tr); });
        if (player.playing) app.msg(`ROW ${hex(row)} FROM THE NEXT BAR`); else app.startPerf();
        return;
      }
      if (player.playing && player.mode.mode === 'song') { player.cue = ui.song.row; app.msg(`ROW ${hex(ui.song.row)} PLAYS NEXT`); }
      else startPlayback({ mode: 'song', row: ui.song.row }, `PLAYING SONG FROM ROW ${hex(ui.song.row)}`);
      return;
    case 'solo': t.solo = !t.solo; engine.updateTracks(); app.msg(`TRACK ${ui.track + 1} SOLO ${t.solo ? 'ON' : 'OFF'}`); return;
    case 'mute': t.mute = !t.mute; engine.updateTracks(); app.msg(`TRACK ${ui.track + 1} ${t.mute ? 'MUTED' : 'UNMUTED'}`); return;
    case 'clearMS': project.tracks.forEach((x) => { x.mute = false; x.solo = false; }); engine.updateTracks(); app.msg('MUTES AND SOLOS CLEARED'); return;
    case 'preview': {
      if (SCREENS[ui.screen].hear) { SCREENS[ui.screen].hear(app); return; }
      hearSound();
      return;
    }
    default:
  }
}

/* ---------- buttons ---------- */
const PLAY_KEYS = ['play', 'playSong', 'cue', 'solo', 'mute', 'clearMS', 'preview'];
function onInput(ev) {
  if (ev.type === 'playUp') { engine.letGo(); return; }
  // the tour lets only the inputs of its current task through (and none between tasks)
  if (inputGate && !inputGate(ev)) { needsDraw = true; return; }
  if (ui.menu.open) { menuInput(app, ev); needsDraw = true; return; }
  if (ev.type === 'a' || ev.type === 'aDouble') {
    // REC first, then EDIT: the same MARK
    if (recDown) { cancelRec(); input.use('a'); app.mark(); return; }
    editBefore = { top: undoStack.at(-1) ?? null, screen: ui.screen };
    // a knob let go on another page a moment ago is done: nothing of it is written behind the step back that is kept now
    if (touch && !dragging && touch.screen !== ui.screen) { touch.until = 0; letGo(); }
  } else if (ev.type === 'aUp') editBefore = null;
  if (ev.type === 'nav') {
    // performance mode is the F left of SONG: SELECT+LEFT on SONG goes there, SELECT+RIGHT back
    if (ui.screen === 'song' && ev.dir === 'left') { if (!ui.perf) app.togglePerf(); else app.msg('PERFORM. SHIFT+→ BACK TO SONG'); return; }
    if (ui.screen === 'song' && ev.dir === 'right' && ui.perf) { app.togglePerf(); return; }
    let target = neighbour(ui.screen, ev.dir, mapViews(app));
    // while PERFORM is on, its F is the leftmost column: PROJECT, MIXER and FX reach it with LEFT
    if (!target && ui.perf && ev.dir === 'left' && VIEWS[home(ui.screen)]?.c === 1) target = 'song';
    if (target) app.goView(target);
    else if (ui.screen === 'phrase' && ev.dir === 'up') app.msg('PUT THE CURSOR ON A NOTE FIRST');
    return;
  }
  const screen = SCREENS[ui.screen];
  if (ev.type === 'erase') {
    // OPTION+EDIT held, then arrows: in the tracker every cell you move onto is deleted; the
    // chord already took the undo snapshot, so one undo brings the whole sweep back
    if (ERASE_VIEWS.includes(ui.screen) && !ui.sel) {
      screen.input?.(app, { type: 'move', dir: ev.dir, repeat: ev.repeat });
      screen.input?.(app, { type: 'del', sweep: true });
      needsDraw = true; scheduleAutosave(); return;
    }
    ev = { ...ev, type: 'edit' };
  }
  // a quick second EDIT right after placing a pasted or moved block (common.js gridEdit) is not a new
  // chain or phrase on top of it, and no extra undo step either
  if (ev.type === 'aDouble' && ui.placedAt && performance.now() - ui.placedAt < 500) { needsDraw = true; return; }
  // Version browsing and naming use a separate draft. Neither should
  // create undo states or overwrite a damaged autosave with a demo.
  if (ui.screen === 'project' && ui.versions) {
    screen.input(app, ev);
    needsDraw = true;
    return;
  }
  // NOTE and CURVES say themselves what is an edit: they commit a tap on release so a chord cannot add a row.
  if (screenEdits()) {
    if (screen.edits(app, ev)) app.snapshot(ev);
  } else if (EDIT_EVENTS.includes(ev.type) || (ui.sel && ev.type === 'b')) app.snapshot(ev);
  // a second quick A where a view has no double-tap meaning is just another A
  if (recordTurned(() => screen.input?.(app, ev) || (ev.type === 'aDouble' && screen.input?.(app, { ...ev, type: 'a' })), ev)) {
    needsDraw = true;
    if (!ui.versions) scheduleAutosave();
    return;
  }
  if (PLAY_KEYS.includes(ev.type)) { playKey(ev.type); needsDraw = true; scheduleAutosave(); }
}

renderDeck(deckEl, ui.kbdBase, ui.rec, ui.rehearse);
// the first drawing may come before the layout is final: check again once it is
requestAnimationFrame(() => { if (deckNeedsLayout(deckEl)) redrawDeck(); alignScreen(); });
document.fonts?.ready.then(() => requestAnimationFrame(alignScreen));
// the name window of PROJECT is open: a computer keyboard types into the name (before any other key use)
window.addEventListener('keydown', (e) => {
  if (!ui.nameKb || ui.screen !== 'project' || ui.menu.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!nameKeyboard(app, e.key)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  needsDraw = true;
  if (!ui.versions) scheduleAutosave();
}, true);
// the cursor (and for SHIFT the map) shows which of SHIFT, EDIT, OPTION is held (data-mods on the screen)
// and, for a moment, which one was tapped alone (data-tap); states only, no fades, so quick taps in a
// row just keep it on; the looks are in screen.css (.s-c, .s-m)
let tapTimer = 0;
// the hint line (panel.js hints) shows what a held key does on the page once it has been held for HINT_HOLD_MS
// (a quick tap or SHIFT+arrow does not flip the line); with another one added or all let go, at once
const HINT_HOLD_MS = 250;
let hintTimer = 0, hintMods = '';
function hintLine(mods) {
  clearTimeout(hintTimer);
  const show = (m) => { if (hintMods === m) return; hintMods = m; setHintMods(app, m ? m.split(' ') : []); needsDraw = true; };
  if (!mods || hintMods) show(mods);
  else hintTimer = setTimeout(() => show(mods), HINT_HOLD_MS);
}
function showMods(held, tapped) {
  const mods = ['select', 'a', 'b'].filter((k) => held.has(k)).join(' ');
  if (screenEl.dataset.mods !== mods) screenEl.dataset.mods = mods;
  hintLine(mods);
  if (!tapped) return;
  if (screenEl.dataset.tap !== tapped) screenEl.dataset.tap = tapped;
  clearTimeout(tapTimer);
  tapTimer = setTimeout(() => { delete screenEl.dataset.tap; }, 180);
}
const input = createInput(deckEl, onInput, () => engine.unlock(), showMods);

/* ---------- vibration on key press (Android Chrome; iOS has no vibration for web pages) ---------- */
// a setting of this device, not of the song: kept in localStorage, on by default where it works
const VIBRATE_KEY = 'groovebox.vibrate';
app.vibrateSupported = () => typeof navigator.vibrate === 'function';
app.vibrateOn = () => { try { return localStorage.getItem(VIBRATE_KEY) !== '0'; } catch { return true; } };
app.setVibrate = (on) => { try { localStorage.setItem(VIBRATE_KEY, on ? '1' : '0'); } catch { /* private mode */ } };
deckEl.addEventListener('pointerdown', (e) => {
  if (!app.vibrateSupported() || !app.vibrateOn()) return;
  if (e.target.closest('[data-key], [data-chord], [data-note]')) { try { navigator.vibrate(10); } catch { /* ignored */ } }
}, true);
app.heldKeys = () => [...input.held]; // the keys held right now (tests, console)
/** The deck is drawn anew (REC, REH, octave, another height): keys and notes still held stay shown. */
function redrawDeck() {
  paintedRange = null;
  needsDraw = true;
  renderDeck(deckEl, ui.kbdBase, ui.rec, ui.rehearse, padLabels);
  input.remark();
  for (const n of pianoFingers.values()) setNoteDown(deckEl, n, true);
  for (const n of kbdHeld.values()) setNoteDown(deckEl, n, true);
}

/* ---------- computer keyboard: piano by position like the DAWs, R = REC, C/V = octave, Esc = close ---------- */
// Ctrl+Z undo, Ctrl+Y or Ctrl+Shift+Z redo (Cmd on a Mac), as in other programs
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code === 'KeyZ' ? 'z' : e.code === 'KeyY' ? 'y' : '';
  if (k !== 'z' && k !== 'y') return;
  e.preventDefault();
  if (e.repeat) return;
  if (k === 'y' || e.shiftKey) app.redo(); else app.undo();
  needsDraw = true;
});
const kbdHeld = new Map();
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && ui.menu.open) { app.closeMenu(); return; }
  const i = PIANO_CODES.indexOf(e.code);
  if (i >= 0) {
    e.preventDefault();
    if (e.repeat || kbdHeld.has(e.code)) return;
    const n = keyboardC(ui.kbdBase) + i;
    kbdHeld.set(e.code, n);
    setNoteDown(deckEl, n, true);
    pianoDown(n);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyQ') { e.preventDefault(); app.toggleRehearsal(); return; }
  if (e.code === 'KeyR') { e.preventDefault(); recordKey(); return; }
  if (e.code === 'KeyM') { e.preventDefault(); app.mark(); return; }
  if (e.code === 'KeyC' || e.code === 'KeyV') {
    e.preventDefault();
    ui.kbdBase = pianoBase(keyboardInstrument(), clamp(ui.kbdBase + (e.code === 'KeyV' ? 12 : -12), 12, 108));
    redrawDeck();
    app.msg(`KEYS ${noteName(keyboardC(ui.kbdBase))} TO ${noteName(keyboardC(ui.kbdBase) + 17)}`);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyR') recordUp('key');
  const n = kbdHeld.get(e.code);
  if (n === undefined) return;
  kbdHeld.delete(e.code);
  setNoteDown(deckEl, n, false);
  pianoUp(n);
});
window.addEventListener('blur', () => { for (const [code, n] of kbdHeld) { setNoteDown(deckEl, n, false); pianoUp(n); kbdHeld.delete(code); } });

// No zoom by double tap or pinch, anywhere on the page. The viewport setting alone is ignored when
// the phone forces zoom on (accessibility); the second of two quick taps also must not zoom.
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => {
  const now = performance.now();
  // Keep the activation click and native text selection on quick taps.
  if (now - lastTouchEnd < 350 && !e.target.closest?.('[data-vkey="text"]')) e.preventDefault();
  lastTouchEnd = now;
}, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
for (const ev of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });

// menu and help: on release of the tap (a quick second tap must work too, it has no click)
const tapped = (fn) => (e) => { if (e.button === 0 || e.pointerType !== 'mouse') fn(); };
function togglePanel(help) {
  engine.unlock();
  if (ui.menu.open && (ui.menu.via === 'help') === help) app.closeMenu();
  else { ui.menu = help ? helpState(ui.screen) : menuState(ui.screen); needsDraw = true; }
}
menuBtn.addEventListener('pointerup', tapped(() => togglePanel(false)));
helpBtn.addEventListener('pointerup', tapped(() => togglePanel(true)));

/* ---------- file import (samples) ---------- */
let pendingImport = false;
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'audio/*,.wav,.mp3,.aif,.aiff,.flac,.ogg,.m4a';
fileInput.hidden = true;
document.body.append(fileInput);
fileInput.addEventListener('change', async () => {
  const f = fileInput.files?.[0];
  fileInput.value = '';
  if (!f) return;
  app.msg(`IMPORTING ${f.name.toUpperCase().slice(0, 24)}`);
  try {
    const r = await engine.samples.importFile(f, engine.ensure());
    app.msg(r.truncated ? `IMPORTED AS ${r.id}, CUT TO 30 S` : `IMPORTED AS ${r.id}`);
    if (plays(currentInst(app))) useSample(app, r.id);
  } catch {
    app.msg('THIS AUDIO FILE CANNOT BE READ');
  }
  needsDraw = true;
  scheduleAutosave();
});
document.addEventListener('pointerup', () => { if (pendingImport) { pendingImport = false; fileInput.click(); } }, true);

/* ---------- project files (export / import) ---------- */
let pendingProjectFile = false;
const projectInput = document.createElement('input');
projectInput.type = 'file';
projectInput.accept = '.json,application/json';
projectInput.hidden = true;
document.body.append(projectInput);
projectInput.addEventListener('change', async () => {
  const f = projectInput.files?.[0];
  projectInput.value = '';
  if (!f) return;
  app.msg(`READING ${f.name.toUpperCase().slice(0, 30)}`);
  try {
    const r = await app.importProject(await f.text());
    app.msg(`IMPORTED "${r.name}"${r.samples ? ` WITH ${r.samples} SAMPLE(S)` : ''}`);
    app.go('song');
  } catch (e) {
    app.msg(String(e.message || e).toUpperCase().slice(0, 42));
  }
  needsDraw = true;
});
document.addEventListener('pointerup', () => { if (pendingProjectFile) { pendingProjectFile = false; projectInput.click(); } }, true);

/* REC. Pressed it shows at once that it is down; what it does it does when it is let go, because held for REC_HOLD ms it opens
   JAM HISTORY instead, and then neither records nor counts in. Playing a key or a pad while it is down decides it at once: REC. */
const REC_HOLD = 450;
let recDown = null; // { at (when it was pressed), by (finger or key), timer }
function recordKey(by = 'key') {
  if (input.held.has('select')) { input.use('select'); app.skipBack(); return; }
  if (input.held.has('b')) { input.use('b'); app.captureNotes(); return; }
  if (input.held.has('a')) { input.use('a'); takeEditBack(); app.mark(); return; }
  cancelRec();
  recDown = { at: performance.now(), by, timer: setTimeout(() => { cancelRec(); app.openHistory(); }, REC_HOLD) };
  recLight(true);
}
const recLight = (on) => deckEl.querySelector('[data-rec]')?.classList.toggle('is-held', on);
function cancelRec() { if (recDown) { clearTimeout(recDown.timer); recDown = null; recLight(false); } }
function recordUp(by = null) {
  if (!recDown || (by !== null && recDown.by !== by)) return;
  const { at } = recDown;
  cancelRec();
  app.recTap(at);
}
/** EDIT+REC is one key press for MARK: what EDIT alone had done to the page before REC came is taken back. */
let editBefore = null; // { top (undo), screen } when EDIT was pressed
function takeEditBack() {
  if (!editBefore) return;
  if (ui.screen !== editBefore.screen) app.go(editBefore.screen);
  if ((undoStack.at(-1) ?? null) !== editBefore.top) app.undo({ quiet: true });
  editBefore = null;
}

function shiftPiano(delta) {
  ui.kbdBase = pianoBase(keyboardInstrument(), clamp(ui.kbdBase + delta, 12, 108));
  redrawDeck();
  app.msg(`PIANO ${noteName(ui.kbdBase)} TO ${noteName(ui.kbdBase + 11)}${ui.kbdBase === HOME ? ' (HOME)' : ''}`);
}

/* ---------- mini piano ---------- */
const pianoHeld = [];
function pianoInstrument() {
  const v = home(ui.screen);
  if (ui.screen === 'pads') return padKitId(app);
  if (ui.screen === 'voice') return padKitId(app);
  if (v === 'inst' || v === 'mods') return ui.instId;
  if (['phrase', 'step', 'curves'].includes(v)) { const ph = project.phrases[ui.phraseId]; return ph ? instAt(app, ph, ui.phrase.row) : ui.last.inst; }
  // elsewhere: the first instrument in the phrase the current track plays, so you hear its FX on it
  const pid = phraseOfChannel(app, ui.track);
  const first = pid === null ? null : project.phrases[pid]?.find((st) => st.i !== null)?.i;
  return first ?? ui.last.inst;
}
function pianoDown(n) {
  recordUp(); // (REC still under a finger: it counts from this note on)
  engine.unlock();
  const rehearse = ui.rehearse; // rehearsal: the keys sound, but neither step entry nor recording writes
  // in the sample and preset lists the piano plays the sound under the cursor, at the key's note
  if (!ui.menu.open && (ui.screen === 'samples' || ui.screen === 'presets' || ui.screen === 'skip') && SCREENS[ui.screen].input?.(app, { type: 'pianoNote', note: n })) { needsDraw = true; return; }
  const id = pianoInstrument();
  const inst = project.instruments[id];
  if (limitKey(inst, n) !== n) { app.msg('KEYS ' + rangeLabel(inst)); return; }
  const live = ui.rec && player.playing && !rehearse;
  const enter = !live && !rehearse && (ui.screen === 'phrase' || ui.screen === 'table');
  // the note sounds first; step entry, its undo copy and the autosave come after it
  let held = null;
  if (inst?.type === 'kit') {
    const i = n - 60;
    if (i >= 0 && i < 16) app.hitPad(id, i, null, false, true);
  } else if (inst) {
    let slot = 0;
    const mouth = oneMouth(inst); // one voice: a key played while another is held goes on with the same syllable
    if (!mouth) while (pianoHeld.some(key => key.slot === slot)) slot++;
    const v = engine.voice(PREVIEW_TRACK, id, slot);
    const vel = ui.last.vol / 0x7f;
    v.noteOn(n, vel, engine.now + 0.005, { glide: 0, tied: mouth && pianoHeld.some((x) => x.v === v) }); // held keys sound together, each on a voice of its own
    player.liveNote(id, n, vel, engine.now + 0.005, v); // the instrument's table runs with live notes too
    engine.hit(PREVIEW_TRACK, engine.now, vel);
    held = { n, v, slot, rec: null, log: null, tied: mouth && pianoHeld.length > 0 && bySyllable(inst) };
    pianoHeld.push(held);
  }
  if (enter) { app.snapshot(); if (SCREENS[ui.screen].pianoNote(app, n)) scheduleAutosave(); }
  if (!inst) return;
  if (inst.type === 'kit') {
    if (n - 60 >= 0 && n - 60 < 16) { logNote(id, n, ui.last.vol, 'kit'); if (live) recordNote(id, n, ui.last.vol, 'kit'); }
    return;
  }
  held.log = logNote(id, n, ui.last.vol, inst.type, held.tied);
  if (live) held.rec = recordNote(id, n, ui.last.vol, inst.type, held.tied);
  needsDraw = true;
}
function pianoUp(n) {
  const i = pianoHeld.findIndex((x) => x.n === n);
  if (i < 0) return;
  const [{ v, rec, log }] = pianoHeld.splice(i, 1);
  const under = oneMouth(v.inst) && pianoHeld.findLast((x) => x.v === v);
  if (!under) v.noteOff(engine.now + 0.005);
  else if (i === pianoHeld.length && bySyllable(v.inst)) v.noteOn(under.n, ui.last.vol / 0x7f, engine.now + 0.005, { glide: 0, tied: true }); // back to the key still held
  if (!pianoHeld.length) player.liveRelease(engine.now + 0.005, v.releaseTime?.() ?? 0.5);
  player.band.liveEnd(log?.heard, engine.heard);
  if (log) log.len = clamp(Math.round((performance.now() - log.wall) / 1000 / (log.pos?.dur ?? engine.stepDur()) * 16), 1, 1024);
  recorder.noteOff(log?.tape);
  recordRelease(rec);
}
deckEl.addEventListener('pointerdown', (e) => {
  const key = e.target.closest('[data-note]');
  const oct = e.target.closest('[data-oct]');
  const rec = e.target.closest('[data-rec]');
  const reh = e.target.closest('[data-reh]');
  if (!key && !oct && !rec && !reh) return;
  e.preventDefault();
  engine.unlock();
  if (reh) { app.toggleRehearsal(); return; }
  if (rec) { recordKey(e.pointerId); return; }
  if (oct) { shiftPiano(oct.dataset.oct === 'up' ? 6 : -6); return; }
  const n = +key.dataset.note;
  pianoRelease(e); // this pointer's old note, if its release was never heard
  pianoFingers.set(e.pointerId, n);
  try { key.setPointerCapture(e.pointerId); } catch { /* ok */ }
  setNoteDown(deckEl, n, true);
  pianoDown(n);
});
// which finger holds which note is kept here, not on the drawn key (the deck can be redrawn under it)
const pianoFingers = new Map();
function pianoRelease(e) {
  if (!pianoFingers.has(e.pointerId)) return;
  const n = pianoFingers.get(e.pointerId);
  pianoFingers.delete(e.pointerId);
  setNoteDown(deckEl, n, false);
  pianoUp(n);
}
window.addEventListener('pointerup', (e) => { recordUp(e.pointerId); pianoRelease(e); }, true);
window.addEventListener('pointercancel', (e) => { if (recDown?.by === e.pointerId) cancelRec(); pianoRelease(e); }, true);
const pianoAllUp = () => { cancelRec(); for (const id of [...pianoFingers.keys()]) pianoRelease({ pointerId: id }); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pianoAllUp(); flushPending(); } });
window.addEventListener('blur', pianoAllUp);

let padLabels = null;
const pollGamepad = gamepadInput(input, {
  status(state, labels = null) {
    padLabels = labels;
    deckEl.classList.toggle('has-gamepad', !!labels);
    redrawDeck();
    if (tourHold || damagedSession) return;
    if (state === 'unknown') app.msg('THIS GAMEPAD IS NOT SUPPORTED');
    else if (!labels) app.msg('GAMEPAD DISCONNECTED');
    else app.msg(engine.running ? 'GAMEPAD ON   L EDIT   R SHIFT STICK' : 'GAMEPAD ON   TAP SCREEN FOR AUDIO');
  },
  gesture() { if (!engine.running) engine.unlock(); },
  // the two small buttons in the middle: minus keeps the moment, plus opens the history
  minus() { app.mark(); }, plus() { app.openHistory(); },
});

/* ---------- undo and redo gestures: two (undo) or three (redo) fingers, tapped twice quickly ---------- */
// Touch only (no mouse or pen). Runs in the capture phase, before the zones below. The first finger
// of the first tap acts as usual (nothing waits for the gesture); every finger after it that belongs
// to the gesture is held back, and what the first finger changed is taken back first.
// Fingers on the drum pads (L) never count, so two-finger rolls on the pads keep working.
const GESTURE = { together: 150, hold: 350, gap: 400, move: 24, stale: 2000 }; // ms, ms, ms, px, ms
const gesture = { down: new Map(), group: null, taps: 0, kind: 0, lastEnd: -1e9, markTop: null };
const holdBack = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
function cancelDrag() {
  if (!drag) return;
  if (drag.roll) stopRoll(app);
  if (drag.enc || drag.drum) { dragging = false; if (touch) touch.until = performance.now(); }
  if (drag.drum) ui.voice.keep.held = false;
  drag = null;
}
screenEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const g = gesture, now = e.timeStamp;
  for (const [id, f] of g.down) if (now - f.t > GESTURE.stale) g.down.delete(id); // an up that never came
  g.down.delete(e.pointerId);
  const onPad = !!e.target.closest?.('.zone[data-pad]');
  if (!g.down.size) {
    if (now - g.lastEnd > GESTURE.gap) g.taps = 0;
    g.group = { start: now, fingers: 1, failed: onPad };
    if (onPad) g.taps = 0;
    else if (g.taps === 0) g.markTop = undoStack[undoStack.length - 1] ?? null; // before the first finger acts
    else holdBack(e); // the second tap: nothing acts
  } else {
    const grp = g.group;
    if (onPad || grp.failed) grp.failed = true; // a pad, or a group that is no gesture: act as usual
    else if (g.down.size === grp.fingers && grp.fingers < 3 && now - grp.start <= GESTURE.together) { grp.fingers++; cancelDrag(); holdBack(e); }
    else grp.failed = true; // a late finger or a fourth one acts as usual
  }
  g.down.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now });
}, true);
window.addEventListener('pointermove', (e) => {
  const f = gesture.down.get(e.pointerId);
  if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > GESTURE.move) gesture.group.failed = true;
}, true);
const gestureUp = (e) => {
  const g = gesture;
  if (!g.down.delete(e.pointerId) || g.down.size) return;
  const grp = g.group, now = e.timeStamp;
  if (grp.fingers >= 2 && !grp.failed && now - grp.start <= GESTURE.hold) {
    if (g.taps && g.kind !== grp.fingers) g.taps = 0; // two fingers, then three: no gesture
    g.kind = grp.fingers; g.taps++; g.lastEnd = now;
    if (g.taps === 2) {
      g.taps = 0;
      // the first finger's own change (a slot, a cell) goes first, quietly
      if ((undoStack[undoStack.length - 1] ?? null) !== g.markTop) app.undo({ quiet: true });
      if (g.kind === 2) app.undo(); else app.redo();
      needsDraw = true;
    }
  } else g.taps = 0;
};
window.addEventListener('pointerup', gestureUp, true);
window.addEventListener('pointercancel', gestureUp, true);

/* ---------- touch on the screen: pads, encoders, effect slots, lists, menu ---------- */
// Encoders turn by dragging: up or right turns up, about 170 px for the whole range.
const OUTSIDE = 20; // px a finger may leave DRUM SYNTH's picture and still pull
let drag = null;
let encs = [];
function turn(e) {
  const d = drag;
  const enc = d.enc;
  const delta = (d.y - e.clientY) + (e.clientX - d.x) * 0.6;
  const v = enc.max >= 16 ? d.start + (delta * enc.max) / 170 : d.start + delta / 22;
  // a slider (absolute) stands under the finger; edge: the part at each end that already counts as all the way
  const edge = enc.edge ?? 0, at = enc.absolute ? ((e.clientX - d.rect.left) / d.rect.width - edge) / (1 - 2 * edge) * enc.max : v;
  recordTurned(() => enc.set(clamp(Math.round(at), 0, enc.max)));
  needsDraw = true;
}
/** CURVES: the finger draws. Steps it jumped over between two events are filled in. */
function drawCurve(e) {
  const r = drag.curve, w = r.width / 16, h = r.height * drag.part;
  const at = { row: clamp(Math.floor((e.clientX - r.left) / w), 0, 15), v: clamp(1 - (e.clientY - r.top - h * 0.03) / (h * 0.9), 0, 1) };
  const from = drag.at ?? at, n = Math.max(1, Math.abs(at.row - from.row));
  for (let k = drag.at && at.row !== from.row ? 1 : 0; k <= n; k++) {
    const q = k / n;
    SCREENS.curves.draw(app, Math.round(from.row + (at.row - from.row) * q), from.v + (at.v - from.v) * q);
  }
  drag.at = at;
  needsDraw = true;
}
screenEl.addEventListener('pointerdown', (e) => {
  const z = e.target.closest('.zone');
  if (!z) return;
  const d = z.dataset;
  if (d.vkey === 'text') return; // native focus belongs to the activation click
  if (d.import) return; // handled on click, which counts as a user activation for the file picker
  e.preventDefault();
  engine.unlock();
  try { screenEl.setPointerCapture(e.pointerId); } catch { /* ok */ }
  if (d.enc !== undefined) {
    const enc = encs[+d.enc];
    if (!enc) return;
    if (touch) { touch.until = 0; letGo(); }
    app.snapshot({ type: 'edit' });
    enc.focus?.();
    dragging = true;
    touch = enc.touch && enc.touch.c !== null && enc.touch.c !== undefined ? { ...enc.touch, screen: ui.screen, until: Infinity } : null;
    drag = { id: e.pointerId, enc, x: e.clientX, y: e.clientY, start: enc.get() };
    if (enc.absolute) { drag.rect = z.getBoundingClientRect(); turn(e); }
  } else if (d.vkey !== undefined) {
    if (isSinger(project.instruments[ui.instId])) singerTap(app, d.vkey); else vocalTap(app, d.vkey);
  } else if (d.drumgraph !== undefined && ui.screen === 'voice') {
    // DRUM SYNTH: a finger pulls a square of the picture, a tap plays the pad
    if (touch) { touch.until = 0; letGo(); }
    app.snapshot({ type: 'edit' });
    const rect = z.getBoundingClientRect(), got = SCREENS.voice.grab(app, (e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    if (got) { dragging = true; touch = null; }
    drag = { id: e.pointerId, tap: true, rect, x: e.clientX, y: e.clientY, at: [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height], drum: got };
  } else if (d.tmlock !== undefined) { ui.turing.row = 0; app.msg(toggleLock(app));
  } else if (d.nkey !== undefined || d.nrand !== undefined || d.nname !== undefined) {
    // the name window of PROJECT: a key, RANDOM or the name itself
    nameTap(app, d.nkey ?? (d.nrand !== undefined ? 'random' : 'name'));
    if (ui.versions) { needsDraw = true; return; }
  } else if (d.skiprow !== undefined) {
    // skip back page: a tap chooses a row, a second tap on it acts
    const s = ui.skip, r = +d.skiprow;
    if (s.row === r) SCREENS.skip.input(app, { type: 'a' }); else s.row = r;
  } else if (d.curve !== undefined && ui.screen === 'curves') {
    app.snapshot();
    // the zone reaches one row below the bars, so a finger gets down to 0
    drag = { id: e.pointerId, curve: z.getBoundingClientRect(), part: +d.curve };
    drawCurve(e);
  } else if (d.curvePick !== undefined && ui.screen === 'curves') { SCREENS.curves.pick(app, d.curvePick);
  } else if (d.curveShape !== undefined && ui.screen === 'curves') { app.snapshot(); SCREENS.curves.shape(app, +d.curveShape);
  } else if (d.curveReset !== undefined && ui.screen === 'curves') { app.snapshot(); SCREENS.curves.reset(app, d.curveReset === '1');
  } else if (d.macro !== undefined || d.tap !== undefined) { SCREENS[ui.screen].tap?.(app, d.macro ?? d.tap);
  } else if (d.bank !== undefined) { app.otherBank();
  } else if (d.back !== undefined) { onInput({ type: 'b' });
  } else if (d.stepHear !== undefined && ui.screen === 'step') { SCREENS.step.hear(app);
  } else if (d.stepRoll !== undefined && ui.screen === 'step') { const r = z.getBoundingClientRect(); SCREENS.step.tapRoll(app, (e.clientX - r.left) / r.width);
  } else if (d.stepKey !== undefined && ui.screen === 'step') { ui.detail.area = 'key';
  } else if (d.stepChord !== undefined && ui.screen === 'step') {
    app.snapshot();
    SCREENS.step.tapChord(app, +d.stepChord);
  } else if (d.stepCell !== undefined && ui.screen === 'step') {
    const [row, col] = d.stepCell.split(',').map(Number);
    if (ui.detail.area === 'list' && ui.detail.row === row && ui.detail.col === col) {
      app.snapshot();
      SCREENS.step.input(app, { type: 'a' });
      SCREENS.step.input(app, { type: 'aUp', tap: true });
    } else Object.assign(ui.detail, { row, col, area: 'list' });
  } else if (d.tool !== undefined) {
    // phrase tools: a tap chooses a tool, a second tap on it applies it
    const t = ui.tools, r = +d.tool;
    if (t.row === r && r !== TOOL_ROW.LENGTH) { app.snapshot(); t.pressed = true; SCREENS.phtools.input(app, { type: 'aUp', tap: true }); } else t.row = r; // (LENGTH: EDIT doubles it, a touch does not)
  } else if (d.songgrid !== undefined) {
    // song view: one zone over the cells; the tap puts the cursor there
    const r = z.getBoundingClientRect();
    ui.song.col = bankFrom(ui.song.col) + clamp(Math.floor(((e.clientX - r.left) / r.width) * 8), 0, 7);
    ui.song.row = clamp(+d.songgrid + Math.floor(((e.clientY - r.top) / r.height) * 16), 0, 63);
    ui.track = ui.song.col;
  } else if (d.go === 'perform') { ui.menu.open = false; app.goView('song'); if (!ui.perf) app.togglePerf(); }
  else if (d.go === 'song' && ui.perf && home(ui.screen) === 'song' && !ui.menu.open) app.togglePerf();
  else if (d.go) { ui.menu.open = false; if (d.go === 'undo') app.undo(); else app.goView(d.go); }
  else if (d.envnext !== undefined) { SCREENS.inst.input(app, { type: 'nextEnvelope' }); }
  else if (d.front !== undefined) { SCREENS.inst.tapFront(app, d.front); }
  else if (d.cutnext !== undefined) { ui.cuts.row = 1; SCREENS.cuts.input(app, { type: 'move', dir: 'right' }); }
  // COMMANDS list: a tap opens a group or chooses a command, a second tap on a command uses it
  else if (d.cmd !== undefined) { if (!d.cmd.startsWith('g:') && ui.fxhelp.cur === d.cmd) app.snapshot(); SCREENS.fxhelp.input(app, { type: 'tapCmd', key: d.cmd }); }
  else if (d.tblrow !== undefined) { SCREENS.table.input(app, { type: 'tapRow', row: +d.tblrow }); }
  else if (d.ptab !== undefined) { SCREENS.presets.input(app, { type: 'tapTab', tab: d.ptab }); }
  else if (d.exrow !== undefined) { SCREENS.export.input(app, { type: 'tapRow', key: d.exrow }); }
  else if (d.toreal !== undefined) { app.snapshot(); SCREENS.inst.acoustic(app); }
  else if (d.lanes !== undefined) { SCREENS.lanes.tapLane(app, d.lanes); }
  else if (d.instview !== undefined) { SCREENS.inst.input(app, { type: 'instView', what: d.instview }); }
  else if (d.exch !== undefined) { SCREENS.export.input(app, { type: 'tapCh', t: +d.exch }); }
  else if (d.groovetrack !== undefined) { SCREENS.groove.input(app, { type: 'tapTrack', track: +d.groovetrack }); }
  else if (d.smprow !== undefined) { app.snapshot(); SCREENS.smpedit.input(app, { type: 'tapRow', row: +d.smprow }); }
  else if (d.micrec !== undefined) { ui.inst.row = 3; ui.inst.col = 1; app.toggleMicRec(); }
  else if (d.item) { menuTap(app, d.item); needsDraw = true; }
  else if (d.close) app.closeMenu();
  else if (d.pad !== undefined) {
    const i = +d.pad;
    ui.pads.i = i; ui.pads.zone = 'pads';
    if (input.held.has('b')) { startRoll(app, i); drag = { id: e.pointerId, roll: true }; } else app.hitPad(padKitId(app), i, null, true);
  } else if (d.fxslot !== undefined) {
    const c = d.fxc !== undefined ? +d.fxc : ui.fxCh;
    app.snapshot();
    if (ui.screen === 'fx') ui.fx.row = +d.fxslot * 2;
    toggleFxSlot(app, c, +d.fxslot);
  } else if (d.fxlist !== undefined) {
    if (d.fxc !== undefined) ui.fxCh = +d.fxc;
    if (ui.screen === 'fx') ui.fx.row = +d.fxlist * 2;
    openFxList(app, +d.fxlist, ui.screen === 'pads' ? 'pads' : 'fx');
  } else if (d.fxch !== undefined) {
    ui.fxCh = +d.fxch;
    if (trackOf(ui.fxCh) !== null) app.setTrack(trackOf(ui.fxCh));
  } else if (d.fxmotion !== undefined || d.fxinput !== undefined) {
    ui.fx.row = 2 * project.fx[ui.fxCh].slots.length; ui.fx.col = +(d.fxmotion ?? d.fxinput);
    bottomAction(app, ui.fxCh, ui.fx.col);
  } else if (d.fxpair !== undefined) { Object.assign(ui.fx, { row: 2 * d.fxpair, col: 0 });
  } else if (d.voice !== undefined) {
    if (d.voice === 'pad') { ui.pad = (ui.pad + 1) % 16; ui.pads.i = ui.pad; app.hitPad(padKitId(app), ui.pad); }
    else { ui.voice.row = 0; ui.voice.col = 4; SCREENS.voice.input(app, { type: 'a' }); }
  } else if (d.pick !== undefined) {
    app.snapshot();
    pickFx(app, +d.pick);
  }
  needsDraw = true;
  scheduleAutosave();
});
screenEl.addEventListener('click', (e) => {
  if (e.target.closest('.zone[data-vkey="text"]')) {
    singerTap(app, 'text');
    return;
  }
  if (e.target.closest('.zone[data-speech]')) {
    ui.samples.row = 0;
    ui.samples.speech = true;
    app.requestSpeech();
    return;
  }
  const z = e.target.closest('.zone[data-import]');
  if (!z) return;
  engine.unlock();
  ui.samples.row = 0;
  ui.samples.speech = false;
  fileInput.click();
});
screenEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag?.id) return;
  if (drag.tap && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.tap = false;
  if (drag.enc) turn(e);
  else if (drag.curve) drawCurve(e);
  else if (drag.drum && !drag.tap) {
    // the picture ends the pull: once the finger is well outside, the square waits at the edge until it is back
    const { drum, rect } = drag, at = [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height];
    const out = Math.max(-at[0], at[0] - 1) * rect.width > OUTSIDE || Math.max(-at[1], at[1] - 1) * rect.height > OUTSIDE;
    if (out && drag.out) return;
    // where the finger crossed the edge on its way out (a quick move leaves no point near it)
    const from = drag.at ?? at, way = (k) => (at[k] > 1 && from[k] < 1 ? (1 - from[k]) / (at[k] - from[k]) : at[k] < 0 && from[k] > 0 ? from[k] / (from[k] - at[k]) : 1);
    const part = out ? Math.min(way(0), way(1)) : 1, to = [0, 1].map((k) => from[k] + (at[k] - from[k]) * part);
    Object.assign(drag, { out, at });
    recordTurned(() => SCREENS.voice.pull(app, drum, ...to));
    needsDraw = true;
  }
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.roll) stopRoll(app);
  if (drag.enc || drag.drum) { dragging = false; if (touch) touch.until = performance.now() + 150; }
  if (drag.drum) ui.voice.keep.held = false;
  if (drag.tap && e.type === 'pointerup' && ui.screen === 'voice') app.hitPad(ui.voiceKit, ui.pad);
  if (drag.curve) SCREENS.curves.hear(app);
  drag = null;
  needsDraw = true;
  scheduleAutosave();
};
screenEl.addEventListener('pointerup', endDrag);
screenEl.addEventListener('pointercancel', endDrag);

/* ---------- screen stays on while playing ---------- */
// A dark screen stops the song (see goToSleep), so while the player runs the app holds a screen
// wake lock and the phone does not dim or switch the screen off by itself. When playback stops
// the lock is let go. The browser drops it on its own when the page is hidden; it can also refuse
// one (battery saver), then the screen behaves as before.
let wakeLock = null, wakeWanted = false;
async function holdScreen(on) {
  wakeWanted = on;
  if (!on) { const l = wakeLock; wakeLock = null; l?.release().catch(() => {}); return; }
  if (wakeLock || !navigator.wakeLock || document.hidden) return;
  try {
    const l = await navigator.wakeLock.request('screen');
    if (!wakeWanted) { l.release().catch(() => {}); return; }
    wakeLock = l;
    l.addEventListener('release', () => { if (wakeLock === l) wakeLock = null; });
  } catch { /* refused: the screen may dim as usual */ }
}
app.screenHeld = () => !!wakeLock;

/* ---------- screen off, background, interruptions ---------- */
// Screen dark, app in the background, a call: playback stops and the engine goes to sleep (silent
// at once, then voices, filters, effects and the audio context are gone). A phone throttles a
// hidden page, and a song that kept running there crackled and glitched. The next tap wakes it.
function goToSleep() {
  flushPending();
  const was = player.playing;
  player.stop();
  audition.stop();
  stopRoll(app);
  ui.mon.fill(null);
  engine.sleep();
  if (was) app.msg('STOPPED: THE SCREEN WAS OFF');
  needsDraw = true;
}
// Only phones and tablets stop when the page is hidden. On a computer the song plays on in a
// background tab or a minimised window: Chrome does not slow down pages that play audible sound,
// and the sequencer's clock runs in a worker anyway. Leaving or closing the page always stops.
const handheld = (() => {
  try {
    return !!navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) // iPad as "desktop"
      || matchMedia('(pointer: coarse)').matches;
  } catch { return true; }
})();
app.playsInBackground = () => !handheld;
document.addEventListener('visibilitychange', () => { if (document.hidden && handheld) goToSleep(); else needsDraw = true; });
window.addEventListener('pagehide', goToSleep);
document.addEventListener('freeze', goToSleep);
engine.onState = (state) => {
  if (state === 'error' || state === 'broken') healSound();
  if (state === 'interrupted' && player.playing) { player.stop(); app.msg('STOPPED: THE SOUND WAS INTERRUPTED'); }
  needsDraw = true;
};

['pointerup', 'touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, () => engine.unlock(), { passive: true }));

/* ---------- start ---------- */
function fromHash() {
  const id = location.hash.slice(1);
  if (SCREENS[id]) { ui.screen = id; needsDraw = true; }
}
window.addEventListener('hashchange', fromHash);
fromHash();
app.applySkin();
preloadSamples();
if (restored) app.msg('LAST SESSION RESTORED');
// saved projects live in IndexedDB: the list arrives a moment after the start
Promise.allSettled([storage.init(), engine.samples.syncMetadata()]).then(() => {
  for (const id of usedUserSamples(project)) engine.samples.ensure(id);
  if (damagedSession && !location.hash && !tourHold && !ui.savedAt) {
    app.go('project');
    openVersions(app, true);
    app.msg('AUTOSAVE DAMAGED. CHOOSE A VERSION');
  }
  needsDraw = true;
  root.dataset.storage = 'ready';
});
document.fonts.ready.then(() => { needsDraw = true; root.dataset.ready = 'true'; });
try { sessionStorage.removeItem('groovebox.rescue'); } catch { /* ok */ } // it stands (index.html)
// A restored Safari tab may have lost its painted layers while the HTML
// cache still looks current. Rebuild once after the viewport is visible.
let wakeFrame = 0;
function restoreDisplay() {
  cancelAnimationFrame(wakeFrame);
  if (document.hidden) return;
  wakeFrame = requestAnimationFrame(() => {
    wakeFrame = 0;
    if (document.hidden) return;
    // A discarded animation callback must not also strand gamepad polling.
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(frame);
    shownRows.length = 0;
    shownOverlay = null;
    fitWindow();
    redrawDeck();
    alignScreen();
    safeDraw();
  });
}
window.addEventListener('pageshow', restoreDisplay);
window.addEventListener('focus', restoreDisplay);
document.addEventListener('visibilitychange', restoreDisplay);
document.addEventListener('resume', restoreDisplay);
safeDraw();
frameId = requestAnimationFrame(frame);
// the first visit (no autosave yet, not a test page) opens the tour; ?tour opens it always
// (with a session of your own, ?tour runs on a demo and gives your song back afterwards)
if (params.has('tour') || (!restored && !damagedSession && !params.has('test') && !params.has('demo') && !tourSeen())) document.fonts.ready.then(() => app.startTour(restored));
