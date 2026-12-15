// Playback with a look-ahead scheduler. Modes, as on the M8:
//   song   - all tracks from a song row; an empty row returns to the start of the block
//   chain  - one chain looping on its track
//   phrase - one phrase looping on its track
// In song mode all tracks run in lockstep: a song row lasts as long as its longest chain.
// Performance (a mode of the song view): each track can leave the lockstep and loop a chain of
// its own, or stop, and join the song again. Every such change waits for the next bar (the start
// of the next phrase), or for the end of the track's chain, and lands on the same clock as notes.
import { NOTE_OFF } from '../state/notes.js';
import { shiftDegrees, rng } from '../state/scale.js';
import { clockTuring, turingNote, turingGate, turingVel, phraseInst, phraseInsts } from '../state/turing.js';

/** Ticks per step: the grid of the arpeggio (A command). */
export const TICKS = 6;
/** Arpeggio shapes (A command, high digit 0-7; 8-F play the same shape up and down). */
export const ARP_SHAPES = [[0, 12], [0, 4, 7], [0, 3, 7], [0, 5, 7], [0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 10], 'KEY'];
export const ARP_NAMES = ['OCT', 'MAJ', 'MIN', 'SUS4', 'MAJ7', 'MIN7', 'DOM7', 'KEY 1-3-5'];

const LOOKAHEAD = 0.12;
const LOOKAHEAD_HIDDEN = 1.2; // screen off: page timers may only run once a second
const MAX_LATE = 0.25;        // further behind than this: skip the missed steps, never play them all at once

export function chainLength(chain) {
  if (!chain) return 0;
  let last = -1;
  chain.forEach((r, i) => { if (r.p !== null) last = i; });
  return last + 1;
}

export class Player {
  constructor(project, engine) {
    this.p = project;
    this.e = engine;
    this.playing = false;
    this.events = [];
    this.cue = null;
    this.lastInst = Array(8).fill(null);
    this.curVoice = Array(8).fill(null);
    this.chordV = Array(8).fill(null); // the extra voices of a chord that sounds on each track (Q)
    this.arp = Array(8).fill(null); // running arpeggio per track
    this.passes = Array.from({ length: 8 }, () => new Map()); // how often each phrase started, per track (N command)
    this.hopOff = Array(8).fill(0); // H: how far the track's phrase position is ahead of the song step
    this.hopDone = Array(8).fill(0);
    this.rand = rng(1);
    this.tmHist = Array.from({ length: 8 }, () => []); // last notes of each track's Turing machine
    this.tmInst = Array(8).fill(null); // the instrument each Turing machine sends to (its receiver)
    this.tmMuted = Array(8).fill(false); // its receiver is not in the phrase it plays: silent
    this.tmPhrase = Array(8).fill(null); // the phrase each Turing machine plays now
    this.tmBlocked = Array(8).fill(null); // track whose Turing machine already plays that instrument
    this.tmClaim = new Map();
    // per track: null = follows the song, { cid, row, crow } = loops its own chain, { stop: true } = silent
    this.live = Array(8).fill(null);
    // per track, waiting for the next bar: { cid, row } = start that chain, { stop: true }, { song: true }
    this.liveCue = Array(8).fill(null);
    this.jump = null; // song row the lockstep moves to at the next bar (back into the song)
    this.outAt = null; // performance: every track left the rotation, playback ends at this time
    try {
      this.worker = new Worker(new URL('./clock.js', import.meta.url));
      this.worker.onmessage = () => this.schedule();
    } catch { this.worker = null; }
  }

  startClock() {
    clearInterval(this.timer);
    if (this.worker) this.worker.postMessage(25);
    else this.timer = setInterval(() => this.schedule(), 25);
  }
  stopClock() {
    clearInterval(this.timer);
    this.worker?.postMessage(0);
  }

  rowHasChains(r) { return (this.p.song[r] ?? []).some((c) => c !== null); }

