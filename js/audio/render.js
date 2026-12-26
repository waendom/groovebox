import { prepareProject } from './vocoder.js';
import { prepareSingers } from '../vox/prepare.js';
// Offline rendering for WAV export: a copy of the project plays through its own Engine and Player
// on an OfflineAudioContext, faster than real time and without touching what you hear.
//
// The render is cut into 50 ms pieces (OfflineAudioContext.suspend): before each piece the
// sequencer plans ahead exactly as it does live and the effects' own timers run, so commands,
// motion, stutter and tails come out as they would while playing. Everything the Player and the
// effects schedule lands on the audio clock (see Engine.fxCommand), so the result is sample-exact.
import { Engine, LIMIT_LOOKAHEAD } from './engine.js';
import { Player } from '../sequencer/player.js';
import { conv } from '../state/schema.js';
import { chOf, GROUP_CH } from '../state/fxdefs.js';

const PIECE = 0.05;       // seconds between planning steps
const TAIL = 6;           // RING OUT: how long tails may ring after the last step (silence is cut off)
const MAX_SECONDS = 600;  // longer renders are not made (memory on a phone)
export const MAX_LOOPS = 16;

/**
 * The song from its first row with chains to its last, as blocks (runs of rows with chains; empty rows
 * between them are skipped): [{ from, to }], to included. An export plays them one after another.
 */
export function songBlocks(p) {
  const has = (r) => (p.song[r] ?? []).some((c) => c !== null);
  const blocks = [];
  for (let r = 0; r < p.song.length; r++) {
    if (!has(r)) continue;
    if (blocks.length && blocks.at(-1).to === r - 1) blocks.at(-1).to = r;
    else blocks.push({ from: r, to: r });
  }
  return blocks;
}

/** Song steps of one pass through the whole song (every block once). */
export function songSteps(p) {
  const pl = { p, rowHasChains: Player.prototype.rowHasChains, rowLength: Player.prototype.rowLength };
  let steps = 0;
  for (const b of songBlocks(p)) for (let r = b.from; r <= b.to; r++) steps += pl.rowLength(r) * 16;
  return steps;
}

/** Tracks that hold a chain somewhere in the song (mute and solo aside). */
export function tracksInSong(p) {
  const used = new Set();
  for (const b of songBlocks(p)) for (let r = b.from; r <= b.to; r++) p.song[r].forEach((c, t) => { if (c !== null) used.add(t); });
  return [...used].sort((a, b) => a - b);
}

/** Tracks heard in the whole mix: they hold chains, and mute and solo let them through. */
export function heardTracks(p) {
  const tr = p.tracks, solo = tr.some((t) => t.solo);
  return tracksInSong(p).filter((t) => !tr[t].mute && (!solo || tr[t].solo));
}

/** Every sample an instrument of the project plays (samplers). */
function samplesOf(p) {
  const ids = new Set();
  for (const i of Object.values(p.instruments ?? {})) {
    if ((i?.type === 'sampler' || (i?.type === 'grain' && !i.p.src)) && typeof i.sample === 'string') ids.add(i.sample);
    if (i?.type === 'kit') for (const pad of i.pads ?? []) if (typeof pad?.sample === 'string') ids.add(pad.sample);
  }
  return [...ids];
}

/**
 * What can be rendered: the whole song (songBlocks), loops times in a row. end 'ring': the tails ring out
 * after the last pass; 'seamless': cut at the end of the last pass, the tails of the pass before at the
 * start, so the file loops (one pass more is rendered for that). Returns { row (first row), blocks,
 * steps (one pass), seconds (one pass, at the slowest tempo it may reach), passes (rendered), maxLoops }
 * or { error } in upper case for the screen.
 */
