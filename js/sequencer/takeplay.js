// Hearing bars that were kept (TAKE), or a chord, while the song is stopped: a player of its own over a
// small song made of them. The song's own player, its random numbers and its place stay as they are.
import { Player } from './player.js';

export class TakePlayer {
  constructor(engine) { this.e = engine; this.pl = null; this.timer = 0; }
  /** song: a project with one row (ensemble/take.js takeSong); bars: how many it lasts; tail: seconds it may ring. */
  play(song, bars, tail = 1.5) {
    this.stop();
    const pl = this.pl = new Player(song, this.e, { clock: false }), end = bars * 16;
    const step = pl.playStep.bind(pl);
    let over = null;
    pl.playStep = (t, sd, odd) => {
      if (pl.stepIndex < end) return step(t, sd, odd);
      if (over === null) { over = t; for (let tr = 0; tr < pl.p.tracks.length; tr++) { pl.finishNotes(tr, t, Infinity); for (const v of [pl.curVoice[tr], ...(pl.chordV[tr] ?? [])]) v?.noteOff?.(t); } }
      return undefined;
    };
    pl.startClock = () => { pl.timer = setInterval(() => { pl.schedule(); if (over !== null && this.e.now > over + tail) this.stop(); }, 25); };
    if (!pl.start({ mode: 'song', row: 0, pickup: true })) this.pl = null;
    return !!this.pl;
  }
  get playing() { return !!this.pl; }
  /** Silence and forget it. */
  stop() {
    const { pl } = this;
    if (!pl) return;
    this.pl = null;
    clearInterval(pl.timer);
    pl.stop();
  }
}
