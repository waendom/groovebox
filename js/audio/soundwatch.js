// Looks after the sound of the device. A song can go on in the tracker while nothing comes out of the speaker: the
// browser's audio device may fail or be taken away, and Chrome (from about version 153) can let the clock of a page with
// AudioWorklets run at half speed after its output was stopped and started again; the sound is broken from then on, and
// only a new audio context helps. So: does the audio clock keep up with the wall clock while a song plays?
const WINDOW = 1000, SLOW = 0.7, TWICE = 2, AGAIN = 60000, MOST = 2;

export class SoundWatch {
  constructor() { this.seen = null; this.slow = 0; this.healed = []; }
  /**
   * now: ms on the wall, time: s on the audio clock, id: anything that changes with a new context or start. True when the
   * clock has lost more than 30 % in two seconds in a row. Looked at rarely (the page was asleep) it begins again.
   */
  look(now, time, id, playing) {
    const s = this.seen;
    if (!playing || !s || s.id !== id || now - s.last > 2 * WINDOW) { this.seen = playing ? { id, from: now, time, last: now } : null; this.slow = 0; return false; }
    s.last = now;
    if (now - s.from < WINDOW) return false;
    const rate = (time - s.time) * 1000 / (now - s.from);
    s.from = now; s.time = time;
    this.slow = rate < SLOW ? this.slow + 1 : 0;
    if (this.slow < TWICE) return false;
    this.seen = null; this.slow = 0;
    return true;
  }
  /** Starting again helps once or twice; more often in a minute it is something else, and a song must not stumble for ever. */
  mayHeal(now) {
    this.healed = this.healed.filter((t) => now - t < AGAIN);
    if (this.healed.length >= MOST) return false;
    this.healed.push(now);
    return true;
  }
}