export function renderPlan(project, { loops = 1, end = 'ring' } = {}) {
  const p = project;
  const blocks = songBlocks(p);
  if (!blocks.length) return { error: 'THE SONG IS EMPTY' };
  const steps = songSteps(p);
  // TPO commands (in phrases and instrument tables) can slow the song down: plan the render for the slowest tempo it may reach
  let slowest = p.bpm;
  const tpo = (fx) => { for (const f of fx ?? []) if (f?.c === 'TPO' && f.a >= 60 && f.a <= 240) slowest = Math.min(slowest, f.a); };
  for (const ph of Object.values(p.phrases ?? {})) for (const st of ph ?? []) tpo(st?.fx);
  for (const inst of Object.values(p.instruments ?? {})) for (const r of inst?.table?.rows ?? []) tpo(r.fx);
  const seconds = (steps * 60) / slowest / 4;
  const extra = end === 'seamless' ? 1 : 0;
  const after = end === 'seamless' ? 0.05 : TAIL;
  const maxLoops = Math.max(0, Math.min(MAX_LOOPS, Math.floor((MAX_SECONDS - after) / seconds) - extra));
  if (!maxLoops) return { error: `TOO LONG: ${Math.round((seconds * (1 + extra) + after) / 60)} MIN, AT MOST ${MAX_SECONDS / 60}` };
  if (loops > maxLoops) return { error: `${loops} LOOPS ARE TOO LONG, AT MOST ${maxLoops}` };
  return { row: blocks[0].from, blocks, steps, seconds, passes: loops + extra, maxLoops };
}

/**
 * Render the whole song (every block, first row to last), loops times in a row. opts:
 *   loops: 1..MAX_LOOPS; end: 'ring' (tails ring out, silence at the end cut off) or 'seamless' (exactly
 *         loops passes, the tails of the pass before at the start: the file loops without a seam)
 *   stem: null, or a track (or a list of them): that track alone, before the master (no master effects, compressor,
 *         reverb or limiter), so the stems add up to the mix before the master
 *   only: null, or tracks: these alone through the master, as if the others were muted (mute and solo
 *         of the project aside). Without stem and only: the whole mix, as mute and solo let it through
 *   marks: null, or an array that gets { t, row, crow } of every bar of the passes that are returned
 *   samples: the live SampleLibrary (its samples are shared, not copied)
 *   salt: the number of the FREE JAM run to play (Band.salt), 0 for a first one
 *   sampleRate, onProgress(0..1), raw (tests: also the whole render and where the cut lies)
 * Returns { channels: [left, right], sampleRate, rendered (seconds computed) } or { error }.
 */
