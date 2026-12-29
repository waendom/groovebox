// Groovebox self test. tests/index.html runs it in a browser; tests/run.py runs it headless.
// The offline parts are deterministic (Math.random is seeded); the scheduler test needs a tap,
// because a browser only starts audio after a user gesture.
// Status per test: ok | fail | warn | known (a known gap, planned in a later phase).

import { MANUAL } from '../js/screens/manual.js';
import { atSourceLevel } from '../js/state/levels.js';
import { Engine, softClip, LIMIT_CEILING, LIMIT_LOOKAHEAD } from '../js/audio/engine.js';
import { renderAudio, renderPlan, songSteps, songBlocks, tracksInSong } from '../js/audio/render.js';
import { encodeWav, decodeWav } from '../js/state/wav.js';
import { neighbour, VIEWS } from '../js/screens/map.js';
import { GLOBAL } from '../js/screens/menu.js';
import { makeProjectFile, readProjectFile, remapSamples, usedUserSamples, freeName } from '../js/state/transfer.js';
import { noiseBuffer } from '../js/audio/drums.js';
import { Player, chainLength } from '../js/sequencer/player.js';
import { createDemo } from '../js/state/demo.js';
import { DEMOS } from '../js/state/demos.js';
import { longTides } from '../js/state/tides.js';
import { tourTrack } from '../js/ui/tour.js';
import { quantize, shiftDegrees, inKey, rng } from '../js/state/scale.js';
import { clockTuring, turingNote, defaultTuring, previewTuring, setKnob, knobClock, flipChance } from '../js/state/turing.js';
import { writeTuring } from '../js/screens/turing.js';
import { euclid, applyTool } from '../js/screens/tools.js';
import { migrateProject, migrateInst, VERSION } from '../js/state/migrate.js';
import { CHANNELS, fxSlot, chOf } from '../js/state/fxdefs.js';
import { MACRY_MODELS, FM_ALGOS, FM_WIRING, FM_RATIOS, SLICE_FREE, DRUM_SAMPLE as SAMPLE_MODEL, DRUM_MODELS, PLAY_MODES, SAMPLER_FILTERS } from '../js/state/schema.js';
import { COMMANDS } from '../js/sequencer/commands.js';
import { FX_DEFS } from '../js/state/fxdefs.js';
import { MOD_TYPE_ORDER, MOD_DESTS } from '../js/state/mods.js';
import { modSlot } from '../js/state/mods.js';
import { FM_PRESETS, VOCAL_PRESETS, ACOUSTIC_PRESETS, ACOUSTIC_DEFAULTS, CLASSIC_PRESETS, CLASSIC_GROUPS, macryPreset, fmPreset, synthPreset, kitPreset } from '../js/state/presets.js';
import { singerPresets } from '../js/state/spoken.js';
import { prepareSinger } from '../js/vox/prepare.js';
import { MACRO_SETS, initMacros, setMacro, macroValue, macroText, macroUsable, macrosOf } from '../js/state/macros.js';
import { feedbackShape } from '../js/audio/fmvoice.js';
import { detectHits } from '../js/audio/onsets.js';
import { SCREENS } from '../js/screens/index.js';
import { keyText } from '../js/ui/panel.js';
import { PARAM_HINTS } from '../js/ui/params.js';

const SR = 44100;
const COLS = 42;
const RANDOM = Math.random;
export const results = [];
export const fingerprints = {};

export function add(group, name, status, detail) { results.push({ group, name, status, detail }); }
const r4 = (x) => +x.toFixed(4);
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -999);

function seed(s) {
  let a = s >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Largest step between neighbouring samples in [a, b) seconds. */
function maxJump(d, a, b) {
  let m = 0;
  for (let i = Math.max(1, Math.floor(a * SR) + 1); i < Math.min(d.length, Math.floor(b * SR)); i++) m = Math.max(m, Math.abs(d[i] - d[i - 1]));
  return m;
}

/** A demo project with the given instrument edits; dry (no FX, compressor, reverb) unless fx. */
function project({ fx = false } = {}) {
  const p = createDemo();
  migrateProject(p);
  if (!fx) {
    p.fx.forEach((ch) => ch.slots.forEach((s) => { s.on = false; }));
    p.master.comp = 0; p.master.verb = 0;
  }
  return p;
}

async function engineFor(p, dur) {
  const off = new OfflineAudioContext(2, Math.round(SR * dur), SR);
  const e = new Engine(p, off);
  await e.loadWorklet?.();
  return { off, e };
}

function testSample(e, kind) {
  const len = SR * 2, ch = new Float32Array(len);
  const f = kind === 'cos' ? Math.cos : Math.sin;
  for (let i = 0; i < len; i++) ch[i] = 0.8 * f((2 * Math.PI * 55 * i) / SR);
  e.samples.entries.set('T1', { id: 'T1', name: 'TEST', src: 'U', root: 60, sr: SR, ch: [ch, ch] });
}

/* ---------- 1. clicks when a sounding note is retriggered ---------- */

async function retrigger({ kind, instId, note, v1, v2, tr, wave }) {
  seed(1);
  const p = project();
  const { off, e } = await engineFor(p, 1);
  if (kind === 'sampler') {
    testSample(e, wave);
    Object.assign(p.instruments[instId], { sample: 'T1' });
    Object.assign(p.instruments[instId].p, { slice: 0, play: 0, a: 0, d: 255, s: 255, fmode: 0 });
  }
  const v = e.voice(0, instId);
  v.noteOn(note, v1, 0.1, { glide: 0 });
  if (tr) v.noteOn(note, v2, tr, { glide: 0 });
  const d = (await off.startRendering()).getChannelData(0);
  return d;
}

async function clickTests() {
  const G = 'Knackser';
  // the compressor delays the signal by about 6 ms, so the window after the retrigger is 15 ms
  const cases = [
    { name: 'Sampler, Neuanschlag (Sinus ab Nulldurchgang)', kind: 'sampler', instId: 6, note: 60, v1: 0.9, v2: 0.9, wave: 'sin' },
    { name: 'Sampler, Neuanschlag (Sample startet bei Spitzenwert)', kind: 'sampler', instId: 6, note: 60, v1: 0.9, v2: 0.9, wave: 'cos' },
    { name: 'Sampler, Neuanschlag mit Velocity 0.9 → 0.3', kind: 'sampler', instId: 6, note: 60, v1: 0.9, v2: 0.3, wave: 'sin' },
  ];
  const p = createDemo();
  for (const [id, inst] of Object.entries(p.instruments)) {
    if (inst.type === 'synth') cases.push({ name: `Synth ${id.padStart(2, '0')} ${inst.name}, Velocity 0.9 → 0.25`, kind: 'synth', instId: Number(id), note: 48, v1: 0.9, v2: 0.25 });
  }
  for (const c of cases) {
    let worst = 0, hold = 0;
    for (let k = 0; k < 8; k++) {
      const tr = 0.6 + k * 0.0023;
      const d = await retrigger({ ...c, tr });
      worst = Math.max(worst, maxJump(d, tr - 0.001, tr + 0.015));
      hold = Math.max(hold, maxJump(d, 0.35, tr - 0.01));
    }
    const ratio = hold > 0 ? worst / hold : Infinity;
    add(G, c.name, ratio <= 2 ? 'ok' : 'fail', `Sprung ${r4(worst)} beim Neuanschlag, ${r4(hold)} beim Halten, Faktor ${ratio.toFixed(1)} (Grenze 2)`);
  }
  // a sample that starts at its peak must not click from silence either
  {
    const d = await retrigger({ kind: 'sampler', instId: 6, note: 60, v1: 0.9, wave: 'cos', tr: null });
    const start = maxJump(d, 0.099, 0.115), hold = maxJump(d, 0.35, 0.6);
    const ratio = start / hold;
    add(G, 'Sampler, erster Anschlag aus der Stille (Spitzenwert)', ratio <= 2 ? 'ok' : 'fail', `Sprung ${r4(start)} am Start, ${r4(hold)} beim Halten, Faktor ${ratio.toFixed(1)} (Grenze 2)`);
  }
}

/* ---------- 2. every demo instrument through its effects: finite, audible, level, fingerprint ---------- */

// every render goes through the master limiter, which delays the output by its lookahead:
// fingerprints and sample comparisons line the signal up again
const LAT = Math.round(LIMIT_LOOKAHEAD * SR);
function fingerprint(buf) {
  const win = Math.round(SR * 0.025);
  return [0, 1].map((c) => {
    const d = buf.getChannelData(c).subarray(LAT), out = [];
    for (let i = 0; i + win <= d.length; i += win) {
      let s = 0;
      for (let j = i; j < i + win; j++) s += d[j] * d[j];
      out.push(Math.max(-90, +db(Math.sqrt(s / win)).toFixed(2)));
    }
    return out;
  });
}

function inspect(buf) {
  let peak = 0, bad = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const x = d[i];
      if (!Number.isFinite(x)) bad++;
      else if (Math.abs(x) > peak) peak = Math.abs(x);
    }
  }
  return { peak, bad };
}

function levelStatus({ peak, bad }) {
  if (bad) return ['fail', `${bad} Werte NaN oder unendlich`];
  if (peak < 0.001) return ['fail', `stumm (Spitze ${db(peak).toFixed(1)} dBFS)`];
  if (peak > LIMIT_CEILING + 1e-4) return ['fail', `Spitze ${db(peak).toFixed(1)} dBFS, über der Limiter-Decke von -1 dBFS`];
  return ['ok', `Spitze ${db(peak).toFixed(1)} dBFS`];
}

// Keep the stored sound fingerprints comparable at their original input
// levels. A second render checks the actual calibrated mix and limiter.
async function instrumentPass(id, inst, source) {
  seed(2);
  const p = project({ fx: true });
  if (source) atSourceLevel(p.instruments[id]);
  const { off, e } = await engineFor(p, 1.5);
  const iid = Number(id);
  if (inst.type === 'kit') {
    for (let i = 0; i < 8; i++) e.drum(0, iid, i, 0.1 + i * 0.1, 0.9);
  } else {
    if (inst.type === 'sampler') await e.samples.ensure?.(inst.sample);
    const v = e.voice(0, iid);
    const ns = inst.type === 'sampler' ? [60, 61, 62, 63] : [48, 52, 55, 48];
    ns.forEach((n, i) => v.noteOn(n, i % 2 ? 0.6 : 0.9, 0.1 + i * 0.2, { glide: 0 }));
    v.noteOff(0.9);
  }
  return off.startRendering();
}

async function instrumentRender(baseline) {
  const G = 'Offline-Render';
  const p0 = createDemo();
  for (const [id, inst] of Object.entries(p0.instruments)) {
    const key = `inst-${id}`;
    const original = await instrumentPass(id, inst, true);
    fingerprints[key] = fingerprint(original);
    const [status, detail] = levelStatus(inspect(original));
    add(G, `Instrument ${id.padStart(2, '0')} ${inst.name} (${inst.type})`, status, detail);
    compare(key, `Vergleich Instrument ${id.padStart(2, '0')}`, baseline);
    const mix = await instrumentPass(id, inst, false);
    const [mixStatus, mixDetail] = levelStatus(inspect(mix));
    add(G, `Mixpegel ${id.padStart(2, '0')} ${inst.name}`, mixStatus, mixDetail);
  }
}

/** Fingerprint against the stored baseline: largest level difference where the sound is above -70 dB. */
function compare(key, name, baseline) {
  const G = 'Vergleich mit Referenz';
  const ref = baseline?.[key];
  if (!ref) { add(G, name, 'warn', 'kein Referenzstand gespeichert'); return; }
  const cur = fingerprints[key];
  let worst = 0, at = 0;
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < Math.min(ref[c].length, cur[c].length); i++) {
      if (ref[c][i] < -70 && cur[c][i] < -70) continue;
      const dd = Math.abs(ref[c][i] - cur[c][i]);
      if (dd > worst) { worst = dd; at = i * 0.025; }
    }
  }
  add(G, name, worst <= 1 ? 'ok' : 'fail', `größte Abweichung ${worst.toFixed(2)} dB bei ${at.toFixed(3)} s (Grenze 1 dB)`);
}

/* ---------- 3. the demo song through the real sequencer, rendered offline ---------- */

async function renderSong(p, dur) {
  const { off, e } = await engineFor(p, dur);
  const pl = new Player(p, e);
  let now = 0;
  Object.defineProperty(e, 'now', { get: () => now, configurable: true });
  const started = pl.start({ mode: 'song', row: 0 });
  pl.stopClock();
  let steps = 0;
  const orig = pl.playStep.bind(pl);
  pl.playStep = (...a) => { steps++; return orig(...a); };
  for (; now < dur - 0.2; now += 0.05) pl.schedule();
  pl.playing = false;
  pl.worker?.terminate();
  const buf = await off.startRendering();
  return { buf, steps, started, skipped: pl.skipped ?? 0, sd: e.stepDur() };
}

async function songTest() {
  const G = 'Offline-Render';
  seed(3);
  const dur = 8;
  const { buf, steps, started, skipped, sd } = await renderSong(project({ fx: true }), dur);
  const expect = Math.floor((dur - 0.2 + 0.12 - 0.08) / sd);
  const [status, detail] = levelStatus(inspect(buf));
  const stepOk = started && skipped === 0 && Math.abs(steps - expect) <= 2;
  add(G, 'Demo-Song 8 s über den echten Sequencer', stepOk ? status : 'fail', `${steps} Steps geplant (erwartet ≈${expect}), ${skipped} übersprungen; ${detail}`);
}

/* ---------- 4. old saves are brought up to date and still play ---------- */

function downgrade(p, v) {
  const x = JSON.parse(JSON.stringify(p));
  x.v = v;
  delete x.motion;
  for (const inst of Object.values(x.instruments)) {
    if (v <= 3) delete inst.mods;
    if (inst.type === 'synth') for (const m of inst.modules ?? []) if (m.type === 'output' && v <= 2) { m.p.bus = 0; delete m.p.route; }
    if (inst.type === 'kit') for (const pad of inst.pads ?? []) {
      if (v <= 2) { pad.bus = 1; delete pad.route; delete pad.choke; }
      if (v <= 3) { delete pad.p.wave; delete pad.p.accent; }
    }
  }
  if (v <= 2) { x.bus = { verb: 64, delay: 32 }; delete x.fx; delete x.rec; delete x.input; }
  return x;
}

function invariants(p) {
  const errs = [];
  if (p.v !== VERSION) errs.push(`v=${p.v}`);
  if ('bus' in p) errs.push('bus noch da');
  if (!Array.isArray(p.fx) || p.fx.length !== CHANNELS) errs.push(`fx-Kanäle ${p.fx?.length}`);
  if (p.fx?.some((ch) => ch.slots.some((s) => !s.params))) errs.push('FX-Slot ohne Parameter');
  if (!p.rec || !p.input || !p.motion) errs.push('rec/input/motion fehlt');
  for (const [id, inst] of Object.entries(p.instruments)) {
    if (inst.mods?.length !== 4 || inst.mods.some((m) => !m.p)) errs.push(`Inst ${id}: MODS`);
    if (inst.type === 'kit') for (const pad of inst.pads) if (pad.route === undefined || pad.choke === undefined || pad.p.wave === undefined || 'bus' in pad) errs.push(`Inst ${id}: Pad`);
    if (inst.type === 'synth') for (const m of inst.modules) if (m.type === 'output' && (m.p.route === undefined || 'bus' in m.p)) errs.push(`Inst ${id}: Output`);
  }
  return errs;
}

async function migrationTests() {
  const G = 'Migration';
  const demo = createDemo();
  migrateProject(demo);
  const fixtures = [
    ['nachgebauter Stand v2 (Busse statt FX-Slots, ohne MODS)', downgrade(demo, 2)],
    ['nachgebauter Stand v3 (ohne MODS, Pads ohne Wave)', downgrade(demo, 3)],
    ['nachgebauter Stand v4 (ohne Motion-Lanes)', downgrade(demo, 4)],
    ['kaputte FX-Liste (5 Kanäle, unbekannter Typ)', (() => { const x = JSON.parse(JSON.stringify(demo)); x.fx = x.fx.slice(0, 5); x.fx[0].slots[0].type = 'nope'; return x; })()],
  ];
  for (const [name, data] of fixtures) {
    // same path as the app start: the autosave wrapper, then migrateProject
    const saved = JSON.parse(JSON.stringify({ saved: Date.now(), data }));
    try {
      if (!saved?.data?.song) throw new Error('Autosave wird nicht erkannt');
      const p = migrateProject(saved.data);
      const errs = invariants(p);
      seed(4);
      const { buf, steps } = await renderSong(p, 2);
      const { bad, peak } = inspect(buf);
      if (bad) errs.push(`${bad} NaN-Werte`);
      if (peak < 0.001) errs.push('stumm');
      if (steps < 10) errs.push(`nur ${steps} Steps`);
      add(G, name, errs.length ? 'fail' : 'ok', errs.length ? errs.join(', ') : `migriert auf v${VERSION}, spielt (${steps} Steps, Spitze ${db(peak).toFixed(1)} dBFS)`);
    } catch (err) {
      add(G, name, 'fail', `Fehler: ${err.message}`);
    }
  }
  const a = JSON.parse(JSON.stringify(demo));
  const b = migrateProject(JSON.parse(JSON.stringify(demo)));
  add(G, 'aktueller Stand bleibt beim Migrieren unverändert', JSON.stringify(a) === JSON.stringify(b) ? 'ok' : 'fail', 'zweimal migriert = einmal migriert');
}

/* ---------- 5. text that must fit the 42-column screen ---------- */

// lists that drop their last, least important item on purpose (checked 12/2026)
const KNOWN_DROPS = new Set([
  'fx.js|EDIT+↑↓ LIST', 'fx.js|EDIT+OPT ERASE ~', 'instrument.js|EDIT+PLAY PLAY', 'instrument.js|OPT+←→ MODULE',
  'instrument.js|EDIT PLAY', 'mods.js|EDIT+OPT OFF',
  // more than fits, on purpose: shown while EDIT is held (modhints.js)
  'tracker.js|EDIT+↑↓ ±16', 'tracker.js|EDIT+←→ ±1',
]);

