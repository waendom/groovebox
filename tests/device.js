// Device checks for the self test (PROJECT > SELF TEST, on the phone itself). They look at what the
// offline suite cannot: this browser's audio output, wake lock, vibration, storage, downloads, the
// clock under load, sleeping voices on the real audio clock, the app's layout on this display and,
// only after a tap, the microphone. A missing capability is a warning (in the automated test browser
// it is marked "known", since that browser is not the phone).
import { Engine, PREVIEW_TRACK as PREVIEW } from '../js/audio/engine.js';
import { fxSlot } from '../js/state/fxdefs.js';
import { recordPoint } from '../js/state/curves.js';
import { targets } from '../js/state/steps.js';
import { Player } from '../js/sequencer/player.js';
import { createDemo, emptyChain, emptyPhrase } from '../js/state/demo.js';
import { migrateProject } from '../js/state/migrate.js';
import { setTracks } from '../js/state/tracks.js';
import { ACOUSTIC_KNOBS, ACOUSTIC_MODEL_IDS } from '../js/state/schema.js';
import { VOCAL_PRESETS, ACOUSTIC_PRESETS, ACOUSTIC_DEFAULTS, FM_PRESETS, MACRY_PRESETS } from '../js/state/presets.js';
import { renderAudio } from '../js/audio/render.js';
import { SampleLibrary } from '../js/audio/samples.js';
import { HINTS } from '../js/state/buffer.js';

const G = 'Gerät';
/** Shown in the results, so a pasted list says which test ran (browsers may keep old files for a while). */
export const TEST_VERSION = '24.12.2026 sixteen tracks, granular, groups, frozen tracks';
const auto = typeof navigator !== 'undefined' && navigator.webdriver;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));
/** Not available here: a warning on the phone, known in the test browser. */
const missing = () => (auto ? 'known' : 'warn');

function browserName() {
  const ua = navigator.userAgent;
  const chrome = ua.match(/Chrome\/(\d+)/)?.[1];
  const android = ua.match(/Android (\d+(\.\d+)?)/)?.[1];
  const ios = /iPhone|iPad/.test(ua);
  return `${chrome ? `Chrome ${chrome}` : /Firefox\/(\d+)/.test(ua) ? `Firefox ${ua.match(/Firefox\/(\d+)/)[1]}` : /Safari/.test(ua) ? 'Safari' : 'Browser'}${android ? `, Android ${android}` : ios ? ', iOS' : ''}`;
}

/** A project for the device checks: the demo, synth 02 with a table (TIC 01) and a chord in its phrase. */
function loadProject() {
  const p = createDemo();
  migrateProject(p);
  const rows = Array.from({ length: 16 }, (_, k) => ({ n: [0, 12, 7, 0][k % 4], v: k % 2 ? 0x50 : null, fx: [k === 3 ? { c: 'HOP', a: 0 } : null, k === 1 ? { c: 'CUT', a: 0x60 } : null, null] }));
  p.instruments[2].tic = 1;
  p.instruments[2].table = { rows };
  for (const ph of Object.values(p.phrases)) for (const st of ph) if (st.i === 2 && st.n !== null && st.n >= 0) { st.fx[2] = { c: 'CHD', a: 0x20 }; break; }
  return p;
}

