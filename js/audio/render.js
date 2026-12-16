// Offline rendering for WAV export: a copy of the project plays through its own Engine and Player
// on an OfflineAudioContext, faster than real time and without touching what you hear.
//
// The render is cut into 50 ms pieces (OfflineAudioContext.suspend): before each piece the
// sequencer plans ahead exactly as it does live and the effects' own timers run, so commands,
// motion, stutter and tails come out as they would while playing. Everything the Player and the
// effects schedule lands on the audio clock (see Engine.fxCommand), so the result is sample-exact.
import { Engine, LIMIT_LOOKAHEAD } from './engine.js';
import { Player } from '../sequencer/player.js';

const PIECE = 0.05;       // seconds between planning steps
const TAIL = 6;           // SONG: how long tails may ring after the last step (silence is cut off)
const MAX_SECONDS = 600;  // longer songs are not rendered (memory on a phone)

/** Song steps of one pass through the block that starts at row (rows with chains, up to the first empty one). */
export function blockSteps(p, row) {
  const pl = { p, rowHasChains: Player.prototype.rowHasChains, rowLength: Player.prototype.rowLength };
  let steps = 0;
  for (let r = row; pl.rowHasChains(r); r++) steps += pl.rowLength(r) * 16;
  return steps;
}

/** First row of the block that row belongs to. */
export function blockStartOf(p, row) { while (row > 0 && (p.song[row - 1] ?? []).some((c) => c !== null)) row--; return row; }

/** Every sample an instrument of the project plays (samplers). */
function samplesOf(p) {
  const ids = new Set();
  for (const i of Object.values(p.instruments ?? {})) {
    if (i?.type === 'sampler' && typeof i.sample === 'string') ids.add(i.sample);
    if (i?.type === 'kit') for (const pad of i.pads ?? []) if (typeof pad?.sample === 'string') ids.add(pad.sample);
  }
  return [...ids];
}

/**
 * What can be rendered: { row, steps, seconds } for kind 'song' (from the first row with chains) or
 * 'loop' (the block at cursorRow), or { error } in upper case for the screen.
 */
export function renderPlan(project, kind, cursorRow = 0) {
  const p = project;
  let row;
  if (kind === 'loop') {
    if (!(p.song[cursorRow] ?? []).some((c) => c !== null)) return { error: 'PUT THE SONG CURSOR ON A ROW WITH CHAINS' };
    row = blockStartOf(p, cursorRow);
  } else {
    row = p.song.findIndex((r) => r.some((c) => c !== null));
    if (row < 0) return { error: 'THE SONG IS EMPTY' };
  }
  const steps = blockSteps(p, row);
  // TPO commands (in phrases and instrument tables) can slow the song down: plan the render for the slowest tempo it may reach
  let slowest = p.bpm;
  const tpo = (fx) => { for (const f of fx ?? []) if (f?.c === 'TPO' && f.a >= 60 && f.a <= 240) slowest = Math.min(slowest, f.a); };
  for (const ph of Object.values(p.phrases ?? {})) for (const st of ph ?? []) tpo(st?.fx);
  for (const inst of Object.values(p.instruments ?? {})) for (const r of inst?.table?.rows ?? []) tpo(r.fx);
  const seconds = (steps * 60) / slowest / 4;
  const total = kind === 'loop' ? 2 * seconds : seconds + TAIL;
  if (total > MAX_SECONDS) return { error: `TOO LONG: ${Math.round(total / 60)} MIN, AT MOST ${MAX_SECONDS / 60}` };
  return { row, steps, seconds };
}

/**
 * Render one pass. opts:
 *   kind: 'song' (one pass from the first row, tails ring out, silence at the end cut off) or
 *         'loop' (the block at cursorRow; the second of two passes, so tails wrap round: loops seamlessly)
 *   stem: null for the whole mix (through the master section and its limiter), or a track 0..7:
 *         that track alone, before the master (no master effects, compressor, reverb or limiter),
 *         so the stems add up to the mix before the master
 *   samples: the live SampleLibrary (its samples are shared, not copied)
 *   sampleRate, onProgress(0..1), raw (tests: also the whole render and where the cut lies)
 * Returns { channels: [left, right], sampleRate } or { error }.
 */