async function hintTests() {
  const G = 'Bildschirmtexte';
  const base = new URL('../js/screens/', import.meta.url);
  const index = await (await fetch(new URL('index.js', base))).text();
  const files = [...new Set([...index.matchAll(/from '\.\/(\w+)\.js'/g)].map((m) => `${m[1]}.js`))];
  const param = PARAM_HINTS.map(([k, l]) => `['${k}', '${l}']`).join(', ');
  const drops = [];
  let lists = 0;
  for (const f of files) {
    const src = (await (await fetch(new URL(f, base))).text()).replaceAll('...PARAM_HINTS', param);
    for (const line of src.split('\n')) {
      if (!line.includes('hints(g')) continue;
      for (const lm of line.matchAll(/\[(\[\s*'[^']*'\s*,\s*[^\]]*\](?:\s*,\s*\[\s*'[^']*'\s*,\s*[^\]]*\])*)\]/g)) {
        lists++;
        // a label that is not a plain string (a ternary) counts as six characters
        const pairs = [...lm[1].matchAll(/\[\s*'([^']*)'\s*,\s*('([^']*)'|[^\]]*)\]/g)].map((m) => [m[1], m[3] ?? '??????']);
        let x = 0;
        for (const [k0, l] of pairs) {
          const k = keyText(k0);
          if (x + [...k].length + [...l].length + 1 > COLS) { drops.push(`${f}|${k} ${l}`); continue; }
          x += [...k].length + 1 + [...l].length + 2;
        }
      }
    }
  }
  const fresh = drops.filter((d) => !KNOWN_DROPS.has(d));
  add(G, `Hinweiszeilen (${lists} Listen)`, fresh.length ? 'fail' : 'ok', fresh.length ? `neu abgeschnitten: ${fresh.join('; ')}` : `${drops.length} bewusst weggelassene Einträge, keine neuen`);

  let cut = 0;
  const cutList = [];
  for (const [id, s] of Object.entries(SCREENS)) {
    for (const [k0, v] of s.help?.keys ?? []) {
      const k = keyText(k0);
      if (Math.max(15, [...k].length + 1) + [...v].length > COLS) { cut++; cutList.push(`${id}: ${k} ${v}`); }
    }
  }
  for (const [k0, v] of GLOBAL) {
    const k = keyText(k0);
    if (Math.max(15, [...k].length + 1) + [...v].length > COLS) { cut++; cutList.push(`ALL KEYS: ${k} ${v}`); }
  }
  add(G, 'Menü-Hilfezeilen', cut ? 'fail' : 'ok', cut ? cutList.join('; ') : 'alle Zeilen passen in 42 Spalten');
}

/* ---------- 6. safety clipper, render load, view map ---------- */

async function clipperTest() {
  const G = 'Master';
  const curve = [0, 0.5, 0.9, -0.7].every((x) => softClip(x) === x) && [1.2, 3, -5, 100].every((x) => Math.abs(softClip(x)) <= 1);
  // a sine of 0.5 must pass unchanged, one of 2.5 must stay at or below 1.0
  const run = async (amp) => {
    const { off, e } = await engineFor(project(), 0.3);
    const o = off.createOscillator(), g = off.createGain();
    o.frequency.value = 220; g.gain.value = amp;
    o.connect(g).connect(e.masterG);
    o.start(0);
    const mg = e.masterG.gain.value; // the master volume scales what enters masterG
    const d = (await off.startRendering()).getChannelData(0).subarray(LAT);
    let peak = 0, diff = 0;
    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i]));
      diff = Math.max(diff, Math.abs(d[i] - mg * amp * Math.sin((2 * Math.PI * 220 * i) / SR)));
    }
    return { peak, diff, limiter: !!e.limiter };
  };
  const lo = await run(0.5), hi = await run(2.5);
  const ok = curve && lo.limiter && lo.diff < 1e-4 && hi.peak <= LIMIT_CEILING + 1e-4;
  add(G, 'Limiter und Sicherheits-Clipper', ok ? 'ok' : 'fail', `Limiter ${lo.limiter ? 'aktiv' : 'fehlt'}; leises Signal unverändert (Abweichung ${lo.diff.toExponential(1)}), 2,5-faches Signal begrenzt auf ${hi.peak.toFixed(3)} (Decke ${LIMIT_CEILING.toFixed(3)} = -1 dBFS)`);
}

async function loadTest() {
  const G = 'Rechenlast dieses Geräts';
  seed(5);
  const p = project({ fx: true });
  const dur = 11.03;
  const t = performance.now();
  await renderSong(p, dur);
  const ratio = (performance.now() - t) / 1000 / dur;
  const pct = Math.round(ratio * 100);
  // a render that needs most of real time leaves no room for the screen: dropouts are likely
  if (ratio < 0.5) add(G, 'Demo-Song offline gerendert', 'ok', `${pct} % der Echtzeit`);
  else add(G, 'Demo-Song offline gerendert', 'warn', `${pct} % der Echtzeit: auf diesem Gerät sind Aussetzer möglich`);
}

function mapTest() {
  const G = 'Navigation';
  // away from CHAIN the map has no G; on CHAIN (and on GROOVE) G stands above C
  const without = (...ids) => Object.fromEntries(Object.entries(VIEWS).filter(([k]) => !ids.includes(k)));
  const noG = without('groove', 'step', 'curves', 'rhythm', 'jam');
  const paths = [['song', 'left', null], ['song', 'up', 'project'], ['song', 'down', 'mixer'], ['mixer', 'down', 'fx'],
    ['song', 'right', 'chain'], ['phrase', 'right', 'inst'], ['inst', 'up', 'mods'], ['inst', 'down', 'pads'], ['pads', 'down', 'voice'],
    ['voice', 'up', 'pads'], ['pads', 'up', 'inst'], ['module', 'down', 'pads'],
    // left and right always go on to the nearest view that way
    ['mixer', 'right', 'chain'], ['fx', 'right', 'chain'], ['project', 'right', 'chain'], ['pads', 'left', 'turing'],
    ['voice', 'left', 'band'], ['mods', 'left', 'phrase'], ['inst', 'right', 'macros'], ['macros', 'left', 'inst'], ['mods', 'right', 'macros'], ['table', 'right', 'macros'], ['macros', 'right', null], ['mixer', 'left', null],
    ['phrase', 'down', 'turing'], ['turing', 'up', 'phrase'], ['turing', 'right', 'pads'],
    // BAND stands below TURING; PLAYER and TAKE are inside BAND
    ['turing', 'down', 'band'], ['band', 'up', 'turing'], ['band', 'down', null], ['band', 'right', 'voice'], ['plr', 'up', 'turing'], ['btake', 'up', 'turing']].map((x) => [...x, noG]);
  // RHYTHM stands left of TURING while you are on one of them (LANES are inside RHYTHM), JAM left of BAND
  const beside = [['turing', 'left', 'rhythm', 'jam'], ['rhythm', 'right', 'turing', 'jam'], ['rhythm', 'left', 'song', 'jam'], ['rhythm', 'down', null, 'jam'], ['lanes', 'right', 'turing', 'jam'],
    ['band', 'left', 'jam', 'rhythm'], ['jam', 'right', 'band', 'rhythm'], ['jam', 'up', null, 'rhythm'], ['jam', 'down', null, 'rhythm']].map(([a, d, b, off]) => [a, d, b, without('groove', 'step', 'curves', 'mixer', 'fx', off)]);
  const onChain = [['chain', 'up', 'groove'], ['chain', 'down', null], ['groove', 'down', 'chain'], ['groove', 'left', 'project'],
    ['groove', 'right', 'phrase'], ['groove', 'up', null]].map((x) => [...x, without('step', 'curves', 'rhythm', 'jam', 'mixer', 'fx')]);
  // N stands above PHRASE while its cursor is on a note, U (CURVES) above it
  const onNote = [['phrase', 'up', 'step'], ['step', 'down', 'phrase'], ['step', 'up', 'curves'], ['curves', 'down', 'step'], ['curves', 'up', null], ['curves', 'right', 'mods'], ['curves', 'left', 'chain'], ['step', 'right', 'mods'], ['step', 'left', 'chain'], ['phrase', 'right', 'inst'], ['phrase', 'left', 'chain'],
    ['inst', 'left', 'phrase']].map((x) => [...x, without('groove', 'rhythm', 'jam')]);
  const all = [...paths, ...beside, ...onChain, ...onNote];
  const bad = all.filter(([a, d, b, v]) => neighbour(a, d, v) !== b).map(([a, d, b, v]) => `${a}+${d} → ${neighbour(a, d, v)} statt ${b}`);
  add(G, `SELECT-Wege (${all.length})`, bad.length ? 'fail' : 'ok', bad.length ? bad.join('; ') : 'alle Wege wie im Plan');
}

/* ---------- performance: tracks leave the song lockstep at bar lines ---------- */

/** An engine without sound: it only logs what the player asks for. */
function stubEngine(p, log) {
  let now = 0;
  const voices = new Map();
  const voice = (tr, k = 0, instId = null) => ({ instId, noteOn: (n, v, t, o) => log.push({ on: tr, n, v, t, o, k, now }), noteOff: (t) => log.push({ off: tr, t, k }), setCutoff() {}, pan() {}, vibrato() {},
    setDamping: (damping, t) => log.push({ damping, t, k }), setBreath: (breath, t) => log.push({ breath, t, k }),
    slide: (semis, t) => log.push({ slide: tr, semis, t }), setBend: (c, t) => log.push({ bend: tr, c, t, k }), velP: { rampTo: (v, t) => log.push({ vol: tr, v, t, k }) } });
  return {
    get now() { return now; }, set now(v) { now = v; },
    stepDur: () => 60 / p.bpm / 4, grid: null, unlock() {}, resyncFx() {}, click() {}, drum: (tr, id, pad, t) => log.push({ drum: tr, pad, t }), hit() {},
    voice: (tr, id, n = 0) => { const k = `${tr}:${id}:${n}`; if (!voices.has(k)) voices.set(k, voice(tr, n, id)); return voices.get(k); },
    motionValue() {}, fxCommand() {}, allNotesOff() {},
  };
}

function perfRun(launch, script) {
  const p = createDemo();
  migrateProject(p);
  p.rec.launch = launch;
  const log = [], steps = [];
  const e = stubEngine(p, log);
  const pl = new Player(p, e);
  pl.start({ mode: 'song', row: 2 });
  pl.stopClock();
  const orig = pl.playStep.bind(pl);
  pl.playStep = (t, sd) => { const r = orig(t, sd); const ev = pl.events[pl.events.length - 1]; steps.push({ t: ev.time, step: ev.step, row: ev.row, crow: ev.crow, ch: [...ev.chains], cr: [...ev.crows] }); return r; };
  const bar = 16 * e.stepDur();
  const runTo = (b) => { while (e.now < b * bar) { pl.schedule(); e.now += 0.05; } };
  script(pl, runTo, () => steps[steps.length - 1].t);
  pl.worker?.terminate();
  return { p, steps, log, bar };
}

function perfTest() {
  const G = 'Performance';
  // LAUNCH = NEXT BAR: track 4 takes chain 05 mid bar 2, track 5 stops in bar 4, all rejoin row 02 in bar 6
  let cueAt = 0, stopAt = 0, songAt = 0;
  const { p, steps, log, bar } = perfRun(0, (pl, runTo, last) => {
    runTo(1.5); cueAt = last(); pl.cueChain(3, 5, 0);
    runTo(3.5); stopAt = last(); pl.cueStop(4);
    runTo(5.5); songAt = last(); pl.cueSong(2);
    runTo(8);
  });
  const errs = [];
  for (let i = 1; i < steps.length; i++) if (steps[i].step !== (steps[i - 1].step + 1) % 16) { errs.push(`Step-Lücke bei ${i}`); break; }
  const firstBarAfter = (t) => steps.find((x) => x.step === 0 && x.t > t);
  const b1 = firstBarAfter(cueAt), first5 = steps.find((x) => x.ch[3] === 5);
  if (!first5 || first5 !== b1) errs.push('Chain 05 beginnt nicht mit dem nächsten Takt');
  const during = steps.filter((x) => x.t >= b1.t && x.t < firstBarAfter(songAt).t);
  if (during.some((x) => x.ch[3] !== 5)) errs.push('Spur 4 verlässt Chain 05 zu früh');
  const crows = during.filter((x) => x.step === 0).map((x) => x.cr[3]);
  if (crows.some((c, i) => c !== i % 2)) errs.push(`Chain 05 läuft nicht in Schleife (${crows.join('')})`);
  const b2 = firstBarAfter(stopAt);
  if (steps.some((x) => x.t < b2.t && x.t > cueAt && x.ch[4] === undefined)) errs.push('Spur 5 stoppt zu früh');
  if (steps.some((x) => x.t >= b2.t && x.t < firstBarAfter(songAt).t && x.ch[4] !== undefined)) errs.push('Spur 5 spielt nach dem Stopp weiter');
  if (!log.some((l) => l.off === 4 && Math.abs(l.t - b2.t) < 1e-9)) errs.push('kein Note-Off für Spur 5 am Takt');
  const b3 = firstBarAfter(songAt);
  if (b3.row !== 2 || b3.crow !== 0 || b3.ch[3] !== p.song[2][3] || b3.ch[4] !== p.song[2][4]) errs.push('Rückkehr in den Song nicht auf Zeile 02 am Takt');
  add(G, 'Chain starten, Spur stoppen, zurück in den Song (nächster Takt)', errs.length ? 'fail' : 'ok',
    errs.length ? errs.join('; ') : `${steps.length} Steps ohne Lücke; Chain 05 ab Takt ${Math.round(b1.t / bar)}, Stopp ab Takt ${Math.round(b2.t / bar)}, Song ab Takt ${Math.round(b3.t / bar)}`);

  // LAUNCH = CHAIN END: the cue waits until the running chain (2 phrases) starts over
  const r2 = perfRun(1, (pl, runTo) => { runTo(0.5); pl.cueChain(3, 5, 0); runTo(4); });
  const firstOwn = r2.steps.find((x) => x.ch[3] === 5);
  const ok2 = firstOwn && firstOwn.step === 0 && Math.round(firstOwn.t / r2.bar) === 2;
  add(G, 'LAUNCH = CHAIN END wartet auf das Ende der laufenden Chain', ok2 ? 'ok' : 'fail', firstOwn ? `Chain 05 ab Takt ${Math.round(firstOwn.t / r2.bar)} (erwartet 2)` : 'Chain 05 startet nie');

  // SEL+START on every track: each plays its chain to the end, then playback ends with the last one
  let outAt = null, outCue = 0;
  const r3 = perfRun(0, (pl, runTo, last) => { runTo(0.5); outCue = last(); for (let t = 0; t < 8; t++) pl.cueOut(t); runTo(14); outAt = pl.outAt; });
  const errs3 = [];
  let lastEnd = 0;
  const ends = [];
  for (let t = 0; t < 8; t++) {
    const i = r3.steps.findIndex((x, k) => x.t > outCue && x.ch[t] === undefined && k > 0 && r3.steps[k - 1].ch[t] !== undefined);
    if (i < 0) { if (r3.steps[r3.steps.length - 1].ch[t] !== undefined) errs3.push(`T${t + 1} geht nie raus`); continue; }
    const prev = r3.steps[i - 1];
    const len = chainLength(r3.p.chains[prev.ch[t]]);
    if (r3.steps[i].step !== 0 || prev.cr[t] % len !== len - 1) errs3.push(`T${t + 1} bricht mitten in der Chain ab`);
    lastEnd = Math.max(lastEnd, r3.steps[i].t);
    ends.push(`T${t + 1}:${Math.round(r3.steps[i].t / r3.bar)}`);
  }
  if (outAt === null || Math.abs(outAt - lastEnd) > 1e-9) errs3.push(`Ende ${outAt === null ? 'nie gesetzt' : outAt.toFixed(3)} statt ${lastEnd.toFixed(3)} s`);
  if (r3.steps.some((x) => outAt !== null && x.t >= outAt && x.ch.some((c) => c !== undefined))) errs3.push('nach dem Ende spielt noch etwas');
  add(G, 'SEL+START: Spuren spielen ihre Chain zu Ende, dann endet die Wiedergabe', errs3.length ? 'fail' : 'ok',
    errs3.length ? errs3.join('; ') : `Ausstieg am Chain-Ende (Takt ${ends.join(' ')}), Wiedergabe endet bei Takt ${Math.round(outAt / r3.bar)}`);
}

/* ---------- production tools: key, chance, nth pass, random, arpeggio, phrase tools ---------- */

/** One phrase on track 1 (synth 02), looped for `bars` bars; returns the note-ons and the step length. */
function runPhrase(steps, bars, key = { root: 0, scale: 0 }, seed = 1, mod = null) {
  const p = createDemo();
  migrateProject(p);
  p.key = key; p.seed = seed; p.swing = 50; // straight steps: the tick grid is checked exactly
  p.song = p.song.map((r) => r.map(() => null));
  p.chains[0xf0] = Array.from({ length: 16 }, () => ({ p: null, t: 0 }));
  p.chains[0xf0][0] = { p: 0xf0, t: 0 };
  p.phrases[0xf0] = Array.from({ length: 16 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] }));
  steps.forEach(([i, st]) => { p.phrases[0xf0][i] = { n: null, v: null, i: 2, fx: [null, null, null], ...st }; });
  p.song[0][0] = 0xf0;
  mod?.(p);
  const log = [];
  const e = stubEngine(p, log);
  const pl = new Player(p, e);
  pl.start({ mode: 'song', row: 0 });
  pl.stopClock();
  const bar = 16 * e.stepDur();
  while (e.now < bars * bar) { pl.schedule(); e.now += 0.05; }
  pl.worker?.terminate();
  return { ons: log.filter((l) => l.on === 0 && l.t < bars * bar - 1e-9), all: log, pl, sd: e.stepDur(), bar };
}