export async function deviceTests({ ctx }, add) {
  // the browser and the display
  const touch = navigator.maxTouchPoints ?? 0;
  add(G, 'Browser und Bildschirm', touch > 0 && touch < 3 ? missing() : 'ok',
    `Teststand ${TEST_VERSION}; ${browserName()}; ${innerWidth}×${innerHeight} CSS-px, Pixeldichte ${Math.round(devicePixelRatio * 100) / 100}; ${touch} Berührungspunkte${touch > 0 && touch < 3 ? ' (REDO mit drei Fingern geht hier nicht)' : ''}`);

  // audio output
  for (let i = 0; i < 10 && ctx.state !== 'running'; i++) await sleep(100);
  const lat = (x) => (typeof x === 'number' && x > 0 ? `${Math.round(x * 1000)} ms` : 'nicht gemeldet');
  add(G, 'Audio startet nach dem Tippen', ctx.state === 'running' ? 'ok' : 'fail',
    `Zustand ${ctx.state}, ${ctx.sampleRate} Hz, Puffer ${lat(ctx.baseLatency)}, Ausgang ${lat(ctx.outputLatency)}`);
  if (ctx.state !== 'running') return;

  const p = loadProject();
  const e = new Engine(p, ctx); // no unlock(): the skip back recorder is not needed here
  await e.loadWorklet?.();
  for (let i = 0; i < 10 && !e.limiter; i++) await sleep(50);
  add(G, 'AudioWorklet (Limiter, Aufnahme)', e.worklet && e.limiter ? 'ok' : 'fail', e.worklet ? (e.limiter ? 'geladen, Limiter am Master' : 'geladen, Limiter fehlt') : 'nicht verfügbar: kein Limiter, keine Aufnahme');

  // screen stays on while playing
  if ('wakeLock' in navigator) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      await lock.release();
      add(G, 'Bildschirm bleibt an (Wake Lock)', 'ok', 'angefordert und wieder freigegeben');
    } catch (err) { add(G, 'Bildschirm bleibt an (Wake Lock)', missing(), `abgelehnt: ${err.name}`); }
  } else add(G, 'Bildschirm bleibt an (Wake Lock)', missing(), 'dieser Browser kennt es nicht');

  // vibration on key presses
  if ('vibrate' in navigator) {
    let took = false;
    try { took = navigator.vibrate(120); } catch { took = false; }
    add(G, 'Vibration', took ? 'ok' : missing(), took ? 'ein kurzer Impuls eben (spürbar, wenn das Handy Vibration erlaubt)' : 'der Browser hat den Impuls abgelehnt');
  } else add(G, 'Vibration', missing(), 'dieser Browser kann nicht vibrieren (iOS: nie)');

  // storage: kept for good, localStorage, IndexedDB
  {
    let persisted = null, quota = '';
    try { persisted = await navigator.storage?.persisted?.(); if (!persisted) persisted = await navigator.storage?.persist?.(); } catch { persisted = null; }
    try { const est = await navigator.storage?.estimate?.(); if (est) quota = `, belegt ${(est.usage / 1048576).toFixed(1)} von ${(est.quota / 1073741824).toFixed(1)} GB`; } catch { /* no estimate */ }
    add(G, 'Speicher dauerhaft', persisted ? 'ok' : missing(), `${persisted ? 'der Browser löscht die Daten nicht von sich aus' : 'nicht zugesagt: bei Platzmangel darf der Browser löschen, Projekte exportieren'}${quota}`);
    let ls = false;
    try { localStorage.setItem('groovebox.selftest', '1'); ls = localStorage.getItem('groovebox.selftest') === '1'; localStorage.removeItem('groovebox.selftest'); } catch { ls = false; }
    let idbOk = false;
    try {
      idbOk = await new Promise((res) => {
        const rq = indexedDB.open('groovebox-selftest', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('x');
        rq.onerror = () => res(false);
        rq.onsuccess = () => {
          const d = rq.result, tx = d.transaction('x', 'readwrite');
          tx.objectStore('x').put(new Float32Array(1024), 'k');
          tx.oncomplete = () => { d.close(); indexedDB.deleteDatabase('groovebox-selftest'); res(true); };
          tx.onerror = () => { d.close(); res(false); };
        };
      });
    } catch { idbOk = false; }
    add(G, 'Song- und Sample-Speicher', ls && idbOk ? 'ok' : 'fail', `localStorage ${ls ? 'ja' : 'NEIN (kein Autosave)'}, IndexedDB ${idbOk ? 'ja' : 'NEIN (keine eigenen Samples)'}`);
  }

  // downloads (export of songs and WAV files): the browser part, without saving a file here
  {
    const a = document.createElement('a');
    let url = '';
    try { url = URL.createObjectURL(new Blob([new Uint8Array(44)], { type: 'audio/wav' })); URL.revokeObjectURL(url); } catch { url = ''; }
    add(G, 'Downloads (Export, WAV)', 'download' in a && url ? 'ok' : 'fail', 'download' in a && url ? 'Dateien lassen sich speichern (ein echter Download fragt der Browser beim Export)' : 'der Browser speichert keine Dateien aus der Seite');
  }

  // a voice that died away sleeps, and the next note wakes it on the real audio clock
  {
    const tap = ctx.createAnalyser();
    tap.fftSize = 2048;
    e.outGate.connect(tap);
    const v = e.voice(0, 2);
    const t = ctx.currentTime + 0.05;
    v.noteOn(48, 0.6, t, { glide: 0 });
    v.noteOff(t + 0.15);
    let slept = null;
    const start = performance.now();
    while (performance.now() - start < 4000) { await sleep(100); if (v.asleep) { slept = (performance.now() - start) / 1000; break; } }
    let woke = false, level = 0;
    if (slept !== null) {
      v.noteOn(48, 0.6, ctx.currentTime + 0.05, { glide: 0 });
      woke = !v.asleep;
      const buf = new Float32Array(tap.fftSize);
      for (let i = 0; i < 6; i++) { await sleep(50); tap.getFloatTimeDomainData(buf); for (const x of buf) level = Math.max(level, Math.abs(x)); }
      v.noteOff(ctx.currentTime + 0.05);
    }
    try { e.outGate.disconnect(tap); } catch { /* gone */ }
    const ok = slept !== null && woke && level > 0.005;
    add(G, 'Ruhende Stimmen wachen auf', ok ? 'ok' : 'fail', slept === null ? 'die Stimme ist nach 4 s nicht eingeschlafen' : `eingeschlafen nach ${slept.toFixed(1)} s, beim nächsten Ton wach, Pegel ${db(level).toFixed(0)} dBFS`);
  }

  // a key's note: what the app does before the sound (undo copy of the song, voice) and how long until
  // the signal leaves the mix, awake and after the voice fell asleep; the output latency comes on top
  {
    const tap = ctx.createAnalyser();
    tap.fftSize = 256;
    e.outGate.connect(tap);
    const buf = new Float32Array(tap.fftSize);
    const quiet = async () => { for (let i = 0; i < 40; i++) { tap.getFloatTimeDomainData(buf); if (buf.every((x) => Math.abs(x) < 0.001)) return; await sleep(50); } };
    const onset = async (fire) => {
      await quiet();
      const t0 = performance.now();
      fire();
      while (performance.now() - t0 < 1000) {
        tap.getFloatTimeDomainData(buf);
        if (buf.some((x) => Math.abs(x) > 0.003)) return performance.now() - t0;
        await new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = r; ch.port2.postMessage(0); });
      }
      return null;
    };
    const s0 = performance.now();
    const snap = JSON.stringify(p).length;
    const snapMs = performance.now() - s0;
    const play = () => { const v = e.voice(PREVIEW, 3); v.noteOn(48, 0.7, ctx.currentTime + 0.005, { glide: 0 }); v.noteOff(ctx.currentTime + 0.12); };
    const awake = await onset(play);
    const v = e.voice(PREVIEW, 3);
    const until = performance.now() + 4000;
    while (performance.now() < until && !v.asleep) await sleep(100);
    const asleep = v.asleep;
    const woke = await onset(play);
    try { e.outGate.disconnect(tap); } catch { /* gone */ }
    const out = typeof ctx.outputLatency === 'number' ? ctx.outputLatency * 1000 : null;
    const worst = Math.max(awake ?? 1e9, woke ?? 1e9);
    const status = awake === null || woke === null ? 'fail' : worst > 60 || (out ?? 0) > 80 ? 'warn' : 'ok';
    const ms = (x) => (x === null ? 'kein Ton' : `${Math.round(x)} ms`);
    add(G, 'Ton nach Tastendruck', status,
      `bis der Ton den Mix verlässt: wach ${ms(awake)}, nach dem Einschlafen ${asleep ? ms(woke) : `${ms(woke)} (nicht eingeschlafen)`}; Undo-Kopie des Songs ${snapMs.toFixed(1)} ms (${Math.round(snap / 1024)} KB); dazu kommt der Ausgang ${out === null ? 'nicht gemeldet' : `${Math.round(out)} ms`}${(out ?? 0) > 80 ? ' (viel: Bluetooth-Kopfhörer?)' : ''}`);
  }

  // tables and chords under load: the clock stays ahead of the audio, no step is skipped
  {
    const stats = ctx.playbackStats ?? ctx.playoutStats ?? null;
    const under = () => stats ? (stats.underrunEvents ?? stats.fallbackFramesEvents ?? 0) : 0;
    const u0 = under();
    const pl = new Player(p, e);
    const head = [];
    const orig = pl.schedule.bind(pl);
    pl.schedule = () => { orig(); if (pl.playing) head.push(pl.next - e.now); };
    pl.start({ mode: 'song', row: 0 });
    const secs = 4;
    await sleep(secs * 1000);
    pl.stop();
    pl.worker?.terminate();
    const min = head.length ? Math.min(...head) : 0;
    const skipped = pl.skipped ?? 0;
    const lost = stats ? under() - u0 : null;
    const ok = head.length > secs * 15 && min > 0 && skipped === 0;
    add(G, 'Tabellen und Akkorde im Takt (Demo mit Tabelle TIC 01 und Akkord)', ok ? (lost ? 'warn' : 'ok') : 'fail',
      `${head.length} Takte des Taktgebers, kleinster Vorlauf ${(min * 1000).toFixed(0)} ms, ${skipped} übersprungen; Aussetzer laut Browser: ${lost === null ? 'misst dieser Browser nicht' : lost}`);
  }
  retire(e);

  await transportCheck(ctx, add);

  // the app on this display: the screen and every key fit, nothing is cut off
  await layoutCheck(add);
}

