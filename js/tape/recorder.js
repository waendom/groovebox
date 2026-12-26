// What the app talks to: it keeps the tape running (tape.js, watch.js), knows the settings of this device, and holds the
// moments and performances that stay. main.js calls changed() after everything that may have changed the song, frame() once
// per drawing, noteOn/noteOff for keys and pads.
import { LENGTHS } from './tape.js';
import { Watch } from './watch.js';
import { cut, trimmed, MAX_BARS } from './moment.js';
import { saveTake, takeList, loadTake, dropTake, nameTake } from './store.js';

export const BEFORE = [1, 2, 4, 8, 16], AFTER_BARS = [0, 1, 2, 4, 8];
const WHOLE = 32; // bars a MOMENT goes back at most for the sake of a move
const KEY = 'groovebox.history.v1';
const DEFAULTS = { on: true, length: 64, motion: true, before: 4, after: 2 };

export class Recorder {
  /** env: { player, engine, project(), song() (its name), track(), dragging(), say(text), redraw(), keep (settings may be stored), later(fn) } */
  constructor(env) {
    this.env = env;
    this.tape = env.player.tape;
    this.watch = new Watch();
    this.settings = { ...DEFAULTS, ...(env.keep ? read() : {}) };
    this.takes = [];      // moments and performances, newest first: { no, kind, name, song, bars, saved, id (stored), moment (in memory) | null }
    this.waiting = [];    // moments whose last bars are still to be played
    this.perf = null;     // the performance being recorded: { from, hold }
    this.dirty = false;
    this.at = 0;          // the audio clock at the last change
    this.listed = null;
    this.due = new Set(); // long ones that are stored after STOP
    this.apply();
  }
  apply() {
    const s = this.settings;
    this.tape.on = s.on || !!this.perf;
    this.tape.length = LENGTHS.includes(s.length) ? s.length : 64;
    this.tape.motion = s.motion || !!this.perf;
    if (!this.tape.on) this.tape.clear();
    this.watch.forget();
  }
  set(name, value) {
    this.settings[name] = value;
    if (this.env.keep) { try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* stays for this visit */ } }
    this.apply();
  }
  get on() { return this.tape.on; }

  /* ---------- while it runs ---------- */
  changed() { this.dirty = true; this.at = this.env.engine.now; }
  /** Values that came back or were set by the song itself (undo, a recorded turn, a command): no hand did that. */
  forget() { this.tape.changed(); this.watch.forget(); }
  /** Something that is pressed and stands in no setting (BREAK). */
  press(key, to) { const { player, engine } = this.env; if (this.tape.on && player.playing) this.tape.event({ at: this.tape.place(player, engine.now), tr: null, inst: null, key, from: null, to, src: 'HAND' }); }
  /** A command moved an effect. */
  fxSet(c) { this.watch.acceptFx(this.env.project(), c); }
  /** A TPO command set the tempo. */
  tempoSet() { this.watch.accept('bpm', this.env.project().bpm); }
  /** Another song: nothing of the last one stays but what was saved. */
  newSong() { this.finish(true); if (this.perf) this.stopPerformance(); this.tape.clear(); this.watch.forget(); }

  frame(wall = performance.now()) {
    const { env, tape } = this, { player } = env;
    if (!tape.on) { this.dirty = false; return; }
    if (this.dirty && !player.playing) tape.changed();
    if (!player.playing) {
      if (tape.playing) { tape.playing = false; tape.release(wall); tape.settle(env.project(), wall); this.finish(); for (const t of this.due) this.store(t); this.due.clear(); }
      this.dirty = false;
      this.watch.forget();
      return;
    }
    tape.playing = true;
    if (this.dirty || this.watch.quiet) {
      this.dirty = false;
      const p = env.project(), sd = env.engine.stepDur(), hold = env.dragging();
      const place = (tr) => tape.place(player, this.at || env.engine.now, tr);
      this.watch.look(p, {
        wall,
        trackOf: (inst) => { const tr = env.track(), now = tape.now?.tracks ?? []; if (now[tr]?.insts.includes(inst)) return tr; const k = now.findIndex((t) => t?.insts.includes(inst)); return k >= 0 ? k : tr; },
        move: (who, from, to) => tape.move(who, from, to, place(who.tr), sd, { hold, wall }),
        event: (x) => tape.event({ ...x, at: place(x.tr) }),
      });
      // something else than a knob changed (a note, a preset, a page nobody watches): everything is read anew once
      tape.changed(this.watch.keys.size ? this.watch.keys : null);
    }
    if (tape.holding && !env.dragging()) tape.release(wall);
    tape.holding = env.dragging();
    const now = tape.now?.no ?? 0;
    if (now !== this.bar) {
      this.bar = now;
      if (this.waiting.some((w) => now > w.to)) this.finish();
      if (this.perf && now - this.perf.from >= MAX_BARS) { this.stopPerformance(now - 1); env.say(`PERFORMANCE FULL AT ${MAX_BARS} BARS: IT IS KEPT`); }
    }
    tape.settle(env.project(), wall);
  }

  /** tied: a singer's syllable goes on under this key (the one before was still held). */
  noteOn(tr, inst, n, v, long, tied = false) {
    const at = this.tape.on && this.env.player.playing ? this.tape.place(this.env.player, this.env.engine.heard, tr) : null;
    if (at === null) return null;
    const x = { at, tr, inst, n, v, len: long ? 16 : null, t: this.env.engine.heard }; if (tied) x.tied = true;
    this.tape.note(x);
    return x;
  }
  noteOff(x) { if (x) { x.len = Math.max(1, Math.min(1024, Math.round((this.env.engine.heard - x.t) / this.env.engine.stepDur() * 16))); delete x.t; } }

  /* ---------- moments ---------- */
  nextNo() { return 1 + Math.max(0, ...this.takes.map((t) => (t.kind === 'moment' ? t.no : 0)), ...this.waiting.map((w) => w.no)); }
  /** The last touch of a knob that belongs to somebody, or null. */
  lastMove(from = -Infinity) { return this.tape.moves.findLast((m) => m.src === 'HAND' && m.end >= from * 16) ?? null; }
  /**
   * MARK: the bars before this one, this one and the bars after it stay. One press, nothing stops, no page opens. Returns the text to show.
   */
  mark() {
    const { tape, settings: s, env } = this;
    if (!tape.on) return 'HISTORY IS OFF: PROJECT > RECORDING';
    const now = tape.now;
    if (!now) return 'NOTHING PLAYED YET TO MARK';
    const no = this.nextNo(), last = this.lastMove(now.no - s.before - 1);
    let from = Math.max(tape.bars[0].no, now.no - s.before);
    // a move that began earlier stays whole (one that goes on for minutes: its last bars)
    if (last && last.start < from * 16) from = Math.min(from, Math.max(tape.bars[0].no, now.no - WHOLE, Math.floor(last.start / 16)));
    const w = { no, from, to: env.player.playing ? now.no + s.after : now.no, song: env.song(), focus: last ? { tr: last.tr, key: last.key, inst: last.inst, id: last.id } : null, hold: { from } };
    tape.held.add(w.hold);
    this.waiting.push(w);
    if (!env.player.playing) this.finish();
    return `MOMENT ${String(no).padStart(2, '0')} SAVED`;
  }
  /** Moments whose bars are all there become takes. */
  finish(all = false) {
    const { tape, env } = this;
    for (const w of [...this.waiting]) {
      if (!all && env.player.playing && (tape.now?.no ?? 0) <= w.to) continue;
      this.waiting.splice(this.waiting.indexOf(w), 1);
      tape.settle(env.project());
      const m = cut(tape, w.from, Math.min(w.to, tape.now?.no ?? w.to), { kind: 'moment', no: w.no, song: w.song, focus: w.focus, name: '' });
      tape.held.delete(w.hold);
      if (m.bars.length) this.keep({ ...m, to: m.bars.at(-1).no });
    }
  }
  /** Put a moment into the list and store it when there is time. */
  keep(moment) {
    const t = { no: moment.no, kind: moment.kind, name: moment.name, song: moment.song, bars: moment.bars.length, saved: Date.now(), id: null, moment };
    this.takes.unshift(t);
    this.env.redraw();
    if (this.env.keep) this.store(t);
    return t;
  }
  store(t) {
    // a long one is written when the song stands still, so it never meets its clock
    if (t.bars > 64 && this.env.player.playing) { this.due.add(t); return; }
    this.env.later(() => {
      if (!this.takes.includes(t)) return;
      t.storing = saveTake(t, this.env.engine.samples).then((id) => { t.id = id; t.failed = false; this.rest(); this.env.redraw(); }, () => { t.failed = true; this.env.say('MOMENT STAYS ONLY UNTIL YOU CLOSE THE APP'); });
    });
  }
  /** Moments that are stored need not stay in memory: the four newest do. */
  rest() { this.takes.filter((t) => t.kind === 'moment' && t.id !== null && t.moment && !t.open).slice(4).forEach((t) => { t.moment = null; }); }
  /** The takes stored on this device join the list (once). */
  list() {
    if (this.listed || !this.env.keep) return this.takes;
    this.listed = takeList().then((rows) => {
      const have = new Set(this.takes.map((t) => t.id));
      this.takes.push(...rows.filter((r) => !have.has(r.id)));
      this.takes.sort((a, b) => b.saved - a.saved);
      this.env.redraw();
    }, () => {});
    return this.takes;
  }
  async open(t) { t.moment ??= await loadTake(t.id, this.env.engine.samples); return t.moment; }
  rename(t, name) { t.name = name; if (t.moment) t.moment.name = name; if (t.id !== null && this.env.keep) nameTake(t.id, name).catch(() => {}); }
  drop(t) { this.takes = this.takes.filter((x) => x !== t); const gone = () => { if (t.id !== null && this.env.keep) dropTake(t.id).catch(() => {}); }; if (t.storing) t.storing.then(gone); else gone(); }

  /* ---------- performance ---------- */
  startPerformance() {
    const { tape, env } = this;
    if (this.perf) return;
    const from = env.player.playing && tape.now ? tape.now.no : tape.no;
    this.perf = { from, hold: { from }, song: env.song() };
    tape.held.add(this.perf.hold);
    this.apply();
  }
  /** Ends the recording: the performance is the newest take, or null when nothing was played. */
  stopPerformance(to = Infinity) {
    const { tape, env, perf } = this;
    if (!perf) return null;
    tape.settle(env.project());
    const m = cut(tape, perf.from, Math.min(to, tape.now?.no ?? perf.from), { kind: 'performance', no: 1 + Math.max(0, ...this.takes.filter((t) => t.kind === 'performance').map((t) => t.no)), song: perf.song, name: '' });
    tape.held.delete(perf.hold);
    this.perf = null;
    this.apply_();
    if (!m.bars.length || !m.bars.some((b) => b.tracks.some(Boolean))) return null;
    const t = { no: m.no, kind: m.kind, name: '', song: m.song, bars: m.bars.length, saved: Date.now(), id: null, moment: { ...m, from: m.bars[0].no, to: m.bars.at(-1).no }, loose: true };
    this.takes.unshift(t);
    return t;
  }
  /** Without throwing the tape away. */
  apply_() { const s = this.settings; this.tape.on = s.on; this.tape.motion = s.motion; if (!s.on) this.tape.clear(); else this.tape.trim(); }
  /** SAVE of a performance: until then it lives in memory only. */
  savePerformance(t) { t.loose = false; if (this.env.keep) this.store(t); }
}
function read() { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { return {}; } }
export { trimmed };