function toolsTest() {
  const G = 'Produktionswerkzeuge';
  // key: A minor
  const am = { root: 9, scale: 2 };
  const q = [60, 61, 63, 66, 68, 70].map((n) => quantize(n, am)).join(' ');
  const sh = [1, 2, -1, -7].map((d) => shiftDegrees(57, d, am)).join(' ');
  add(G, 'Quantizer A-Moll', q === '60 60 62 65 67 69' && sh === '59 60 55 45' ? 'ok' : 'fail', `snap ${q}; A3 ±Stufen ${sh}`);

  // C: chance; same seed gives the same result
  const all16 = (fx) => Array.from({ length: 16 }, (_, i) => [i, { n: 60, fx: [fx, null, null] }]);
  const c80 = runPhrase(all16({ c: 'CHA', a: 0x80 }), 8).ons.length;
  const c80b = runPhrase(all16({ c: 'CHA', a: 0x80 }), 8).ons.length;
  const c00 = runPhrase(all16({ c: 'CHA', a: 0x00 }), 2).ons.length;
  const cff = runPhrase(all16({ c: 'CHA', a: 0xff }), 2).ons.length;
  const okC = c80 > 128 * 0.35 && c80 < 128 * 0.65 && c80 === c80b && c00 === 0 && cff === 32;
  add(G, 'CHA (Chance)', okC ? 'ok' : 'fail', `C80: ${c80} von 128 (wiederholt ${c80b}), C00: ${c00}, CFF: ${cff} von 32`);

  // N: plays on pass k of every n
  const n21 = runPhrase([[0, { n: 60, fx: [{ c: 'NTH', a: 0x21 }, null, null] }]], 6);
  const n32 = runPhrase([[0, { n: 60, fx: [{ c: 'NTH', a: 0x32 }, null, null] }]], 6);
  const bars = (r) => r.ons.map((o) => Math.round(o.t / r.bar) + 1).join(',');
  add(G, 'NTH (jede n-te Wiederholung)', bars(n21) === '1,3,5' && bars(n32) === '2,5' ? 'ok' : 'fail', `N21 in Takt ${bars(n21)}, N32 in Takt ${bars(n32)}`);

  // Z: random notes stay in the key and within the range; random velocities within ±8×low digit
  const z = runPhrase(all16({ c: 'RND', a: 0x32 }), 4, am);
  const offKey = z.ons.filter((o) => !inKey(o.n, am)).length;
  const range = z.ons.every((o) => o.n >= shiftDegrees(60, -3, am) && o.n <= shiftDegrees(60, 3, am));
  const vels = z.ons.map((o) => o.v);
  const velOk = vels.every((v) => Math.abs(v - 1) <= 16 / 127 + 1e-9) && new Set(vels).size > 3;
  const kinds = new Set(z.ons.map((o) => o.n)).size;
  add(G, 'RND (Zufall in der Tonart)', !offKey && range && velOk && kinds >= 4 ? 'ok' : 'fail', `${z.ons.length} Noten, ${kinds} verschiedene, ${offKey} außerhalb der Tonart`);

  // A: arpeggio on the tick grid; 13 = major every 3 ticks (half a step), 93 = the same up and down
  const a13 = runPhrase([[0, { n: 60, fx: [{ c: 'ARP', a: 0x13 }, null, null] }]], 1).ons.slice(0, 6);
  const a93 = runPhrase([[0, { n: 60, fx: [{ c: 'ARP', a: 0x93 }, null, null] }]], 1).ons.slice(0, 6);
  const sd = runPhrase([], 0).sd;
  const gaps = a13.slice(1).map((o, i) => o.t - a13[i].t);
  const okA = a13.map((o) => o.n).join(' ') === '60 64 67 60 64 67' && gaps.every((g) => Math.abs(g - sd / 2) < 1e-9)
    && a93.map((o) => o.n).join(' ') === '60 64 67 64 60 64';
  add(G, 'ARP (Arpeggio im Tick-Raster)', okA ? 'ok' : 'fail', `A13 ${a13.map((o) => o.n).join(' ')} alle ${(gaps[0] / sd * 6).toFixed(0)}/6 Step; A93 ${a93.map((o) => o.n).join(' ')}`);

  // phrase tools
  const e5 = euclid(5).map((h) => (h ? 'x' : '.')).join('');
  const fake = { project: { phrases: { 1: Array.from({ length: 16 }, (_, i) => ({ n: i === 0 ? 61 : i === 3 ? 66 : null, v: null, i: null, fx: [null, null, null] })) }, key: am, seed: 1 },
    ui: { phraseId: 1, last: { note: 57, inst: 2 }, tools: { hits: 4, rot: 0, amount: 4 } } };
  const ph = fake.project.phrases[1];
  applyTool(fake, 'FIT TO KEY');
  const fit = `${ph[0].n} ${ph[3].n}`;
  applyTool(fake, 'REVERSE');
  const rev = ph[15].n === 60 && ph[12].n === 65;
  applyTool(fake, 'EUCLID');
  const eu = ph.map((st) => (st.n !== null ? 'x' : '.')).join('');
  add(G, 'Phrasen-Werkzeuge', e5 === 'x..x..x..x..x...' && fit === '60 65' && rev && eu === 'x...x...x...x...' ? 'ok' : 'fail',
    `Euklid 5: ${e5}; Tonart: ${fit}; umgekehrt ${rev}; Euklid 4 in der Phrase: ${eu}`);
}

function turingTest() {
  const G = 'Turing Machine';
  const seq = (tm, steps, key = { root: 0, scale: 0 }) => { const r = rng(7); const out = []; for (let i = 0; i < steps; i++) { clockTuring(tm, r); out.push(turingNote(tm, key)); } return out; };
  const period = (a) => { for (let p = 1; p <= a.length / 2; p++) if (a.every((x, i) => i < p || x === a[i - p])) return p; return 0; };
  // the big knob: 5 o'clock locks, noon is random, 7 o'clock locks double
  const kn = defaultTuring(0); setKnob(kn, 100); const k5 = kn.rnd === 0 && !kn.dbl; setKnob(kn, 0); const k12 = kn.rnd === 100; setKnob(kn, -100); const k7 = kn.rnd === 0 && kn.dbl === 1;
  add(G, 'Großer Regler: 5 Uhr fest, 12 Uhr Zufall, 7 Uhr doppelt', k5 && k12 && k7 && knobClock(100) === '5:00' && knobClock(-100) === '7:00' && knobClock(0) === '12:00' ? 'ok' : 'fail', `${knobClock(-100)} / ${knobClock(0)} / ${knobClock(100)}`);
  const lock = seq({ ...defaultTuring(3), rnd: 0, len: 6 }, 48);
  const dbl = seq({ ...defaultTuring(3), rnd: 0, len: 6, dbl: 1 }, 48);
  const noise = seq({ ...defaultTuring(3), rnd: 100, len: 6 }, 48);
  const am = { root: 9, scale: 2 };
  const inK = seq({ ...defaultTuring(5), rnd: 50, len: 16, key: am }, 64).every((n) => inKey(n, am));
  // RANGE counts notes of the key from LOW: 2 gives two notes, 5 five
  const two = new Set(seq({ ...defaultTuring(4), rnd: 100, len: 16, key: am, low: 57, notes: 2 }, 200)), five = new Set(seq({ ...defaultTuring(4), rnd: 100, len: 16, key: am, low: 57, notes: 5 }, 200));
  add(G, 'RANGE in Noten ab 2', [...two].sort().join(' ') === '57 59' && five.size === 5 ? 'ok' : 'fail', `2 → ${[...two].sort().join(' ')}, 5 → ${[...five].sort().join(' ')}`);
  // the tap: near the lock only rare drops, wide open a coin toss
  add(G, 'Hahn-Kurve des Reglers', flipChance(10) < 0.01 && flipChance(50) > 0.1 && flipChance(100) === 0.5 ? 'ok' : 'fail', `11 Uhr→… 5 Uhr: ${[100, 50, 25, 10].map((r) => (flipChance(r) * 100).toFixed(1) + ' %').join(', ')}`);
  const pLock = period(lock.slice(16)), pDbl = period(dbl.slice(16)), pNoise = period(noise.slice(16));
  add(G, 'Register: 0 % loopt, DOUBLE doppelt so lang, 100 % zufällig, Quantizer', pLock && 6 % pLock === 0 && pDbl && 12 % pDbl === 0 && pDbl > 6 && pNoise === 0 && inK ? 'ok' : 'fail',
    `Periode bei 6 Steps: ${pLock}, DOUBLE: ${pDbl}, 100 %: ${pNoise || 'keine'}, alle Noten in A-Moll: ${inK}`);
  // in the player: PITCH keeps the phrase rhythm, FREE plays on gates
  const pitch = runPhrase([[0, { n: 60 }], [4, { n: 60 }], [8, { n: 60 }], [12, { n: 60 }]], 2, am, 1, (p) => { p.turing[0] = { ...defaultTuring(0), mode: 1, rnd: 0, len: 4 }; });
  // FREE plays the instrument written in its phrase (here only an instrument column, no notes)
  const free = runPhrase([[0, { n: null, i: 2 }]], 2, am, 1, (p) => { p.turing[0] = { ...defaultTuring(0), mode: 2, rnd: 0, len: 8 }; });
  const okP = pitch.ons.length === 8 && pitch.ons.every((o) => inKey(o.n, am)) && new Set(pitch.ons.map((o) => o.n)).size > 1;
  const okF = free.ons.length > 0 && free.ons.length < 32 && free.ons.every((o) => inKey(o.n, am));
  add(G, 'PITCH: Rhythmus der Phrase, FREE: eigene Gates', okP && okF ? 'ok' : 'fail', `PITCH ${pitch.ons.length} Noten (${[...new Set(pitch.ons.map((o) => o.n))].join(' ')}), FREE ${free.ons.length} von 32 Steps`);
  // two Turing machines on phrases with the same instrument: only the first one plays it
  const both = runPhrase([[0, { n: 60 }], [8, { n: 60 }]], 1, am, 1, (p) => {
    p.song[0][1] = 0xf0; // track 2 plays the same phrase, so the same instrument 02
    p.turing[0] = { ...defaultTuring(0), mode: 2, rnd: 0, len: 8 };
    p.turing[1] = { ...defaultTuring(1), mode: 2, rnd: 0, len: 8 };
  });
  const t2 = both.all.filter((l) => l.on === 1 && l.t < both.bar);
  const okBoth = both.ons.length > 0 && both.pl.tmBlocked[1] === 0 && t2.length === 2 && t2.every((o) => o.n === 60);
  add(G, 'Zwei Machines, ein Instrument: nur die erste spielt', okBoth ? 'ok' : 'fail', `Spur 1: ${both.ons.length} Turing-Noten; Spur 2 blockiert (${both.pl.tmBlocked[1] === 0 ? 'durch T1' : 'nein'}), spielt ihre Phrase: ${t2.map((o) => o.n).join(' ')}`);
  // its receiver is not in the phrase: the machine is silent, the phrase plays as written
  const mute = runPhrase([[0, { n: 60 }], [8, { n: 60 }]], 1, am, 1, (p) => { p.turing[0] = { ...defaultTuring(0), mode: 1, rnd: 0, len: 8, recv: 5 }; });
  const plays = runPhrase([[0, { n: 60 }], [8, { n: 60 }]], 1, am, 1, (p) => { p.turing[0] = { ...defaultTuring(0), mode: 1, rnd: 0, len: 8, low: 57, recv: 2 }; });
  const okMute = mute.pl.tmMuted[0] === true && mute.ons.length === 2 && mute.ons.every((o) => o.n === 60) && plays.pl.tmMuted[0] === false && plays.ons.some((o) => o.n !== 60);
  add(G, 'Empfänger nicht in der Phrase: Machine stumm', okMute ? 'ok' : 'fail', `stumm: ${mute.ons.map((o) => o.n).join(' ')} (Phrase), mit Empfänger 02: ${plays.ons.map((o) => o.n).join(' ')}`);
  // WRITE prints the next 16 steps of the loop into the phrase
  const ph = Array.from({ length: 16 }, () => ({ n: null, v: null, i: null, fx: [null, null, null] }));
  const fake = { project: { phrases: { 3: ph }, key: am, tracks: [], turing: [{ ...defaultTuring(0), mode: 2, rnd: 0, len: 8, inst: 2 }] },
    ui: { track: 0, phraseId: 3, last: { inst: 2 } } };
  const msg = writeTuring(fake);
  const written = ph.filter((st) => st.n !== null && st.n >= 0).length;
  const prev = previewTuring(fake.project.turing[0], am, 16).filter((o) => o.gate).length;
  add(G, 'WRITE druckt die nächsten 16 Steps', written === prev && written > 0 ? 'ok' : 'fail', `${msg}; erwartet ${prev}`);
}

/* ---------- factory songs: they play, every track sounds, the mix stays clean ---------- */
/** Grooves: ticks per step, stretched to the bar; a track with a groove does not swing; steps that a
 *  groove moves before the straight grid are still planned ahead of the audio clock. */
async function grooveTest() {
  const G = 'Sequencer';
  const { groovePos } = await import('../js/state/groove.js');
  const every = Array.from({ length: 16 }, (_, i) => [i, { n: 60 }]);
  const run = (ticks, swing = 50) => runPhrase(every, 2, undefined, 1, (p) => { p.swing = swing; p.tracks[0].groove = 1; p.grooves[1].t = ticks; });
  const gaps = (r) => r.ons.slice(0, 5).map((o, i, a) => (i ? ((o.t - a[i - 1].t) / r.sd).toFixed(3) : null)).filter(Boolean).join(' ');
  const a = run([7, 5], 75);
  const bar = (a.ons[16]?.t ?? 0) - a.ons[0].t;
  const okA = gaps(a) === '1.167 0.833 1.167 0.833' && Math.abs(bar - 16 * a.sd) < 1e-9;
  const b = run([4, 8, 6]);
  const pos = groovePos([4, 8, 6]);
  const okB = Math.abs(pos[16] - 16) < 1e-12 && Math.abs(groovePos([7, 7])[3] - 3) < 1e-12;
  const c = run([1, 11]);
  const lead = Math.min(...c.ons.map((o) => o.t - o.now));
  add(G, 'Groove: Ticks pro Step, auf den Takt gestreckt, ohne Swing, rechtzeitig geplant', okA && okB && lead > 0 ? 'ok' : 'fail',
    `7 5 bei Swing 75 %: Abstände ${gaps(a)} Steps, Takt ${(bar / a.sd).toFixed(3)} Steps; 4 8 6: ${gaps(b)}; 7 7 gerade: ${okB}; 1 11: kleinster Vorlauf ${(lead * 1000).toFixed(0)} ms`);
}

/** SAMPLE EDIT: the part from START to END, reversed, faded and normalized, as a new copy. */
async function sampleEditTest() {
  const G = 'Sampler';
  const { processSample, NORM_PEAK } = await import('../js/screens/smpedit.js');
  const sr = 1000, n = 1000;
  const ramp = new Float32Array(n); for (let i = 0; i < n; i++) ramp[i] = 0.5 * (i / n); // rises from 0 to 0.5
  const src = [ramp, ramp.slice()];
  const before = ramp.slice();
  const cut = processSample(src, sr, { from: 0.2, to: 0.6 });
  const rev = processSample(src, sr, { from: 0.2, to: 0.6, rev: true });
  const fad = processSample(src, sr, { from: 0, to: 1, fin: 0.1, fout: 0.2 });
  const nor = processSample(src, sr, { from: 0.2, to: 0.6, norm: true });
  let pk = 0; for (const x of nor[0]) pk = Math.max(pk, Math.abs(x));
  const okCut = cut[0].length === 400 && Math.abs(cut[0][0] - 0.1) < 1e-6 && Math.abs(cut[0][399] - 0.5 * 599 / 1000) < 1e-6;
  const okRev = Math.abs(rev[0][0] - cut[0][399]) < 1e-9 && Math.abs(rev[0][399] - cut[0][0]) < 1e-9;
  const okFade = fad[0][0] === 0 && Math.abs(fad[0][50] - ramp[50] * 0.5) < 1e-6 && Math.abs(fad[0][500] - ramp[500]) < 1e-9 && Math.abs(fad[0][999]) < 1e-9 && Math.abs(fad[0][899] - ramp[899] * (100 / 200)) < 1e-6;
  const okNorm = Math.abs(pk - NORM_PEAK) < 1e-6 && ramp.every((x, i) => x === before[i]);
  add(G, 'SAMPLE EDIT: Kürzen, Umdrehen, Blenden, Normalisieren, Original bleibt', okCut && okRev && okFade && okNorm ? 'ok' : 'fail',
    `gekürzt ${cut[0].length} von ${n} Samples (${okCut}), umgedreht ${okRev}, Blenden ${okFade}, Spitze nach NORMALIZE ${pk.toFixed(3)} (Ziel ${NORM_PEAK}), Original unverändert ${okNorm}`);
}

/** Instrument tables: every note starts the table; a row every TABLE TIC ticks; N transposes, V scales,
 *  HOP jumps, RET retriggers; TIC 00 goes one row on per note. */
function tableTest() {
  const G = 'TABLE';
  const R = (n = 0, v = null, fx = []) => ({ n, v, fx: [fx[0] ?? null, fx[1] ?? null, fx[2] ?? null] });
  const run = (tic, rows, steps, bars = 1) => runPhrase(steps, bars, undefined, 1, (p) => {
    p.instruments[2].tic = tic;
    p.instruments[2].table = { rows: Array.from({ length: 16 }, (_, k) => rows[k] ?? R()) };
  });
  // TIC 01: a row every tick; row 1 +12, row 2 +7 with V 40, row 3 jumps back to row 0
  const a = run(1, { 1: R(0x0c), 2: R(7, 0x40), 3: R(0, null, [{ c: 'HOP', a: 0 }]) }, [[4, { n: 60, v: 0x7f }]]);
  const t0 = a.ons[0].t, sd = a.sd;
  const bends = a.all.filter((x) => x.bend === 0 && x.t >= t0 - 1e-9 && x.t < t0 + sd - 1e-9).map((x) => `${x.c}@${((x.t - t0) / sd * 6).toFixed(0)}`).join(' ');
  const vol = a.all.find((x) => x.vol === 0 && x.t > t0 + 1e-9);
  const okA = bends === '0@0 1200@1 700@2 0@3 1200@5' && vol && Math.abs(vol.v - 0x40 / 0x7f) < 1e-6 && Math.abs((vol.t - t0) / sd * 6 - 2) < 1e-6;
  add(G, 'TIC 01: Zeile pro Tick, N transponiert, V skaliert, HOP springt', okA ? 'ok' : 'fail', `Tonhöhe (Cent@Tick): ${bends}; V40 bei Tick ${vol ? ((vol.t - t0) / sd * 6).toFixed(0) : '-'}`);
  // TIC 03: a row every half step; RET02 in row 1 plays the note twice in that row
  const b = run(3, { 1: R(0, null, [{ c: 'RET', a: 2 }]) }, [[0, { n: 62 }]]);
  const on = b.ons.filter((x) => x.t < b.sd * 2 - 1e-9).map((x) => ((x.t - b.ons[0].t) / b.sd).toFixed(2)).join(' ');
  add(G, 'TIC 03: Zeile pro halbem Step, RET in der Zeile', on === '0.00 0.50 0.75' ? 'ok' : 'fail', `Anschläge (Step): ${on}`);
  // TIC 00: one row per note, the table goes on with each note
  const c = run(0, { 0: R(0), 1: R(3), 2: R(5), 3: R(7, null, [{ c: 'HOP', a: 0 }]) }, [0, 4, 8, 12].map((k) => [k, { n: 60 }]), 2);
  const perNote = c.ons.map((o) => c.all.filter((x) => x.bend === 0 && Math.abs(x.t - o.t) < 1e-9).map((x) => x.c / 100).pop()).join(',');
  add(G, 'TIC 00: eine Zeile pro Note', perNote === '0,3,5,7,0,3,5,7' ? 'ok' : 'fail', `Transpose je Note: ${perNote}`);
  // TIC in the phrase step: this note's table runs at that rate; TIC in a row: from that row on
  const d = run(1, { 1: R(1), 2: R(2), 3: R(3), 4: R(4) }, [[4, { n: 60, fx: [{ c: 'TIC', a: 3 }, null, null] }]]);
  const t4 = d.ons[0].t;
  const dt = d.all.filter((x) => x.bend === 0 && x.t > t4 - 1e-9 && x.t < t4 + d.sd * 2 - 1e-9).map((x) => `${x.c / 100}@${((x.t - t4) / d.sd * 6).toFixed(0)}`).join(' ');
  const r1 = run(1, { 1: R(1, null, [{ c: 'TIC', a: 3 }]), 2: R(2), 3: R(3) }, [[4, { n: 60 }]]);
  const t5 = r1.ons[0].t;
  const rt = r1.all.filter((x) => x.bend === 0 && x.t > t5 - 1e-9 && x.t < t5 + r1.sd * 2 - 1e-9).map((x) => `${x.c / 100}@${((x.t - t5) / r1.sd * 6).toFixed(0)}`).join(' ');
  add(G, 'TIC-Befehl: in der Phrase für diese Note, in der Tabelle ab der Zeile', dt === '0@0 1@3 2@6 3@9' && rt === '0@0 1@1 2@4 3@7 0@10' ? 'ok' : 'fail', `Phrase TIC03: ${dt}; Zeile 1 TIC03: ${rt}`);
  // a drum kit has a table too: RET in row 1 hits the pad again, twice in that row
  const k = runPhrase([[0, { n: 62, i: 1 }]], 1, undefined, 1, (p) => {
    p.instruments[1].tic = 3;
    p.instruments[1].table = { rows: Array.from({ length: 16 }, (_, j) => (j === 1 ? R(0, null, [{ c: 'RET', a: 2 }]) : j === 2 ? R(0, null, [{ c: 'HOP', a: 0x12 }]) : R())) };
  });
  const hits = k.all.filter((x) => x.drum === 0 && x.t < k.sd * 2 - 1e-9).map((x) => `${x.pad}@${(x.t / k.sd).toFixed(2)}`);
  const h0 = k.all.find((x) => x.drum === 0)?.t ?? 0;
  const kh = k.all.filter((x) => x.drum === 0 && x.t < h0 + k.sd * 2 - 1e-9).map((x) => `${x.pad}@${((x.t - h0) / k.sd).toFixed(2)}`).join(' ');
  add(G, 'Drumkit-Tabelle: RET in der Zeile schlägt das Pad erneut an', kh === '2@0.00 2@0.50 2@0.75' ? 'ok' : 'fail', `Anschläge (Step): ${kh} (${hits.length} in 2 Steps)`);
  // a note of another instrument (here none with a table) stops the table; old songs lose step ticks
  const p = createDemo(); p.phrases[0][0].fx[0] = { c: 'F', a: 0x40 }; p.phrases[0][1].tk = { spd: 4, rows: [] };
  migrateProject(p);
  const okM = p.phrases[0][0].fx[0]?.c === 'CUT' && !('tk' in p.phrases[0][1]) && p.instruments[2].tic === 1;
  add(G, 'Alte Songs: Buchstaben-Befehle werden dreistellig, Ticks der Lupe entfallen', okM ? 'ok' : 'fail', `F40 → ${p.phrases[0][0].fx[0]?.c}${p.phrases[0][0].fx[0]?.a.toString(16)}, Ticks weg: ${!('tk' in p.phrases[0][1])}, TIC ${p.instruments[2].tic}`);
}