export async function renderAudio(project, { kind = 'song', cursorRow = 0, stem = null, samples = null, sampleRate = 48000, onProgress = () => {}, raw = false, piece = PIECE } = {}) {
  const p = JSON.parse(JSON.stringify(project)); // commands change effect settings while they play
  p.rec = { ...p.rec, click: 0 };
  const plan = renderPlan(p, kind, cursorRow);
  if (plan.error) return plan;
  if (stem !== null) p.tracks.forEach((t) => { t.mute = false; t.solo = false; });
  const passes = kind === 'loop' ? 2 : 1;
  const steps = plan.steps * passes;
  const maxPlay = plan.seconds * passes; // at the slowest tempo (T commands)
  const dur = maxPlay + (kind === 'loop' ? 0.05 : TAIL) + LIMIT_LOOKAHEAD;
  const off = new OfflineAudioContext(2, Math.ceil(dur * sampleRate), sampleRate);

  const e = new Engine(p, off);
  if (samples) {
    for (const id of samplesOf(p)) await samples.ensure(id);
    e.samples = samples;
  }
  e.unlock = () => {}; // no skip back memory, no audio session here
  await e.loadWorklet();
  e.insertLimiter();
  // the effects' own timers (stutter) run with the render, not with the wall clock
  const timers = new Set();
  e.fxEnv.addTimer = (fn) => timers.add(fn);
  e.fxEnv.removeTimer = (fn) => timers.delete(fn);
  for (const c of e.ch) for (const s of c.slots) e.killSlot(s); // built before: build again with those timers
  e.applyAllFx();
  let latency = e.limiter ? Math.round(LIMIT_LOOKAHEAD * sampleRate) : 0;
  if (stem !== null) {
    // only this track, straight out: the master section stays silent
    for (let t = 0; t < 8; t++) { e.ch[t].vol.disconnect(); if (t === stem) e.ch[t].vol.connect(off.destination); }
    latency = 0;
  }

  let now = -0.08; // the player starts 80 ms after "now": the first step comes at 0
  Object.defineProperty(e, 'now', { get: () => now, configurable: true });
  const pl = new Player(p, e);
  pl.worker?.terminate(); pl.worker = null;
  pl.lookahead = piece + 0.07; // the next piece is planned before the render reaches it
  const playStep = pl.playStep.bind(pl);
  let endAt = null, passAt = null;
  pl.playStep = (t, stepDur, odd) => {
    if (pl.stepIndex === plan.steps && passAt === null) passAt = t; // where the second pass starts (loop)
    if (pl.stepIndex < steps) return playStep(t, stepDur, odd);
    if (endAt === null) {
      // the end: notes let go and the effects' own noise stops, tails ring on
      endAt = t;
      for (const v of e.voices.values()) v.noteOff?.(endAt);
      for (const c of e.ch) for (const s of c.slots) s.fx?.transport?.(false, endAt);
    }
    return undefined;
  };
  const ok = pl.start({ mode: 'song', row: plan.row });
  pl.stopClock();
  if (!ok) return { error: 'NOTHING TO PLAY' };
  pl.schedule();

  const total = off.length / sampleRate;
  for (let t = piece; t < total - 0.01; t += piece) {
    off.suspend(t).then(() => {
      now = off.currentTime;
      pl.schedule();
      for (const fn of timers) fn();
      onProgress(now / total);
      off.resume();
    });
  }
  const buf = await off.startRendering();
  pl.playing = false;
  e.samples = null;

  // cut out the pass(es) we want, lined up for the limiter's delay
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  const playTime = endAt ?? maxPlay;
  let from = latency, to;
  if (kind === 'loop') {
    from = latency + Math.round((passAt ?? plan.seconds) * sampleRate);
    to = latency + Math.round(playTime * sampleRate);
  } else {
    // keep the tails up to where they fall under -66 dBFS (at least the whole song), then fade out in 50 ms
    let last = Math.round(playTime * sampleRate) + latency;
    for (let i = ch[0].length - 1; i > last; i--) if (Math.abs(ch[0][i]) > 5e-4 || Math.abs(ch[1][i]) > 5e-4) { last = i; break; }
    to = Math.min(ch[0].length, last + Math.round(0.05 * sampleRate));
  }
  const out = ch.map((d) => d.slice(from, to));
  if (kind === 'loop') {
    // the seam: a note held over the end of the block, or a free-running oscillator, is not in the
    // same phase at the end as at the start. The first 8 ms blend from what really follows the end
    // (the start of a third pass, rendered too) into the start of this one, so the loop wraps smoothly.
    const k = Math.round(0.008 * sampleRate);
    out.forEach((d, c) => {
      for (let i = 0; i < k; i++) {
        const w = 0.5 - 0.5 * Math.cos((Math.PI * i) / k);
        d[i] = (1 - w) * ch[c][to + i] + w * d[i];
      }
    });
  } else {
    const fade = Math.min(Math.round(0.05 * sampleRate), out[0].length - Math.round(playTime * sampleRate));
    for (const d of out) for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  }
  const result = { channels: out, sampleRate, rendered: off.length / sampleRate }; // rendered: seconds computed (a loop is played twice)
  if (raw) Object.assign(result, { raw: ch, from, to });
  return result;
}

/** Tracks that are heard in the block that is rendered: they hold chains there, and mute or solo let them through. */
export function tracksInPlan(project, kind, cursorRow = 0) {
  const plan = renderPlan(project, kind, cursorRow);
  if (plan.error) return [];
  const tr = project.tracks, solo = tr.some((t) => t.solo);
  const used = new Set();
  for (let r = plan.row; (project.song[r] ?? []).some((c) => c !== null); r++) {
    project.song[r].forEach((c, t) => { if (c !== null && !tr[t].mute && (!solo || tr[t].solo)) used.add(t); });
  }
  return [...used].sort((a, b) => a - b);
}
