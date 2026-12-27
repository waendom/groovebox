// From notes to what the voice has to do when: a consonant begins before the beat so that the vowel is on it, a note
// that follows directly is joined to the one before, a note on its own begins and ends in silence. Knows nothing about
// audio: it hands out commands with times (`send`) and takes back those that have not happened yet (`cancel`).
import { AGAIN, END, JOIN, START, TIED } from './controls.js';

const GAP = 0.09, CLOSE = 0.03;   // rests shorter than this are sung through; a last consonant starts this much early
export const leadOf = (p) => { let s = 0; const b = p.beat >= 0 ? p.beat : p.n - 1; for (let f = 0; f < b; f++) s += p.D[f]; return s; };
export const tailOf = (p) => { let s = 0; for (let f = 0; f < p.n; f++) s += p.D[f]; return s; };
/** How long the vowel a piece begins with still moves, and how long the one it ends with needs to arrive. */
const goesOf = (p) => { let s = 0; for (let f = 0; f < p.n && p.who?.[f] === 0; f++) s += p.D[f]; return s; };
const comesOf = (p) => { let s = 0; for (let f = Math.max(0, p.beat); f < p.n; f++) s += p.D[f]; return s; };

export class Performer {
  /** send({ t, kind, syl, beat, vel, room }), cancel(from: commands at or after this time are taken back) */
  constructor(send, cancel) { this.send = send; this.cancel = cancel; this.lines = []; this.reset(); }
  reset() { this.syl = -1; this.beat = -1; this.off = null; this.offAt = null; this.comes = 0.07; this.joined = false; this.plan = []; }
  words(lines) { this.lines = lines; for (const l of lines) for (const k of ['start', 'join', 'again']) if (l[k] && l[k].lead === undefined) { l[k].lead = leadOf(l[k]); l[k].comes = comesOf(l[k]); } for (const l of lines) if (l.end && l.end.goes === undefined) l.end.goes = goesOf(l.end); this.syl = -1; }
  /** Everything planned from t on was taken back by the caller: what sounds then is the last syllable that had begun. */
  stop(t) { const p = this.plan; while (p.length && p.at(-1).at >= t) p.pop(); const x = p.at(-1); if (x) { this.syl = x.syl; this.beat = x.beat; this.off = x.off !== null && x.offAt < t ? x.off : null; this.offAt = this.off === null ? null : x.offAt; } else this.syl = -1; }
  /** How long before its beat this syllable begins when it comes out of silence. */
  lead(syl) { return this.lines[syl]?.start.lead ?? 0; }

  /** A note on syllable `syl` whose vowel should be heard at t. tied: the vowel before goes on. Returns when it begins. */
  on(t, syl, vel, now, tied = false) {
    const L = this.lines, to = L[syl]; if (!to) return t;
    const before = L[this.syl], sounding = before && (this.off === null || t - this.off < GAP) && t > this.beat - 1e-6;
    if (sounding && this.off !== null) { if (this.offAt > now) this.cancel(this.offAt); }
    const live = this.joined = !!(sounding && (this.off === null || this.offAt > now));
    if (tied && live) { this.off = null; this.send({ t: Math.max(now, t), kind: TIED, syl: this.syl, beat: t, vel, room: 1 }); return t; }
    let kind = START, from = syl, p = to.start;
    if (live) { if (before.next === syl && before.join && this.syl !== syl) { kind = JOIN; from = this.syl; p = before.join; } else if (this.syl === syl && to.again) { kind = AGAIN; p = to.again; }  else if (before.next === syl && before.join) { kind = JOIN; from = this.syl; p = before.join; } }
    if (!p) { this.off = null; this.beat = t; this.send({ t: Math.max(now, t), kind: TIED, syl, beat: t, vel, room: 1 }); return t; }
    const lead = p.lead ?? (p.lead = leadOf(p)), first = live ? this.beat + Math.min(0.07, this.comes, 0.4 * Math.max(0, t - this.beat)) : now, at = Math.max(now, first, t - lead);
    this.send({ t: at, kind, syl: from, beat: Math.max(t, at + Math.min(0.35 * lead, 0.06)), vel, room: 1 });
    this.syl = syl; this.beat = t; this.comes = p.comes ?? 0.07; this.off = null; this.offAt = null; this.plan.push({ at, syl, beat: t, off: null, offAt: null }); if (this.plan.length > 160) this.plan.shift(); return at;
  }
  /** A breath (piece number `syl`) that ends at `until`, if nothing sounds there and there is room for it. */
  breathe(syl, until, now, vel = 0.5) {
    const p = this.lines[syl]?.start; if (!p) return; const long = p.lead ?? (p.lead = leadOf(p)), t = until - long;
    if (this.off === null ? this.beat >= 0 && this.syl >= 0 : t < this.off + 0.12) return; if (t < now) return;
    this.send({ t, kind: START, syl, beat: until, vel, room: 1 });
  }
  release(t, now, room = 1) {
    if (!this.lines[this.syl] || this.off !== null) return;
    this.off = t; this.offAt = Math.max(now, this.beat + Math.min(0.03, 0.3 * (t - this.beat)), t - CLOSE - (this.lines[this.syl].end.goes ?? 0)); const x = this.plan.at(-1); if (x) { x.off = t; x.offAt = this.offAt; } this.send({ t: this.offAt, kind: END, syl: this.syl, beat: t, vel: 0, room });
  }
}

/** Plays commands on a core without an audio context: for tests and for rendering a sentence to samples. */
export function renderLine(voice, lines, notes, { sr = 48000, end, melody = [] } = {}) {
  let list = []; const pf = new Performer((c) => list.push(c), (from) => { list = list.filter((c) => c.t < from); });
  pf.words(lines); voice.words(lines); const steps = [];
  for (const x of notes) { pf.on(x.t, x.syl, x.vel ?? 0.8, Math.max(0, x.t - 0.6), x.tied); steps.push(x); if (x.off != null) pf.release(x.off, Math.max(0, x.off - 0.6)); }
  list.sort((a, b) => a.t - b.t);
  const n = Math.ceil(end * sr / 64) * 64, out = new Float32Array(n); let i = 0, m = 0, s = 0;
  for (let o = 0; o < n; o += 64) {
    const now = o / sr; while (i < list.length && list[i].t <= now) { const c = list[i++]; voice.command(c.kind, c.syl, now, c.beat, c.vel, c.room); }
    while (s < steps.length - 1 && steps[s + 1].t - 0.02 <= now) s++;
    let tune = 0; if (melody.length) { while (m < melody.length - 4 && melody[m + 2] <= now) m += 2; const u = Math.min(1, Math.max(0, (now - melody[m]) / Math.max(1e-6, melody[m + 2] - melody[m]))), e = u * u * (3 - 2 * u); tune = melody[m + 1] + (melody[m + 3] - melody[m + 1]) * e; }
    voice.process(out.subarray(o, o + 64), 64, now, steps[s].note, tune * 100, steps[s].gain ?? 1);
  }
  return out;
}