/** Instrument and mod commands with sound: PIT and FIN tune, MA raises a modulator at 0%, MR restarts one,
 *  and the table's transpose reaches a sampler. */
async function instCommandsTest() {
  const G = 'Befehle';
  const tone = new Float32Array(SR * 2); for (let i = 0; i < tone.length; i++) tone[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
  const zc = (d, a, z) => { let n = 0; for (let i = Math.floor(a * SR) + 1; i < z * SR; i++) if (d[i - 1] < 0 && d[i] >= 0) n++; return n / (z - a); };
  const setup = async (prep, dur = 1.2) => {
    const p = project();
    Object.assign(p.instruments[6], { sample: 'T5' });
    Object.assign(p.instruments[6].p, { slice: 0, play: 2, a: 0, d: 255, s: 255, r: 0, fmode: 0 });
    prep?.(p);
    const { off, e } = await engineFor(p, dur);
    e.samples.entries.set('T5', { id: 'T5', name: 'TONE', src: 'U', root: 60, sr: SR, ch: [tone, tone] });
    const pl = new Player(p, e); pl.worker?.terminate();
    return { p, off, e, pl };
  };
  const step = (fx, n = 60, i = 6) => ({ n, v: 0x7f, i, fx: [fx[0] ?? null, fx[1] ?? null, fx[2] ?? null] });
  // PIT 0C and FIN on a sampler note
  const pitch = async (fx) => { const { off, pl } = await setup(); pl.trigger(0, step(fx), 0, 0.05, 1.0); return zc((await off.startRendering()).getChannelData(0), 0.2, 0.9); };
  const f0 = await pitch([]), f12 = await pitch([{ c: 'PIT', a: 0x0c }]), fdn = await pitch([{ c: 'PIT', a: 0xf4 }, { c: 'FIN', a: 50 }]);
  const okP = Math.abs(f0 - 440) < 4 && Math.abs(f12 - 880) < 8 && Math.abs(fdn - 220 * 2 ** (50 / 1200)) < 4;
  add(G, 'PIT und FIN stimmen die Note', okP ? 'ok' : 'fail', `ohne ${f0.toFixed(0)} Hz, PIT0C ${f12.toFixed(0)} Hz, PITF4 + FIN32 ${fdn.toFixed(1)} Hz (erwartet ${(220 * 2 ** (50 / 1200)).toFixed(1)})`);
  // MA: an LFO on VOLUME at 0% does nothing; MA1 FF on the note makes it move the level
  const wob = async (ma) => {
    const { off, p, pl } = await setup((p) => {
      p.instruments[6].mods[0] = { type: 'lfo', dest: 'volume', amt: 128, p: { ...p.instruments[6].mods[0].p, shape: 4, trig: 1, rate: 3 } };
      if (ma) p.phrases[0x00][0].fx[2] = { c: 'MA1', a: 0xff }; // the song uses MA1: the slot gets its nodes
    });
    pl.trigger(0, step(ma ? [{ c: 'MA1', a: 0xff }] : []), 0, 0.05, 1.0);
    const d = (await off.startRendering()).getChannelData(0);
    const w = []; for (let a = 0.1; a < 1.0; a += 0.02) w.push(rmsOf(d, a, a + 0.02));
    return Math.min(...w) / Math.max(...w);
  };
  const still = await wob(false), moving = await wob(true);
  add(G, 'MA hebt einen Modulator auf 0% an', still > 0.75 && moving < 0.2 ? 'ok' : 'fail', `Pegel min/max: ohne MA ${still.toFixed(2)}, mit MA1 FF ${moving.toFixed(2)}`);
  // MR: an AHD envelope on VOLUME (+100%) has died away; MR1 on a step without a note starts it again
  {
    const { off, pl } = await setup((p) => { p.instruments[6].mods[0] = { type: 'ahd', dest: 'volume', amt: 255, p: { ...p.instruments[6].mods[0].p, a: 0, h: 20, d: 30 } }; });
    pl.trigger(0, step([]), 0, 0.05, 1.0);
    pl.trigger(0, { n: null, v: null, i: null, fx: [{ c: 'MR1', a: 0 }, null, null] }, 0, 0.6, 1.0);
    const d = (await off.startRendering()).getChannelData(0);
    const first = rmsOf(d, 0.05, 0.06), gone = rmsOf(d, 0.45, 0.55), back = rmsOf(d, 0.6, 0.61);
    add(G, 'MR startet einen Modulator neu', gone < first / 100 && back > first / 2 ? 'ok' : 'fail', `Anschlag ${db(first).toFixed(0)} dB, ausgeklungen ${db(gone || 1e-9).toFixed(0)} dB, nach MR1 ${db(back).toFixed(0)} dB`);
  }
  // the table's N reaches a sampler: row 1 (+12) one step after the note (TIC 06)
  {
    const { off, pl } = await setup((p) => { p.instruments[6].tic = 6; p.instruments[6].table = { rows: Array.from({ length: 16 }, (_, k) => ({ n: k === 1 ? 0x0c : 0, v: null, fx: [null, null, null] })) }; });
    pl.stepT = 0.05; pl.tblFrom = null;
    pl.trigger(0, step([]), 0, 0.05, 0.5);
    pl.runTable(0, 0.05, 0.5, pl.tblFrom ?? 1);
    pl.runTable(0, 0.55, 0.5, 0);
    const d = (await off.startRendering()).getChannelData(0);
    const a = zc(d, 0.15, 0.5), b = zc(d, 0.65, 1.0);
    add(G, 'Tabelle transponiert einen Sampler (N in Zeile 1)', Math.abs(a - 440) < 6 && Math.abs(b - 880) < 10 ? 'ok' : 'fail', `Zeile 0: ${a.toFixed(0)} Hz, Zeile 1: ${b.toFixed(0)} Hz`);
  }
}

/** MacrySyn (every model) and FM SYNTH (every preset): a note sounds, stays finite and in range,
 *  and the models really differ. */
async function renderInst(inst, note = 48, dur = 1.2, at = 0.05) {
  const p = project();
  p.instruments[0x30] = inst;
  migrateProject(p);
  const { off, e } = await engineFor(p, dur);
  const v = e.voice(0, 0x30);
  v.noteOn(note, 0.9, at, { glide: 0 });
  v.noteOff(at + 0.65);
  return (await off.startRendering()).getChannelData(0);
}
const rmsOf = (d, a, b) => { let x = 0, n = 0; for (let i = Math.floor(a * SR); i < Math.min(d.length, b * SR); i++) { x += d[i] * d[i]; n++; } return Math.sqrt(x / Math.max(1, n)); };
/* ---------- ACOUSTIC engine, phase 1 (js/audio/pm/): the frame, with its TEST model ---------- */
// The processor alone (an OfflineAudioContext with only 'gb-pm'): notes start on the exact sample,
// sound at the right pitch, two renders are identical, a stolen note and a released key leave no
// jump, and how much one voice costs. Then the integration: the engine's voice, the player through
// the export, PIT, MODS, a song saved and loaded.
const pmWin = (d, a, b) => { const out = []; for (let i = Math.floor(a * SR); i < Math.min(d.length, Math.floor(b * SR)); i++) out.push(d[i]); return out; };
/** Strongest frequency near f0 (±60 cents), to about 0.05 cent: Goertzel power over a Hann window. */
function pmPitch(seg, f0) {
  const n = seg.length, w = seg.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))));
  const power = (f) => { const c = 2 * Math.cos((2 * Math.PI * f) / SR); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const s0 = w[i] + c * s1 - s2; s2 = s1; s1 = s0; } return s1 * s1 + s2 * s2 - c * s1 * s2; };
  let best = 0, bp = -1;
  for (let ct = -60; ct <= 60; ct += 1) { const pw = power(f0 * 2 ** (ct / 1200)); if (pw > bp) { bp = pw; best = ct; } }
  let fine = best; bp = -1;
  for (let ct = best - 1; ct <= best + 1; ct += 0.02) { const pw = power(f0 * 2 ** (ct / 1200)); if (pw > bp) { bp = pw; fine = ct; } }
  return fine; // cents off f0
}
async function pmRender(sec, notes, { pool = 6, knobs = [0.55, 0.6, 0.47], gates = [], pedal = 0, model = 'test' } = {}) {
  const off = new OfflineAudioContext(1, Math.round(sec * SR), SR);
  await off.audioWorklet.addModule(new URL('../js/audio/pm/processor.js', import.meta.url).href);
  const node = new AudioWorkletNode(off, 'gb-pm', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { model, pool } });
  node.connect(off.destination);
  node.parameters.get('pedal').value = pedal;
  knobs.forEach((v, i) => { node.parameters.get(`m${i}`).value = v; });
  const P = (k) => node.parameters.get(k);
  notes.forEach(([t, cents, vel], i) => { P('pitch').setValueAtTime(cents, t); P('vel').setValueAtTime(vel, t); P('trig').setValueAtTime(i + 1, t); P('gate').setValueAtTime(1, t); });
  for (const t of gates) P('gate').setValueAtTime(0, t);
  return (await off.startRendering()).getChannelData(0);
}
/** Largest step between two samples in [a, b) seconds. */
const pmStep = (d, a, b) => { let m = 0; for (let i = Math.max(1, Math.floor(a * SR)); i < Math.min(d.length, Math.floor(b * SR)); i++) m = Math.max(m, Math.abs(d[i] - d[i - 1])); return m; };

