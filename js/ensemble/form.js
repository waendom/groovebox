// The form: where the band is in the song, and what is agreed there (how much, who leads, breaks, the
// one who fills, who sits out). By hand it stands per song row in p.band.form[row]; the conductor, a Turing
// machine that moves once per section of four bars, only decides what nobody set.
import { roll } from './random.js';
import { clockTuring, setKnob, knobOf } from '../state/turing.js';

export const SECTION = 4; // bars
export const BREAKS = [0, 2, 4, 8, 16]; // steps at the end of a row

export const defaultConductor = () => { const t = { on: 0, reg: 0xb35a, len: 8, dbl: 0, rnd: 0, knob: 100, change: 50 }; setKnob(t, 100); return t; };

/**
 * Counts bars of the form. In a song it is the block the song loops over, in a chain the chain; one that
 * is shorter than four bars counts as several rounds. { pos (bar), len, pass, sect, inSect, last }.
 */
export class FormCount {
  constructor() { this.reset(); }
  reset() { this.round = 0; this.prev = -1; }
  next(raw, len) {
    if (raw <= this.prev) this.round++;
    this.prev = raw;
    const times = Math.ceil(SECTION / len), total = len * times;
    const pos = raw + len * (this.round % times);
    return { pos, len: total, pass: Math.floor(this.round / times), sect: Math.floor(pos / SECTION), inSect: pos % SECTION, last: pos % SECTION === SECTION - 1 || pos === total - 1 };
  }
}

const lerp = (a, b, t) => a + (b - a) * t;
const LEVELS = [.35, .5, .62, .7, .8, .95, .6, .45];

/** The conductor's register in section n (0 = as it stands), from its own numbers only. */
export function register(cond, n, seed, salt) {
  const t = { reg: cond.reg, len: cond.len, dbl: cond.dbl, rnd: cond.rnd };
  let i = 0;
  const steps = Math.min(n, 256);
  for (let s = 0; s < steps; s++) clockTuring(t, () => roll(seed, salt, 'conductor', n - steps + s, i++));
  return t.reg;
}

/**
 * What the conductor wants in a section: { int, lead, brk (steps at its end), fill, out, sub }, from the
 * players there are. change 0..100: how far it may go.
 */
export function conduct(cond, n, players, seed, salt = 0) {
  if (!cond?.on) return null;
  const r = register(cond, n, seed, salt), x = cond.change / 100;
  const of = (...roles) => players.filter((m) => roles.includes(m.role)).map((m) => m.inst);
  const soloists = of('LEAD', 'WINDS'), more = [...soloists, ...of('KEYS', 'GUITAR')];
  const pick = (list, bits) => (list.length ? list[bits % list.length] : null);
  const level = LEVELS[r & 7];
  return {
    int: lerp(.6, level, x),
    lead: x > .2 ? pick(x > .6 ? more : soloists, r >> 3 & 7) : null,
    brk: x > .3 && (r >> 5 & 3) === 3 ? (x > .6 && r >> 7 & 1 ? 8 : 4) : 0,
    fill: pick([...of('DRUMS'), ...of('DRUMS'), ...of('BASS'), ...soloists], r >> 6 & 7),
    out: x > .45 && level < .55 ? pick(of('KEYS', 'GUITAR', 'PAD', 'PERC', 'ARP', 'STRINGS', 'TEXTURE'), r >> 9 & 7) : null,
    sub: x > .7 && (r >> 4 & 3) === 2,
    reg: r,
  };
}

/** The agreement for one bar. hand: p.band.form[row]; rowLast: the row ends with this bar. */
export function agree({ form, hand, cond, rowLast, before, drummer, fillers, seed, energy = .55 }) {
  const c = { int: hand?.int != null ? hand.int / 100 : cond?.int ?? .6, lead: hand?.lead ?? cond?.lead ?? null, brk: 16, fill: null, entry: false, stop: false, out: hand?.out ?? (cond?.out != null ? [cond.out] : []), sub: cond?.sub ?? false };
  const brk = hand?.brk != null ? (rowLast ? hand.brk : 0) : form.last ? cond?.brk ?? 0 : 0;
  if (brk) { c.brk = 16 - brk; c.stop = true; }
  // one leader for the fill: named by hand, by the conductor, else the drummer; the others leave the room
  const by = hand?.fill != null ? hand.fill : cond?.fill ?? drummer;
  const due = hand?.fill != null ? rowLast : form.last;
  if (by != null && by !== -1 && due && (fillers.has(by) || by === drummer)) {
    const size = c.stop ? Math.min(8, brk) : roll(seed, 'fillsize', form.sect) < .3 + energy * .3 ? 4 : 2;
    c.fill = { by, from: 16 - size };
  }
  c.entry = !!before?.stop;
  return c;
}
export { knobOf };
