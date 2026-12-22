// Hearing one step while the song is stopped (NOTE page). A player of its own, without a clock worker,
// plays the phrase from that step up to the next note on the track itself, so the notes, the locks, the
// instrument's table and the track's effects sound as they do in the song.
import { Player } from './player.js';
import { ringSteps } from '../state/steps.js';

const AHEAD = 0.05;  // seconds planned ahead: short, so a changed step can be heard again at once
const TICK = 15;     // ms between looks at the clock
const TAIL = 1.2;    // a lock on an effect stays this long after the last note let go
// Left out: what decides by chance, moves elsewhere, or would change the project's effects for good.
const SKIP = new Set(['CHA', 'NTH', 'HOP', 'TPO', 'FXO', 'FXA', 'FXB']);

export class Audition {
  constructor(engine) {
    this.e = engine;
    this.run = null;
    this.free = 0; // effect values are on the audio clock up to here
  }

  /**
   * at: { track, phraseId, step, inst (the instrument in effect there), plain (without locks), click (one
   * on the grid; the step keeps its offset) }.
   */
  play(project, { track, phraseId, step, inst, plain = false, click = false }) {
    const e = this.e;
    e.unlock();
    this.clear();
    e.wakeFx?.();
    const rows = project.phrases[phraseId].map((st, i) => {
      const row = { ...st, fx: st.fx.map((f) => (f && SKIP.has(f.c) ? null : f)) };
      if (plain) delete row.locks;
      if (i === step && !click) delete row.micro;
      return row;
    });
    const p = { ...project, phrases: { [phraseId]: rows }, motion: {}, turing: [] };
    const pl = new Player(p, e, { clock: false });
    pl.mode = { mode: 'phrase', track, phraseId };
    pl.lastInst[track] = inst;
    // HOLD and SLIDE set on the steps before reach this one, as they do in the loop
    const locks = pl.locks[track];
    for (let d = 15; d > 0; d--) locks.begin(rows, (step + 16 - d) % 16, 0);
    const sd = e.stepDur();
    const lead = rows.some((r) => r.micro < 0) ? sd / 2 : 0;
    const t0 = Math.max(e.now + 0.02, this.free) + lead;
    pl.firstTime = t0 - lead;
    if (click) e.click(t0, true);
    this.used = true;
    this.run = { pl, track, step, sd, lead, t0, k: 0, steps: ringSteps(rows, step), restAt: Infinity, planned: t0 };
    this.tick();
    if (this.run) this.run.timer = setInterval(() => this.tick(), TICK);
  }

  tick() {
    const r = this.run, { pl, track, sd } = r, now = this.e.now;
    while (r.k <= r.steps && r.t0 + r.k * sd - r.lead < now + AHEAD) {
      const t = r.t0 + r.k * sd;
      if (r.k < r.steps) {
        pl.pos = { row: 0, crow: 0, step: (r.step + r.k) % 16 };
        pl.playStep(t, sd, pl.pos.step % 2 === 1);
        r.planned = t + sd;
      } else {
        // the next note would come here: the mono voice lets go, gates end by themselves (at most a round)
        const end = r.t0 + 16 * sd;
        for (const v of [pl.curVoice[track], ...(pl.chordV[track] ?? [])]) v?.noteOff(t);
        let quiet = t;
        for (const x of pl.poly[track]) { x.end = Math.min(x.end, Math.max(end, t)); quiet = Math.max(quiet, x.end); }
        pl.finishNotes(track, t, 1e6);
        r.restAt = quiet + TAIL;
      }
      r.k++;
    }
    if (now >= r.restAt) this.stop();
  }

  /** End it, and its voices too (they fade in 5 ms): the track is free for another player. */
  clear() {
    this.stop();
    if (this.used) this.e.stopSequenced?.();
    this.used = false;
  }

  /** End it: no more steps, the effects go back to their own values. (Its voices ring out.) */
  stop() {
    const r = this.run;
    if (!r) return;
    clearInterval(r.timer);
    this.run = null;
    // after everything that is planned already, or a lock would come back on
    const at = Math.max(this.e.now, r.planned);
    r.pl.locks[r.track].release(at);
    this.free = at + 0.003;
  }
}