async function acousticTest() {
  const G = 'ACOUSTIC-Engine (Phase 1)';
  // 1. a note starts on its sample: set at frame 4417.3, heard from frame 4418
  const at = 4417.3 / SR;
  const d1 = await pmRender(0.3, [[at, 900, 0.8]]);
  const first = d1.findIndex((v) => v !== 0);
  add(G, 'Note startet samplegenau (geplant bei Sample 4417,3)', first === 4418 ? 'ok' : 'fail', `erstes Sample ${first}`);
  // 2. pitch: A-3, A-4, A-5 (TUNE and the note are the voice's job, the processor gets cents)
  const offs = [];
  for (const [cents, f] of [[-300, 220], [900, 440], [2100, 880]]) {
    const d = await pmRender(0.8, [[0.01, cents, 0.8]], { knobs: [0.2, 0.8, 0.5] });
    offs.push(pmPitch(pmWin(d, 0.1, 0.7), f));
  }
  add(G, 'Stimmung: A-3, A-4, A-5 auf 1 Cent genau', offs.every((c) => Math.abs(c) < 1) ? 'ok' : 'fail', offs.map((c) => `${c >= 0 ? '+' : ''}${c.toFixed(2)} ct`).join(', '));
  // 3. the same notes twice give the same samples
  const seq = [[0.02, 0, 0.9], [0.13, 700, 0.5], [0.21, -500, 1], [0.33, 1200, 0.3]];
  const r1 = await pmRender(0.6, seq), r2 = await pmRender(0.6, seq);
  add(G, 'Reproduzierbar: zwei Renders derselben Noten sind bitgleich', r1.every((v, i) => v === r2[i]) && r1.some((v) => v !== 0) ? 'ok' : 'fail', `${r1.length} Samples verglichen`);
  // 4. a stolen note fades in 5 ms: with a pool of 2 the third note takes the first one's slot;
  //    its share is (all three) - (notes 2 and 3 alone), the model being linear
  const long = { pool: 2, knobs: [0.6, 1, 1] };
  const A = await pmRender(0.5, [[0.05, 0, 1], [0.1, 400, 0.6], [0.2, 700, 0.6]], long);
  const B = await pmRender(0.5, [[0.1, 400, 0.6], [0.2, 700, 0.6]], long);
  const one = A.map((v, i) => v - B[i]);
  const before = pmStep(one, 0.185, 0.2), during = pmStep(one, 0.2, 0.206), after = Math.max(...pmWin(one, 0.206, 0.25).map(Math.abs));
  add(G, 'Stimme stehlen: die alte Note blendet in 5 ms aus, ohne Sprung', during <= before * 1.05 && after < 1e-6 && before > 0 ? 'ok' : 'fail',
    `größter Schritt davor ${before.toFixed(5)}, beim Ausblenden ${during.toFixed(5)}, danach ${after.toExponential(1)}`);
  // 5. letting the key go damps the note without a jump
  const R = await pmRender(0.5, [[0.02, 0, 1]], { knobs: [0.6, 1, 0.3], gates: [0.2] });
  const rb = pmStep(R, 0.18, 0.2), ra = pmStep(R, 0.2, 0.22), rest = rmsOf(R, 0.4, 0.5), held = rmsOf(R, 0.1, 0.2);
  add(G, 'Note-Off: Dämpfung ohne Sprung, der Ton klingt ab', ra <= rb * 1.05 && rest < held * 0.05 ? 'ok' : 'fail', `größter Schritt davor ${rb.toFixed(5)}, danach ${ra.toFixed(5)}, Pegel 0,2 s später ${db(rest / held).toFixed(0)} dB`);
  // 6. cost: 8 voices, each with 6 notes ringing (48 slots), 10 s; and 32 voices at rest
  const cost = async (voices, sec, playing) => {
    const off = new OfflineAudioContext(1, Math.round(sec * SR), SR);
    await off.audioWorklet.addModule(new URL('../js/audio/pm/processor.js', import.meta.url).href);
    for (let v = 0; v < voices; v++) {
      const node = new AudioWorkletNode(off, 'gb-pm', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { model: 'test', pool: 6 } });
      node.connect(off.destination);
      node.parameters.get('m1').value = 1;
      if (!playing) continue;
      for (let k = 0; k < 6; k++) {
        const t = 0.01 + k * 0.05, P = (x) => node.parameters.get(x);
        P('pitch').setValueAtTime(v * 100 + k * 200 - 1200, t); P('vel').setValueAtTime(0.7, t); P('trig').setValueAtTime(k + 1, t); P('gate').setValueAtTime(1, t);
      }
    }
    const t0 = performance.now();
    await off.startRendering();
    return sec / ((performance.now() - t0) / 1000);
  };
  const busy = await cost(8, 10, true), rest2 = await cost(32, 10, false);
  add(G, 'Rechenzeit offline (dieser Rechner): 48 klingende Testnoten, 32 ruhende Stimmen', busy > 1 ? 'ok' : 'warn', `${busy.toFixed(1)}× Echtzeit mit 48 Noten, ${rest2.toFixed(0)}× Echtzeit mit 32 ruhenden Stimmen (Handy: Selbsttest)`);

  // 7. integration: the engine's voice (TUNE, note), through an ordinary track
  const inst = migrateInst({ type: 'acoustic', name: 'TEST' });
  inst.p.decay = 230;
  const d7 = await renderInst(inst, 69, 1.0);
  const c7 = pmPitch(pmWin(d7, 0.15, 0.6), 440);
  add(G, 'Stimme der Engine: Note A-4 klingt bei 440 Hz durch Spur und Master', Math.abs(c7) < 1 && rmsOf(d7, 0.1, 0.5) > 0.002 ? 'ok' : 'fail', `${c7 >= 0 ? '+' : ''}${c7.toFixed(2)} ct, Pegel ${db(rmsOf(d7, 0.1, 0.5)).toFixed(0)} dB`);
  // PIT (setBend) and a MODS LFO on PITCH reach the processor's pitch
  {
    const p = project(); p.instruments[0x30] = migrateInst({ type: 'acoustic', name: 'TEST' }); p.instruments[0x30].p.decay = 230; migrateProject(p);
    const { off, e } = await engineFor(p, 1.0);
    const v = e.voice(0, 0x30);
    v.setBend(1200, 0); v.noteOn(57, 0.9, 0.05, { glide: 0 });
    const d = (await off.startRendering()).getChannelData(0);
    const cb = pmPitch(pmWin(d, 0.15, 0.6), 440);
    const q = project(); q.instruments[0x30] = migrateInst({ type: 'acoustic', name: 'TEST' }); q.instruments[0x30].p.decay = 230;
    q.instruments[0x30].mods = [modSlot('lfo', 'pitch', 200), modSlot(), modSlot(), modSlot()];
    migrateProject(q);
    const g2 = await engineFor(q, 1.0), w = g2.e.voice(0, 0x30);
    w.noteOn(69, 0.9, 0.05, { glide: 0 });
    const dm = (await g2.off.startRendering()).getChannelData(0);
    const plain = d7, diff = Math.max(...pmWin(dm, 0.2, 0.6).map((x, i) => Math.abs(x - (plain[Math.floor(0.2 * SR) + i] ?? 0))));
    add(G, 'PIT (+1 Oktave) und MODS-LFO auf PITCH erreichen die Tonhöhe', Math.abs(cb) < 1 && diff > 0.01 ? 'ok' : 'fail', `A-3 + 1200 ct: ${cb >= 0 ? '+' : ''}${cb.toFixed(2)} ct zu 440 Hz; LFO ändert den Klang um bis zu ${diff.toFixed(3)}`);
  }
  // the player, through the export: a phrase on track 1 plays the ACOUSTIC instrument
  {
    const p = project();
    p.song = p.song.map((r, i) => r.map((c, t) => (i === 0 && t === 0 ? 0xe0 : null)));
    p.chains[0xe0] = Array.from({ length: 16 }, (_, i) => ({ p: i === 0 ? 0xe0 : null, t: 0 }));
    p.phrases[0xe0] = Array.from({ length: 16 }, (_, i) => ({ n: i % 4 === 0 ? 69 : null, v: null, i: i % 4 === 0 ? 0x30 : null, fx: [null, null, null] }));
    p.instruments[0x30] = migrateInst({ type: 'acoustic', name: 'TEST' });
    p.instruments[0x30].p.decay = 200;
    migrateProject(p);
    const lib = new Engine(p, new OfflineAudioContext(2, 128, SR)).samples;
    const r = await renderAudio(p, { loops: 1, end: 'ring', samples: lib, sampleRate: SR });
    const L = r.channels?.[0] ?? new Float32Array(0), sd = 60 / p.bpm / 4;
    const ce = pmPitch(pmWin(L, 0.05, Math.min(0.05 + 3 * sd, 0.5)), 440), lv = rmsOf(L, 0.02, 0.4);
    // the first note starts where the same phrase on a SYNTH starts (the export's own start)
    p.instruments[0x30] = synthPreset('INIT'); migrateProject(p);
    const ref = (await renderAudio(p, { loops: 1, end: 'ring', samples: lib, sampleRate: SR })).channels[0];
    const on = L.findIndex((x) => Math.abs(x) > 1e-6), onRef = ref.findIndex((x) => Math.abs(x) > 1e-6);
    add(G, 'Phrase über den Player (Export): Noten klingen, richtige Tonhöhe, Start wie bei SYNTH', lv > 0.002 && Math.abs(ce) < 1 && on >= 0 && Math.abs(on - onRef) <= SR * 0.00025 ? 'ok' : 'fail',
      `Pegel ${db(lv).toFixed(0)} dB, ${ce >= 0 ? '+' : ''}${ce.toFixed(2)} ct, erster Ton bei ${(on / SR * 1000).toFixed(2)} ms (SYNTH ${(onRef / SR * 1000).toFixed(2)} ms), ${(L.length / SR).toFixed(2)} s`);
  }
  // a song keeps the instrument: saved, loaded, the same parameters
  {
    const x = migrateInst({ type: 'acoustic', name: 'TEST', p: { hard: 10 } });
    const y = migrateInst(JSON.parse(JSON.stringify(x)));
    add(G, 'Song speichern und laden: Instrument und Werte bleiben', y.type === 'acoustic' && y.p.hard === 10 && y.p.decay === 150 && JSON.stringify(x) === JSON.stringify(y) ? 'ok' : 'fail', `HARDNESS ${y.p.hard}, DECAY ${y.p.decay} (Standard)`);
  }
}
// KNOBS of the CLASSIC instruments (macros.js): every set belongs to a CLASSIC preset of the same engine; every knob
// moves something and stays in range; turning back to where it was loaded gives the preset exactly; a value set by
// hand is kept (it becomes the starting point); all knobs at 00 and at FF still sound, finite and not blown up;
// a song keeps the knobs, broken knob data is dropped.
async function knobsTest() {
  const G = 'Regler (CLASSIC)';
  const presets = Object.fromEntries(CLASSIC_PRESETS.map((f) => { const x = f(); return [x.name, x]; }));
  const fresh = (name) => { const x = migrateInst(JSON.parse(JSON.stringify(presets[name]))); delete x.group; delete x.note; initMacros(x, name); return x; };
  const sound = (x) => { const y = JSON.parse(JSON.stringify(x)); delete y.macros; return JSON.stringify(y); };
  const bad = [], moved = [], rows = [];
  for (const name of Object.keys(MACRO_SETS)) {
    if (!presets[name]) { bad.push(`${name}: KEIN PRESET`); continue; }
    // a parameter is either moved by ± knobs or set by one knob alone, never both
    const shared = new Set(MACRO_SETS[name].flatMap((m) => (m.targets ? m.targets.map((t) => t[0]) : [])));
    for (const m of MACRO_SETS[name]) for (const path of m.kind === 'val' ? [m.path] : m.kind === 'vib' ? [`mods.${m.lfo}.amt`, `mods.${m.env}.p.s`] : []) if (shared.has(path)) bad.push(`${name} ${m.label}: ${path} DOPPELT`);
    const x = fresh(name);
    if (!macrosOf(x) || MACRO_SETS[name].length !== 6) { bad.push(`${name}: KEINE 6 REGLER`); continue; }
    const start = sound(x);
    MACRO_SETS[name].forEach((m, k) => {
      if (m.label.length > 8) bad.push(`${name} ${m.label}: NAME ZU LANG`);
      if (!macroUsable(x, k)) { bad.push(`${name} ${m.label}: NICHT NUTZBAR`); return; }
      const v0 = macroValue(x, k);
      setMacro(x, k, 0); const lo = sound(x);
      setMacro(x, k, 255); const hi = sound(x);
      if (lo === hi) moved.push(`${name} ${m.label}`);
      if (/null|NaN/.test(hi + lo)) bad.push(`${name} ${m.label}: WERT KAPUTT`);
      setMacro(x, k, v0);
      if (macroText(x, k) === '---') bad.push(`${name} ${m.label}: TEXT`);
    });
    if (sound(x) !== start) bad.push(`${name}: ZURÜCK ≠ PRESET`);
    // all at 00, then all at FF: the instrument still sounds
    for (const end of [0, 255]) {
      const y = fresh(name);
      MACRO_SETS[name].forEach((_, k) => setMacro(y, k, end));
      const d = await renderInst(y, presets[name].note, 1.0);
      let peak = 0, finite = true;
      for (const v of d) { if (!Number.isFinite(v)) finite = false; peak = Math.max(peak, Math.abs(v)); }
      if (!finite || peak > 1.5 || rmsOf(d, 0.1, 0.6) < 0.002) bad.push(`${name} ALLE ${end ? 'FF' : '00'}: SPITZE ${peak.toFixed(2)}`);
      rows.push(`${name} ${end ? 'FF' : '00'} ${peak.toFixed(2)}`);
    }
  }
  add(G, `${Object.keys(MACRO_SETS).length} Instrumente mit je 6 Reglern: jeder bewegt etwas, zurück = Preset, alle auf 00/FF klingen`,
    bad.length || moved.length ? 'fail' : 'ok', [...bad, ...moved.map((x) => `${x} BEWEGT NICHTS`)].join(', ') || `Spitzen ${rows.join(', ')}`);
  // a value set by hand stays: it is where the knob starts from
  const v = fresh('VIOLIN');
  const fb0 = v.p.fb;
  setMacro(v, 0, 200); const turned = v.p.fb;
  v.p.fb = 100; setMacro(v, 0, 200); const kept = v.p.fb;
  setMacro(v, 0, 128); const back = v.p.fb;
  add(G, 'Von Hand gesetzter Wert bleibt (wird neuer Ausgangspunkt der Regler)', turned > fb0 && kept === 100 && back < 100 ? 'ok' : 'fail', `FEEDBACK ${fb0} → ${turned}, von Hand 100 → ${kept}, Mitte ${back}`);
  // the vibrato knob speaks in cents and writes the two MODS slots like the preset did
  setMacro(v, 2, Math.round((14 / 40) * 255));
  const vib = macroText(v, 2), slots = [v.mods[0].p.s, v.mods[1].amt];
  setMacro(v, 2, 0);
  add(G, 'VIBRATO-Regler: Cent über die zwei MODS-Slots, 0 = kein Vibrato', vib === '14 CT' && v.mods[1].amt === 128 && macroText(v, 2) === '0 CT' ? 'ok' : 'fail', `${vib} (SUS ${slots[0]}, AMT ${slots[1]}), 0: ${macroText(v, 2)}`);
  // a song keeps them; broken data is dropped
  const j = JSON.parse(JSON.stringify(fresh('VIOLIN')));
  migrateInst(j);
  const kept2 = !!j.macros;
  j.macros.v = [1, 2]; migrateInst(j);
  add(G, 'Song behält die Regler, kaputte Regler-Daten werden verworfen', kept2 && !j.macros ? 'ok' : 'fail', `behalten ${kept2}, verworfen ${!j.macros}`);
}
// Production acoustic models: same AudioWorklet contract as TEST.
async function acousticModelsTest() {
  const G = 'ACOUSTIC – instrument models';
  const { ACOUSTIC_MODEL_IDS, ACOUSTIC_KNOBS } = await import('../js/state/schema.js');
  const sounds = [];
  for (const make of ACOUSTIC_DEFAULTS) {
    const inst = make(), model = ACOUSTIC_MODEL_IDS[inst.p.model];
    // (pitch, level, tail, velocity and repeatability of all 60 presets at two rates: acoustic-node.mjs)
    const d = await pmRender(1.3, [[0.02, 0, 0.8]], { model, knobs: ACOUSTIC_KNOBS.map(k => inst.p[k] / 255), pedal: inst.p.pedal, gates: [0.6] });
    const fromEngine = await renderInst(inst, 60, 1.2);
    add(G, inst.name + ': plays through Engine and mixer', fromEngine.every(Number.isFinite) && rmsOf(fromEngine, 0.15, 0.55) > 0.0005 ? 'ok' : 'fail', `RMS ${rmsOf(fromEngine, 0.15, 0.55).toFixed(4)}`);
    sounds.push(d);
  }
  // Two song passes through a real OfflineAudioContext with dry inserts.
  // Leave the opening silent, including after a pedal or a late retrigger.
  const { emptyProject, chain, ph } = await import('../js/state/demo.js');
  for (const [label, model, line, swing] of [
    ['pedal chord',3,{10:'C-4 68 03 CHD40',13:'OFF'},50],
    ['delayed reed',17,{15:'D-4 72 03 DEL09 RET04 BRHFE'},72],
  ]) {
    const p = emptyProject();
    p.song[0][0] = 1;
    p.chains[1] = chain(1);
    p.phrases[1] = ph(line);
    p.instruments[3] = ACOUSTIC_DEFAULTS.find(make => make().p.model === model)();
    p.instruments[3].p.pedal = 1;
    p.swing = swing;
    migrateProject(p);
    const mix = await renderAudio(p,{stem:0,loops:2,sampleRate:SR});
    const y = mix.channels?.[0];
    const peak = y && rmsOf(y,1.25,2), rest = y && rmsOf(y,2.04,3.2);
    const valid = y && peak > 1e-6 && rest < 1e-6 && rmsOf(y,3.25,4) > 1e-6;
    add(G, 'Second pass rest after ' + label, valid ? 'ok' : 'fail', mix.error ?? 'RMS ' + rest);
  }
  // All five profiles must survive the real Web Audio graph, including
  // the discrete selectors passed through the AudioWorklet parameters.
  for (const [i,make] of VOCAL_PRESETS.entries()) {
    if (i%5 !== Math.floor(i/5)) continue;
    const x = make(), d = await renderInst(x,x.note,1.7);
    const held=rmsOf(d,.25,.58), tail=rmsOf(d,1.5,1.65);
    add(G, x.label+' through engine', d.every(Number.isFinite) && held>.001 && tail<held*.12 ? 'ok':'fail',
      'RMS '+held.toFixed(4)+' / tail '+tail.toFixed(5));
  }
  add(G, 'Twenty distinct sample-free sounds', sounds.length === 20 && sounds.every((d,i) => sounds.slice(0,i).every(other => d.some((v,j) => Math.abs(v-other[j]) > 0.01))) ? 'ok' : 'fail', sounds.length + ' models');
}

async function newInstTest() {
  const G = 'Neue Instrumente';
  const rows = [];
  let ok = true;
  const sigs = new Set();
  for (let m = 0; m < MACRY_MODELS.length; m++) {
    const inst = macryPreset('INIT');
    Object.assign(inst.p, { model: m, decay: 200, color: 100 });
    const d = await renderInst(inst);
    let peak = 0, finite = true;
    for (const x of d) { if (!Number.isFinite(x)) finite = false; peak = Math.max(peak, Math.abs(x)); }
    const r = rmsOf(d, 0.1, 0.5);
    sigs.add(Math.round(r * 1000) + ':' + Math.round(maxJump(d, 0.1, 0.5) * 1000));
    if (!finite || peak > 1.2 || r < 0.005) ok = false;
    rows.push(`${MACRY_MODELS[m]} ${(20 * Math.log10(r)).toFixed(0)}dB`);
  }
  add(G, 'MacrySyn: alle 8 Modelle klingen, endlich, unter 0 dBFS', ok && sigs.size >= 6 ? 'ok' : 'fail', rows.join(', '));
  // TIMBRE, COLOR and DEGRADE change the sound
  const base = macryPreset('INIT'); Object.assign(base.p, { model: 1, decay: 200 });
  const ref = await renderInst(base);
  const diff = async (k, v) => { const x = macryPreset('INIT'); Object.assign(x.p, { model: 1, decay: 200, [k]: v }); const d = await renderInst(x); let s2 = 0; for (let i = 0; i < SR * 0.4; i++) s2 += (d[i + SR * 0.1] - ref[i + SR * 0.1]) ** 2; return Math.sqrt(s2 / (SR * 0.4)); };
  const dt = await diff('timbre', 250), dc = await diff('color', 250), dd = await diff('degrade', 250);
  add(G, 'MacrySyn: TIMBRE, COLOR und DEGRADE ändern den Klang', dt > 0.003 && dc > 0.003 && dd > 0.001 ? 'ok' : 'fail', `Abweichung TIMBRE ${dt.toFixed(3)}, COLOR ${dc.toFixed(3)}, DEGRADE ${dd.toFixed(3)}`);
  // FM SYNTH: every factory preset
  const fmRows = [];
  let fmOk = FM_PRESETS.length === 9;
  for (const mk of FM_PRESETS) {
    const inst = mk();
    const d = await renderInst(inst, 48);
    let peak = 0, finite = true;
    for (const x of d) { if (!Number.isFinite(x)) finite = false; peak = Math.max(peak, Math.abs(x)); }
    const r = rmsOf(d, 0.06, 0.4);
    if (!finite || peak > 1.2 || r < 0.003) fmOk = false;
    fmRows.push(`${inst.name} ${(20 * Math.log10(r)).toFixed(0)}dB`);
  }
  add(G, 'FM SYNTH: INIT und 8 Presets klingen, endlich, unter 0 dBFS', fmOk ? 'ok' : 'fail', fmRows.join(', '));
  // CLASSIC (guitars, strings, basses, woodwinds, brass): each sounds at its own note, finite, under 0 dBFS,
  // the mean levels close together (js/state/levels.js trims loudness, so a pluck peaks higher than a held
  // note); names fit an instrument's 8 characters
  const clRows = [], clLevels = [];
  let clOk = CLASSIC_PRESETS.length >= 18;
  for (const mk of CLASSIC_PRESETS) {
    const x = mk(), inst = JSON.parse(JSON.stringify(x));
    delete inst.group; delete inst.note;
    const d = await renderInst(inst, x.note, 1.4);
    let peak = 0, finite = true;
    for (const y of d) { if (!Number.isFinite(y)) finite = false; peak = Math.max(peak, Math.abs(y)); }
    const r = rmsOf(d, 0.06, 0.4);
    if (!finite || peak > 1 || r < 0.003 || x.name.length > 8 || !CLASSIC_GROUPS.includes(x.group)) clOk = false;
    clLevels.push(20 * Math.log10(r));
    clRows.push(`${x.name} ${(20 * Math.log10(r)).toFixed(0)}dB`);
  }
  const groupsUsed = new Set(CLASSIC_PRESETS.map((f) => f().group));
  const spread = Math.max(...clLevels) - Math.min(...clLevels);
  add(G, `CLASSIC: ${CLASSIC_PRESETS.length} Presets in ${groupsUsed.size} Gruppen klingen auf ihrer Note, unter 0 dBFS, mittlerer Pegel innerhalb 9 dB`,
    clOk && groupsUsed.size === CLASSIC_GROUPS.length && spread <= 9 ? 'ok' : 'fail', `Spanne ${spread.toFixed(1)} dB: ${clRows.join(', ')}`);
  // The FM SYNTH modulates frequency: a modulator that is itself modulated gets a partial at 0 Hz when its ratio is a
  // whole multiple of its modulator's, and that DC detunes the carrier (every partial off the harmonic series)
  // Two modulators on one operator add up too (ratio 1 under 3 and 2: 1 + 3 - 2·2 = 0), so every partial of a
  // modulator's output counts: its own ratio plus whole multiples (up to 3 in all) of its modulators' partials.
  const dcHits = [];
  const fmPartials = (x, op, w, depth = 0) => {
    // feedback (operator 4) adds its own harmonics, no 0 Hz: the PeriodicWave has no DC term
    const own = FM_RATIOS[x.p[`r${op}`]];
    const from = w.mods.filter(([m, t]) => t === op && x.p[`l${m}`]).flatMap(([m]) => (depth < 3 ? fmPartials(x, m, w, depth + 1) : []));
    const parts = [...new Set(from.map((f) => +f.toFixed(6)))];
    let out = op === 4 && x.p.fb ? [own, 2 * own, 3 * own] : [own];
    for (let n = 0; n < 3; n++) out = [...new Set(out.flatMap((f) => [f, ...parts.flatMap((q) => [f + q, f - q])]).map((f) => +f.toFixed(6)))];
    return out;
  };
  for (const x of [...CLASSIC_PRESETS.map((f) => f()), ...FM_PRESETS.map((f) => f())]) {
    if (x.type !== 'fm') continue;
    const w = FM_WIRING[x.p.algo], isMod = new Set(w.mods.map(([m]) => m));
    for (const op of isMod) if (x.p[`l${op}`] && fmPartials(x, op, w).some((f) => Math.abs(f) < 1e-6)) dcHits.push(`${x.name} OP${op}`);
  }
  add(G, 'FM-Presets (CLASSIC und FM SYNTH): Teiltöne bleiben harmonisch (kein Modulator mit einem Teilton auf 0 Hz)', dcHits.length ? 'fail' : 'ok', dcHits.join(', ') || 'alle FM-Presets');
  // the FM index holds across the keyboard: two octaves apart the spectrum keeps its shape
  const ep = fmPreset('E.PIANO');
  const lo = await renderInst(ep, 36), hi = await renderInst(fmPreset('E.PIANO'), 60);
  const rl = rmsOf(lo, 0.06, 0.3), rh = rmsOf(hi, 0.06, 0.3);
  add(G, 'FM SYNTH: Lautstärke über die Tastatur gleichmäßig', Math.abs(20 * Math.log10(rh / rl)) < 6 ? 'ok' : 'fail', `C-3 ${(20 * Math.log10(rl)).toFixed(1)} dB, C-5 ${(20 * Math.log10(rh)).toFixed(1)} dB`);
  // key sync: the same note at another moment sounds the same (the operators start in phase)
  // (after the first second: the engine fades in when it starts)
  const h1 = await renderInst(fmPreset('E.PIANO'), 48, 2.2, 1.0), h2 = await renderInst(fmPreset('E.PIANO'), 48, 2.2, 1.1731);
  const r1 = rmsOf(h1, 1.01, 1.25), r2 = rmsOf(h2, 1.1831, 1.4231);
  // CUTOFF and RESO of the FM SYNTH: lower cutoff, darker sound; a CUTOFF modulator opens it again
  const brightOf = (d) => { let x = 0, y = 0; for (let i = Math.floor(0.06 * SR); i < 0.3 * SR; i++) { x += d[i] * d[i]; y += (d[i] - d[i - 1]) ** 2; } return Math.sqrt(y / x); };
  const fmOpen = fmPreset('FM BELL'), fmDark = fmPreset('FM BELL'); fmDark.p.cutoff = 80;
  const fmEnv = fmPreset('FM BELL'); fmEnv.p.cutoff = 80; fmEnv.mods = [modSlot('ahd', 'cutoff', 255, { a: 10, h: 200, d: 200 }), modSlot(), modSlot(), modSlot()];
  const bO = brightOf(await renderInst(fmOpen, 48)), bD = brightOf(await renderInst(fmDark, 48)), bE = brightOf(await renderInst(fmEnv, 48));
  add(G, 'FM SYNTH: CUTOFF dunkelt ab, CUTOFF-Modulation öffnet wieder', bD < bO * 0.6 && bE > bD * 1.5 ? 'ok' : 'fail', `FM BELL: Helligkeit offen ${bO.toFixed(3)}, CUTOFF 50 ${bD.toFixed(3)}, mit AHD +100 % ${bE.toFixed(3)}`);
  add(G, 'FM SYNTH: jeder Anschlag klingt gleich (Key Sync)', Math.abs(20 * Math.log10(r2 / r1)) < 0.3 ? 'ok' : 'fail', `${(20 * Math.log10(r1)).toFixed(2)} dB / ${(20 * Math.log10(r2)).toFixed(2)} dB`);
}

