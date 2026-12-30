// Looks after the sound of the device. A song can go on in the tracker while nothing comes out of the speaker: the
// browser's audio device may fail or be taken away, and Chrome (from about version 153) can let the clock of a page with
// AudioWorklets run at half speed after its output was stopped and started again; the sound is broken from then on, and
// only a new audio context helps. So: does the audio clock keep up with the wall clock while a song plays?
//
// A device that cannot keep up looks the same at first: its clock falls behind as well. But there the browser counts dropouts
// all the time, and a new context would only add to the work, with silence and the row from its beginning on top (30.12.2026: a
// singer with chords on a phone, started again twice in twelve seconds). So `look` says which of the two it is.
const WINDOW = 1000, SLOW = 0.7, TWICE = 2, AGAIN = 60000, MOST = 2, BUSY = 3; // BUSY: dropouts a second that mean too much work
const SETTLE = 2500, SPAN = 4000, MANY = 24; // `strained`: so many dropouts in so many ms, once the voices are built

export class SoundWatch {
  constructor() { this.seen = null; this.slow = 0; this.healed = []; this.held = null; }
  /**
   * now: ms on the wall, time: s on the audio clock, id: anything that changes with a new context or start, drops: the
   * browser's count of dropouts, or null. Says 'gone' when the clock has lost more than 30 % in two seconds in a row,
   * 'busy' when the dropouts say that it is only late, else null. Looked at rarely (the page was asleep) it begins again.
   */
  look(now, time, id, playing, drops = null) {
    const s = this.seen;
    if (!playing || !s || s.id !== id || now - s.last > 2 * WINDOW) { this.seen = playing ? { id, from: now, time, last: now, drops } : null; this.slow = 0; return null; }
    s.last = now;
    if (now - s.from < WINDOW) return null;
    const span = (now - s.from) / 1000, rate = (time - s.time) / span, late = drops !== null && s.drops !== null && (drops - s.drops) / span >= BUSY;
    s.from = now; s.time = time; s.drops = drops;
    this.slow = rate < SLOW ? this.slow + 1 : 0; this.late = this.slow ? (this.late && this.slow > 1) || late : false;
    if (this.slow < TWICE) return null;
    this.slow = 0;
    if (this.late) return 'busy';
    this.seen = null;
    return 'gone';
  }
  /** So many dropouts that the song is not worth hearing: something has to give way. True every three seconds at most. */
  strained(now, drops, id, playing) {
    const s = this.held;
    if (!playing || drops === null || !s || s.id !== id) { this.held = playing && drops !== null ? { id, from: now + SETTLE, drops } : null; return false; }
    if (now < s.from) { s.drops = drops; return false; }
    if (drops - s.drops >= MANY) { this.held = { id, from: now + SETTLE, drops }; return true; }
    if (now - s.from > SPAN) { s.from = now; s.drops = drops; }
    return false;
  }
  /** Starting again helps once or twice; more often in a minute it is something else, and a song must not stumble for ever. */
  mayHeal(now) {
    this.healed = this.healed.filter((t) => now - t < AGAIN);
    if (this.healed.length >= MOST) return false;
    this.healed.push(now);
    return true;
  }
}