// Run on the phone's real audio clock, with a private demo and no storage writes.
export async function transportCheck(ctx, add) {
  const song = stressProject(8, 1);
  song.bpm = 200;
  song.master.verb = 0;
  for (let i = 0; i < 8; i++) {
    song.tracks[i].vol = 75;
    song.fx[i].slots = [fxSlot('filterdrive', true), fxSlot(i ? 'syncdelay' : 'cassette', true)];
  }
  const engine = new Engine(song, ctx);
  engine.unlock = () => {};
  const player = new Player(song, engine);
  const scope = ctx.createAnalyser();
  const data = new Float32Array(scope.fftSize);
  engine.outGate.connect(scope);
  const peak = () => {
    scope.getFloatTimeDomainData(data);
    return data.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  };
  try {
    await engine.samples.ensure(song.instruments[6].sample);
    const start = () => player.start({ mode: 'song', row: 0 });
    const steps = [];
    const play = player.playStep.bind(player);
    player.playStep = (t, sd, odd) => {
      steps.push([player.stepIndex, t]);
      play(t, sd, odd);
    };
    start();
    await sleep(350);
    const recorded = recordPoint(song, player.eventAt(engine.heard), 0, targets(song, 0, null)[0], null, 121);
    const signal = peak();
    await sleep(1300);
    const clean = steps.length >= 17 && steps.every(([n,t],i) =>
      n === i && Math.abs(t - steps[0][1] - i * engine.stepDur()) * ctx.sampleRate < 1);
    player.stop();
    steps.length = 0;
    start();
    await sleep(350);
    const restarted = peak();
    player.stop();
    await sleep(1750);
    const tail = peak();
    const skipped = player.missedSteps ?? 0;
    add(G, '8 Spuren mit je 2 FX, Motion, Loop und schneller Neustart',
      clean && recorded && !skipped && signal > 1e-5 && restarted > 1e-5 && tail < .001 ? 'ok' : 'fail',
      'Raster ' + (clean ? 'OK' : 'prüfen') + ', Motion ' + (recorded ? 'OK' : 'fehlt') +
      ', ausgelassene Steps ' + skipped + ', Pegel vor/nach Neustart ' + db(signal).toFixed(0) + '/' +
      db(restarted).toFixed(0) + ' dBFS, nach Stop ' + db(tail).toFixed(0) + ' dBFS');
  } finally {
    if (player.playing) player.stop();
    player.worker?.terminate();
    scope.disconnect();
    retire(engine);
  }
}