/** MODS: a volume modulator shapes the level (at +100% down to silence), minus ducks, 0 does nothing. */
async function modsTest() {
  const G = 'Modulation';
  const withMod = (type, dest, amt, vals) => { const i = synthPreset('INIT'); i.mods = [modSlot(type, dest, amt, vals), modSlot(), modSlot(), modSlot()]; return i; };
  const env = { a: 40, d: 120, s: 0, r: 60 };
  const lvl = async (inst) => { const d = await renderInst(inst, 48); return 20 * Math.log10(Math.max(1e-6, rmsOf(d, 0.3, 0.6))); };
  const base = await lvl(withMod('off', 'volume', 128, {}));
  const zero = await lvl(withMod('adsr', 'volume', 128, env));
  const full = await lvl(withMod('adsr', 'volume', 255, env));
  const half = await lvl(withMod('adsr', 'volume', 192, env));
  const ok = Math.abs(zero - base) < 0.2 && full < base - 40 && half < base - 4 && half > base - 8;
  add(G, 'ADSR auf VOLUME formt die Lautstärke (+100 % bis Stille, +50 % halb, 0 % nichts)', ok ? 'ok' : 'fail',
    `ohne ${base.toFixed(1)} dB, 0 % ${zero.toFixed(1)}, +50 % ${half.toFixed(1)}, +100 % ${full.toFixed(1)} dB (nach dem Decay, Sustain 0)`);
  // square LFO, restarted by the note, 12 steps long: up for the first half, then down
  // two VOLUME modulators multiply: two ADSRs at +100% with sustain 50% give a quarter (-12 dB)
  const two = synthPreset('INIT');
  two.mods = [modSlot('adsr', 'volume', 255, { ...env, s: 128 }), modSlot('adsr', 'volume', 255, { ...env, s: 128 }), modSlot(), modSlot()];
  const one = synthPreset('INIT'); one.mods = [modSlot('adsr', 'volume', 255, { ...env, s: 128 }), modSlot(), modSlot(), modSlot()];
  const l1 = await lvl(one), l2 = await lvl(two);
  add(G, 'Zwei VOLUME-Modulatoren multiplizieren sich', Math.abs(l1 - base + 6) < 1 && Math.abs(l2 - base + 12) < 1.5 ? 'ok' : 'fail',
    `einer (Sustain 50 %) ${(l1 - base).toFixed(1)} dB, zwei ${(l2 - base).toFixed(1)} dB (erwartet -6 / -12)`);
  const lfo = await renderInst(withMod('lfo', 'volume', 255, { rate: 9, shape: 4, trig: 1 }), 48);
  const b2 = rmsOf(lfo, 0.15, 0.45), a = Math.max(1e-6, rmsOf(lfo, 0.6, 0.7));
  const cut = await renderInst(withMod('ahd', 'cutoff', 0, { a: 10, h: 200, d: 200 }), 48), plain = await renderInst(withMod('off', 'cutoff', 128, {}), 48);
  const bright = (d) => { let x = 0, y = 0; for (let i = Math.floor(0.06 * SR); i < 0.3 * SR; i++) { x += d[i] * d[i]; y += (d[i] - d[i - 1]) ** 2; } return Math.sqrt(y / x); };
  add(G, 'LFO auf VOLUME (Tremolo) und AHD auf CUTOFF wirken', Math.abs(20 * Math.log10(a / b2)) > 6 && bright(cut) < bright(plain) * 0.6 ? 'ok' : 'fail',
    `Tremolo ${(20 * Math.log10(a / b2)).toFixed(1)} dB zwischen zwei Phasen, Helligkeit ${bright(plain).toFixed(3)} → ${bright(cut).toFixed(3)} mit AHD −100 % auf CUTOFF`);
  // a modulator at 0 % builds no nodes; raising the amount on a voice that already exists rebuilds it (MODS page: structural change)
  const p = project(); p.instruments[0x30] = withMod('adsr', 'volume', 128, env); migrateProject(p);
  const { off, e } = await engineFor(p, 1.2);
  const v = e.voice(0, 0x30);
  const empty = v.modBank?.units?.[0] === null;
  p.instruments[0x30].mods[0].amt = 255; e.modsChanged(0x30, true);
  v.noteOn(48, 0.9, 0.05, { glide: 0 }); v.noteOff(0.7);
  const late = 20 * Math.log10(Math.max(1e-6, rmsOf((await off.startRendering()).getChannelData(0), 0.3, 0.6)));
  add(G, 'Modulator bei 0 % kostet nichts und wirkt, sobald der Betrag steigt', empty && late < base - 40 ? 'ok' : 'fail',
    `bei 0 % ${empty ? 'keine Knoten' : 'Knoten gebaut'}, danach auf +100 %: ${late.toFixed(1)} dB (ohne ${base.toFixed(1)} dB)`);
}

