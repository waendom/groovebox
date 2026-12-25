// Hearing a moment (HISTORY: LISTEN) with the sounds, effects and levels it had: a second engine on the same audio clock and a
// player of its own over a song made for it. The song that is open is not touched: not its sounds, its place, its random numbers
// or its undo. If it is playing it plays on without being heard, and comes back when the preview ends.
import { Engine } from '../audio/engine.js';
import { Player } from '../sequencer/player.js';
import { prepareProject } from '../audio/vocoder.js';

export class Preview {
  constructor(engine, player, { stopped = () => {} } = {}) { Object.assign(this, { live: engine, main: player, stopped, now: null, ask: 0 }); }
  get playing() { return !!this.now; }
  /** Bar (from 0) and step it stands at, or null. */
  get at() { const x = this.now; if (!x) return null; const ev = x.pl.currentEvent(); return ev ? { bar: Math.floor(ev.index / 16) % x.bars, step: ev.step } : { bar: 0, step: 0 }; }

  /** song: a project (moment.js songOf), played round and round. Resolves to true once it plays. */
  async play(song, bars) {
    this.stop(true);
    const ask = ++this.ask, { live } = this;
    live.unlock();
    const ctx = live.ensure(), state = ctx.onstatechange;
    const e = new Engine(song, ctx);
    ctx.onstatechange = state; // (the clock belongs to the song that is open)
    e.samples = live.samples;
    e.unlock = () => {};
    e.wantBuffer = () => e.buffer;
    const x = { e, ctx, bars, pl: null };
    try { await Promise.all([e.loadWorklet(), prepareProject(song)]); } catch { /* what cannot be loaded stays silent */ }
    if (ask !== this.ask || live.ctx !== ctx) { this.close(x); return false; }
    e.insertLimiter();
    x.pl = new Player(song, e);
    x.pl.tape.on = false;
    this.now = x;
    this.hush(true);
    x.pl.onStart = null;
    if (x.pl.start({ mode: 'song', row: 0 })) return true;
    this.stop();
    return false;
  }
  /** The open song goes silent, or is heard again. */
  hush(on) {
    const { live } = this;
    if (!live.ctx || live.sleeping) return;
    for (const g of [live.outGate, live.clickOut]) { g.gain.cancelScheduledValues(live.now); g.gain.setTargetAtTime(on ? 0 : 1, live.now, 0.012); }
  }
  stop(quiet = false) {
    this.ask++;
    const x = this.now;
    if (!x) return;
    this.now = null;
    x.pl.stop();
    x.pl.worker?.terminate();
    this.close(x);
    if (!quiet) { this.hush(false); this.stopped(); }
  }
  /** Off the speakers in a moment, then taken apart. */
  close({ e, ctx }) {
    if (ctx.state === 'closed' || !e.ch) return;
    e.outGate.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    setTimeout(() => {
      for (const v of e.voices.values()) { try { v.dispose(); } catch { /* gone */ } }
      e.voices.clear();
      for (const c of e.ch) for (const s of c.slots) { try { s.fx?.dispose(); } catch { /* gone */ } }
      for (const x of e.ears.values()) { try { x.node.port.postMessage('end'); x.node.disconnect(); x.sink.disconnect(); } catch { /* gone */ } }
      for (const n of [e.outGate, e.clickOut, e.masterG, e.limiter]) { try { n?.disconnect(); } catch { /* gone */ } }
    }, 120);
  }
}