  rowLength(r) {
    let len = 0;
    for (const c of this.p.song[r] ?? []) if (c !== null) len = Math.max(len, chainLength(this.p.chains[c]));
    return Math.max(1, len);
  }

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
    this.mode = o;
    this.pos = { row: o.row ?? 0, crow: 0, step: 0 };
    const sd = this.e.stepDur();
    this.next = this.e.now + 0.08 + countIn * 16 * sd;
    for (let b = 0; b < countIn * 4; b++) this.e.click(this.e.now + 0.08 + b * 4 * sd, b % 4 === 0);
    this.countInEnd = this.next;
    this.stepIndex = 0;
    this.e.grid = { time: this.next, step: 0 };
    this.e.resyncFx();
    this.e.fxTransport?.(true);
    this.cue = null;
    this.live = o.mode === 'song' && o.live ? o.live.map((x) => (x ? { ...x } : null)) : Array(8).fill(null);
    this.liveCue.fill(null);
    this.jump = null;
    this.outAt = null;
    this.lastInst.fill(null);
    this.arp.fill(null);
    this.passes.forEach((m) => m.clear());
    this.rand = rng(this.p.seed ?? 1); // same song, same random choices on every play
    this.curVoice.fill(null);
    this.chordV.fill(null);
    this.events = [];
    this.playing = true;
    this.startClock();
    this.schedule();
    return true;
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
    this.e.allNotesOff();
    this.e.fxTransport?.(false);
  }

  /** Is any track outside the song lockstep, or waiting to change? */
  get liveActive() { return this.live.some((x) => x) || this.liveCue.some((x) => x) || this.jump !== null; }

  schedule() {
    if (!this.playing) return;
    const now = this.e.now;
    if (this.next < now - MAX_LATE) this.skipTo(now);
    const hidden = typeof document !== 'undefined' && document.hidden;
    const horizon = now + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    let guard = 0;
    while (this.next < horizon && guard++ < 512) {
      const sd = this.e.stepDur();
      this.e.grid = { time: this.next, step: this.stepIndex };
      this.playStep(this.next, sd, this.stepIndex % 2 === 1);
      this.advance(this.next + sd);
      this.next += sd;
      this.stepIndex++;
    }
    if (this.events.length > 96) this.events.splice(0, this.events.length - 64); // the screen may be off for long
  }

  /**
   * The clock stalled (screen off, tab in the background, audio interrupted): move the song
   * position on to where it would be now, without playing what was missed, and release notes.
   */
  skipTo(now) {
    const sd = this.e.stepDur();
    const missed = Math.ceil((now + 0.03 - this.next) / sd);
    for (let i = 0; i < Math.min(missed, 4096); i++) this.advance(now);
    this.stepIndex += missed;
    this.next += missed * sd;
    this.events = [];
    this.e.allNotesOff();
    this.curVoice.fill(null);
    this.chordV.fill(null);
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
    const m = this.mode;
    if (m.mode === 'phrase') return;
    pos.crow++;
    if (m.mode === 'chain') { if (pos.crow >= chainLength(this.p.chains[m.chainId])) pos.crow = 0; return; }
    this.advanceRow();
    if (this.jump !== null) {
      if (this.rowHasChains(this.jump)) { pos.row = this.jump; pos.crow = 0; }
      this.jump = null;
    }
    this.advanceLive(tNext);
  }

  advanceRow() {
    const pos = this.pos;
    if (pos.crow < this.rowLength(pos.row)) return;
    pos.crow = 0;
    if (this.cue !== null && this.rowHasChains(this.cue)) { pos.row = this.cue; this.cue = null; return; }
    pos.row = this.rowHasChains(pos.row + 1) ? pos.row + 1 : this.blockStart(pos.row);
  }

  /** New bar in song mode: tracks with their own chain move on, waiting changes take effect. */
  advanceLive(tBar) {
    for (let tr = 0; tr < 8; tr++) {
      const L = this.live[tr];
      if (L && !L.stop) L.crow = (L.crow + 1) % Math.max(1, chainLength(this.p.chains[L.cid]));
      const cue = this.liveCue[tr];
      // a track taken out of the rotation plays its chain to the end; LAUNCH = CHAIN waits for that too
      if (!cue || ((cue.out || this.p.rec?.launch === 1) && !this.atChainStart(tr))) continue;
      this.liveCue[tr] = null;
      if (cue.song) this.live[tr] = null;
      else if (cue.stop) { this.live[tr] = { stop: true }; this.curVoice[tr]?.noteOff(tBar); }
      else this.live[tr] = { cid: cue.cid, row: cue.row, crow: 0 };
    }
    // nothing left in the rotation: playback ends at this bar
    if (this.outAt === null && this.live.every((x) => x?.stop) && this.liveCue.every((c) => !c || c.stop)) this.outAt = tBar;
  }

  /** LAUNCH = CHAIN: does the track's chain start over at this bar (or is it silent anyway)? */
  atChainStart(tr) {
    const L = this.live[tr];
    if (L) return L.stop || L.crow === 0;
    const cid = this.p.song[this.pos.row]?.[tr];
    if (cid === null || cid === undefined) return true;
    return this.pos.crow % Math.max(1, chainLength(this.p.chains[cid])) === 0;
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
    for (let tr = 0; tr < 8; tr++) this.liveCue[tr] = this.live[tr] ? { song: true } : null;
    if (row !== null) this.jump = row;
  }
  /** What a track does now, for the screen: 'song' | 'chain' | 'stop', and its waiting change. */
  trackState(tr) {
    const L = this.live[tr];
    return { now: !L ? 'song' : L.stop ? 'stop' : 'chain', live: L, cue: this.liveCue[tr] };
  }

  /** Which phrase does track tr play at the current position? */
  phraseAt(tr) {
    const m = this.mode;
    const { row, crow } = this.pos;
    if (m.mode === 'phrase') return tr === m.track ? { p: m.phraseId, t: 0 } : null;
    const L = m.mode === 'song' ? this.live[tr] : null;
    if (L) {
      // performance: this track loops a chain of its own, or is silent
      if (L.stop) return null;
      const chain = this.p.chains[L.cid];
      const len = chainLength(chain);
      if (!len) return null;
      const r = L.crow % len;
      const cr = chain[r];
      return cr && cr.p !== null ? { p: cr.p, t: cr.t, cid: L.cid, crow: r, live: true } : null;
    }
    const cid = m.mode === 'chain' ? (tr === m.track ? m.chainId : null) : this.p.song[row][tr];
    if (cid === null || cid === undefined) return null;
    // a chain shorter than the longest one in its song row starts over instead of falling silent
    const chain = this.p.chains[cid];
    const len = chainLength(chain);
    if (!len) return null;
    const r = crow % len;
    const cr = chain[r];
    return cr && cr.p !== null ? { p: cr.p, t: cr.t, cid, crow: r } : null;
  }

  /**
   * t: the step's straight time; odd: every second step, which swing delays. Each track swings by
   * its own amount (MIXER, column SW) or by the project's SWING.
   */
  playStep(t0, sd, odd = false) {
    this.tmClaim.clear();
    const { row, crow, step } = this.pos;
    const swingAt = (tr) => (odd ? sd * (2 * (this.p.tracks[tr]?.swing ?? this.p.swing) / 100 - 1) : 0);
    const ev = { time: t0 + (odd ? sd * (2 * this.p.swing / 100 - 1) : 0), dur: sd, mode: this.mode.mode, row, crow, step, steps: [], notes: [], phrases: [], chains: [], crows: [] };
    if (step % 4 === 0 && this.clickOn?.()) this.e.click(t0, step === 0);
    for (let tr = 0; tr < 8; tr++) {
      const t = t0 + swingAt(tr);
      const at = this.phraseAt(tr);
      if (!at) { this.arp[tr] = null; continue; }
      if (step === 0) { this.passes[tr].set(at.p, (this.passes[tr].get(at.p) ?? 0) + 1); this.hopOff[tr] = 0; this.hopDone[tr] = 0; }
      ev.phrases[tr] = at.p;
      ev.chains[tr] = at.cid;
      ev.crows[tr] = at.crow;
      const ph = this.p.phrases[at.p];
      const ps = (step + this.hopOff[tr]) % 16; // the phrase step this track plays (H moves it)
      ev.steps[tr] = ps;
      let st = ph?.[ps], transpose = at.t;
      // Turing machine of this track: PITCH gives the phrase's notes its pitches, FREE plays on its own
      const tm = this.p.turing?.[tr];
      if (tm?.mode) ({ st, transpose } = this.turingStep(tr, tm, st, ps, at, t));
      if (st) ev.notes[tr] = this.trigger(tr, st, transpose, t, sd, at.p);
      // H (hop): the next step of this track is another step of the phrase; high digit = how often
      const hop = ph?.[ps]?.fx.find((f) => f?.c === 'H');
      if (hop && (!(hop.a >> 4) || this.hopDone[tr] < hop.a >> 4)) { this.hopDone[tr]++; this.hopOff[tr] = ((hop.a & 15) - ((step + 1) % 16) + 32) % 16; }
      // TABLE: the ticks of the step, each one a small step of its own inside it
      const tk = st?.tk;
      if (tk) for (let k = 1; k < tk.spd; k++) {
        const r = tk.rows[k];
        if (r && (r.n !== null || r.fx)) this.trigger(tr, { n: r.n, v: r.v, i: null, fx: [r.fx ?? null, null, null] }, transpose, t + (k * sd) / tk.spd, sd / tk.spd, at.p);
      }
      if (this.arp[tr]) this.runArp(tr, t, sd);
      // recorded knob movements (motion lanes) of this phrase, applied to this track's effects
      const mo = this.p.motion?.[at.p];
      if (mo) for (const k in mo) { const v = mo[k]?.[ps]; if (v !== null && v !== undefined) this.e.motionValue(tr, k, v, t); }
    }
    this.events.push(ev);
  }

  /** Play one phrase step on one track. Returns {n, vel} for the monitor, or undefined. */
  trigger(tr, st, transpose, t, sd, phraseId = null) {
    // C (chance) and N (every n-th pass) decide first whether this step plays at all
    let rnd = 0, arp = null;
    for (const f of st.fx) {
      if (!f) continue;
      if (f.c === 'C' && this.rand() * 255 >= f.a) return undefined;
      if (f.c === 'N' && f.a >> 4 && f.a & 15) {
        const pass = this.passes[tr].get(phraseId) ?? 1;
        if (((pass - 1) % (f.a >> 4)) + 1 !== (f.a & 15)) return undefined;
      }
      if (f.c === 'Z') rnd = f.a;
      if (f.c === 'A') arp = f.a;
    }
    let delay = 0, retrig = 1, kill = null, glide = null, slide = 0, cutoff = null, pan = null, vib = null, level = null, offset = 0, chord = null;
    for (const f of st.fx) {
      if (!f) continue;
      const a = f.a;
      if (f.c === 'D') delay = ((a & 15) / 16) * sd;
      if (f.c === 'R') retrig = Math.max(1, a & 15);
      if (f.c === 'K') kill = ((a & 15) / 16) * sd;
      if (f.c === 'G') glide = (a * 4) / 1000;
      if (f.c === 'U') slide = a;
      if (f.c === 'B') slide = -a;
      if (f.c === 'L') level = Math.min(a, 0x7f) / 0x7f;
      if (f.c === 'O') offset = a / 256;
      if (f.c === 'Q') chord = a;
      // T: tempo from the next step on (the step length is worked out per step)
      if (f.c === 'T' && a >= 60 && a <= 240 && a !== this.p.bpm) { this.p.bpm = a; this.e.retime?.(); this.onTempo?.(); }
      if (f.c === 'F') cutoff = a;
      if (f.c === 'P') pan = a;
      if (f.c === 'V') vib = a;
      if (f.c === 'E' || f.c === 'X' || f.c === 'Y') this.e.fxCommand(tr, f.c, a, t);
    }
    const time = t + delay;
    if (st.i !== null) this.lastInst[tr] = st.i;
    const instId = this.lastInst[tr];
    const inst = this.p.instruments[instId];
    let vel = st.v !== null ? st.v / 0x7f : 1;
    // Z: random velocity, ± low digit × 8
    if (rnd & 15 && st.n !== null && st.n !== NOTE_OFF) vel = Math.min(1, Math.max(0.05, vel + (this.rand() * 2 - 1) * ((rnd & 15) * 8) / 0x7f));
    const cur = this.curVoice[tr];
    const sounding = cur ? [cur, ...(this.chordV[tr] ?? [])] : [];

    if (st.n === NOTE_OFF) { sounding.forEach((x) => x.noteOff(time)); this.chordV[tr] = null; this.arp[tr] = null; return { n: NOTE_OFF, vel: 0 }; }

    if (st.n === null || !inst) {
      for (const x of sounding) {
        if (cutoff !== null) x.setCutoff(cutoff, time);
        if (pan !== null) x.pan(pan, time);
        if (vib !== null) x.vibrato(vib, time);
        if (slide) x.slide(slide, time, sd);
        if (level !== null) (x.velGainP ?? x.velP)?.rampTo(level, time, sd);
        if (kill !== null) x.noteOff(time + kill);
      }
      return undefined;
    }

    let n = st.n + transpose;
    // Z: random note, ± high digit steps of the song's key (drum kits keep their pad)
    if (rnd >> 4 && inst.type !== 'kit') n = shiftDegrees(n, Math.floor(this.rand() * ((rnd >> 4) * 2 + 1)) - (rnd >> 4), this.p.key);
    if (inst.type === 'kit') {
      const padIdx = n - 60;
      if (padIdx < 0 || padIdx > 15) return undefined;
      for (let r = 0; r < retrig; r++) this.e.drum(tr, instId, padIdx, time + (r * sd) / retrig, vel * (r ? 0.85 : 1));
      return { n, vel };
    }

    const v = this.e.voice(tr, instId);
    if (cur && cur !== v) cur.noteOff(time);
    this.curVoice[tr] = v;
    // Q: a chord. The track's own voice plays the lowest note, up to 3 more voices the others;
    // the chord of the step before lets go (its release rings on). Without Q only one voice plays.
    const notes = chord !== null ? this.chordNotes(n, chord) : [n];
    for (const x of this.chordV[tr] ?? []) x.noteOff(time);
    const extra = notes.slice(1).map((_, k) => this.e.voice(tr, instId, k + 1));
    this.chordV[tr] = extra.length ? extra : null;
    const all = [v, ...extra];
    all.forEach((x, k) => {
      if (cutoff !== null) x.setCutoff(cutoff, time);
      if (pan !== null) x.pan(pan, time);
      x.vibrato(vib ?? 0, time);
      for (let r = 0; r < retrig; r++) {
        const rt = time + (r * sd) / retrig;
        if (r) x.noteOff(rt - 0.004);
        x.noteOn(notes[k], vel, rt, { glide: r || k ? 0 : glide, offset });
      }
      if (slide) x.slide(slide, time, sd);
      // L: the volume glides to the value over the step, starting from the note's own volume
      if (level !== null) (x.velGainP ?? x.velP)?.rampTo(level, time + 0.012, Math.max(0.01, sd - 0.012));
      if (kill !== null) x.noteOff(time + kill);
    });
    n = notes[0];
    this.e.hit(tr, time, vel);
    // A: an arpeggio runs from this note on, until the next note, an OFF or A with speed 0
    this.arp[tr] = arp !== null && arp & 15 ? { base: n, shape: arp >> 4, ticks: arp & 15, k: 0, tick: 0, vel, voice: v } : null;
    return { n, vel };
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
      this.onTuring?.({ tr, pid: at.p, step, n, mode: 1, time: t });
      return { st: { ...st, n }, transpose: 0 };
    }
    // FREE: bit 0 is the gate; on a clock without gate the note stops
    if (!clock) return { st: null, transpose: 0 };
    const fx = st?.fx ?? [null, null, null];
    const gate = turingGate(tm);
    const v = turingVel(tm);
    this.onTuring?.({ tr, pid: at.p, step, n: gate ? n : NOTE_OFF, v, inst, mode: 2, time: t });
    return { st: gate ? { n, v, i: inst, fx } : { n: NOTE_OFF, v: null, i: null, fx }, transpose: 0 };
  }

  /** The arpeggio's next notes inside this step, on the tick grid (TICKS per step). */
  runArp(tr, t, sd) {
    const A = this.arp[tr];
    if (this.curVoice[tr] !== A.voice) { this.arp[tr] = null; return; }
    for (let k = 0; k < TICKS; k++) {
      const g = A.tick++;
      if (g === 0 || g % A.ticks) continue; // tick 0 is the note itself
      A.k++;
      A.voice.noteOn(this.arpNote(A), A.vel, t + (k * sd) / TICKS, { glide: 0 });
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