/** SAMPLE pads (SP-404 style): a pad plays its own sample; TUNE in semitones; DECAY FF plays it whole. */
async function samplePadTest() {
  const G = 'Drums';
  const tone = new Float32Array(Math.round(SR * 0.4)); for (let i = 0; i < tone.length; i++) tone[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
  const run = async (tune, decay) => {
    const p = project(); const k = kitPreset('909 KIT');
    Object.assign(k.pads[3], { model: SAMPLE_MODEL, sample: 'T5' }); Object.assign(k.pads[3].p, { tune, decay, attack: 0, hold: 0, cutoff: 255, envmod: 0, drive: 0 });
    p.instruments[0x30] = k; migrateProject(p);
    const { off, e } = await engineFor(p, 1);
    e.samples.entries.set('T5', { id: 'T5', name: 'TONE', src: 'U', root: 60, sr: SR, ch: [tone, tone] });
    e.drum(0, 0x30, 3, 0.05, 0.9);
    return (await off.startRendering()).getChannelData(0).subarray(LAT);
  };
  const whole = await run(128, 255), up = await run(128 + 64, 255), short = await run(128, 60);
  const zc = (d, a, z) => { let n = 0; for (let i = Math.floor(a * SR) + 1; i < z * SR; i++) if (d[i - 1] < 0 && d[i] >= 0) n++; return n / (z - a); };
  const f0 = zc(whole, 0.1, 0.3), f1 = zc(up, 0.08, 0.2);
  const lenWhole = rmsOf(whole, 0.4, 0.44) > 0.01 && rmsOf(whole, 0.5, 0.6) < 1e-4, cut = rmsOf(short, 0.35, 0.44) < rmsOf(whole, 0.35, 0.44) / 10;
  const ok = Math.abs(f0 - 440) < 10 && Math.abs(f1 - 880) < 20 && lenWhole && cut;
  add(G, 'SAMPLE-Pad: spielt sein Sample, TUNE in Halbtönen, DECAY FF ganz', ok ? 'ok' : 'fail',
    `Tonhöhe ${f0.toFixed(0)} Hz, TUNE +12 ST: ${f1.toFixed(0)} Hz; ganz gespielt bis 0,45 s: ${lenWhole}; kurzes DECAY schneidet ab: ${cut}`);
}

/** SLICES FREE: slice points at the hits of a sample, per instrument; notes from C-4 play them. */
async function freeSlicesTest() {
  const G = 'Sampler';
  const hits = [0.1, 0.35, 0.6, 0.85];
  const d = new Float32Array(SR);
  for (const h of hits) for (let i = 0; i < SR * 0.08; i++) d[Math.round(h * SR) + i] = 0.6 * Math.exp(-i / (SR * 0.02)) * Math.sin(i * 0.3);
  const cuts = detectHits([d, d], SR);
  const near = hits.every((h, k) => Math.abs(cuts[k + 1] - h) < 0.006) && cuts[0] === 0 && cuts.length === 5;
  const p = project();
  const { e } = await engineFor(p, 0.2);
  e.samples.entries.set('T4', { id: 'T4', name: 'HITS', src: 'U', root: 60, sr: SR, ch: [d, d] });
  Object.assign(p.instruments[6], { sample: 'T4' });
  Object.assign(p.instruments[6].p, { slice: SLICE_FREE, play: 0 });
  const v = e.voice(0, 6), buf = e.samples.buffer(e.ctx, 'T4', false);
  const r2 = v.region(buf, 62), r9 = v.region(buf, 69);
  const own = Array.isArray(p.instruments[6].cuts) && p.instruments[6].cutsFor === 'T4';
  add(G, 'SLICES FREE: Slices an den Anschlägen, pro Instrument gespeichert', near && own && Math.abs(r2.start - 0.35) < 0.006 && Math.abs(r2.len - 0.25) < 0.012 && r9 === null ? 'ok' : 'fail',
    `gefunden ${cuts.map((x) => x.toFixed(3)).join(', ')}; D-4 spielt ab ${r2?.start.toFixed(3)} s für ${r2?.len.toFixed(3)} s; A-4 (Slice 10) ${r9 === null ? 'stumm' : 'spielt'}`);
}

/** FM FEEDBACK: operator 4 on itself; 0 = a sine as before, more = brighter (towards a saw). */
async function fmFeedbackTest() {
  const G = 'Neue Instrumente';
  const shape = feedbackShape(1.5);
  // second harmonic of the wave shape relative to the fundamental (a saw has 0.5)
  const harm = (h) => { let c = 0, s = 0; for (let k = 0; k < shape.length; k++) { const w = (2 * Math.PI * h * k) / shape.length; c += shape[k] * Math.cos(w); s += shape[k] * Math.sin(w); } return Math.hypot(c, s); };
  const r2 = harm(2) / harm(1);
  const organ = (fb) => { const f = FM_PRESETS[0](); Object.assign(f.p, { algo: 6, l1: 0, l2: 0, l3: 0, l4: 255, fb, a: 0, s: 255 }); return f; };
  const bright = (d) => { let x = 0, y = 0; for (let i = Math.floor(0.1 * SR); i < 0.5 * SR; i++) { x += d[i] * d[i]; y += (d[i] - d[i - 1]) ** 2; } return Math.sqrt(y / x); };
  const b0 = bright(await renderInst(organ(0), 48)), b1 = bright(await renderInst(organ(255), 48));
  add(G, 'FM FEEDBACK: Operator 4 wird obertonreicher', r2 > 0.3 && b1 > b0 * 2 ? 'ok' : 'fail',
    `Wellenform bei voller Rückkopplung: 2. Harmonische ${r2.toFixed(2)} der Grundwelle (Sägezahn 0,50); Helligkeit ${b0.toFixed(3)} → ${b1.toFixed(3)}`);
}

/** Drum pad amp envelope (as on drum machines): ATTACK fades the hit in, HOLD keeps the body up; 0 = as before. */
async function drumEnvTest() {
  const G = 'Neue Instrumente';
  const render = async (attack, hold) => {
    const p = project(); const k = kitPreset('909 KIT'); Object.assign(k.pads[0].p, { attack, hold }); p.instruments[0x30] = k; migrateProject(p);
    const { off, e } = await engineFor(p, 0.8);
    e.drum(0, 0x30, 0, 0.05, 0.9); // the kick
    return (await off.startRendering()).getChannelData(0).subarray(LAT);
  };
  const plain = await render(0, 0), slow = await render(140, 0), held = await render(0, 170);
  const r = (d, a, b) => rmsOf(d, a, b);
  let t0 = 0.05; for (let i = 0; i < plain.length; i++) if (Math.abs(plain[i]) > 1e-4) { t0 = i / SR; break; } // the hit's onset
  const first = (d) => r(d, t0, t0 + 0.005), late = (d) => r(d, t0 + 0.25, t0 + 0.35);
  const ok = first(slow) < first(plain) / 4 && late(held) > late(plain) * 2;
  add(G, 'Drum-Pad: ATTACK blendet ein, HOLD hält den Körper', ok ? 'ok' : 'fail',
    `erste 5 ms nach dem Anschlag: ohne ${db(first(plain)).toFixed(0)} dB, ATTACK 8C ${db(first(slow)).toFixed(0)} dB;  0,25–0,35 s danach: ohne ${db(late(plain)).toFixed(0)} dB, HOLD AA ${db(late(held)).toFixed(0)} dB`);
}

/** Drum kit FILTER (INST): a lower CUT makes every pad darker; at FF nothing changes. */
async function kitFilterTest() {
  const G = 'Neue Instrumente';
  const render = async (cut) => {
    const p = project(); const k = kitPreset('909 KIT'); k.p = { cutoff: cut, reso: 0 }; p.instruments[0x30] = k; migrateProject(p);
    const { off, e } = await engineFor(p, 0.6);
    e.drum(0, 0x30, 2, 0.05, 0.9); // the snare: plenty of highs
    return (await off.startRendering()).getChannelData(0);
  };
  const br = (d) => { let x = 0, y = 0; for (let i = Math.floor(0.05 * SR); i < 0.3 * SR; i++) { x += d[i] * d[i]; y += (d[i] - d[i - 1]) ** 2; } return Math.sqrt(y / Math.max(x, 1e-12)); };
  const open = br(await render(255)), dark = br(await render(90));
  add(G, 'Drumkit: FILTER CUT dunkelt alle Pads ab', dark < open * 0.5 ? 'ok' : 'fail', `Helligkeit Snare bei FF ${open.toFixed(3)}, bei 5A ${dark.toFixed(3)}`);
}

/** Stop: tape hiss of CASSETTE goes silent, effects fade out instead of hissing on. */
/** E / X / Y land on the audio clock at the step's time, even when planned well ahead (offline: before rendering). */
async function fxClockTest() {
  const G = 'Timing';
  const p = project();
  p.fx[0].slots[0] = fxSlot('filterdrive', true, [255, 0, 0]);
  p.fx[0].slots[1] = fxSlot('isolator', false, [0, 0, 0]);
  const { off, e } = await engineFor(p, 1.4);
  // a steady 440 Hz sine, so the level measurement does not beat
  const tone = new Float32Array(SR * 2); for (let i = 0; i < tone.length; i++) tone[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
  e.samples.entries.set('T2', { id: 'T2', name: 'TONE', src: 'U', root: 60, sr: SR, ch: [tone, tone] });
  Object.assign(p.instruments[6], { sample: 'T2' });
  Object.assign(p.instruments[6].p, { slice: 0, play: 0, a: 0, d: 255, s: 255, fmode: 0 });
  const v = e.voice(0, 6);
  v.noteOn(60, 0.9, 0.05, { glide: 0 });
  e.fxCommand(0, 'FXA', 0, 0.5);     // cutoff all the way down at 0.5 s
  e.fxCommand(0, 'FXO', 0x11, 0.9);  // slot B (all bands killed) on at 0.9 s
  const d = (await off.startRendering()).getChannelData(0);
  // when does the level start to fall (1 dB below what it was)? 1 ms steps, 4 ms windows
  const drop = (from, ref) => { for (let t = from; t < from + 0.3; t += 0.001) if (rmsOf(d, t, t + 0.004) < ref * 0.89) return t + 0.004; return null; };
  const r1 = rmsOf(d, 0.3, 0.48), r2 = rmsOf(d, 0.75, 0.88);
  const x = drop(0.4, r1), en = drop(0.8, r2);
  // X glides the cutoff (12 ms time constant, as a knob turn): it starts at 0.5 s and is through by 0.6 s
  const early = rmsOf(d, 0.44, 0.5) >= r1 * 0.97 && rmsOf(d, 0.84, 0.9) >= r2 * 0.97;
  const ok = early && x !== null && en !== null && x >= 0.5 && x <= 0.6 && en >= 0.9 && en <= 0.92;
  add(G, 'Befehle FXA und FXO wirken genau zum Step, auch weit im Voraus geplant', ok ? 'ok' : 'fail',
    `X für 0,500 s geplant, der Pegel fällt ab ${x === null ? 'nie' : x.toFixed(3) + ' s'}; E für 0,900 s, wirkt ab ${en === null ? 'nie' : en.toFixed(3) + ' s'}; vorher unverändert: ${early}`);
}

/** WAV export: renders through the real sequencer offline; loop length exact and seamless, song tails, stems, 24 bit WAV. */
async function exportTest() {
  const G = 'Export';
  const p = project({ fx: true });
  // one song row is enough here: keep the renders short
  p.song = p.song.map((r, i) => (i === 0 ? r : r.map(() => null)));
  const sd = 60 / p.bpm / 4, steps = songSteps(p), lib = new Engine(p, new OfflineAudioContext(2, 128, SR)).samples;
  const t0 = performance.now();
  const loop = await renderAudio(p, { loops: 1, end: 'seamless', samples: lib, sampleRate: SR, raw: true });
  const ms = performance.now() - t0;
  const L = loop.channels[0], n = Math.round(steps * sd * SR);
  // seamless: the loop's end goes into its own start without a jump bigger than ordinary sample steps
  const typicalStep = (d) => { const x = []; for (let i = 1; i < d.length; i += 7) x.push(Math.abs(d[i] - d[i - 1])); x.sort((a, b) => a - b); return x[Math.floor(x.length * 0.99)]; };
  const typical = typicalStep(L);
  const wrap = Math.abs(L[L.length - 1] - L[0]); // the loop's end into its own start
  const peak = (ch) => ch.reduce((m, d) => Math.max(m, d.reduce((x, v) => Math.max(x, Math.abs(v)), 0)), 0);
  const lp = peak(loop.channels);
  add(G, 'WAV nahtlos (1 Loop): Länge exakt, nahtlos, Spitzen unter -1 dBFS', L.length === n && wrap <= 3 * typical && lp <= LIMIT_CEILING + 1e-4 && lp > 0.01 ? 'ok' : 'fail',
    `${L.length} von ${n} Samples (${steps} Steps), Abweichung an der Naht ${wrap.toFixed(4)} (Sample-Schritte typisch bis ${typical.toFixed(4)}), Spitze ${db(lp).toFixed(1)} dBFS, ${(ms / 1000).toFixed(1)} s für ${(2 * n / SR).toFixed(1)} s Audio`);
  const song = await renderAudio(p, { loops: 1, end: 'ring', samples: lib, sampleRate: SR });
  const S = song.channels[0], end = rmsOf(S, S.length / SR - 0.02, S.length / SR);
  add(G, 'WAV ausklingend: ganzer Song, Ausklang bis zur Stille', S.length >= n && end < 0.001 && peak(song.channels) <= LIMIT_CEILING + 1e-4 ? 'ok' : 'fail',
    `${(S.length / SR).toFixed(2)} s für ${(n / SR).toFixed(2)} s Song, letzte 20 ms ${db(end).toFixed(0)} dB`);
  // loops: 3 passes seamless are exactly 3 times one pass, and still wrap without a seam
  const three = await renderAudio(p, { loops: 3, end: 'seamless', samples: lib, sampleRate: SR });
  const T3 = three.channels[0], wrap3 = Math.abs(T3[T3.length - 1] - T3[0]);
  const n3 = Math.round(3 * steps * sd * SR); // three passes, on the sample (not three rounded passes)
  add(G, 'LOOPS: 3 Durchläufe nahtlos = genau 3 × die Länge, ohne Naht', T3.length === n3 && wrap3 <= 3 * typicalStep(T3) ? 'ok' : 'fail',
    `${T3.length} von ${n3} Samples, Naht ${wrap3.toFixed(4)}`);
  const tracks = tracksInSong(p);
  const stems = [];
  for (const t of tracks.slice(0, 2)) stems.push(await renderAudio(p, { stem: t, samples: lib, sampleRate: SR }));
  const quiet = p.song[0].findIndex((c) => c === null);
  const none = quiet >= 0 ? await renderAudio(p, { stem: quiet, samples: lib, sampleRate: SR }) : null;
  const stemOk = stems.length === Math.min(2, tracks.length) && stems.every((x) => peak(x.channels) > 0.005) && (!none || peak(none.channels) < 1e-6);
  const fw = decodeWav(encodeWav(stems[0].channels, SR, { float: true }));
  const fl = fw.float && fw.bits === 32 && fw.channels[1].every((x, i) => x === stems[0].channels[1][i]);
  add(G, 'WAV CHANNELS einzeln: jede Spur für sich, leere Spur still, 32 Bit Float ohne Verlust', stemOk && fl ? 'ok' : 'fail',
    `Spuren mit Chains: ${tracks.map((t) => t + 1).join(', ')}; Spitzen ${stems.map((x) => db(peak(x.channels)).toFixed(1)).join(' / ')} dBFS${none ? `, leere Spur ${quiet + 1}: ${db(peak(none.channels) || 1e-9).toFixed(0)} dB` : ''}`);
  // chosen channels in one file: a muted track is heard when it is chosen; a choice of a track without chains is silent
  const pm = JSON.parse(JSON.stringify(p));
  pm.tracks[tracks[0]].mute = true;
  const chosenMuted = await renderAudio(pm, { only: [tracks[0]], samples: lib, sampleRate: SR });
  const chosenQuiet = quiet >= 0 ? await renderAudio(p, { only: [quiet], samples: lib, sampleRate: SR }) : null;
  // the whole mix keeps mute: all heard tracks muted, nothing may leak (not even at the first step)
  const allMuted = JSON.parse(JSON.stringify(p));
  allMuted.tracks.forEach((t) => { t.mute = true; });
  const mutedMix = await renderAudio(allMuted, { samples: lib, sampleRate: SR });
  add(G, 'WAV CHANNELS zusammen: gewählte Spur klingt (auch stumm geschaltet), leere still; Mix hält MUTE ab dem ersten Sample',
    peak(chosenMuted.channels) > 0.005 && (!chosenQuiet || peak(chosenQuiet.channels) < 1e-6) && peak(mutedMix.channels) < 1e-6 ? 'ok' : 'fail',
    `gewählt und stumm: ${db(peak(chosenMuted.channels)).toFixed(1)} dBFS; leer gewählt: ${chosenQuiet ? db(peak(chosenQuiet.channels) || 1e-9).toFixed(0) : '-'} dB; Mix alles stumm: ${db(peak(mutedMix.channels) || 1e-9).toFixed(0)} dB`);
  // the whole song: two blocks with an empty row between them play one after another. Track b plays only in the
  // second block: in its stem it is silent for the first block and sounds after it
  const pb = JSON.parse(JSON.stringify(p));
  const b = tracks[tracks.length - 1];
  pb.song[2] = pb.song[0].map((c, t) => (t === b ? c : null));
  pb.song[0][b] = null;
  const blocks = songBlocks(pb), first = songSteps({ ...pb, song: pb.song.map((r, i) => (i === 0 ? r : r.map(() => null))) }), all = songSteps(pb);
  const sb = await renderAudio(pb, { stem: b, samples: lib, sampleRate: SR });
  const firstEnd = first * sd;
  const inFirst = rmsOf(sb.channels[0], 0, firstEnd - 0.05), inSecond = rmsOf(sb.channels[0], firstEnd + 0.02, all * sd);
  add(G, 'Ganzer Song: zwei Blöcke mit Leerzeile dazwischen spielen nacheinander', blocks.length === 2 && sb.channels[0].length >= Math.round(all * sd * SR) && inFirst < 1e-5 && inSecond > 1e-3 ? 'ok' : 'fail',
    `${blocks.length} Blöcke, ${all} Steps (erster Block ${first}); Spur ${b + 1} nur im zweiten Block: im ersten ${db(inFirst || 1e-9).toFixed(0)} dB, im zweiten ${db(inSecond || 1e-9).toFixed(0)} dB, Länge ${(sb.channels[0].length / SR).toFixed(2)} s`);
  // plan: an empty song, and too many loops for 10 minutes
  const empty = renderPlan({ ...p, song: p.song.map((r) => r.map(() => null)) });
  const big = renderPlan(p, { loops: 16 }), mx = renderPlan(p).maxLoops;
  add(G, 'Plan: leerer Song gemeldet, höchstens 16 Loops und 10 Minuten', empty.error === 'THE SONG IS EMPTY' && mx >= 1 && mx <= 16 && (mx < 16 ? !!big.error : !big.error) ? 'ok' : 'fail',
    `leer: ${empty.error}; 1 Durchlauf ${(renderPlan(p).seconds).toFixed(1)} s, höchstens ${mx} Loops`);
  // the other sample rate than the tests' own (44.1 kHz): rate and length follow
  const r48 = await renderAudio(p, { loops: 1, end: 'seamless', samples: lib, sampleRate: 48000 });
  add(G, 'Abtastrate 48 kHz (die Tests laufen mit 44,1): Rate und Länge', r48.sampleRate === 48000 && r48.channels[0].length === Math.round(steps * sd * 48000) ? 'ok' : 'fail',
    `${r48.sampleRate} Hz, ${r48.channels[0].length} von ${Math.round(steps * sd * 48000)} Samples`);
  const wav = decodeWav(encodeWav(loop.channels, SR));
  let err = 0; for (let i = 0; i < L.length; i += 3) err = Math.max(err, Math.abs(wav.channels[0][i] - L[i]));
  add(G, 'WAV-Datei: 24 Bit, Abtastrate, Inhalt', wav.bits === 24 && wav.sampleRate === SR && wav.channels[0].length === L.length && err < 2e-7 ? 'ok' : 'fail',
    `${wav.bits} Bit, ${wav.sampleRate} Hz, größte Abweichung ${err.toExponential(1)}`);
  // 16 bit: dithered (TPDF, ±1 LSB), so at most 1.5 LSB from the original; the same bytes on every export
  const w16 = encodeWav(loop.channels, SR, { bits: 16 }), d16 = decodeWav(w16);
  let e16 = 0; for (let i = 0; i < L.length; i += 3) e16 = Math.max(e16, Math.abs(d16.channels[0][i] - L[i]));
  const again = new Uint8Array(encodeWav(loop.channels, SR, { bits: 16 }));
  const same = new Uint8Array(w16).every((x, i) => x === again[i]);
  add(G, 'WAV-Datei: 16 Bit mit Dither', d16.bits === 16 && d16.channels[0].length === L.length && e16 <= 1.5 / 32767 && e16 > 0 && same ? 'ok' : 'fail',
    `${d16.bits} Bit, größte Abweichung ${(e16 * 32767).toFixed(2)} LSB, gleich bei jedem Export: ${same}`);
}

async function fxStopTest() {
  const G = 'Stopp';
  const p = project();
  p.fx[0].slots[0] = fxSlot('cassette', true, [160, 255, 100]);
  const { off, e } = await engineFor(p, 3);
  e.fxTransport(true);
  off.suspend(1.0).then(() => { e.fxTransport(false); off.resume(); });
  const d = (await off.startRendering()).getChannelData(0);
  const before = rmsOf(d, 0.5, 0.95), after = rmsOf(d, 2.2, 2.9);
  const db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(0) : '-INF');
  add(G, 'CASSETTE: Rauschen läuft beim Spielen, nach Stopp still', before > 0.002 && after < before / 100 ? 'ok' : 'fail', `vor Stopp ${db(before)} dB, 1,2 s danach ${db(after)} dB`);
}

/** New commands: H (hop), T (tempo), B (pitch down), L (level slide), O (sample offset). */
async function newCommandsTest() {
  const G = 'Befehle';
  const one = (fxAt) => {
    const p = project();
    p.phrases[0x00] = Array.from({ length: 16 }, (_, k) => ({ n: 48 + k, v: 0x60, i: 2, fx: [fxAt(k), null, null] }));
    p.chains[0x00] = Array.from({ length: 16 }, (_, k) => (k === 0 ? { p: 0x00, t: 0 } : { p: null, t: 0 }));
    p.song = p.song.map((r, i) => (i === 0 ? [0x00, null, null, null, null, null, null, null] : r.map(() => null)));
    const log = [], e = stubEngine(p, log), pl = new Player(p, e);
    pl.start({ mode: 'song', row: 0 }); pl.stopClock();
    while (e.now < 2.5) { pl.schedule(); e.now += 0.05; }
    pl.worker?.terminate();
    return { p, log, notes: log.filter((x) => x.on === 0).map((x) => x.n - 48), times: log.filter((x) => x.on === 0).map((x) => x.t) };
  };
  const h = one((k) => (k === 3 ? { c: 'HOP', a: 0x00 } : null)).notes.slice(0, 16).join('');
  const h1 = one((k) => (k === 3 ? { c: 'HOP', a: 0x10 } : null)).notes.slice(0, 10).join(',');
  add(G, 'HOP: springt im Phrasen-Step, mit Zähler nur so oft', h === '0123012301230123' && h1 === '0,1,2,3,0,1,2,3,4,5' ? 'ok' : 'fail', `H00 auf Step 3: ${h}; H10: ${h1}`);
  const t = one((k) => (k === 4 ? { c: 'TPO', a: 120 } : null));
  // two steps apart (even to even), so swing does not count
  const d1 = (t.times[2] - t.times[0]) / 2, d2 = (t.times[8] - t.times[6]) / 2;
  add(G, 'TPO: ab dem nächsten Step gilt das neue Tempo', t.p.bpm === 120 && Math.abs(d2 - 0.125) < 1e-6 && Math.abs(d1 - 60 / project().bpm / 4) < 1e-6 ? 'ok' : 'fail', `Step vorher ${(d1 * 1000).toFixed(1)} ms, nachher ${(d2 * 1000).toFixed(1)} ms (120 BPM = 125 ms)`);
  // Q: chords on up to 4 voices; the next plain note lets the extra voices go
  const q = one((k) => (k === 0 ? { c: 'CHD', a: 0x20 } : k === 1 ? { c: 'CHD', a: 0x41 } : null)).log;
  const ons = q.filter((x) => x.on === 0);
  const step0 = ons.filter((x) => x.t === ons[0].t).map((x) => x.n - 48), step1 = ons.filter((x) => x.t === ons[3].t).map((x) => x.n - 49);
  const offs = q.filter((x) => x.off === 0 && x.k > 0 && x.t === ons[7]?.t).length;
  add(G, 'CHD: Akkord auf bis zu 4 Stimmen, Umkehrung, danach Ausklang', step0.join(',') === '0,3,7' && step1.join(',') === '4,7,11,12' && offs === 3 ? 'ok' : 'fail',
    `Q20 (Moll): ${step0.join(' ')}; Q41 (Maj7, 1. Umkehrung): ${step1.join(' ')}; Stimmen, die beim nächsten Einzelton loslassen: ${offs}`);
  const b = one((k) => (k === 0 ? { c: 'PDN', a: 5 } : null)).log.find((x) => x.slide === 0);
  add(G, 'PDN: gleitet abwärts', b?.semis === -5 ? 'ok' : 'fail', `slide ${b?.semis}`);
  // L and O with sound: a sampler, a sample that is silent in its first half and a tone in the second
  const half = new Float32Array(SR * 2); for (let i = SR; i < half.length; i++) half[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
  const play = async (fxs) => {
    const p = project();
    const { off, e } = await engineFor(p, 1.2);
    e.samples.entries.set('T3', { id: 'T3', name: 'HALF', src: 'U', root: 60, sr: SR, ch: [half, half] });
    Object.assign(p.instruments[6], { sample: 'T3' });
    Object.assign(p.instruments[6].p, { slice: 0, play: 0, a: 0, d: 255, s: 255, fmode: 0 });
    const pl = new Player(p, e); pl.worker?.terminate();
    pl.trigger(0, { n: 60, v: 0x7f, i: 6, fx: [fxs[0] ?? null, fxs[1] ?? null, null] }, 0, 0.05, 1.0);
    return (await off.startRendering()).getChannelData(0);
  };
  const o0 = await play([]), o80 = await play([{ c: 'OFS', a: 0x80 }]), l0 = await play([{ c: 'OFS', a: 0x80 }, { c: 'VSL', a: 0x00 }]);
  const r = (d, a, z) => rmsOf(d, a, z);
  const oOk = r(o0, 0.15, 0.45) < 1e-4 && r(o80, 0.15, 0.45) > 0.01;
  add(G, 'OFS: Sample startet weiter hinten', oOk ? 'ok' : 'fail', `ohne O: ${db(r(o0, 0.15, 0.45) || 1e-9).toFixed(0)} dB (stille Hälfte), O80: ${db(r(o80, 0.15, 0.45)).toFixed(0)} dB (Ton)`);
  // L00 over a step of 1 s: the volume glides from full to nothing
  const early = r(l0, 0.1, 0.2) / r(o80, 0.1, 0.2), late = r(l0, 0.97, 1.03) / r(o80, 0.97, 1.03);
  add(G, 'VSL: Lautstärke gleitet im Step zum Wert', early > 0.6 && late < 0.12 ? 'ok' : 'fail', `nach 0,1 s ${db(early).toFixed(1)} dB, am Step-Ende ${db(late).toFixed(1)} dB gegenüber ohne L`);
}

/** Swing per track (MIXER SW): a track with its own swing moves its odd steps, the others follow the project. */
async function trackSwingTest() {
  const G = 'Sequencer';
  const p = project();
  p.swing = 50; p.tracks[1].swing = 75;
  p.phrases[0x00] = Array.from({ length: 16 }, () => ({ n: 48, v: 0x60, i: 2, fx: [null, null, null] }));
  p.phrases[0x01] = Array.from({ length: 16 }, () => ({ n: 48, v: 0x60, i: 2, fx: [null, null, null] }));
  p.chains[0x00] = Array.from({ length: 16 }, (_, k) => (k === 0 ? { p: 0x00, t: 0 } : { p: null, t: 0 }));
  p.chains[0x01] = Array.from({ length: 16 }, (_, k) => (k === 0 ? { p: 0x01, t: 0 } : { p: null, t: 0 }));
  p.song = p.song.map((r, i) => (i === 0 ? [0x00, 0x01, null, null, null, null, null, null] : r.map(() => null)));
  const log = [], e = stubEngine(p, log), pl = new Player(p, e);
  pl.start({ mode: 'song', row: 0 }); pl.stopClock();
  while (e.now < 1) { pl.schedule(); e.now += 0.05; }
  pl.worker?.terminate();
  const sd = e.stepDur(), on = (tr) => log.filter((x) => x.on === tr).map((x) => x.t);
  const a = on(0), b = on(1);
  const off0 = a[1] - a[0], off1 = b[1] - b[0];
  const ok = Math.abs(off0 - sd) < 1e-6 && Math.abs(off1 - sd * 1.5) < 1e-6 && Math.abs(b[2] - b[0] - 2 * sd) < 1e-6;
  add(G, 'Swing pro Spur: eigene Spur verschiebt jeden zweiten Step, die andere folgt dem Projekt', ok ? 'ok' : 'fail',
    `Abstand Step 1→2: Spur 1 ${(off0 / sd).toFixed(2)} Steps (Projekt 50 %), Spur 2 ${(off1 / sd).toFixed(2)} Steps (eigene 75 %)`);
}

/** Auditioning right after a stop: the effects of its track and the master come back at once (no damping). */
async function previewAfterStopTest() {
  const G = 'Stopp';
  const run = async (stop) => {
    const p = project();
    p.fx[0].slots[0] = fxSlot('filterdrive', true, [200, 0, 0]);
    const tone = new Float32Array(SR * 2); for (let i = 0; i < tone.length; i++) tone[i] = 0.5 * Math.sin((2 * Math.PI * 440 * i) / SR);
    const { off, e } = await engineFor(p, 1);
    e.samples.entries.set('T2', { id: 'T2', name: 'TONE', src: 'U', root: 60, sr: SR, ch: [tone, tone] });
    Object.assign(p.instruments[6], { sample: 'T2' });
    Object.assign(p.instruments[6].p, { slice: 0, play: 0, a: 0, d: 255, s: 255, fmode: 0 });
    e.fxTransport(true);
    e.unlock = () => {}; // (it wakes a sleeping device: here the render would run on before the sound is there)
    off.suspend(0.2).then(() => { if (stop) e.fxTransport(false); e.preview(6, 60); off.resume(); });
    const d = (await off.startRendering()).getChannelData(0);
    return rmsOf(d, 0.3, 0.5);
  };
  const ref = await run(false), after = await run(true);
  const diff = 20 * Math.log10(after / ref);
  add(G, 'Vorhören direkt nach dem Stopp: nicht gedämpft', Math.abs(diff) < 1 ? 'ok' : 'fail', `${diff.toFixed(1)} dB gegenüber Vorhören ohne Stopp`);
}

async function demosTest() {
  const G = 'Demo-Songs';
  for (const d of DEMOS) {
    // the whole arrangement through the sequencer: every track has to play notes
    const p = d.make();
    migrateProject(p);
    const log = [];
    const e = stubEngine(p, log);
    const pl = new Player(p, e);
    pl.start({ mode: 'song', row: 0 });
    pl.stopClock();
    const counts = Array(8).fill(0);
    const orig = pl.playStep.bind(pl);
    pl.playStep = (t, sd) => { const r = orig(t, sd); pl.events[pl.events.length - 1].notes.forEach((n, tr) => { if (n) counts[tr]++; }); return r; };
    const rows = p.song.findIndex((r) => r.every((c) => c === null));
    const len = rows * 4 * 16 * e.stepDur();
    while (e.now < len) { pl.schedule(); e.now += 0.05; }
    pl.worker?.terminate();
    // 10 s of real sound with all effects
    seed(5);
    const p2 = d.make();
    migrateProject(p2);
    const { buf } = await renderSong(p2, 10);
    const lv = inspect(buf);
    let sum = 0, n = 0;
    for (let c = 0; c < 2; c++) { const x = buf.getChannelData(c); for (let i = 0; i < x.length; i += 4) { sum += x[i] * x[i]; n++; } }
    const rms = db(Math.sqrt(sum / n));
    const silent = counts.map((c, i) => (c ? null : p.tracks[i].name)).filter(Boolean);
    const ok = !lv.bad && lv.peak <= 1 && lv.peak > 0.05 && !silent.length && rms > -30;
    add(G, d.name, ok ? 'ok' : 'fail', `${p.bpm} BPM, ${(len).toFixed(0)} s; Noten je Spur ${counts.join('/')}${silent.length ? ` (stumm: ${silent.join(', ')})` : ''}; Spitze ${db(lv.peak).toFixed(1)} dBFS, RMS ${rms.toFixed(1)} dBFS`);
  }
}

/**
 * The demo songs are numbered as a good example: track n uses chains, phrases and instruments n0–n9; what
 * several tracks share keeps the number of the leftmost. Each has a tour track: not drums, one chain through
 * the whole song, one phrase in it.
 */
function demoNumbersTest() {
  const G = 'Demo-Songs';
  for (const d of DEMOS) {
    const p = migrateProject(d.make());
    const bad = [];
    const first = { c: {}, p: {}, i: {} }; // the leftmost track that uses each number
    for (let t = 0; t < 8; t++) for (const row of p.song) {
      const c = row[t];
      if (c === null) continue;
      first.c[c] ??= t;
      for (const r of p.chains[c]) if (r.p !== null) { first.p[r.p] ??= t; for (const st of p.phrases[r.p]) if (st.i !== null) first.i[st.i] ??= t; }
    }
    for (const [kind, map] of Object.entries(first)) for (const [id, t] of Object.entries(map)) {
      const n = Number(id);
      if (n < (t + 1) * 16 || n > (t + 1) * 16 + 9) bad.push(`${kind} ${n.toString(16)} on track ${t + 1}`);
    }
    const tt = tourTrack(p);
    const ok = !bad.length && tt >= 0;
    add(G, `${d.name}: Nummern je Spur, Tour-Spur`, ok ? 'ok' : 'fail', ok ? `Tour-Spur ${tt + 1} ${p.tracks[tt].name}` : `${bad.slice(0, 4).join('; ')}${tt < 0 ? '; keine Tour-Spur' : ''}`);
  }
}

/** Factory songs plus the playable acoustic examples from the manual. */
async function demoCoverageTest() {
  const G = 'Demo-Songs';
  const seen = new Map();
  const mark = (k, who) => { if (!seen.has(k)) seen.set(k, new Set()); seen.get(k).add(who); };
  const songs = [...DEMOS, { name: 'LONG TIDES', make: longTides }]; // (long phrases, grains, groups, bank B)
  for (const d of songs) {
    const p = migrateProject(d.make()), w = d.name;
    const fxOn = new Set();
    p.tracks.forEach((t, tr) => { if (t.groove) mark(p.grooves[t.groove].t.join() === (['7,5', '8,4', '9,3', '5,7'][t.groove - 1] ?? '') ? 'GROOVE (VORLAGE)' : 'GROOVE (EIGENER)', w); if (t.swing !== null && t.swing !== undefined) mark('SWING PRO SPUR', w); });
    for (const [pid, ph] of Object.entries(p.phrases)) for (const st of ph) for (const f of st.fx) {
      if (!f) continue;
      mark(`BEFEHL ${f.c}`, w);
      if (f.c === 'FXO' && (f.a & 15)) for (const [, row] of Object.entries(p.song)) row.forEach((cid, tr) => { if (cid !== null && p.chains[cid]?.some((r) => r.p === +pid)) fxOn.add(p.fx[chOf(tr)].slots[(f.a >> 4) & 1].type); });
    }
    for (const inst of Object.values(p.instruments)) {
      mark(`TYP ${inst.type.toUpperCase()}`, w);
      if (inst.table) { mark(`TABELLE ${inst.type.toUpperCase()}`, w); mark(inst.tic ? 'TABLE TIC 01-FE' : 'TABLE TIC 00', w); if (inst.table.rows.some((r) => r.fx.some((f) => f?.c === 'HOP'))) mark('HOP IN TABELLE', w); }
      for (const m of inst.mods ?? []) if (m.type !== 'off' && m.amt !== 128) { mark(`MOD ${m.type.toUpperCase()}`, w); mark(`MOD-ZIEL ${m.dest.toUpperCase()}`, w); }
      if (inst.type === 'kit') { for (const pad of inst.pads) mark(`PAD ${DRUM_MODELS[pad.model]}`, w); if ((inst.p?.cutoff ?? 255) < 255) mark('KIT-FILTER', w); if (inst.pads.some((x) => x.p.attack || x.p.hold)) mark('PAD ATTACK/HOLD', w); }
      if (inst.type === 'macry') mark(`MACRYSYN ${MACRY_MODELS[inst.p.model]}`, w);
      if (inst.type === 'fm') mark(`FM ${FM_ALGOS[inst.p.algo]}`, w);
      if (inst.type === 'sampler') { mark(`PLAY ${PLAY_MODES[inst.p.play]}`, w); mark(`SLICES ${['OFF', '4', '8', '16', 'FREE'][inst.p.slice]}`, w); mark(`FILTER ${SAMPLER_FILTERS[inst.p.fmode]}`, w); }
    }
    p.fx.forEach((ch) => ch.slots.forEach((sl) => { if (sl.on || fxOn.has(sl.type)) mark(`EFFEKT ${sl.type.toUpperCase()}`, w); }));
    for (const tm of [...p.turing, ...Object.values(p.machines ?? {})]) if (tm.mode) mark(`TURING ${['', 'PITCH', 'FREE'][tm.mode]}`, w);
    if (Object.keys(p.motion ?? {}).length) mark('MOTION', w);
    if (Object.values(p.chains).some((c) => c.some((r) => r.t))) mark('CHAIN-TRANSPOSE', w);
    if (p.key.scale) mark('TONART', w);
    for (const ph of Object.values(p.phrases)) { if (ph.length > 16) mark('LANGE PHRASE', w); if (ph.length % 16) mark('PHRASE GEGEN DEN TAKT', w); }
    if (p.tracks.some((x) => x.group !== undefined)) mark('GRUPPE', w);
    if (p.song.some((row) => row.slice(8).some((c) => c !== null))) mark('BANK B', w);
  }
  const want = [
    ...Object.keys(COMMANDS).map((c) => `BEFEHL ${c}`),
    ...['SYNTH', 'SAMPLER', 'KIT', 'MACRY', 'FM', 'GRAIN'].map((t) => `TYP ${t}`),
    ...DRUM_MODELS.filter((_, i) => i > 7).map((m) => `PAD ${m}`), ...MACRY_MODELS.map((m) => `MACRYSYN ${m}`), ...FM_ALGOS.map((m) => `FM ${m}`),
    ...PLAY_MODES.map((m) => `PLAY ${m}`), ...['4', '8', '16', 'FREE'].map((m) => `SLICES ${m}`), ...['LP', 'HP', 'BP'].map((m) => `FILTER ${m}`),
    ...MOD_TYPE_ORDER.filter((t) => t !== 'off').map((t) => `MOD ${t.toUpperCase()}`), ...MOD_DESTS.map((d) => `MOD-ZIEL ${d.toUpperCase()}`),
    'TABLE TIC 00', 'TABLE TIC 01-FE', 'TABELLE KIT', 'HOP IN TABELLE', 'GROOVE (VORLAGE)', 'GROOVE (EIGENER)', 'SWING PRO SPUR', 'TURING PITCH', 'TURING FREE',
    'MOTION', 'CHAIN-TRANSPOSE', 'TONART', 'KIT-FILTER', 'PAD ATTACK/HOLD', 'LANGE PHRASE', 'PHRASE GEGEN DEN TAKT', 'GRUPPE', 'BANK B',
    ...Object.keys(FX_DEFS).map((f) => `EFFEKT ${f.toUpperCase()}`),
  ];
  // Test the manual exercises in an isolated sequence. The shipped
  // songs keep their arrangements and the user never loads a test song.
  const text = MANUAL.map(m => m.text).join(' ');
  const strings = runPhrase([
    [0, {n:52, v:104, fx:[{c:'CHD',a:0x50},{c:'STR',a:3},null]}],
    [2, {i:null, fx:[{c:'DMP',a:0xd0},null,null]}],
  ], 1, undefined, 1, p => {p.instruments[2] = ACOUSTIC_PRESETS[0]();});
  if (text.includes('CHD50 STR03') && strings.ons.length>1 &&
      Math.abs(strings.ons[1].t - strings.ons[0].t - 3*strings.sd/32)<1e-6) mark('BEFEHL STR','MANUAL');
  if (text.includes('DMPD0') && strings.all.filter(x=>x.damping===0xd0).length===strings.ons.length &&
      strings.ons.length>1) mark('BEFEHL DMP','MANUAL');
  const sax = runPhrase([
    [0, {n:60, fx:[{c:'BRH',a:0x40},null,null]}],
    [2, {i:null, fx:[{c:'BRH',a:0xcf},null,null]}],
  ], 1, undefined, 1, p => {p.instruments[2] = ACOUSTIC_PRESETS[45]();});
  if (text.includes('BRH40') && text.includes('BRHCF') && sax.ons.length===1 &&
      sax.all.filter(x=>x.breath!=null).slice(0,2).map(x=>x.breath).join()==='64,207') mark('BEFEHL BRH','MANUAL');
  await prepareSinger(migrateProject(Object.assign(createDemo(), { instruments: { 0: singerPresets[0]() } })).instruments[0]);
  const sung = runPhrase([[0, {n:60}], [2, {n:62, fx:[{c:'SYL',a:0},null,null]}], [4, {n:64, fx:[{c:'SYL',a:5},null,null]}]], 1, undefined, 1, p => {p.instruments[2] = singerPresets[0]();});
  if (text.includes('SYL00') && text.includes('SYL05') && sung.ons[1]?.o.tied === true && sung.ons[2]?.o.syl === 4) mark('BEFEHL SYL','MANUAL');
  const missing = want.filter((k) => !seen.has(k));
  add(G, `Funktionen in Demos und Handbuch (${want.length})`, missing.length ? 'fail' : 'ok', missing.length ? `fehlt: ${missing.join(', ')}` : `${want.length} von ${want.length}, in ${songs.length} Songs und den Akustikbeispielen`);
}

function transferTest() {
  const G = 'Export und Import';
  seed(9);
  const p = createDemo();
  migrateProject(p);
  p.name = 'ROUNDTRIP';
  p.instruments[6].sample = 'U07';
  const ch = [0, 1].map(() => Float32Array.from({ length: 30011 }, () => Math.random() * 2 - 1));
  ch[0][5] = -0; ch[1][7] = 1e-38; // signed zero and a denormal must survive too
  const text = makeProjectFile(p, [{ id: 'U07', name: 'TEST', root: 48, sr: 44100, ch }]);
  const back = readProjectFile(text);
  const same = (a, b) => a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const okAudio = back.samples.length === 1 && back.samples[0].ch.every((c, i) => same(c, ch[i])) && back.samples[0].root === 48 && back.samples[0].sr === 44100;
  const okProject = JSON.stringify(back.project) === JSON.stringify(p) && usedUserSamples(p).join() === 'U07';
  remapSamples(back.project, { U07: 'U01' });
  const okMap = back.project.instruments[6].sample === 'U01';
  const taken = new Set(['ROUNDTRIP', 'ROUNDTRIP-2']);
  const okName = freeName('ROUNDTRIP', (n) => taken.has(n)) === 'ROUNDTRIP-3' && freeName('LONGNAME1234', (n) => n === 'LONGNAME1234') === 'LONGNAME12-2';
  let rejects = 0;
  for (const bad of ['no json', '{"format":"other"}', JSON.stringify({ format: 'groovebox-project', version: 99, project: { song: [] } })]) {
    try { readProjectFile(bad); } catch { rejects++; }
  }
  const ok = okAudio && okProject && okMap && okName && rejects === 3;
  add(G, 'Projektdatei hin und zurück', ok ? 'ok' : 'fail',
    `Audio bitgenau: ${okAudio}, Projekt gleich: ${okProject}, Sample-Umschreibung: ${okMap}, freie Namen: ${okName}, fremde Dateien abgelehnt: ${rejects}/3, Datei ${(text.length / 1024).toFixed(0)} KB`);
}

/* ---------- 7. scheduler with a real audio clock (needs a tap) ---------- */

/**
 * Call inside the tap handler, before any await: Safari starts audio only there.
 * Only the bare context is made here; the engine is built after the offline tests,
 * so it cannot fill the shared noise buffers with unseeded random numbers first.
 */
export function prepareScheduler() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC({ latencyHint: 'interactive' });
  ctx.resume?.().catch(() => {});
  return { ctx };
}

export async function schedulerTest({ ctx }, seconds = 6) {
  const G = 'Scheduler';
  Math.random = RANDOM;
  const p = createDemo();
  migrateProject(p);
  const e = new Engine(p, ctx);
  e.unlock();
  const pl = new Player(p, e);
  const head = [];
  const orig = pl.schedule.bind(pl);
  pl.schedule = () => { orig(); if (pl.playing) head.push(pl.next - e.now); };
  await new Promise((r) => setTimeout(r, 300));
  if (e.ctx.state !== 'running') { add(G, 'Vorlauf mit echter Audio-Uhr', 'fail', `AudioContext ${e.ctx.state}: ohne Tippen startet der Browser kein Audio`); return; }
  pl.start({ mode: 'song', row: 0 });
  await new Promise((r) => setTimeout(r, seconds * 1000));
  pl.stop();
  pl.worker?.terminate();
  const s = [...head].sort((a, b) => a - b);
  const min = s[0] ?? 0;
  const skipped = pl.skipped ?? 0;
  const ok = head.length > seconds * 20 && min > 0 && skipped === 0;
  add(G, `Vorlauf mit echter Audio-Uhr (${seconds} s)`, ok ? 'ok' : 'fail', `${head.length} Ticks, kleinster Vorlauf ${(min * 1000).toFixed(0)} ms, ${skipped} Sprünge`);
  await e.ctx.close?.();
}

/* ---------- run ---------- */

/**
 * Noise, reverb and crackle buffers are made once per page and shared. Making them here with a
 * fixed seed keeps every later render identical, in a fresh page and in a repeated run.
 */
async function warmCaches() {
  seed(0);
  const { off } = await engineFor(project({ fx: true }), 0.05);
  noiseBuffer(off);
  await off.startRendering();
}

export async function runOffline() {
  await warmCaches();
  let baseline = null;
  try {
    const res = await fetch(new URL('./baseline.json', import.meta.url), { cache: 'no-store' });
    if (res.ok) baseline = await res.json();
  } catch { /* no baseline */ }
  const instruments = () => instrumentRender(baseline); // named, so ?only=instruments finds it
  const steps = [clickTests, instruments, songTest, migrationTests, hintTests, clipperTest, mapTest, perfTest, toolsTest, turingTest, tableTest, demosTest, demoCoverageTest, demoNumbersTest, newInstTest, knobsTest, acousticTest, acousticModelsTest, kitFilterTest, drumEnvTest, fmFeedbackTest, freeSlicesTest, sampleEditTest, samplePadTest, modsTest, fxClockTest, exportTest, fxStopTest, previewAfterStopTest, trackSwingTest, grooveTest, newCommandsTest, instCommandsTest, transferTest, loadTest];
  // ?only=name1,name2 runs just those steps (by function name), e.g. tests/index.html?auto&only=loadTest
  const only = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('only')?.split(',') : null;
  for (const step of steps) {
    if (only && !only.includes(step.name)) continue;
    try { await step(); } catch (err) { add('Testlauf', step.name || 'Schritt', 'fail', `Abbruch: ${err.message}`); }
  }
  Math.random = RANDOM;
  return results;
}