/** A test engine leaves the shared audio context: voices, effects and its output go, so it costs nothing later. */
function retire(e) {
  for (const v of e.voices.values()) v.dispose?.();
  e.voices.clear();
  for (const c of e.ch ?? []) for (const sl of c.slots ?? []) e.killSlot?.(sl);
  for (const n of [e.limiter, e.skipNode, e.outGate, e.masterG]) { try { n?.disconnect(); } catch { /* gone */ } }
}

/** The app (in test mode) in a hidden frame as big as this window: does it fit? */
async function layoutCheck(add) {
  const fr = document.createElement('iframe');
  // in view but invisible: a frame outside the window gets no animation frames, so the app would not lay out
  fr.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;border:0;opacity:0;pointer-events:none`;
  fr.src = new URL('../index.html?test', import.meta.url).href;
  const errors = [];
  document.body.appendChild(fr);
  await new Promise((r) => { fr.onload = r; setTimeout(r, 8000); });
  try { fr.contentWindow.addEventListener('error', (ev) => errors.push(ev.message)); } catch { /* not reachable */ }
  await sleep(1200);
  let detail = 'nicht geprüft', status = 'fail';
  try {
    const d = fr.contentDocument, W = fr.clientWidth, H = fr.clientHeight;
    const r = d.querySelector('#screen').getBoundingClientRect();
    // keys and piano keys; a key counts as cut off when less than 80% of it is on the display (the
    // D-pad's touch areas reach a little over the edge on purpose)
    const keys = [...d.querySelectorAll('[data-key],[data-note]')].map((k) => ({ k: k.dataset.key ?? k.dataset.note, piano: k.dataset.note !== undefined, r: k.getBoundingClientRect() })).filter((x) => x.r.width > 0);
    const seen = (r) => (Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0))) / (r.width * r.height);
    const out = keys.filter((x) => seen(x.r) < 0.8).map((x) => x.k);
    // the buttons (D-pad, OPTION, EDIT, SHIFT, PLAY) and the white piano keys (the black ones are narrow by design)
    const small = keys.filter((x) => !x.piano).reduce((m, x) => Math.min(m, x.r.width, x.r.height), Infinity);
    const white = keys.filter((x) => x.piano && x.r.height > 60).reduce((m, x) => Math.min(m, x.r.width), Infinity);
    const screenIn = r.left >= -1 && r.right <= W + 1 && r.top >= -1 && r.bottom <= H + 1;
    const font = d.fonts?.check?.('16px Unifont') ?? null;
    status = screenIn && !out.length && keys.length >= 20 && !errors.length ? (small < 40 || white < 30 ? 'warn' : 'ok') : 'fail';
    detail = `Bildschirm ${Math.round(r.width)}×${Math.round(r.height)} px ${screenIn ? 'ganz sichtbar' : 'ABGESCHNITTEN'}; ${keys.length} Tasten${out.length ? `, abgeschnitten: ${out.join(' ')}` : ', alle sichtbar'}; kleinste Taste ${Math.round(small)} px, weiße Klaviertasten ${Math.round(white)} px breit${small < 40 || white < 30 ? ' (sehr klein)' : ''}; Pixelschrift ${font ? 'geladen' : font === false ? 'NICHT geladen' : 'unbekannt'}${errors.length ? `; Fehler: ${errors[0]}` : ''}`;
  } catch (err) { detail = `Prüfung fehlgeschlagen: ${err.message}`; }
  fr.remove();
  add(G, 'App passt auf dieses Display', status, detail);
}

/** Only after its own tap: the microphone records 1.5 s, the level shows that sound arrives. */
export async function micTest(add) {
  const MG = 'Mikrofon';
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) {
    add(MG, 'Mikrofon', err.name === 'NotAllowedError' ? 'warn' : 'fail', `kein Zugriff: ${err.name}${err.name === 'NotAllowedError' ? ' (in den Website-Einstellungen erlauben)' : ''}`);
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  await ctx.resume?.();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 2048;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  let peak = 0, sum = 0, n = 0;
  const t0 = performance.now();
  while (performance.now() - t0 < 1500) {
    await sleep(40);
    an.getFloatTimeDomainData(buf);
    for (const x of buf) { peak = Math.max(peak, Math.abs(x)); sum += x * x; n++; }
  }
  const set = stream.getAudioTracks()[0]?.getSettings?.() ?? {};
  stream.getTracks().forEach((t) => t.stop());
  await ctx.close();
  const rms = Math.sqrt(sum / Math.max(1, n));
  const flags = ['echoCancellation', 'noiseSuppression', 'autoGainControl'].filter((k) => set[k]).map((k) => ({ echoCancellation: 'Echounterdrückung', noiseSuppression: 'Rauschunterdrückung', autoGainControl: 'Pegelautomatik' }[k]));
  add(MG, 'Mikrofon nimmt auf', peak > 1e-4 ? 'ok' : 'warn',
    `Pegel ${db(rms).toFixed(0)} dBFS, Spitze ${db(peak).toFixed(0)} dBFS${set.sampleRate ? `, ${set.sampleRate} Hz` : ''}${flags.length ? `; an: ${flags.join(', ')}` : ''}${peak <= 1e-4 ? ' (still: stummgeschaltet?)' : ''}`);
}

/* ---------- stress test: more voices until the sound breaks up ---------- */
// Every track plays a note on each step through its own instrument (synths, FM, MacrySyn, sampler),
// with a table at TIC 01 on each one; chords (CHD) give 2, 3 or 4 voices per track. Each level plays
// 2.5 s on the real audio clock. The browser counts dropouts (AudioContext.playbackStats) where it can;
// where it cannot, the offline rendering speed is the measure.
const LEVELS = [[1, 1], [2, 1], [4, 1], [8, 1], [16, 1], [8, 2], [16, 2], [8, 4], [16, 4]]; // tracks x voices per track; more than 8: both banks
const CHORD = { 2: 0x00, 3: 0x10, 4: 0x40 }; // CHD: octave, major, maj7

export function stressProject(tracks, voices) {
  const p = createDemo();
  migrateProject(p);
  p.instruments[7] = FM_PRESETS[0]();
  p.instruments[8] = MACRY_PRESETS[0]();
  if (tracks > 8) setTracks(p, 16);
  migrateProject(p);
  const insts = [2, 7, 3, 8, 4, 6, 5, 7], n = p.tracks.length;
  for (const id of new Set(insts)) {
    p.instruments[id].tic = 1;
    p.instruments[id].table = { rows: Array.from({ length: 16 }, (_, k) => ({ n: [0, 7, 12, 7][k % 4], v: null, fx: [k === 3 ? { c: 'HOP', a: 0 } : null, null, null] })) };
  }
  p.song = p.song.map(() => Array(n).fill(null));
  for (let t = 0; t < tracks; t++) {
    const cid = 0xa0 + t, pid = 0xa0 + t;
    p.chains[cid] = emptyChain();
    p.chains[cid][0] = { p: pid, t: 0 };
    p.phrases[pid] = emptyPhrase();
    p.phrases[pid].forEach((st, k) => {
      st.n = 48 + ((k * 5 + t * 3) % 12); st.v = 0x60; st.i = insts[t % 8];
      if (voices > 1) st.fx[0] = { c: 'CHD', a: CHORD[voices] };
    });
    p.song[0][t] = cid;
  }
  p.tracks.forEach((tr) => { tr.mute = false; tr.solo = false; });
  return p;
}

export async function stressTest({ ctx }, add) {
  const SG = 'Stresstest';
  if (ctx.state !== 'running') { add(SG, 'Stresstest', 'fail', `Audio läuft nicht (${ctx.state})`); return; }
  const stats = ctx.playbackStats ?? ctx.playoutStats ?? null;
  const under = () => (stats ? (stats.underrunEvents ?? stats.fallbackFramesEvents ?? 0) : 0);
  const rows = [];
  let lastGood = null, broke = null;
  // the sampler's sample is made once (factory samples are rendered from presets)
  const lib = new SampleLibrary();
  // one engine and one project for every level, as in the app: a level only changes which tracks
  // play and how many voices each chord has (building an engine per level would itself cost)
  const p = stressProject(16, 4);
  try { await lib.ensure(p.instruments[6].sample); } catch { /* the sampler stays silent then */ }
  const e = new Engine(p, ctx);
  e.samples = lib;
  await e.loadWorklet?.();
  const pl = new Player(p, e);
  const head = [];
  const orig = pl.schedule.bind(pl);
  pl.schedule = () => { orig(); if (pl.playing) head.push(pl.next - e.now); };
  const measure = async (ms) => { const u = under(); head.length = 0; await sleep(ms); return { lost: under() - u, minLead: head.length ? Math.min(...head) : 0 }; };
  // a new engine sets up its effects and the limiter for a moment: that counts as start, not as load
  const settle = (await measure(1000)).lost;
  for (const [tracks, voices] of LEVELS) {
    for (let t = 0; t < 16; t++) {
      p.song[0][t] = t < tracks ? 0xa0 + t : null;
      for (const st of p.phrases[0xa0 + t]) st.fx[0] = voices > 1 ? { c: 'CHD', a: CHORD[voices] } : null;
    }
    pl.skipped = 0;
    pl.start({ mode: 'song', row: 0 });
    // the first notes build the voices: dropouts then are counted apart, the level is judged after
    const warm = await measure(700);
    let m = await measure(2500);
    // one dropout can be chance (another app, the system): such a level gets a second try
    let retried = false;
    if (m.lost > 0 && m.minLead > 0) { retried = true; m = await measure(2500); }
    pl.stop();
    await sleep(300);
    const row = { n: tracks * voices, tracks, voices, lost: m.lost, minLead: m.minLead, skipped: pl.skipped ?? 0, warm: warm.lost, retried };
    rows.push(row);
    if (row.lost > 0 || row.minLead <= 0 || row.skipped > 0) { broke = row; break; }
    lastGood = row;
  }
  // where dropouts come from when something starts: voices built while the song plays (the first
  // note of an instrument on a track, or a chord slot) and sleeping voices that wake up for a note
  const builds = await buildChecks(e, p, pl, measure);
  pl.worker?.terminate();
  retire(e);
  // how fast this device renders the heaviest clean level (or the first one) offline
  const ref = lastGood ?? rows[0];
  let speed = null;
  try {
    const rp = stressProject(ref.tracks, ref.voices);
    const t0 = performance.now();
    const r = await renderAudio(rp, { loops: 1, end: 'seamless', samples: lib, sampleRate: ctx.sampleRate });
    // the seconds the render really computed: seamless plays the song twice (the first pass gives the tails)
    speed = r.rendered / ((performance.now() - t0) / 1000);
  } catch { speed = null; }
  const desc = (r) => `${r.n} Stimme${r.n > 1 ? 'n' : ''} (${r.tracks} Spur${r.tracks > 1 ? 'en' : ''} × ${r.voices})`;
  const why = (r) => [r.lost > 0 ? `${r.lost} Aussetzer` : '', r.minLead <= 0 ? 'Taktgeber zu spät' : '', r.skipped ? `${r.skipped} Steps übersprungen` : ''].filter(Boolean).join(', ');
  const measured = stats ? '' : ' (Aussetzer misst dieser Browser nicht, nur der Taktgeber zählt)';
  const status = !lastGood ? 'fail' : lastGood.n < 8 ? 'warn' : 'ok';
  add(SG, 'Gleichzeitige Stimmen ohne Aussetzer', status,
    `${lastGood ? `sauber bis ${desc(lastGood)}` : 'schon eine Stimme setzt aus'}${broke ? `; bei ${desc(broke)}: ${why(broke)}${broke.retried ? ' (auch im zweiten Versuch)' : ''}` : ', das ist das Höchste, was die App spielt (16 Spuren mit Akkorden aus 4 Stimmen)'}${measured}. Mit Tabellen (TIC 01) auf jedem Instrument. Teststand ${TEST_VERSION}.`);
  // bank B: what this device makes of sixteen tracks at once
  const full = rows.filter((r) => r.tracks === 16 && r !== broke), tried = rows.some((r) => r.tracks === 16);
  add(SG, 'Sechzehn Spuren gleichzeitig', full.length ? 'ok' : tried ? 'warn' : 'warn',
    full.length ? `sauber mit ${desc(full.at(-1))}, auf jedem Step eine Note` : `${tried ? 'setzt aus' : 'nicht erreicht'}: Spuren einfrieren (MIXER, FREEZE) oder weniger Stimmen`);
  const warms = rows.map((r) => r.warm);
  add(SG, 'Aussetzer beim Anlaufen', settle || warms.some(Boolean) ? 'warn' : 'ok',
    `nach dem Aufbau der Engine (Effekte, Limiter): ${settle}; in den ersten 0,7 s jeder Stufe (neue Stimmen): ${warms.map((w, i) => `${rows[i].n}→${w}`).join(', ')}`);
  if (builds) {
    add(SG, 'Neue Stimmen während der Wiedergabe', builds.build ? 'warn' : 'ok', `8 Stimmen auf einmal aufgebaut: ${builds.build} Aussetzer in 0,8 s (ohne Aufbau im gleichen Zeitraum: ${builds.base})`);
    add(SG, 'Ruhende Stimmen wachen während der Wiedergabe auf', builds.wake ? 'warn' : 'ok', builds.slept ? `${builds.slept} Stimmen eingeschlafen, beim Aufwachen ${builds.wake} Aussetzer in 0,8 s` : 'die Stimmen sind nicht eingeschlafen');
  }
  // an export that rings out renders the song once (plus its tail), a seamless one twice (the first pass gives the tails)
  add(SG, 'Tempo des WAV-Exports', speed ? 'ok' : 'warn',
    speed ? `${desc(ref)}: ${speed.toFixed(1)}× Echtzeit; eine Minute Song braucht ausklingend etwa ${Math.round(60 / speed)} s, nahtlos etwa ${Math.round(120 / speed)} s` : 'nicht gemessen');
  await acousticCost(add, SG);
}

/**
 * A real song, not even load: the fullest row of LONG TIDES (nine tracks with grains, simulated drums, physical models,
 * FM, reverb), with the short and the long output buffer. An even load keeps a phone's processor clocked up; a song does not.
 */
export async function songTest(add, seconds = 12) {
  const SG = 'Echter Song', rows = [];
  try {
    const { longTides } = await import('../js/state/tides.js');
    const make = () => { const q = longTides(), p = migrateProject(q) ?? q; p.song = p.song.map((r, i) => (i === 0 ? p.song[3] : r.map(() => null))); return p; };
    for (const level of [0, 1]) {
      const p = make(), ctx = new AudioContext({ latencyHint: HINTS[level] });
      const e = new Engine(p, ctx); e.buffer = level;
      e.samples = new SampleLibrary();
      const pl = new Player(p, e);
      try {
        await ctx.resume();
        await e.loadWorklet();
        await sleep(500);
        pl.start({ mode: 'song', row: 0 });
        await sleep(1500); // (the voices are built)
        const from = e.dropouts(), t0 = ctx.currentTime, w0 = performance.now(), each = [];
        let was = from;
        for (let k = 0; k < seconds / 2; k++) { await sleep(2000); const n = e.dropouts(); each.push(n === null ? 0 : n - was); was = n; }
        rows.push({ level, ms: Math.round(ctx.baseLatency * 1000), out: Math.round((ctx.outputLatency || 0) * 1000), drops: from === null ? null : was - from, each, skipped: pl.skipped ?? 0, clock: (ctx.currentTime - t0) / ((performance.now() - w0) / 1000) });
      } finally { pl.stop(); pl.worker?.terminate(); retire(e); await ctx.close().catch(() => {}); }
      await sleep(300);
    }
    const say = (r) => `Puffer ${r.ms} ms (Ausgabe ${r.out} ms): ${r.drops === null ? 'Aussetzer misst dieser Browser nicht' : `${r.drops} Aussetzer in ${seconds} s`}${r.drops ? ` (je 2 s: ${r.each.join(' ')})` : ''}${r.skipped ? `, ${r.skipped} Steps übersprungen` : ''}${Math.abs(r.clock - 1) > 0.02 ? `, Audiouhr ${r.clock.toFixed(2)}×` : ''}`;
    const [short, long] = rows;
    add(SG, 'LONG TIDES, Zeile 03 (neun Spuren)', short.drops === null || long.drops > 2 ? 'warn' : short.drops > 2 ? 'warn' : 'ok', rows.map(say).join('; '));
    const p = make(), t0 = performance.now(), r = await renderAudio(p, { loops: 1, end: 'ring', samples: new SampleLibrary() }), speed = r.rendered / ((performance.now() - t0) / 1000);
    add(SG, 'LONG TIDES, Zeile 03 als WAV', speed > 1.3 ? 'ok' : 'warn', `${speed.toFixed(1)}× Echtzeit, Spitze ${(20 * Math.log10(Math.max(...r.channels.map((c) => c.reduce((m, x) => Math.max(m, Math.abs(x)), 0))))).toFixed(1)} dBFS`);
  } catch (err) { add(SG, 'LONG TIDES', 'fail', `Abbruch: ${err.message}`); }
}

// Offline throughput is headroom, not a guarantee of glitch-free live performance.
async function acousticCost(add, SG) {
  const SR = 48000, sec = 2;
  const bank = [VOCAL_PRESETS[20](), ...[4,8,2,6,9,5,7,0,1,3].map(i => ACOUSTIC_PRESETS[i]())];
  const run = async (voices, playing) => {
    const off = new OfflineAudioContext(1, SR * sec, SR);
    await off.audioWorklet.addModule(new URL('../js/audio/pm/processor.js', import.meta.url).href);
    for (let v = 0; v < voices; v++) {
      const inst = bank[v % bank.length], model = ACOUSTIC_MODEL_IDS[inst.p.model];
      const node = new AudioWorkletNode(off, 'gb-pm', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [model === 'vocal' ? 2 : 1], processorOptions: { model, pool: 6 } });
      node.connect(off.destination);
      const P = x => node.parameters.get(x);
      ACOUSTIC_KNOBS.forEach((key,i) => { P('m'+i).value = inst.p[key] / 255; });
      P('pedal').value = 1;
      P('voice').value = inst.p.voice;
      P('vowel').value = inst.p.vowel;
      P('cast').value = inst.p.cast ?? 0;
      if (playing) for (let k = 0; k < 16; k++) {
        const t = 0.01 + k * 0.12;
        P('pitch').setValueAtTime((inst.note - 60 + (k*5)%12) * 100, t);
        P('vel').setValueAtTime(0.7, t);
        P('trig').setValueAtTime(k + 1, t);
        P('gate').setValueAtTime(1, t);
      }
    }
    const t0 = performance.now();
    const d = (await off.startRendering()).getChannelData(0);
    const speed = sec * 1000 / (performance.now() - t0);
    if (!d.every(Number.isFinite) || playing !== d.some(x => Math.abs(x) > 0.001)) throw Error('Signal ungültig');
    return speed;
  };
  try {
    const levels = [];
    for (const n of [2,4,8,16,32]) {
      const speed = await run(n,true);
      levels.push([n,speed]);
      if (speed < 1) break;
    }
    const rest = await run(32,false);
    add(SG, 'ACOUSTIC Rechenzeit offline', levels.some(([n,x])=>n===8 && x>2) ? 'ok' : 'warn',
      levels.map(([n,x])=>n+' Stimmen '+x.toFixed(1)+'×').join(', ')+' Echtzeit. 32 ruhende Stimmen '+rest.toFixed(0)+'×');
  } catch (err) {
    add(SG, 'ACOUSTIC Rechenzeit offline', 'warn', 'nicht gemessen: '+err.message);
  }
}

// Opt in separately. The test owns its demo project, context and wake lock.
export async function acousticSoak({ctx}, add, status, signal) {
  const p = createDemo();
  const sounds = [...ACOUSTIC_DEFAULTS, ...VOCAL_PRESETS.filter((_,i)=>i%5===0)].map(f=>f());
  sounds.forEach((x,i) => { x.p.vol = 125; p.instruments[64+i] = x; });
  migrateProject(p);
  const e = new Engine(p,ctx);
  let lock;
  try {
    await e.loadWorklet();
    if (!e.pm || ctx.state !== 'running') throw Error('AudioWorklet nicht bereit');
    try { lock = await navigator.wakeLock?.request('screen'); } catch { /* user can keep the screen on */ }
    const stats = () => ctx.playbackStats ?? ctx.playoutStats;
    const drops = () => stats()?.underrunEvents ?? stats()?.fallbackFramesEvents;
    const heap = () => performance.memory?.usedJSHeapSize;
    const lost0 = drops(), heap0 = heap();
    const tap = ctx.createAnalyser();
    tap.fftSize = 512;
    e.outGate.connect(tap);
    const data = new Float32Array(tap.fftSize);
    const start = ctx.currentTime, wall = performance.now();
    let next = start+.06, hit = 0, late = 0, onset = null, lastSignal = start, gaps = 0;
    while (!signal.aborted && ctx.currentTime - start < 1800) {
      if (ctx.state !== 'running' || document.hidden) throw Error('Test unterbrochen. Tab offen und Bildschirm an lassen.');
      const now = ctx.currentTime;
      if (next < now) { late++; next = now+.04; }
      while (next < now+.35 && next < start+1800) {
        const i = Math.floor(hit/32)%sounds.length;
        const v = e.voice(i%8,64+i);
        if (ACOUSTIC_MODEL_IDS[sounds[i].p.model] === 'vocal' && hit%4===0) {
          sounds[i].p.vowel = Math.floor(hit/4)%5;
          v.update();
        }
        const note = sounds[i].note + [0,4,7,12,9,7,4,2][hit%8];
        v.noteOn(note,.5+.1*(hit%4),next,{glide:0});
        v.noteOff(next+.21);
        next+=.25; hit++;
      }
      tap.getFloatTimeDomainData(data);
      if (data.some(x=>Math.abs(x)>.0005)) {
        if (onset === null) onset = performance.now() - wall - 60;
        lastSignal = now;
      }
      if (now-lastSignal>2) { gaps++; lastSignal=now; }
      status('ACOUSTIC läuft · '+Math.floor(now-start)+' / 1800 s · '+sounds[Math.floor((hit-1)/32)%sounds.length].name);
      await sleep(onset === null ? 8 : 80);
    }
    const lost = lost0 == null || drops() == null ? null : drops()-lost0;
    const mem = heap0 == null ? 'JS-Speicher unbekannt' : 'Änderung JS-Heap '+((heap()-heap0)/1048576).toFixed(1)+' MiB';
    const result = signal.aborted ? 'warn' : gaps || onset === null ? 'fail' : lost !== 0 || late ? 'warn' : 'ok';
    add('ACOUSTIC','Dauertest '+(signal.aborted?'abgebrochen':'30 min'),result,
      hit+' Noten geplant. Stille über 2 s '+gaps+', verspätet '+late+', Audioaussetzer '+(lost ?? 'nicht gemeldet')+
      '. '+mem+'. Erster Anschlag bis Mix (ca.) '+(onset == null ? 'unbekannt' : Math.round(onset)+' ms'));
  } finally { retire(e); await lock?.release().catch(()=>{}); }
}

/**
 * While one track plays: build 8 new voices at once (other instruments on other tracks) and play a
 * note on each, then let them fall asleep and wake them all with the next note. Counts dropouts.
 */
async function buildChecks(e, p, pl, measure) {
  try {
    for (let t = 0; t < 8; t++) {
      p.song[0][t] = t === 0 ? 0xa0 : null;
      for (const st of p.phrases[0xa0 + t]) st.fx[0] = null;
    }
    pl.start({ mode: 'song', row: 0 });
    await measure(800);
    const base = (await measure(800)).lost;
    // track t with an instrument it has not played yet: a new voice each
    const ids = [3, 4, 5, 6, 7, 8, 2, 3];
    const fresh = [];
    for (let t = 1; t <= 7; t++) fresh.push(e.voice(t, ids[t]));
    fresh.push(e.voice(1, ids[0]));
    const t0 = e.ctx.currentTime + 0.05;
    const note = (v, t) => { v.noteOn(55, 0.5, t, { glide: 0 }); v.noteOff(t + 0.2); };
    const m1 = measure(800);
    fresh.forEach((v) => note(v, t0));
    const build = (await m1).lost;
    // they fall asleep after their release (sampler voices do not sleep, they have no oscillators)
    const sleepers = fresh.filter((v) => 'asleep' in v || v.build);
    const until = performance.now() + 5000;
    while (performance.now() < until && !sleepers.every((v) => v.asleep || !v.modVca)) await new Promise((r) => setTimeout(r, 100));
    const slept = sleepers.filter((v) => v.asleep).length;
    const m2 = measure(800);
    const t1 = e.ctx.currentTime + 0.05;
    fresh.forEach((v) => note(v, t1));
    const wake = (await m2).lost;
    pl.stop();
    return { base, build, slept, wake };
  } catch { return null; }
}
