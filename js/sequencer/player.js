// Playback with a look-ahead scheduler. Modes, as on the M8:
//   song   - all tracks from a song row; an empty row returns to the start of the block
//   chain  - one chain looping on its track
//   phrase - one phrase looping on its track
// All tracks run in lockstep: a song row lasts as long as its longest chain.
import { NOTE_OFF } from '../state/notes.js';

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
    this.cue = null;
    this.lastInst.fill(null);
    this.curVoice.fill(null);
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
    this.e.allNotesOff();
  }

  schedule() {
    if (!this.playing) return;
    const now = this.e.now;
    if (this.next < now - MAX_LATE) this.skipTo(now);
    const hidden = typeof document !== 'undefined' && document.hidden;
    const horizon = now + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    let guard = 0;
    while (this.next < horizon && guard++ < 512) {
      const sd = this.e.stepDur();
      const swing = this.stepIndex % 2 ? sd * (2 * this.p.swing / 100 - 1) : 0;
      this.e.grid = { time: this.next, step: this.stepIndex };
      this.playStep(this.next + swing, sd);
      this.advance();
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
    for (let i = 0; i < Math.min(missed, 4096); i++) this.advance();
    this.stepIndex += missed;
    this.next += missed * sd;
    this.events = [];
    this.e.allNotesOff();
    this.curVoice.fill(null);
    this.e.grid = { time: this.next, step: this.stepIndex };
    this.e.resyncFx();
    this.skipped = (this.skipped ?? 0) + 1;
  }

  advance() {
    const pos = this.pos;
    pos.step++;
    if (pos.step < 16) return;
    pos.step = 0;
    const m = this.mode;
    if (m.mode === 'phrase') return;
    pos.crow++;
    if (m.mode === 'chain') { if (pos.crow >= chainLength(this.p.chains[m.chainId])) pos.crow = 0; return; }
    if (pos.crow < this.rowLength(pos.row)) return;
    pos.crow = 0;
    if (this.cue !== null && this.rowHasChains(this.cue)) { pos.row = this.cue; this.cue = null; return; }
    pos.row = this.rowHasChains(pos.row + 1) ? pos.row + 1 : this.blockStart(pos.row);
  }

  /** Which phrase does track tr play at the current position? */
  phraseAt(tr) {
    const m = this.mode;
    const { row, crow } = this.pos;
    if (m.mode === 'phrase') return tr === m.track ? { p: m.phraseId, t: 0 } : null;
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

  playStep(t, sd) {
    const { row, crow, step } = this.pos;
    const ev = { time: t, dur: sd, mode: this.mode.mode, row, crow, step, notes: [], phrases: [], chains: [], crows: [] };
    if (step % 4 === 0 && this.clickOn?.()) this.e.click(t, step === 0);
    for (let tr = 0; tr < 8; tr++) {
      const at = this.phraseAt(tr);
      if (!at) continue;
      ev.phrases[tr] = at.p;
      ev.chains[tr] = at.cid;
      ev.crows[tr] = at.crow;
      const ph = this.p.phrases[at.p];
      const st = ph?.[step];
      if (st) ev.notes[tr] = this.trigger(tr, st, at.t, t, sd);
      // recorded knob movements (motion lanes) of this phrase, applied to this track's effects
      const mo = this.p.motion?.[at.p];
      if (mo) for (const k in mo) { const v = mo[k]?.[step]; if (v !== null && v !== undefined) this.e.motionValue(tr, k, v, t); }
    }
    this.events.push(ev);
  }

  /** Play one phrase step on one track. Returns {n, vel} for the monitor, or undefined. */
  trigger(tr, st, transpose, t, sd) {
    let delay = 0, retrig = 1, kill = null, glide = null, slide = 0, cutoff = null, pan = null, vib = null;
    for (const f of st.fx) {
      if (!f) continue;
      const a = f.a;
      if (f.c === 'D') delay = ((a & 15) / 16) * sd;
      if (f.c === 'R') retrig = Math.max(1, a & 15);
      if (f.c === 'K') kill = ((a & 15) / 16) * sd;
      if (f.c === 'G') glide = (a * 4) / 1000;
      if (f.c === 'U') slide = a;
      if (f.c === 'F') cutoff = a;
      if (f.c === 'P') pan = a;
      if (f.c === 'V') vib = a;
      if (f.c === 'E' || f.c === 'X' || f.c === 'Y') this.e.fxCommand(tr, f.c, a, t);
    }
    const time = t + delay;
    if (st.i !== null) this.lastInst[tr] = st.i;
    const instId = this.lastInst[tr];
    const inst = this.p.instruments[instId];
    const vel = st.v !== null ? st.v / 0x7f : 1;
    const cur = this.curVoice[tr];

    if (st.n === NOTE_OFF) { cur?.noteOff(time); return { n: NOTE_OFF, vel: 0 }; }

    if (st.n === null || !inst) {
      if (cur) {
        if (cutoff !== null) cur.setCutoff(cutoff, time);
        if (pan !== null) cur.pan(pan, time);
        if (vib !== null) cur.vibrato(vib, time);
        if (slide) cur.slide(slide, time, sd);
        if (kill !== null) cur.noteOff(time + kill);
      }
      return undefined;
    }

    const n = st.n + transpose;
    if (inst.type === 'kit') {
      const padIdx = n - 60;
      if (padIdx < 0 || padIdx > 15) return undefined;
      for (let r = 0; r < retrig; r++) this.e.drum(tr, instId, padIdx, time + (r * sd) / retrig, vel * (r ? 0.85 : 1));
      return { n, vel };
    }

    const v = this.e.voice(tr, instId);
    if (cur && cur !== v) cur.noteOff(time);
    this.curVoice[tr] = v;
    if (cutoff !== null) v.setCutoff(cutoff, time);
    if (pan !== null) v.pan(pan, time);
    v.vibrato(vib ?? 0, time);
    for (let r = 0; r < retrig; r++) {
      const rt = time + (r * sd) / retrig;
      if (r) v.noteOff(rt - 0.004);
      v.noteOn(n, vel, rt, { glide: r ? 0 : glide });
    }
    if (slide) v.slide(slide, time, sd);
    if (kill !== null) v.noteOff(time + kill);
    this.e.hit(tr, time, vel);
    return { n, vel };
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
