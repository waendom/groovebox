// Playback with a look-ahead scheduler. Modes, as on the M8:
//   song   - all tracks from a song row; an empty row returns to the start of the block
//   chain  - one chain looping on its track
//   phrase - one phrase looping on its track
// In song mode all tracks run in lockstep: a song row lasts as long as its longest chain.
// Performance (a mode of the song view): each track can leave the lockstep and loop a chain of
// its own, or stop, and join the song again. Every such change waits for the next bar (the start
// of the next phrase), or for the end of the track's chain, and lands on the same clock as notes.
import { Locks } from './locks.js';
import { MOTION_KEYS } from '../state/fxdefs.js';
import { pluckedStrings } from '../state/acoustic.js';
import { NOTE_OFF, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { shiftDegrees, quantize, rng } from '../state/scale.js';
import { clockTuring, turingNote, turingGate, turingVel, phraseInst, phraseInsts, maskHit, freshRun, clockRun } from '../state/turing.js';
import { instOn } from '../state/steps.js';
import { Band } from '../ensemble/band.js';
import { Tape } from '../tape/tape.js';
import { chordsAt, chordOn, snap } from '../ensemble/harmony.js';
import { Lyrics, isSinger } from './lyrics.js';
import { SMOOTH } from '../audio/smooth.js';
import { trackGroove, groovePos } from '../state/groove.js';
import { LaneRun, ROLES } from '../state/lanes.js';
import { kitParts, partOfPad } from '../ensemble/drums.js';
import { PAGE, chainLength, chainBars, chainAt, rowBars, pagesOf, stepsOf } from '../state/phrases.js';

/** Signed byte, two's complement: 00 = 0, 0C = +12, F4 = -12 (PIT, FIN, table transpose). */
const sbyte = (a) => (a > 127 ? a - 256 : a);
/** The mini piano and the live pads (the engine's preview track): their own slot for tables. */
const TRACKS = 16; // room for both banks; a song plays as many as it has (this.p.tracks)
export const LIVE = TRACKS;

/** Ticks per step: the grid of the arpeggio (ARP) and of instrument tables (TABLE TIC). */
export const TICKS = 6;
/** Arpeggio shapes (A command, high digit 0-7; 8-F play the same shape up and down). */
export const ARP_SHAPES = [[0, 12], [0, 4, 7], [0, 3, 7], [0, 5, 7], [0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 10], 'KEY'];
export const ARP_NAMES = ['OCT', 'MAJ', 'MIN', 'SUS4', 'MAJ7', 'MIN7', 'DOM7', 'KEY 1-3-5'];

const LOOKAHEAD = 0.12;
const LOOKAHEAD_HIDDEN = 1.2; // screen off: page timers may only run once a second
const RECOVERY_LEAD = 0.006; // two audio quanta at 44.1 kHz

/** The instrument's own GLIDE in seconds (a modular synth keeps it in its note module). */
const glideOf = (inst) => ((inst.modules?.find((m) => m.type === 'note')?.p ?? inst.p)?.glide ?? 0) * 4 / 1000;

export { chainLength };

export class Player {
  /** clock: false for a player that is stepped from outside (audition.js). */
  constructor(project, engine, { clock = true } = {}) {
    this.p = project;
    this.e = engine;
    this.playing = false;
    this.events = [];
    this.cue = null;
    // the last index (LIVE) is the mini piano and the live pads: their notes run instrument tables too
    this.poly = Array.from({ length: TRACKS }, () => []);
    // A scheduled gate-off can still be in the future when the next
    // microtimed row starts early. Reserve its slot until that exact time.
    this.reserved = Array.from({ length: TRACKS }, () => new Float64Array(20));
    this.locks = Array.from({ length: TRACKS }, () => new Locks());
    this.lastGate = Array(TRACKS).fill(null); // newest gated note per track: where a glide starts
    this.passVoices = Array.from({ length: TRACKS }, () => new Set());
    // the last notes of each track, for GRAIN instruments that take up what it plays
    this.sung = Array.from({ length: TRACKS }, () => []);
    this.e.rootOf = (tr, t) => this.rootOf(tr, t);
    this.e.nextNote = (tr, t) => this.nextNote(tr, t);
    this.lyrics = new Lyrics();
    this.passEnd = Array(TRACKS + 1).fill(Infinity);
    this.wrapPending = false;
    this.tails = Array(TRACKS).fill(null);
    this.nextGlide = Array(TRACKS).fill(null);
    this.lastInst = Array(TRACKS + 1).fill(null);
    this.curVoice = Array(TRACKS + 1).fill(null);
    this.chordV = Array(TRACKS + 1).fill(null); // the extra voices of a chord that sounds on each track (CHD)
    this.tbl = Array(TRACKS + 1).fill(null); // instrument table running on each track
    this.bend = Array.from({ length: TRACKS + 1 }, () => ({ pit: 0, fin: 0, tbl: 0 })); // pitch offsets per track (PIT, FIN, table N)
    this.liveClock = null;
    this.arp = Array(TRACKS).fill(null); // running arpeggio per track
    this.passes = Array.from({ length: TRACKS }, () => new Map()); // how often each phrase started, per track (N command)
    // per track: where its phrase goes on at the next step, { p, step, ps, hops, starts } (placeIn)
    this.cur = Array(TRACKS).fill(null);
    this.rand = rng(1);
    this.tmHist = Array.from({ length: TRACKS }, () => []); // last notes of each track's Turing machine
    this.tmInst = Array(TRACKS).fill(null); // the instrument each Turing machine sends to (its receiver)
    this.tmMuted = Array(TRACKS).fill(false); // its receiver is not in the phrase it plays: silent
    this.tmPhrase = Array(TRACKS).fill(null); // the phrase each Turing machine plays now
    this.tmBlocked = Array(TRACKS).fill(null); // track whose Turing machine already plays that instrument
    this.tmClaim = new Map();
    this.laneRuns = new Map(); // LANES of an instrument (state/lanes.js): one run, whichever track plays it
    this.laneClaim = new Map();
    this.tmRun = new Map(); // machines of an instrument (p.machines): a run of its own per track, `track:instrument`
    this.tape = new Tape(); // what was played, bar by bar (tape/tape.js)
    this.band = new Band(); // the musicians (ensemble/band.js), silent unless the song has a band
    this.band.tape = this.tape;
    this.stays = Array(TRACKS).fill(null); // what phraseAt says until the next bar, though the chain or its cell holds another phrase by now (HISTORY: PUT IN)
    this.fired = null; // what trigger() played last: { n, vel } or { skip } when chance left it out
    // per track: null = follows the song, { cid, row, crow } = loops its own chain, { stop: true } = silent
    this.live = Array(TRACKS).fill(null);
    // per track, waiting for the next bar: { cid, row } = start that chain, { stop: true }, { song: true }
    this.liveCue = Array(TRACKS).fill(null);
    this.jump = null; // song row the lockstep moves to at the next bar (back into the song)
    this.outAt = null; // performance: every track left the rotation, playback ends at this time
    this.worker = null;
    if (!clock) return;
    try {
      this.worker = new Worker(new URL('./clock.js', import.meta.url));
      this.worker.onmessage = () => this.schedule();
      // A worker can also fail asynchronously, e.g. when offline.
      this.worker.onerror = () => {
        this.worker?.terminate();
        this.worker = null;
        if (this.clockActive) this.startClock();
      };
    } catch { this.worker = null; }
  }

  startClock() {
    this.clockActive = true;
    clearInterval(this.timer);
    if (this.worker) this.worker.postMessage(25);
    else this.timer = setInterval(() => this.schedule(), 25);
  }
  stopClock() {
    this.clockActive = false;
    clearInterval(this.timer);
    this.worker?.postMessage(0);
  }

  rowHasChains(r) { return (this.p.song[r] ?? []).some((c) => c !== null); }

  /** Bars of a song row. */
  rowLength(r) { return rowBars(this.p, r); }

  blockStart(r) {
    while (r > 0 && this.rowHasChains(r - 1)) r--;
    return r;
  }

  /**
   * opts: { mode: 'song', row } | { mode: 'chain', track, chainId } | { mode: 'phrase', track, phraseId }
   * countIn: bars of metronome before the first step.
   * opts.live (song mode): the tracks' performance state from the first step on.
   */
  start(opts, countIn = 0) {
    this.e.unlock();
    const o = { ...opts };
    if (o.mode === 'song') {
      if (!this.rowHasChains(o.row)) {
        const first = this.p.song.findIndex((x) => x.some((c) => c !== null));
        if (first < 0) return false;
        o.row = first;
      }
    }
    if (o.mode === 'chain' && !chainLength(this.p.chains[o.chainId])) return false;
    if (o.mode === 'phrase' && !this.p.phrases[o.phraseId]) return false;
    if (this.playing) this.stop();
    if (this.e.bufferDue) this.e.fitBuffer();
    this.onStart?.();
    this.mode = o;
    this.pos = { row: o.row ?? 0, crow: 0, step: 0 };
    const sd = this.e.stepDur();
    this.lastTick = null;
    this.liveLead = LOOKAHEAD;
    const start = this.e.now + 0.08;
    this.next = start + countIn * 16 * sd + (o.pickup ? sd / 2 : 0); // pickup: a first note may come early (a bar out of a song)
    this.roundoff = 0;
    for (let b = 0; b < countIn * 4; b++) this.e.click(start + b * 4 * sd, b % 4 === 0);
    this.countInEnd = this.next;
    this.firstTime = this.next - (o.pickup ? sd / 2 : 0); // nothing sounds before the first step (countInEnd also moves while playing: REC×2)
    this.stepIndex = 0;
    this.lastGate.fill(null);
    this.early = this.earlyLead();
    this.earlyCheck = this.e.now;
    this.e.grid = { time: this.next, step: 0 };
    this.e.resyncFx();
    this.e.fxTransport?.(true);
    this.cue = null;
    this.live = Array.from({ length: TRACKS }, (_, i) => (o.mode === 'song' && o.live?.[i] ? { ...o.live[i] } : null));
    this.liveCue.fill(null);
    this.jump = null;
    this.outAt = null;
    this.wrapPending = false;
    this.passEnd.fill(Infinity);
    for (const voices of this.passVoices) voices.clear();
    this.tails.fill(null); this.nextGlide.fill(null);
    this.lastInst.fill(null);
    this.arp.fill(null); this.cur.fill(null);
    this.passes.forEach((m) => m.clear());
    this.rand = rng(this.p.seed ?? 1); // same song, same random choices on every play
    this.tmRun.clear(); this.laneRuns.clear();
    this.stays.fill(null); this.then = null;
    this.lyrics.start(this.p, o.mode === 'song' ? { row: this.pos.row, crow: 0 } : null);
    this.tape.begin();
    this.band.start(this);
    this.curVoice.fill(null);
    this.chordV.fill(null);
    this.tbl.fill(null);
    this.events = [];
    this.playing = true;
    this.startClock();
    this.schedule();
    return true;
  }

  /** Forget gated notes and locks. */
  clearDetail() {
    for (let tr = 0; tr < this.p.tracks.length; tr++) {
      this.poly[tr].length = 0;
      this.reserved[tr].fill(0);
      this.locks[tr].release(this.e.now);
    }
    this.lastGate.fill(null);
  }

  stop() {
    this.stopClock();
    this.playing = false;
    this.events = [];
    this.cue = null;
    this.live.fill(null);
    this.liveCue.fill(null);
    this.jump = null;
    this.outAt = null;
    this.clearDetail();
    if (this.e.stopSequenced) this.e.stopSequenced();
    else this.e.allNotesOff();
    this.tape.close();
    this.band.settle(this);
    this.band.halt = null;
    this.curVoice.fill(null); this.chordV.fill(null); this.tails.fill(null);
    this.nextGlide.fill(null); this.arp.fill(null);
    this.tbl.fill(null, 0, LIVE);
    for (const voices of this.passVoices) voices.clear();
    this.e.fxTransport?.(false);
  }

  /** Is any track outside the song lockstep, or waiting to change? */
  get liveActive() { return this.live.some((x) => x) || this.liveCue.some((x) => x) || this.jump !== null; }

  schedule() {
    if (!this.playing) return;
    const now = this.e.now;
    // A fixed 250 ms threshold could fire four stale notes together at 240 BPM.
    // Keep a single slightly late note, but never replay a backlog in a burst.
    if (this.next < now - 0.75 * this.e.stepDur()) this.skipTo(now);
    const hidden = typeof document !== 'undefined' && document.hidden;
    // a groove can put a step of a track before the straight grid: plan that much earlier
    // A busy UI may deliver several worker messages together. Increase
    // headroom after a slow tick, then gradually return to the normal
    // editing latency. Offline renderers set an explicit fixed lookahead.
    if (!hidden && this.lookahead == null) {
      const gap = this.lastTick == null ? 0 : Math.max(0, now - this.lastTick);
      this.liveLead = Math.min(0.30, Math.max(LOOKAHEAD, gap * 1.8, this.liveLead - gap * 0.02));
      this.lastTick = now;
    }
    if (now - this.earlyCheck >= .5) { this.early = this.earlyLead(); this.earlyCheck = now; }
    // a note played up to half a step before a row belongs to it: that row must be planned by then
    const recLead = this.recording?.() ? this.e.stepDur() / 2 : 0;
    // (a singer's consonants begin before the beat: the notes are planned that much earlier)
    const lead = Math.max(recLead, this.early * this.e.stepDur()) + (this.lookahead ?? (hidden ? LOOKAHEAD_HIDDEN : this.liveLead)) + this.grooveLead() + this.mouthLead();
    let horizon = now + lead;
    let refreshed = false;
    let guard = 0;
    while (this.next < horizon && guard++ < 512) {
      const sd = this.e.stepDur();
      this.e.grid = { time: this.next, step: this.stepIndex };
      this.playStep(this.next, sd, this.stepIndex % 2 === 1);
      // Compensated sum keeps long takes aligned with the same grid in WAV
      // rendering. Use one boundary for launches, step timing and the next tick.
      const delta = sd - this.roundoff;
      const boundary = this.next + delta;
      this.roundoff = (boundary - this.next) - delta;
      this.advance(boundary);
      this.next = boundary;
      this.stepIndex++;
      // The first step may have built eight new voice graphs. Read the
      // audio clock again once, without chasing it endlessly under load.
      if (!refreshed && this.next >= horizon && this.lookahead == null) {
        horizon = this.e.now + lead;
        refreshed = true;
      }
    }
    if (this.events.length > 96) this.events.splice(0, this.events.length - 64); // the screen may be off for long
  }

  /**
   * The clock stalled (screen off, tab in the background, audio interrupted): move the song
   * position on to where it would be now, without playing what was missed, and release notes.
   */
  skipTo(now) {
    const sd = this.e.stepDur();
    const missed = Math.max(0, Math.ceil((now + RECOVERY_LEAD - this.next) / sd));
    // Only bar boundaries have side effects. Keep the correct step even
    // after a long interruption, including pending chain and live launches.
    let remaining = missed;
    while (remaining >= 16 - this.pos.step) {
      remaining -= 16 - this.pos.step;
      this.pos.step = 15;
      this.advance(now);
    }
    this.pos.step += remaining;
    this.roundoff = 0;
    this.stepIndex += missed;
    this.next += missed * sd;
    this.events = [];
    this.clearDetail();
    if (this.e.stopSequenced) this.e.stopSequenced();
    else this.e.allNotesOff();
    for (const voices of this.passVoices) voices.clear();
    for (const state of [this.curVoice, this.chordV, this.tbl, this.arp, this.tails, this.nextGlide]) state.fill(null, 0, LIVE);
    // a phrase that runs on against the bars goes on where it would be; the others begin with the next bar
    this.cur.forEach((c, tr) => { const n = c && this.p.phrases[c.p]?.length; this.cur[tr] = n % PAGE ? { ...c, ps: (c.ps + missed) % n, starts: false } : null; });
    this.missedSteps = (this.missedSteps ?? 0) + missed;
    this.e.grid = { time: this.next, step: this.stepIndex };
    this.e.resyncFx();
    this.skipped = (this.skipped ?? 0) + 1;
  }

  /** One step on; tNext is the time of the step that comes next (a new bar starts there at step 0). */
  advance(tNext) {
    const pos = this.pos;
    pos.step++;
    if (pos.step < 16) return;
    pos.step = 0;
    this.stays.fill(null);
    const m = this.mode;
    pos.crow++; // (bars: a long phrase takes several)
    if (m.mode === 'phrase') {
      if (pos.crow < pagesOf(this.p.phrases[m.phraseId])) return;
      pos.crow = 0;
      if (this.then !== null && this.p.phrases[this.then]) m.phraseId = this.then; // another phrase takes over the loop
      this.then = null;
      return;
    }
    if (m.mode === 'chain') { if (pos.crow >= chainBars(this.p, this.p.chains[m.chainId])) pos.crow = 0; return; }
    const oldRow = pos.row;
    const atEnd = pos.crow >= this.rowLength(oldRow);
    this.advanceRow();
    if (this.jump !== null) {
      if (this.rowHasChains(this.jump)) { pos.row = this.jump; pos.crow = 0; }
      this.jump = null;
    }
    // Also covers the backwards cue used for successive WAV passes.
    // Wait for the next real step so a final RING export keeps its release.
    this.wrapPending = atEnd && pos.row <= oldRow;
    this.advanceLive(tNext);
  }

  advanceRow() {
    const pos = this.pos;
    if (pos.crow < this.rowLength(pos.row)) return;
    pos.crow = 0;
    if (this.cue !== null && this.rowHasChains(this.cue)) { pos.row = this.cue; this.cue = null; return; }
    pos.row = this.rowHasChains(pos.row + 1) ? pos.row + 1 : this.blockStart(pos.row);
  }

  // End the old sources on the audio clock, before the next downbeat is
  // scheduled. FX returns, the mini piano and independent launches live on.
  endPass(tr, time) {
    for (const v of this.passVoices[tr]) {
      if (v.asleep || v.alive === false) continue;
      // The player can still know a slot that the user has replaced.
      if (this.e.voices instanceof Map && v.track != null) {
        const key = v.chordSlot ? `${tr}:${v.instId}:${v.chordSlot}` : `${tr}:${v.instId}`;
        if (this.e.voices.get(key) !== v) continue;
      }
      v.noteOff(time);
      if (v.endPass) v.endPass(time);
      else if (v.stopCurrent) v.stopCurrent(time); // sampler and speech
      else (v.velGainP ?? v.velP)?.rampTo(0, time, SMOOTH.xfade);
      if (v.started) v.started = false;
    }
    this.passVoices[tr].clear();
    this.poly[tr].length = 0;
    this.lastGate[tr] = null;
    this.tails[tr] = this.nextGlide[tr] = this.cur[tr] = null;
    this.curVoice[tr] = this.chordV[tr] = this.tbl[tr] = this.arp[tr] = this.lastInst[tr] = null;
    Object.assign(this.bend[tr], { pit: 0, fin: 0, tbl: 0 });
  }

  /** New bar in song mode: tracks with their own chain move on, waiting changes take effect. */
  advanceLive(tBar) {
    for (let tr = 0; tr < this.p.tracks.length; tr++) {
      const L = this.live[tr];
      if (L && !L.stop) L.crow = (L.crow + 1) % Math.max(1, chainBars(this.p, this.p.chains[L.cid]));
      const cue = this.liveCue[tr];
      // a track taken out of the rotation plays its chain to the end; LAUNCH = CHAIN waits for that too
      if (!cue || ((cue.out || this.p.rec?.launch === 1) && !this.atChainStart(tr))) continue;
      this.liveCue[tr] = null;
      if (cue.song) this.live[tr] = null;
      else if (cue.stop) { this.live[tr] = { stop: true }; this.endPass(tr, tBar); }
      else this.live[tr] = { cid: cue.cid, row: cue.row, crow: 0 };
    }
    // nothing left in the rotation: playback ends at this bar
    if (this.outAt === null && this.p.tracks.every((_, tr) => this.live[tr]?.stop && (!this.liveCue[tr] || this.liveCue[tr].stop))) this.outAt = tBar;
  }

  /** LAUNCH = CHAIN: does the track's chain start over at this bar (or is it silent anyway)? */
  atChainStart(tr) {
    const L = this.live[tr];
    if (L) return L.stop || L.crow === 0;
    const cid = this.p.song[this.pos.row]?.[tr];
    if (cid === null || cid === undefined) return true;
    return this.pos.crow % Math.max(1, chainBars(this.p, this.p.chains[cid])) === 0;
  }

  /* ---------- performance: what the song view asks for ---------- */
  /** Track tr plays chain cid (from song row `row`) from the next bar on. */
  cueChain(tr, cid, row) { this.liveCue[tr] = { cid, row }; }
  cueStop(tr) { this.liveCue[tr] = this.live[tr]?.stop ? null : { stop: true }; }
  /** Out of the rotation: the track plays its chain to the end, then falls silent. Again: it stays in. */
  cueOut(tr) {
    if (this.liveCue[tr]?.out) { this.liveCue[tr] = null; return false; }
    if (this.live[tr]?.stop) return false;
    this.liveCue[tr] = { stop: true, out: true };
    return true;
  }
  /** Every track back into the song lockstep at the next bar; row: where the song goes on, or null. */
  cueSong(row = null) {
    for (let tr = 0; tr < this.p.tracks.length; tr++) this.liveCue[tr] = this.live[tr] ? { song: true } : null;
    if (row !== null) this.jump = row;
  }
  /** What a track does now, for the screen: 'song' | 'chain' | 'stop', and its waiting change. */
  trackState(tr) {
    const L = this.live[tr];
    return { now: !L ? 'song' : L.stop ? 'stop' : 'chain', live: L, cue: this.liveCue[tr] };
  }

  /** How far before the grid an early step can start (in steps, 0 without any). */
  earlyLead() {
    if (this.p.band?.on || Object.values(this.p.machines ?? {}).some((m) => m.mode)) return .5;
    return Object.values(this.p.phrases ?? {}).some(ph => ph?.some(st => st?.micro < 0)) ? .5 : 0;
  }

  /** How far before the straight grid any track's groove puts a step (seconds, 0 without grooves). */
  mouthLead() { return Object.values(this.p.instruments ?? {}).some(isSinger) ? 0.12 : 0; }
  grooveLead() {
    let lead = 0;
    for (let tr = 0; tr < this.p.tracks.length; tr++) {
      const g = trackGroove(this.p, tr);
      if (!g) continue;
      const gp = groovePos(this.p.grooves[g].t);
      for (let k = 0; k < 16; k++) lead = Math.max(lead, k - gp[k]);
    }
    return lead * this.e.stepDur();
  }

  /** Which phrase does track tr play at the current position? page: which of its bars this is, crow: its row in the chain. */
  phraseAt(tr) {
    const m = this.mode;
    const { row, crow } = this.pos;
    if (m.mode === 'phrase') return tr === m.track ? { p: m.phraseId, t: 0, page: crow } : null;
    if (this.stays[tr]) return this.stays[tr];
    const L = m.mode === 'song' ? this.live[tr] : null;
    if (L) {
      // performance: this track loops a chain of its own, or is silent
      if (L.stop) return null;
      const chain = this.p.chains[L.cid], here = chainAt(this.p, chain, L.crow), cr = here && chain[here.row];
      return cr && cr.p !== null ? { p: cr.p, t: cr.t, cid: L.cid, crow: here.row, page: here.page, live: true } : null;
    }
    const cid = m.mode === 'chain' ? (tr === m.track ? m.chainId : null) : this.p.song[row][tr];
    if (cid === null || cid === undefined) return null;
    // a chain shorter than the longest one in its song row starts over instead of falling silent
    const chain = this.p.chains[cid], here = chainAt(this.p, chain, crow), cr = here && chain[here.row];
    return cr && cr.p !== null ? { p: cr.p, t: cr.t, cid, crow: here.row, page: here.page } : null;
  }

  /**
   * The step of its phrase a track plays now: { p, step (of the bar), ps, hops (HOP commands done), starts (the phrase begins here) }. A
   * phrase of whole bars begins with the bar its chain row begins with, whatever happened before. Any other length
   * runs on from step to step for as long as the track plays that phrase, also over the rows of its chain.
   */
  placeIn(tr, at) {
    const len = this.p.phrases[at.p]?.length || PAGE, step = this.pos.step, c = this.wrapPending && !this.live[tr] ? null : this.cur[tr];
    if (c?.p === at.p && c.ps < len && (len % PAGE || (step && c.step === step))) return c;
    const ps = ((at.page ?? 0) * PAGE + step) % len;
    return { p: at.p, step, ps, hops: 0, starts: ps === 0 };
  }
  /** Where it goes on after that step. row: the step that played there; its HOP stays in its page and its bar. */
  placeAfter(x, row) {
    const len = this.p.phrases[x.p]?.length || PAGE, page = x.ps & ~15, hop = row?.fx.find((f) => f?.c === 'HOP'), step = (x.step + 1) & 15;
    if (hop && (!(hop.a >> 4) || x.hops < hop.a >> 4)) return { p: x.p, step, ps: Math.min(page + (hop.a & 15), len - 1), hops: x.hops + 1, starts: false };
    if (len % PAGE === 0) return { ...x, step, ps: page + ((x.ps + 1) & 15), starts: false };
    const ps = (x.ps + 1) % len;
    return { p: x.p, step, ps, hops: ps ? x.hops : 0, starts: ps === 0 };
  }

  knobStep(tr, lanes, step, t) {
    const chord = this.tails[tr] ?? this.chordV[tr];
    if (!this.tails[tr]) this.curVoice[tr]?.knobStep?.(lanes, step, t);
    if (chord) for (const v of chord) v.knobStep?.(lanes, step, t);
  }

  /**
   * t: the step's straight time; odd: every second step, which swing delays. Each track swings by
   * its own amount (MIXER, column SW) or by the project's SWING.
   */
  playStep(t0, sd, odd = false) {
    this.tmClaim.clear(); this.laneClaim.clear();
    const { row, crow, step } = this.pos;
    const ending = this.mode.mode === 'song' && crow + 1 >= this.rowLength(row) &&
      (this.cue !== null && this.rowHasChains(this.cue) ? this.cue <= row : !this.rowHasChains(row + 1));
    const swingAt = (tr) => (odd ? sd * (2 * (this.p.tracks[tr]?.swing ?? this.p.swing) / 100 - 1) : 0);
    const ev = { time: t0 + (odd ? sd * (2 * this.p.swing / 100 - 1) : 0), dur: sd, mode: this.mode.mode, row, crow, step, steps: [], notes: [], phrases: [], chains: [], crows: [], t0 };
    ev.auto = [];
    ev.grid = []; // per track: where its step stands before the step's own offset (live recording)
    ev.index = this.stepIndex;
    if (step % 4 === 0 && this.clickOn?.()) this.e.click(t0, step === 0);
    this.tape.tick(this);
    // the band decides for everybody before the first track plays
    const band = this.band.before(this) ? this.band : null;
    for (let tr = 0; tr < this.p.tracks.length; tr++) {
      // a track with a groove: its step starts where the groove puts it and lasts as long as the
      // groove says (no swing); otherwise the straight grid with its swing
      const g = trackGroove(this.p, tr);
      const gp = g ? groovePos(this.p.grooves[g].t) : null;
      const t = gp ? t0 + (gp[step] - step) * sd : t0 + swingAt(tr);
      if (this.wrapPending && !this.live[tr]) this.endPass(tr, t0);
      // A late swung step has less time left for DEL, RET and table rows.
      this.passEnd[tr] = ending && !this.live[tr] ? t0 + (16 - step) * sd : Infinity;
      const sdT = Math.min(gp ? (gp[step + 1] - gp[step]) * sd : sd, this.passEnd[tr] - t);
      const at = this.phraseAt(tr);
      const locks = this.locks[tr];
      if (!at) {
        locks.release(t);
        this.knobStep(tr, null, 0, t);
        this.arp[tr] = this.tbl[tr] = null;
        this.cur[tr] = null;
        this.finishNotes(tr, t, sd); // a gate runs on through an empty chain row, as an AUTO note does
        continue;
      }
      ev.phrases[tr] = at.p;
      ev.chains[tr] = at.cid;
      ev.crows[tr] = at.crow;
      const ph = this.p.phrases[at.p];
      const here = this.placeIn(tr, at), ps = here.ps, row = ph?.[ps]; // the phrase step this track plays
      if (here.starts) this.passes[tr].set(at.p, (this.passes[tr].get(at.p) ?? 0) + 1);
      this.cur[tr] = this.placeAfter(here, row);
      // what really plays here: the row, a hit of its instrument's machine, or what a musician adds
      const made = this.p.machines ? this.machineStep(tr, ph, ps, at, row, t) : null;
      const play = made?.st ? null : band?.at(tr, ps, row) ?? null;
      const take = made?.st ?? play?.st ?? null;
      const start = Math.max(this.firstTime ?? 0, this.wrapPending ? t0 : 0, t + ((take ?? row)?.micro ?? 0) / 96 * sdT);
      const dur = Math.max(.001, Math.min(sdT, this.passEnd[tr] - start));
      ev.steps[tr] = ps;
      ev.grid[tr] = { time: t, dur: sdT, step: ps, pid: at.p };
      this.finishNotes(tr, start, 0);
      const own = row?.i ?? take?.i ?? this.lastInst[tr];
      locks.begin(ph, ps, start, { inst: own, morphs: this.p.morphs?.[tr], hold: this.e.knobHold ? (key, i) => this.e.knobHold(tr, key, i) : null });
      ev.auto[tr] = locks.values; // for the screen: knobs move with their curves
      let st = row, transpose = at.t;
      // Turing machine of this track: PITCH gives the phrase's notes its pitches, FREE plays on its own
      const tm = this.p.turing?.[tr];
      if (tm?.mode && !this.p.band?.fixed[at.p]) ({ st, transpose } = this.turingStep(tr, tm, st, ps, at, start));
      if (take) { st = take; transpose = made?.transpose ?? play.transpose; }
      // one voice: a new note ends the added ones before it, a break ends them all
      if (play?.stop || (st && st.n !== null && (st.n === NOTE_OFF || this.p.band || this.p.machines))) this.cutAdded(tr, start, dur);
      this.tblFrom = null;
      this.stepT = start;
      this.fired = null;
      if (st) ev.notes[tr] = this.trigger(tr, st, transpose, start, dur, at.p);
      this.tape.step(this, tr, { ps, at, st, transpose, gen: take?.gen, fired: this.fired, inst: this.lastInst[tr], loud: this.band.audible(this.p, tr) });
      if (band) band.heard(this, tr, { row, ps, at, st, transpose, gen: take?.gen, fired: this.fired, inst: this.lastInst[tr] });
      // the instrument's table runs on, at its TABLE TIC (from the tick after a note that started it)
      if (this.tbl[tr]) this.runTable(tr, start, dur, this.tblFrom ?? 0);
      if (this.arp[tr]) this.runArp(tr, start, dur);
      // recorded knob movements (motion lanes) of this phrase, applied to this track's effects
      const mo = this.p.motion?.[at.p];
      if (mo) for (const k of MOTION_KEYS) {
        const v = mo[k]?.[ps];
        if (v != null) this.e.motionValue(tr, k, v, start);
      }
      this.knobStep(tr, mo, ps, start);
      const notes = this.poly[tr];
      for (const x of notes) x.voice.knobStep?.(mo, ps, start);
      if (locks.values) {
        const voices = new Set([this.curVoice[tr], ...(this.chordV[tr] ?? []), ...notes.map(x => x.voice)]);
        voices.delete(null);
        locks.apply(this, tr, voices, start, dur, mo, ps);
      }
      this.finishNotes(tr, start, dur);
    }
    // a table started on the mini piano or the pads runs on the song's grid while the song plays
    if (this.tbl[LIVE]) this.runTable(LIVE, t0, sd, 0);
    this.wrapPending = false;
    this.events.push(ev);
  }

  /** Notes that were added (not written) let go where the next one starts, on the grid of gates (1/16 step). */
  cutAdded(tr, time, sd) {
    for (const x of this.poly[tr]) {
      if (!x.src?.gen || x.end <= time + 1e-9) continue;
      const len = Math.max(1, Math.floor((time - x.from) / x.sd * 16 + 1e-6));
      x.end = Math.min(x.end, x.from + len * x.sd / 16);
      // the step says what sounded, so a take of it sounds the same
      if (x.src.len > len) x.src.len = len;
      for (const y of x.src.notes ?? []) if (y.len > len) y.len = len;
    }
    this.finishNotes(tr, time, 0);
  }

  // Reserve slots 0..3 for the legacy mono/CHD path. A timed note owns
  // its slot across later rows. Only schedule releases inside this window
  // so an OFF, loop or stop cannot leave a future cut on a reused voice.
  finishNotes(tr, time, window) {
    const notes = this.poly[tr];
    for (let i = notes.length - 1; i >= 0; i--) {
      const x = notes[i];
      if (x.end > time + window + 1e-8) continue;
      const end = window === Infinity ? time : Math.max(time, x.end);
      this.reserved[tr][x.slot] = end;
      x.voice.noteOff(end);
      notes.splice(i, 1);
    }
  }

  /** A singer's voices on a track: as many as the chord of this step has notes, four at least; fewer if the device is too slow for that. */
  mouthsFor(tr) { return this.e.relief ? this.e.mouths : Math.max(this.e.mouths ?? 4, this.chordSize?.[tr] ?? 1); }

  /**
   * One note with its own gate. glide: seconds to slide from the track's last gated note (it keeps that
   * note's slot), 0 for a slot of its own. Returns { slot, voice, end } or null; voice.gatedNote is
   * the note its voice plays now, so tables and arpeggios can tell when a slot went to another note.
   */
  timedNote(tr, id, note, velocity, len, time, sd, offset, fx, glide = 0, word = null) {
    const notes = this.poly[tr], last = this.lastGate[tr], top = 4 + (word ? this.mouthsFor(tr) : 16);
    let slot = 4;
    if (word && this.e.relief) for (let i = notes.length; i--;) if (notes[i].slot >= top) notes.splice(i, 1); // their voices are gone (engine `lighten`)
    // a singer has one mouth: the next note goes on in the same voice
    if (word?.alone && last?.voice.gatedNote === last && last.voice.instId === id && notes.includes(last)) { notes.splice(notes.indexOf(last), 1); this.reserved[tr][last.slot] = time; }
    // a release already on the clock after this note would cut it: no slide from there
    if (glide > 0 && last?.voice.gatedNote === last && last?.voice.instId === id && last.slot < top && this.reserved[tr][last.slot] <= time + 1e-8) {
      slot = last.slot;
      const i = notes.indexOf(last);
      if (i >= 0) notes.splice(i, 1);
    } else {
      glide = 0;
      while (this.reserved[tr][slot] > time + 1e-8 || notes.some(x => x.slot === slot)) slot++;
    }
    // (a voice for every note that overlaps is too much for a singer: a chord takes the place of the one before)
    if (slot >= top) {
      const oldest = notes.shift();
      if (oldest) { oldest.voice.noteOff(time); slot = oldest.slot; }
      else if (!word) return null;
      else { // all of them end within this step: the one that ends first begins anew
        slot = 4; for (let k = 5; k < top; k++) if (this.reserved[tr][k] < this.reserved[tr][slot]) slot = k;
        this.reserved[tr][slot] = time;
      }
    }
    const voice = this.e.voice(tr, id, slot);
    this.passVoices[tr].add(voice);
    voice.vibrato(0, time);
    voice.setBreath?.(null,time);
    voice.setDamping?.(0,time);
    const repeats = Math.max(1,(fx.find(f => f?.c === 'RET')?.a ?? 0) & 15);
    const span = Math.min(sd, len * sd / 16) / repeats;
    for (let r = 0; r < repeats; r++) {
      if (r) voice.noteOff(time + r*span - Math.min(.004,span*.4));
      voice.noteOn(note, velocity, time + r*span, { glide: r ? 0 : glide, offset, ...word });
    }
    const x = { slot, voice, end: time + len * sd / 16, note, vel: velocity };
    voice.gatedNote = this.lastGate[tr] = x;
    notes.push(x);
    return x;
  }

  /** Seconds from time t (a moment of the step being planned) to the next written note of the track, up to two bars on; null = not known. */
  nextNote(tr, t) {
    const x = this.cur[tr], at = this.playing && x ? this.phraseAt(tr) : null, sd = this.e.stepDur(); if (!at) return null;
    let id = at.p, ps = x.ps, bar = this.pos.crow;
    for (let k = 1; k <= 32; k++) {
      const st = this.p.phrases[id]?.[ps]; if (st && st.n !== null && st.n !== NOTE_OFF) return Math.max(0, this.stepT + k * sd - t);
      ps++; if (ps % PAGE === 0 || ps >= stepsOf(this.p.phrases[id])) {
        if (this.mode.mode === 'phrase') { ps %= stepsOf(this.p.phrases[id]); continue; }
        const chain = this.p.chains[at.cid], next = chain && chainAt(this.p, chain, ++bar), cr = next && chain[next.row]; if (!cr || cr.p === null || (this.mode.mode === 'song' && bar >= this.rowLength(this.pos.row))) return null;
        id = cr.p; ps = next.page * PAGE;
      }
    }
    return null;
  }
  /** The note track tr was playing just before time t, or null. */
  rootOf(tr, t) { return this.sung[tr]?.findLast((x) => x.t < t - 0.02)?.n ?? null; }

  /** Play one phrase step on one track. Returns {n, vel} for the monitor, or undefined. */
  trigger(tr, st, transpose, t, sd, phraseId = null) {
    // CHA (chance) and NTH (every n-th pass) decide first whether this step plays at all
    let rnd = 0, arp = null;
    for (const f of st.fx) {
      if (!f) continue;
      if (f.c === 'CHA' && this.rand() * 255 >= f.a) { this.fired = { skip: true }; return undefined; }
      if (f.c === 'NTH' && f.a >> 4 && f.a & 15) {
        const pass = this.passes[tr].get(phraseId) ?? 1;
        if (((pass - 1) % (f.a >> 4)) + 1 !== (f.a & 15)) { this.fired = { skip: true }; return undefined; }
      }
      if (f.c === 'RND') rnd = f.a;
      if (f.c === 'ARP') arp = f.a;
    }
    let delay = 0, strum = 0, kill = 1, retrig = 1, glide = null, offset = 0, chord = null, vol = null;
    for (const f of st.fx) {
      if (!f) continue;
      const a = f.a;
      switch (f.c) {
        case 'STR': strum = a; break;
        case 'KIL': kill = Math.min(kill, (a & 15) / 16); break;
        case 'DEL': delay = ((a & 15) / 16) * sd; break;
        case 'RET': retrig = Math.max(1, a & 15); break;
        case 'GLD': glide = (a * 4) / 1000; break;
        case 'OFS': offset = a / 256; break;
        case 'CHD': chord = a; break;
        case 'VOL': vol = Math.min(a, 0x7f) / 0x7f; break;
        // TPO: tempo from the next step on (the step length is worked out per step)
        case 'TPO': if (a >= 60 && a <= 240 && a !== this.p.bpm) { this.p.bpm = a; this.e.retime?.(); this.onTempo?.(); } break;
        case 'FXO': case 'FXA': case 'FXB': this.e.fxCommand(tr, f.c, a, t); break;
        default:
      }
    }
    const time = t + delay;
    if (st.i !== null) this.lastInst[tr] = st.i;
    const instId = this.lastInst[tr];
    const inst = this.p.instruments[instId];
    let vel = vol ?? (st.v !== null ? st.v / 0x7f : 1);
    // RND: random velocity, ± low digit × 8
    if (rnd & 15 && st.n !== null && st.n !== NOTE_OFF) vel = Math.min(1, Math.max(0.05, vel + (this.rand() * 2 - 1) * ((rnd & 15) * 8) / 0x7f));
    const cur = this.curVoice[tr];
    const sounding = cur ? [cur, ...(this.chordV[tr] ?? [])] : [];

    if (st.n === NOTE_OFF) {
      this.finishNotes(tr, time, Infinity);
      this.tails[tr] ??= sounding;
      this.voiceCommands(tr, this.tails[tr], st.fx, time, sd, false);
      sounding.forEach(x => x.noteOff(time));
      this.nextGlide[tr] = this.chordV[tr] = this.arp[tr] = null;
      return { n: NOTE_OFF, vel: 0 };
    }

    if (st.n === null || !inst) {
      // no note: the commands act on what sounds (on a kit: its bus)
      const kit = inst?.type === 'kit' ? [this.e.voice(tr, instId)] : null;
      this.ticCommand(tr, st.fx);
      // No new trigger. A GLD without a destination arms the next
      // pitched note. The other voice commands act on the ringing chord.
      if (glide !== null && !kit) this.nextGlide[tr] = glide;
      const active = [...(kit ?? this.tails[tr] ?? sounding), ...this.poly[tr].map(x => x.voice)];
      this.voiceCommands(tr, active, st.fx, time, sd, false);
      return undefined;
    }

    glide ??= this.nextGlide[tr];
    this.nextGlide[tr] = this.tails[tr] = null;
    let n = st.n + transpose;
    // RND: random note, ± high digit steps of the song's key (drum kits keep their pad)
    if (rnd >> 4 && inst.type !== 'kit') n = shiftDegrees(n, Math.floor(this.rand() * ((rnd >> 4) * 2 + 1)) - (rnd >> 4), this.p.key);
    this.fired = { n, vel };
    // which word this note sings (null: no singer)
    const word = isSinger(inst) ? { ...this.lyrics.next(this.p, tr, instId, st.fx), alone: !st.notes?.length && chord === null } : null;
    if (inst.type !== 'kit') { const s = this.sung[tr]; s.push({ n, t: time }); if (s.length > 8) s.shift(); }
    if (inst.type === 'kit') {
      const padIdx = n - 60;
      const hits = [[padIdx, vel, st], ...(st.notes ?? []).map(x => [x.n + transpose - 60, vol ?? x.v / 0x7f, x])].filter(([pad]) => pad >= 0 && pad < 16);
      if (!hits.length) return undefined;
      // instrument and mod commands reach the kit's bus and the tuning of this hit
      const kv = this.e.voice(tr, instId);
      this.passVoices[tr].add(kv);
      Object.assign(this.bend[tr], { pit: 0, fin: 0, tbl: 0 });
      // the step's commands tune this hit; then the hit; then the kit's table starts with it: its rows
      // retrigger (RET), shape the kit's level (V) and tune the next hits (N)
      this.voiceCommands(tr, [kv], st.fx, time, sd, true);
      const room = Math.min(sd, this.passEnd[tr] - time);
      for (let r = 0; r < retrig; r++) for (const [pad, v, x] of hits) {
        const locks = this.locks[tr].padOf(instId, pad), n = retrig > 1 ? 1 : x.rep ?? 1;
        // a burst of its own: getting softer, or louder towards the next step
        for (let b = 0; b < n; b++) this.e.drum(tr, instId, pad, time + (r / retrig + b / n) * room, v * (r ? 0.85 : 1) * (n === 1 ? 1 : x.up ? 0.5 + 0.5 * (b + 1) / n : 1 - 0.5 * b / n), locks, this.stepIndex + b / n + r / retrig);
      }
      this.startTable(tr, inst, instId, [hits[0][0] + 60], hits[0][1], [kv], time, sd, 0, hits[0][0]);
      this.ticCommand(tr, st.fx);
      return { n, vel };
    }

    if (st.notes?.length || st.len) {
      (this.chordSize ??= [])[tr] = (st.notes?.length ?? 0) + (st.len ? (chord === null ? 1 : 4) : 0);
      Object.assign(this.bend[tr], { pit: 0, fin: 0, tbl: 0 });
      // A note alone can slide on from the last one: always with GLD, with the instrument's own GLIDE
      // only from a single note that ends about here (a held chord under a melody keeps ringing).
      const alone = !st.notes?.length && chord === null, last = this.lastGate[tr];
      const slide = !st.len || !alone ? 0 : glide ?? (last?.alone && last.end <= time + sd / 2 ? glideOf(inst) : 0);
      const main = !st.len ? [] : (chord === null ? [n] : this.chordNotes(n, chord))
        .map(pitch => this.timedNote(tr, instId, pitch, vel, st.len, time, sd, offset, st.fx, slide, word));
      const gated = [...main, ...(st.notes ?? []).map(x => this.timedNote(tr, instId, x.n + transpose, vol ?? x.v / 0x7f, x.len, time, sd, offset, st.fx, 0, word))].filter(Boolean);
      const voices = gated.map(x => x.voice);
      for (const x of gated) { x.alone = alone; if (st.gen) { x.src = st; x.from = time; x.sd = sd; } }
      if (st.len) {
        for (const x of sounding) x.noteOff(time);
        this.curVoice[tr] = this.chordV[tr] = this.arp[tr] = this.tbl[tr] = null;
        if (gated.length) {
          this.startTable(tr, inst, instId, gated.map(x => x.note), vel, voices, time, sd, offset, null, gated);
          this.ticCommand(tr, st.fx);
          if (arp !== null && arp & 15) this.arp[tr] = { base: gated[0].note, shape: arp >> 4, ticks: arp & 15, k: 0, tick: 0, vel, voice: gated[0].voice, gate: gated[0] };
        }
      }
      this.voiceCommands(tr, voices, st.fx, time, sd, true);
      if (st.len) {
        this.e.hit(tr, time, vel);
        return { n, vel };
      }
    }
    const v = this.e.voice(tr, instId);
    if (cur && cur !== v) cur.noteOff(time);
    this.curVoice[tr] = v;
    // CHD: a chord. The track's own voice plays the lowest note, up to 3 more voices the others;
    // the chord of the step before lets go (its release rings on). Without CHD only one voice plays.
    const notes = chord !== null ? this.chordNotes(n, chord) : [n];
    const extra = notes.slice(1, word && this.e.relief ? this.e.mouths : undefined).map((_, k) => this.e.voice(tr, instId, k + 1));
    const strings = inst.type === 'acoustic' && pluckedStrings(inst.p.model);
    const sweep = strings && extra.length && (strum & 127);
    const legato = strings && !sweep && glide > 0;
    for (const x of this.chordV[tr] ?? []) if (!legato || !extra.includes(x)) x.noteOff(time);
    this.chordV[tr] = extra.length ? extra : null;
    const all = [v, ...extra];
    // DEL shifts the hand. STR delays each successive string within the
    // remaining step. Leave space before KIL, RET and the next attack.
    const span = Math.min(this.passEnd[tr] - time, sweep ? Math.min(sd - delay, sd * kill) : sd) / retrig;
    const tick = sd / TICKS;
    const untilTick = tick * (Math.floor(delay / tick + 1e-8) + 1) - delay;
    const window = inst.table || (arp & 15) ? Math.min(span, untilTick) : span;
    const gap = sweep ? Math.min(sweep * sd / 32, window * .85 / extra.length) : 0;
    all.forEach((x, k) => {
      this.passVoices[tr].add(x);
      const order = strum & 128 ? extra.length - k : k;
      const strength = gap ? vel * (1 - .18 * order / extra.length) : vel;
      if (strings) x.setDamping?.(0, time);
      x.setBreath?.(null, time);
      for (let r = 0; r < retrig; r++) {
        const rt = time + r * span + order * gap;
        if (r) x.noteOff(rt - Math.min(.004, span * .4));
        x.noteOn(notes[k], strength, rt, { glide: r || gap || (k && !legato) ? 0 : glide, offset, ...word });
      }
    });
    n = notes[0];
    // a new note: no vibrato, no pitch offset of the note before; the instrument's table starts with it
    // (TIC 00: it goes one row on), then the step's own commands
    Object.assign(this.bend[tr], { pit: 0, fin: 0, tbl: 0 });
    for (const x of all) x.vibrato(0, time);
    this.startTable(tr, inst, instId, notes, vel, all, time, sd, offset);
    this.ticCommand(tr, st.fx);
    this.voiceCommands(tr, all, st.fx, time, sd, true);
    this.e.hit(tr, time, vel);
    // ARP: an arpeggio runs from this note on, until the next note, an OFF or ARP with speed 0
    this.arp[tr] = arp !== null && arp & 15 ? { base: n, shape: arp >> 4, ticks: arp & 15, k: 0, tick: 0, vel, voice: v } : null;
    return { n, vel };
  }

  /**
   * The commands that act on sounding voices: instrument (VOL PIT FIN CUT RES PAN VIB PUP PDN VSL),
   * KIL, and the modulators (MA, MR). onNote: they come with the step's note (VOL is that note's
   * volume then). The pitch offset (PIT + FIN + table N) is set again on a note or when bend is true.
   */
  voiceCommands(tr, voices, fx, time, sd, onNote, bend = false) {
    sd = Math.min(sd, this.passEnd[tr] - time);
    const B = this.bend[tr];
    let bent = onNote || bend, vib = null;
    for (const f of fx) {
      if (!f) continue;
      const a = f.a;
      switch (f.c) {
        case 'BRH': for (const x of voices) x.setBreath?.(a, time); break;
        case 'DMP': for (const x of voices) x.setDamping?.(a, time); break;
        case 'CUT': for (const x of voices) x.setCutoff?.(a, time); break;
        case 'RES': for (const x of voices) x.setReso?.(a, time); break;
        case 'PAN': for (const x of voices) x.pan?.(a, time); break;
        case 'VIB': vib = a; break;
        case 'PUP': case 'PDN': for (const x of voices) x.slide?.(f.c === 'PUP' ? a : -a, time, sd); break;
        // VOL: on a note it is the note's volume (trigger), without one the sounding note jumps there
        case 'VOL': if (!onNote) for (const x of voices) (x.velGainP ?? x.velP)?.rampTo(Math.min(a, 0x7f) / 0x7f, time, 0.004); break;
        // VSL: the volume glides to the value over the step, starting from the note's own volume
        case 'VSL': for (const x of voices) (x.velGainP ?? x.velP)?.rampTo(Math.min(a, 0x7f) / 0x7f, time + (onNote ? 0.012 : 0), Math.max(0.01, sd - (onNote ? 0.012 : 0))); break;
        case 'KIL': for (const x of voices) x.noteOff?.(time + ((a & 15) / 16) * sd); break;
        case 'PIT': B.pit = Math.max(-48, Math.min(48, sbyte(a))); bent = true; break;
        case 'FIN': B.fin = sbyte(a); bent = true; break;
        default:
          if (f.c[0] === 'M' && (f.c[1] === 'A' || f.c[1] === 'R')) {
            const slot = Number(f.c[2]) - 1;
            for (const x of voices) {
              if (f.c[1] === 'A') x.modBank?.setAmount(slot, a, time);
              else x.modBank?.restart(slot, time, this.tbl[tr]?.base ?? 60);
            }
          }
      }
    }
    if (vib !== null) for (const x of voices) x.vibrato?.(vib, time);
    if (bent) { const c = (B.pit + B.tbl) * 100 + B.fin; for (const x of voices) x.setBend?.(c, time); }
  }

  /* ---------- instrument tables ---------- */
  /**
   * A note of an instrument with a table: the table starts at row 0 (TIC 00: it goes one row on).
   * pad: on a drum kit, the pad that was hit (RET in a row hits it again). gated: the notes with a gate
   * of their own (timedNote) it acts on, instead of the track's mono voice.
   */
  startTable(tr, inst, instId, notes, vel, voices, time, sd, offset = 0, pad = null, gated = null) {
    const tb = inst.table;
    const T = this.tbl[tr];
    if (!tb) { this.tbl[tr] = null; return; }
    const tic = inst.tic ?? 1;
    let row = 0;
    if (tic === 0 && T && T.instId === instId) row = this.nextRow(T, tb);
    const kit = inst.type === 'kit';
    this.tbl[tr] = { instId, tb, tic, row, count: 0, hops: tic === 0 && T ? T.hops : {}, base: notes[0], notes, vel, offset, kit, kv: kit ? voices[0] : null, pad, gated, after: null, until: null };
    // the next rows count from the tick after the note (a delayed note starts later in its step)
    this.tblFrom = Math.min(TICKS, Math.floor((time - (this.stepT ?? time)) / (sd / TICKS)) + 1);
    this.tableRow(tr, voices, time, tic ? (tic * sd) / TICKS : sd, true);
  }

  /** TIC in a step: the table on this track runs at that rate until the next note starts it again. */
  ticCommand(tr, fx) {
    const f = fx.find((x) => x?.c === 'TIC');
    const T = this.tbl[tr];
    if (f && T) { T.tic = Math.min(0xfe, f.a); T.count = 0; }
  }

  /** Which row comes after the current one: HOP in the row jumps (high digit: how often), else the next. */
  nextRow(T, tb) {
    const r = tb.rows[T.row];
    const hop = r?.fx.find((f) => f?.c === 'HOP');
    if (hop) {
      const max = hop.a >> 4;
      const done = T.hops[T.row] ?? 0;
      if (!max || done < max) { T.hops[T.row] = done + 1; return hop.a & 15; }
    }
    return (T.row + 1) % 16;
  }

  /** The voices a table acts on: the track's sounding voices, or the kit's bus. */
  tableVoices(tr) {
    const T = this.tbl[tr];
    if (T.gated) return T.gated.filter(x => x.voice.gatedNote === x).map(x => x.voice);
    return T.kit ? [T.kv] : [this.curVoice[tr], ...(this.chordV[tr] ?? [])];
  }

  /** The ticks of one step: every TIC ticks the table goes one row on. from: first tick to count. */
  runTable(tr, t, sd, from) {
    const T = this.tbl[tr];
    if (!T || !T.tic) return;
    if (T.gated) { if (!T.gated.some(x => x.voice.gatedNote === x)) { this.tbl[tr] = null; return; } }
    else if (!T.kit) { const v = this.curVoice[tr]; if (!v || v.instId !== T.instId) { this.tbl[tr] = null; return; } }
    for (let k = from; k < TICKS; k++) {
      const time = t + (k * sd) / TICKS;
      if (T.after !== null && time <= T.after + 1e-6) continue; // a live table starts after its note
      this.tableTick(tr, time, sd / TICKS);
      if (this.tbl[tr] !== T) return;
    }
  }

  /** One tick of the table on track tr. */
  tableTick(tr, time, tickDur) {
    const T = this.tbl[tr];
    if (T.until !== null && time > T.until) { this.tbl[tr] = null; return; }
    if (!T.tic || ++T.count < T.tic) return;
    T.count = 0;
    T.row = this.nextRow(T, T.tb);
    this.tableRow(tr, this.tableVoices(tr), time, T.tic * tickDur, false);
  }

  /* ---------- tables of notes played live (mini piano, live pads) ---------- */
  /**
   * A live note of instrument instId at time: its table starts on the LIVE slot. While the song plays it
   * runs on the song's grid (playStep), otherwise on a clock of its own (the song's step length).
   */
  liveNote(instId, n, vel, time, voice, pad = null) {
    const inst = this.p.instruments[instId];
    if (!inst?.table) { this.tbl[LIVE] = null; return; }
    if (inst.type !== 'kit') { this.curVoice[LIVE] = voice; this.chordV[LIVE] = null; }
    Object.assign(this.bend[LIVE], { pit: 0, fin: 0, tbl: 0 });
    const sd = this.e.stepDur();
    this.stepT = time;
    this.startTable(LIVE, inst, instId, [n], vel, [voice], time, sd, 0, pad);
    const T = this.tbl[LIVE];
    if (!T) return;
    T.after = time;
    if (inst.type !== 'kit') this.voiceCommands(LIVE, [voice], [], time, sd, true);
    if (this.playing) {
      // the steps already planned ahead of the song (up to `next`) get the table's ticks now
      const first = this.next - Math.ceil((this.next - time) / sd) * sd;
      for (let ts = first; ts < this.next - 1e-6; ts += sd) this.runTable(LIVE, ts, sd, 0);
    } else this.startLiveClock(time);
  }
  /** The key is up: the live table stops after the note has died away (at most `rest` seconds). */
  liveRelease(time, rest = 0.5) {
    const T = this.tbl[LIVE];
    if (T) T.until = time + Math.min(2, rest);
  }
  startLiveClock(time) {
    const T = this.tbl[LIVE];
    if (!T) return;
    T.nextTick = time + this.e.stepDur() / TICKS;
    if (this.liveClock) return;
    this.liveClock = setInterval(() => {
      const L = this.tbl[LIVE];
      if (!L || this.playing) { clearInterval(this.liveClock); this.liveClock = null; return; }
      const tick = this.e.stepDur() / TICKS;
      let guard = 0;
      while (this.tbl[LIVE] === L && L.nextTick < this.e.now + 0.12 && guard++ < 64) {
        this.tableTick(LIVE, L.nextTick, tick);
        L.nextTick += tick;
      }
    }, 25);
  }

  /** One table row: N transposes the note, V scales its volume, the three commands act on it. */
  tableRow(tr, voices, time, dur, onNote) {
    const T = this.tbl[tr];
    const r = T.tb.rows[T.row];
    if (!r) return;
    if (r.fx.some((f) => f?.c === 'CHA' && this.rand() * 255 >= f.a)) return;
    dur = Math.min(dur, this.passEnd[tr] - time);
    if (dur <= 0) return;
    let at = time, retrig = 0;
    for (const f of r.fx) {
      if (!f) continue;
      if (f.c === 'DEL') at = time + ((f.a & 15) / 16) * dur;
      if (f.c === 'RET') retrig = Math.max(1, f.a & 15);
      if (f.c === 'TPO' && f.a >= 60 && f.a <= 240 && f.a !== this.p.bpm) { this.p.bpm = f.a; this.e.retime?.(); this.onTempo?.(); }
      if ((f.c === 'FXO' || f.c === 'FXA' || f.c === 'FXB') && tr < LIVE) this.e.fxCommand(tr, f.c, f.a, at);
      if (f.c === 'TIC') { T.tic = Math.min(0xfe, f.a); T.count = 0; }
    }
    // RET: the note starts again inside the row (on the first row of a note it already did once)
    if (retrig) {
      for (let k = onNote ? 1 : 0; k < retrig; k++) {
        const rt = at + k * Math.min(dur, this.passEnd[tr] - at) / retrig;
        if (T.kit) this.e.drum(tr, T.instId, T.pad, rt, T.vel * 0.85, this.locks[tr]?.padOf(T.instId, T.pad), this.stepIndex + k / retrig);
        // after its gate a note stays off: nothing would end the new one
        else if (T.gated) for (const x of T.gated) { if (x.voice.gatedNote === x && rt < x.end - 1e-6) { x.voice.noteOff(rt - 0.004); x.voice.noteOn(x.note, x.vel, rt, { glide: 0, offset: T.offset }); } }
        else voices.forEach((x, i) => { x.noteOff(rt - 0.004); x.noteOn(T.notes[i] ?? T.base, T.vel, rt, { glide: 0, offset: T.offset }); });
      }
    }
    // A hit or a physical excitation already includes the note velocity.
    if (r.v !== null) for (const x of voices) (x.velGainP ?? x.velP)?.rampTo((T.kit || x.velocityInModel ? 1 : T.gated ? x.gatedNote.vel : T.vel) * (Math.min(r.v, 0x7f) / 0x7f), at, onNote ? SMOOTH.vel : 0.004);
    const B = this.bend[tr];
    const n = sbyte(r.n ?? 0);
    const moved = n !== B.tbl;
    B.tbl = n;
    this.voiceCommands(tr, voices, r.fx, at, dur, false, moved);
  }

  /** Clock the track's Turing machine and say what this step plays (st with its note, no transpose). */
  turingStep(tr, tm, st, step, at, t) {
    // its receiver: the instrument it sends to, taken from the phrase the first time; it plays only
    // where that instrument is in the phrase (otherwise it is silent, the phrase plays as written),
    // and never one that another Turing machine plays already
    const ph = this.p.phrases[at.p];
    this.tmPhrase[tr] = at.p;
    if (tm.recv === null || tm.recv === undefined) tm.recv = phraseInst(ph);
    const inst = tm.recv;
    this.tmInst[tr] = inst;
    this.tmMuted[tr] = inst === null || !phraseInsts(ph).includes(inst);
    if (this.tmMuted[tr]) { this.tmBlocked[tr] = null; return { st, transpose: at.t }; }
    const owner = this.tmClaim.get(inst);
    if (owner !== undefined && owner !== tr) { this.tmBlocked[tr] = owner; return { st, transpose: at.t }; }
    this.tmBlocked[tr] = null;
    if (inst !== null) this.tmClaim.set(inst, tr);
    const clock = step % (tm.div || 1) === 0;
    const fresh = clock ? clockTuring(tm, this.rand) : false;
    const n = turingNote(tm, this.p.key);
    if (clock) { const h = this.tmHist[tr]; h.push({ n, gate: turingGate(tm), fresh }); if (h.length > 16) h.shift(); }
    if (tm.mode === 1) {
      // PITCH: the phrase keeps its rhythm, velocities and commands; the notes come from the register
      if (!st || st.n === null || st.n === NOTE_OFF) return { st, transpose: at.t };
      // the other notes of a chord keep their distance to the first one, in the song's key
      const notes = st.notes?.map((x) => ({ ...x, n: Math.min(NOTE_MAX, Math.max(NOTE_MIN, quantize(x.n + n - st.n, this.p.key))) }));
      const played = notes ? { ...st, n, notes } : { ...st, n };
      this.onTuring?.({ tr, pid: at.p, step, n, notes, mode: 1, time: t });
      return { st: played, transpose: 0 };
    }
    // FREE: bit 0 is the gate; on a clock without gate the note stops
    if (!clock) return { st: null, transpose: 0 };
    const fx = st?.fx ?? [null, null, null];
    const gate = turingGate(tm);
    const v = turingVel(tm);
    this.onTuring?.({ tr, pid: at.p, step, n: gate ? n : NOTE_OFF, v, inst, mode: 2, time: t });
    return { st: gate ? { n, v, i: inst, fx } : { n: NOTE_OFF, v: null, i: null, fx }, transpose: 0 };
  }

  /**
   * The Turing machine of the instrument that plays here (p.machines, by instrument): every track that
   * uses it has a run of its own (register, count of hits), the settings are shared. PHRASE: the phrase's
   * notes get its pitches (PITCH), or its gates play (FREE); EUCLID and CUSTOM: its mask plays where the
   * phrase leaves room. Returns { st, transpose } for a step it plays or changes, else null.
   */
  machineStep(tr, ph, ps, at, row, t) {
    if (this.p.band?.fixed[at.p] || this.p.turing?.[tr]?.mode) return null;
    const inst = instOn(ph, ps, null) ?? this.p.band?.home?.[tr] ?? null, m = inst === null ? null : this.p.machines[inst];
    if (!m?.mode || !this.p.instruments[inst]) { this.tmInst[tr] ??= null; return null; }
    this.tmPhrase[tr] = at.p; this.tmInst[tr] = inst; this.tmMuted[tr] = false; this.tmBlocked[tr] = null;
    const key = tr + ':' + inst, abs = this.stepIndex;
    let run = this.tmRun.get(key);
    // a machine that came over from an older song goes on with its register and the song's random numbers
    if (!run) this.tmRun.set(key, run = m.old ? m : freshRun(m));
    const clock = () => (m.old ? clockTuring(m, this.rand) : clockRun(m, run, this.p.seed ?? 1, inst));
    const read = () => { const x = { ...m, reg: run.reg }; return this.inHarmony(turingNote(x, this.p.key), inst, m, at); };
    const show = (n, gate, fresh) => { const h = this.tmHist[tr]; h.push({ n, gate, fresh }); if (h.length > 16) h.shift(); };
    const div = m.div || 1;
    if (m.src === 'PHRASE') {
      const due = ps % div === 0, fresh = due ? clock() : false, n = read();
      if (due) show(n, turingGate(run), fresh);
      if (m.mode === 1) {
        if (!row || row.n === null || row.n === NOTE_OFF) return null;
        const notes = row.notes?.map((x) => ({ ...x, n: Math.min(NOTE_MAX, Math.max(NOTE_MIN, quantize(x.n + n - row.n, this.p.key))) }));
        this.onTuring?.({ tr, pid: at.p, step: ps, n, notes, mode: 1, time: t });
        return { st: notes ? { ...row, n, notes } : { ...row, n }, transpose: 0 };
      }
      if (!due) return m.old || (row && row.n !== null) ? { st: { n: null, v: null, i: null, fx: m.old ? [null, null, null] : row.fx }, transpose: 0 } : null;
      const fx = row?.fx ?? [null, null, null], gate = turingGate(run), v = turingVel(run);
      this.onTuring?.({ tr, pid: at.p, step: ps, n: gate ? n : NOTE_OFF, v, inst, mode: 2, time: t });
      return { st: gate ? { n, v, i: inst, fx } : { n: NOTE_OFF, v: null, i: null, fx }, transpose: 0 };
    }
    if (m.src === 'LANES') return this.laneStep(tr, inst, m, run, ph, ps, at, row, t, show);
    const kit = this.p.instruments[inst].type === 'kit';
    const hit = maskHit(m, run, abs, { seed: this.p.seed ?? 1, inst, kit, key: this.p.key, pitch: (n) => this.inHarmony(n, inst, m) });
    if (!hit) return null;
    show(hit.n, 1, hit.fresh);
    // written notes and rests come first
    if (row && row.n !== null) return null;
    for (let s = ps - 1; s >= 0; s--) if (ph?.[s]?.n !== null && ph?.[s] !== undefined) { if (ph[s].n === NOTE_OFF) return null; break; }
    const st = { n: hit.n, v: hit.v, i: inst, fx: (row?.fx ?? [null, null, null]).map((f) => (f?.c === 'HOP' ? null : f)), gen: 1 };
    if (hit.len) st.len = hit.len;
    if (hit.micro) st.micro = hit.micro;
    this.onTuring?.({ tr, pid: at.p, step: ps, n: hit.n, v: hit.v, inst, len: st.len, micro: st.micro, mode: 2, time: t });
    return { st, transpose: 0 };
  }
  /** The running lanes of an instrument; what they play in a bar is known as soon as the bar begins. */
  lanes(inst) {
    let r = this.laneRuns.get(inst);
    if (!r) {
      const kit = this.p.instruments[inst]?.type === 'kit', parts = kit ? kitParts(this.p.instruments[inst]) : null;
      this.laneRuns.set(inst, r = new LaneRun({ seed: this.p.seed ?? 1, inst, part: (pad) => (kit ? partOfPad(parts, pad) : 'm') }));
    }
    return r;
  }
  /**
   * LANES: what the patch of this instrument plays on this step. On a kit its hits join what is written (a pad that is
   * written there stays as it is); a melody plays where nothing is written. If several tracks play the
   * instrument, the first of them plays the lanes.
   */
  laneStep(tr, inst, m, run, ph, ps, at, row, t, show) {
    const owner = this.laneClaim.get(inst);
    if (owner !== undefined && owner !== tr) return null;
    this.laneClaim.set(inst, tr);
    const lanes = this.lanes(inst), bar = lanes.bar(m, this.stepIndex >> 4), q = this.stepIndex & 15, hits = bar[q];
    if (!hits.length || row?.n === NOTE_OFF) return null;
    for (let s = ps - 1; s >= 0; s--) if (ph?.[s]?.n !== null && ph?.[s] !== undefined) { if (ph[s].n === NOTE_OFF) return null; break; }
    const written = row && row.n !== null, more = (h) => (h.rep ? { rep: h.rep, ...(h.up ? { up: 1 } : {}) } : {}), fx = (row?.fx ?? [null, null, null]).map((f) => (f?.c === 'HOP' ? null : f));
    let notes;
    if (this.p.instruments[inst].type === 'kit') {
      const shift = written ? at.t : 0, used = new Set(written ? [row.n + at.t - 60, ...(row.notes ?? []).map((x) => x.n + at.t - 60)] : []);
      notes = [];
      for (const h of [...hits].sort((a, b) => b.v - a.v)) { if (used.has(h.pad) || notes.length > 6) continue; used.add(h.pad); notes.push({ n: 60 + h.pad - shift, v: h.v, len: 16, ...more(h) }); }
      if (!notes.length) return null;
      if (written) this.onTuring?.({ tr, pid: at.p, step: ps, n: row.n, inst, add: notes, mode: 2, time: t });
      if (written) return { st: { ...row, notes: [...(row.notes ?? []), ...notes].slice(0, 7), gen: 1 }, transpose: at.t };
      show(notes[0].n, 1, false);
      const [first, ...rest] = notes;
      this.onTuring?.({ tr, pid: at.p, step: ps, n: first.n, v: first.v, inst, notes: rest.length ? rest : undefined, rep: first.rep, up: first.up, mode: 2, time: t });
      return { st: { n: first.n, v: first.v, i: inst, fx, gen: 1, ...more(first), ...(rest.length ? { notes: rest } : {}) }, transpose: 0 };
    }
    if (written) return null;
    // a melody: LINE takes the next note of the Turing machine, the others stand on the chord (or the key)
    const key = m.key ?? this.p.key;
    let line = null;
    const lineNote = () => { if (line === null) { const fresh = hits.some((h) => ROLES[h.pad] === 'LINE') ? clockRun(m, run, this.p.seed ?? 1, inst) : false; line = this.inHarmony(turingNote({ ...m, reg: run.reg }, this.p.key), inst, m); show(line, 1, fresh); } return line; };
    const root = this.chordRoot(m, inst, key), long = (h) => { let d = 1; while (d < 4 && q + d < 16 && !bar[q + d].some((x) => x.lane === h.lane)) d++; return Math.round(d * 16 * .88); };
    notes = [];
    for (const h of hits) {
      const role = ROLES[h.pad] ?? 'LINE', n = role === 'LINE' ? lineNote() : role === 'OCTAVE' ? lineNote() + 12 : role === 'ROOT' ? root : this.inHarmony(shiftDegrees(root, role === 'THIRD' ? 2 : 4, key?.scale ? key : { root: 0, scale: 1 }), inst, m);
      if (n >= NOTE_MIN && n <= NOTE_MAX && !notes.some((x) => x.n === n)) notes.push({ n, v: h.v, len: long(h), ...more(h) });
    }
    if (!notes.length) return null;
    // a burst of a melody is the command RET
    const [first, ...rest] = notes, burst = Math.max(...notes.map((x) => x.rep ?? 1)), free = fx.findIndex((f) => !f);
    for (const x of notes) { delete x.rep; delete x.up; }
    if (burst > 1 && free >= 0 && !fx.some((f) => f?.c === 'RET')) fx[free] = { c: 'RET', a: burst };
    this.onTuring?.({ tr, pid: at.p, step: ps, n: first.n, v: first.v, inst, len: first.len, notes: rest.length ? rest : undefined, mode: 2, time: t });
    return { st: { n: first.n, v: first.v, i: inst, fx, gen: 1, len: first.len, ...(rest.length ? { notes: rest } : {}) }, transpose: 0 };
  }
  /** The lowest root of the chord of the moment (or the key) from the machine's LOW NOTE on. */
  chordRoot(m, inst, key) {
    const song = this.mode.mode === 'song', x = m.key || (m.harm ?? 'FOLLOW') !== 'FOLLOW' || !this.p.band?.chords ? null : chordsAt(this.p, song ? this.pos.row : this.mode.row ?? 0, song || this.mode.mode === 'chain' ? this.pos.crow : Math.floor(this.stepIndex / 16), this.pos.step);
    const pc = x ? x.now.r : key?.root ?? 0, low = m.low ?? 48;
    return low + ((((pc - low) % 12) + 12) % 12);
  }
  /** A machine's note in the chord of the moment (HARMONY: FOLLOW), if the song has chords. */
  inHarmony(n, inst, m) {
    if (m.old || m.key || (this.p.band?.players?.[inst]?.harm ?? m.harm ?? 'FOLLOW') !== 'FOLLOW' || !this.p.band?.chords || this.p.instruments[inst]?.type === 'kit') return n;
    const song = this.mode.mode === 'song';
    const x = chordsAt(this.p, song ? this.pos.row : this.mode.row ?? 0, song || this.mode.mode === 'chain' ? this.pos.crow : Math.floor(this.stepIndex / 16), this.pos.step);
    return x ? snap(n, chordOn(x.now.r, x.now.n, this.p.key).scale) : n;
  }

  /** The arpeggio's next notes inside this step, on the tick grid (TICKS per step). */
  runArp(tr, t, sd) {
    const A = this.arp[tr];
    if (A.gate ? A.voice.gatedNote !== A.gate : this.curVoice[tr] !== A.voice) { this.arp[tr] = null; return; }
    for (let k = 0; k < TICKS; k++) {
      const g = A.tick++;
      if (g === 0 || g % A.ticks) continue; // tick 0 is the note itself
      const time = t + (k * sd) / TICKS;
      if (A.gate && time >= A.gate.end - 1e-6) { this.arp[tr] = null; return; } // it ends with the note's gate
      A.k++;
      A.voice.noteOn(this.arpNote(A), A.vel, time, { glide: 0, tied: true }); // (tied: a singer keeps the syllable)
    }
  }

  /** Q: the notes of a chord on n (shapes as the arpeggio; low digit: inversion, 1 to 3). */
  chordNotes(n, a) {
    const s = (a >> 4) & 7, shape = ARP_SHAPES[s];
    const key = this.p.key?.scale ? this.p.key : { root: 0, scale: 1 };
    let notes = shape === 'KEY' ? [0, 1, 2].map((i) => shiftDegrees(n, i * 2, key)) : shape.map((o) => n + o);
    for (let i = 0; i < (a & 3); i++) notes = [...notes.slice(1), notes[0] + 12];
    return notes.slice(0, 4);
  }

  arpNote(A) {
    const s = A.shape & 7;
    const shape = ARP_SHAPES[s];
    const offs = shape === 'KEY' ? null : shape;
    const len = offs ? offs.length : 3;
    // 8-F: up and down without repeating the ends
    const cycle = A.shape >= 8 && len > 2 ? [...Array(len).keys(), ...Array.from({ length: len - 2 }, (_, i) => len - 2 - i)] : [...Array(len).keys()];
    const i = cycle[A.k % cycle.length];
    if (offs) return A.base + offs[i];
    const key = this.p.key?.scale ? this.p.key : { root: 0, scale: 1 }; // no key set: a major triad
    return shiftDegrees(A.base, i * 2, key);
  }

  /** Step being heard now (for the UI). */
  currentEvent() {
    const now = this.e.now;
    while (this.events.length > 2 && this.events[1].time < now - 1) this.events.shift();
    return this.eventAt(now + 0.005);
  }

  /** The step that was playing at time t (for live recording), and the one after it. */
  eventAt(t) {
    let cur = null;
    for (const ev of this.events) { if (ev.time <= t) cur = ev; else break; }
    return cur;
  }
  eventAfter(ev) {
    const i = this.events.indexOf(ev);
    return i >= 0 ? this.events[i + 1] ?? null : null;
  }
}