export async function renderAudio(project, { loops = 1, end = 'ring', stem = null, only = null, samples = null, sampleRate = 48000, onProgress = () => {}, raw = false, marks = null, piece = PIECE, salt = 0 } = {}) {
  const p = JSON.parse(JSON.stringify(project)); // commands change effect settings while they play
  p.rec = { ...p.rec, click: 0 };
  const plan = renderPlan(p, { loops, end });
  if (plan.error) return plan;
  const seamless = end === 'seamless';
  // the musicians go by the mix even when one track is rendered alone: they hear what they hear there
  const ears = p.tracks.map((t) => ({ mute: t.mute, solo: t.solo }));
  if (stem !== null || only) p.tracks.forEach((t, i) => { t.mute = only ? !only.includes(i) : false; t.solo = false; });
  const steps = plan.steps * plan.passes;
  const maxPlay = plan.seconds * plan.passes; // at the slowest tempo (TPO commands)
  const dur = maxPlay + (seamless ? 0.05 : TAIL) + LIMIT_LOOKAHEAD;
  const off = new OfflineAudioContext(2, Math.ceil(dur * sampleRate), sampleRate);

  const e = new Engine(p, off);
  if (samples) {
    for (const id of samplesOf(p)) await samples.ensure(id);
    e.samples = samples;
  }
  e.unlock = () => {}; // no skip back memory, no audio session here
  await Promise.all([e.loadWorklet(), prepareProject(p), prepareSingers(p)]);
  e.insertLimiter();
  // the effects' own timers (stutter) run with the render, not with the wall clock
  const timers = new Set();
  e.fxEnv.addTimer = (fn) => timers.add(fn);
  e.fxEnv.removeTimer = (fn) => timers.delete(fn);
  for (const c of e.ch) for (const s of c.slots) e.killSlot(s); // built before: build again with those timers
  e.applyAllFx();
  let latency = e.limiter ? Math.round(LIMIT_LOOKAHEAD * sampleRate) : 0;
  // the track levels from the first sample on (live they glide there in 10 ms: a muted track would leak)
  const solo = p.tracks.some((t) => t.solo);
  for (let t = 0; t < p.tracks.length; t++) {
    const tr = p.tracks[t], g = e.ch[chOf(t)].vol.gain;
    g.cancelScheduledValues(0);
    g.setValueAtTime(tr.mute || (solo && !tr.solo) ? 0 : conv.level(tr.vol), 0);
  }
  (p.groups ?? []).forEach((x, i) => { const g = e.ch[GROUP_CH + i].vol.gain; g.cancelScheduledValues(0); g.setValueAtTime(x.mute ? 0 : conv.level(x.vol), 0); });
  if (stem !== null) {
    // only this track (or these), with its group, straight out: the master section stays silent
    const mine = [stem].flat();
    p.tracks.forEach((_, t) => { if (!mine.includes(t)) e.ch[chOf(t)].vol.disconnect(); });
    e.masterIn.disconnect();
    e.masterIn.connect(off.destination);
    latency = 0;
  } else if (only) {
    // the chosen tracks through the master, the others not connected at all
    p.tracks.forEach((_, t) => { if (!only.includes(t)) e.ch[chOf(t)].vol.disconnect(); });
  }

  let now = -0.08; // the player starts 80 ms after "now": the first step comes at 0
  Object.defineProperty(e, 'now', { get: () => now, configurable: true });
  const pl = new Player(p, e);
  pl.worker?.terminate(); pl.worker = null;
  pl.band.ears = ears;
  // FREE JAM: the run that was heard last, as far as it only depends on its start (what was played live is not in it)
  pl.band.salt = salt; pl.band.keepSalt = true;
  pl.lookahead = piece + 0.07; // the next piece is planned before the render reaches it
  const playStep = pl.playStep.bind(pl);
  // the blocks one after another: at the last row of a block the song goes on at the next block (after the
  // last block back to the first) instead of looping the block, as a waiting row does live (Player.cue)
  const next = {};
  plan.blocks.forEach((b, i) => { next[b.to] = plan.blocks[(i + 1) % plan.blocks.length].from; });
  let endAt = null, passAt = null;
  pl.playStep = (t, stepDur, odd) => {
    if (pl.stepIndex === plan.steps && passAt === null) passAt = t; // where the second pass starts (seamless)
    if (marks && pl.pos.step === 0 && pl.stepIndex < steps && pl.stepIndex >= plan.steps * (plan.passes - loops)) marks.push({ t, row: pl.pos.row, crow: pl.pos.crow });
    if (next[pl.pos.row] !== undefined) pl.cue = next[pl.pos.row];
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
  if (seamless) {
    from = latency + Math.round((passAt ?? plan.seconds) * sampleRate);
    to = latency + Math.round(playTime * sampleRate);
  } else {
    // keep the tails up to where they fall under -66 dBFS (at least the whole song), then fade out in 50 ms
    let last = Math.round(playTime * sampleRate) + latency;
    for (let i = ch[0].length - 1; i > last; i--) if (Math.abs(ch[0][i]) > 5e-4 || Math.abs(ch[1][i]) > 5e-4) { last = i; break; }
    to = Math.min(ch[0].length, last + Math.round(0.05 * sampleRate));
  }
  const out = ch.map((d) => d.slice(from, to));
  if (seamless) {
    // the seam: a note held over the end of the song, or a free-running oscillator, is not in the
    // same phase at the end as at the start. The first 8 ms blend from what really follows the end
    // (rendered 50 ms on) into the start of the first pass kept, so the loop wraps smoothly.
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
  const result = { channels: out, sampleRate, rendered: off.length / sampleRate }; // rendered: seconds computed (seamless: one pass more)
  if (raw) Object.assign(result, { raw: ch, from, to });
  return result;
}

