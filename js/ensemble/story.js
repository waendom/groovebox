// The story: the picture of the whole piece that every musician has in mind (LISTENING: DEEP). It says which section
// this is and whether it was there before, how long the tension has been rising and where it lets go, who stands in
// front and who waits, and at which places the band breaks a repetition on purpose. All of it follows from the song,
// the place in it and the band's number, so everybody comes to the same answer without asking, live and in a file,
// and a page can show it without deciding anything.
//   A section is four bars (form.js). Sections make a round: the song's own form, or 16 bars where it is shorter.
//   Four rounds make the long arc. REPEAT knows one round only, the form itself.
import { SECTION } from './form.js';
import { ENGINE } from './profiles.js';
import { roll } from './random.js';
import { clamp01 } from './choose.js';
import { chordRow, progression } from './harmony.js';
import { chainAt, rowBars } from '../state/phrases.js';
import { NOTE_OFF } from '../state/notes.js';

const isNote = (st) => st.n !== null && st.n !== NOTE_OFF;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* ---------- reading the song ---------- */
/** What a phrase holds, per instrument: { notes (onsets), mean, many (notes at once), kit }. */
function contents(p, id, home) {
  const out = new Map();
  let inst = null;
  for (const st of p.phrases[id] ?? []) {
    inst = st.i ?? inst;
    if (!isNote(st)) continue;
    const i = inst ?? home;
    if (i === null || i === undefined) continue;
    let x = out.get(i);
    if (!x) out.set(i, x = { notes: 0, sum: 0, many: 0, kit: p.instruments[i]?.type === 'kit' });
    x.notes++; x.many += 1 + (st.notes?.length ?? 0); x.sum += Math.max(st.n, ...(st.notes ?? []).map((y) => y.n));
  }
  return out;
}

/**
 * The song rows from..to as sections of four bars: which are alike (letters), how much of the user's own is written in
 * each (full, 0..1) and who has the user's melody there (tunes: instrument or null). own: the song itself has more than
 * one kind of section. ears(tr): whether a track can be heard.
 */
export function readSong(p, from, to, ears = () => true) {
  const seen = new Map(), bars = [], home = p.band?.home ?? [];
  const look = (id, tr) => { const k = `${id}:${home[tr] ?? ''}`; let x = seen.get(k); if (!x) seen.set(k, x = contents(p, id, home[tr])); return x; };
  for (let r = from; r <= to; r++) {
    // (the progression as a whole: its second half is no other section)
    const row = chordRow(p, r), way = row === null ? null : progression(p, row), chords = way ? way.list.map((x) => `${x.at}.${x.r}.${x.n}`).join(' ') : '';
    for (let b = 0, n = rowBars(p, r); b < n; b++) {
      const cells = (p.song[r] ?? []).map((cid, tr) => {
        const chain = cid === null || cid === undefined || !ears(tr) ? null : p.chains[cid], at = chain && chainAt(p, chain, b), row = at && chain[at.row];
        if (!row || row.p === null) return null;
        const has = look(row.p, tr), kits = [...has.values()].every((x) => x.kit);
        return { key: `${row.p}.${at.page}.${row.t}`, w: !has.size ? .05 : kits ? .5 : 1, has, t: row.t };
      });
      bars.push({ cells, chords });
    }
  }
  const total = Math.max(1, bars.length), sects = Math.max(1, Math.ceil(total * Math.ceil(SECTION / total) / SECTION));
  const bar = (i, j) => bars[(i * SECTION + j) % total];
  /** How much of two sections is the same, by what is written there. */
  const like = (a, b) => {
    let same = 0, all = 0;
    for (let j = 0; j < SECTION; j++) {
      const x = bar(a, j), y = bar(b, j);
      if (!x || !y) continue;
      for (let tr = 0; tr < Math.max(x.cells.length, y.cells.length); tr++) {
        const u = x.cells[tr], v = y.cells[tr];
        if (!u && !v) continue;
        const w = Math.max(u?.w ?? 0, v?.w ?? 0);
        all += w; if (u && v && u.key === v.key) same += w;
      }
      if (x.chords !== y.chords) all += 1.2; else if (x.chords) { all += .4; same += .4; } // (other chords are news, the same ones are not)
    }
    return all ? same / all : 1;
  };
  const letters = [], first = [], full = [], tunes = [];
  for (let i = 0; i < sects; i++) {
    let hit = first.findIndex((f) => like(f, i) >= .62);
    if (hit < 0) { hit = first.length; first.push(i); }
    letters.push(LETTERS[hit % LETTERS.length]);
    const sum = new Map();
    let much = 0;
    for (let j = 0; j < SECTION; j++) for (const cell of bar(i, j)?.cells ?? []) {
      if (cell && cell.w > .2) much += cell.w;
      for (const [inst, x] of cell?.has ?? []) {
        if (x.kit) continue;
        const s = sum.get(inst) ?? { notes: 0, high: 0, many: 0 };
        s.notes += x.notes; s.high += x.sum + x.notes * cell.t; s.many += x.many; sum.set(inst, s);
      }
    }
    full.push(much);
    // a melody: single notes in the upper half, more than just a hit now and then
    const tune = [...sum].filter(([inst, s]) => s.notes >= 4 && s.high / s.notes >= 55 && s.many / s.notes < 1.7 && !['BASS', 'ARP', 'PAD', 'DRUMS', 'PERC'].includes(p.band?.players[inst]?.role))
      .sort((a, b) => Math.min(24, b[1].notes) + b[1].high / b[1].notes * .4 - Math.min(24, a[1].notes) - a[1].high / a[1].notes * .4 || a[0] - b[0])[0];
    tunes.push(tune ? tune[0] : null);
  }
  const top = Math.max(...full);
  return { letters, full: full.map((x) => (top ? x / top : .5)), tunes, own: first.length > 1 };
}

/* ---------- where we are ---------- */
/** Sections of a round. */
export const roundOf = (sects, repeat) => (repeat || sects >= 3 ? sects : 4);
/** The section with number n in the long run. */
export function sectionAt(n, { sects, map, repeat }) {
  const L = roundOf(sects, repeat), at = n % L, round = Math.floor(n / L);
  const letterAt = (i) => (map?.own ? map.letters[i % map.letters.length] : L === 3 ? 'AAB'[i] : L > 4 && i % 8 === 6 ? 'C' : 'AABA'[i % 4]);
  const letter = letterAt(at);
  let nth = 0;
  for (let i = 0; i < at; i++) if (letterAt(i) === letter) nth++;
  // how much of an end the end of this section is: 1 four bars, 2 eight or another section follows, 3 the round is over
  const bound = at === L - 1 ? (L >= 4 ? 3 : L > 1 ? 2 : 1) : letterAt(at + 1) !== letter || at % 2 ? 2 : 1;
  return { n, L, at, round, letter, nth, bound, tune: map?.tunes[at % map.tunes.length] ?? null, full: map?.own ? map.full[at % map.full.length] : null };
}

/** The long arc: how far each of four rounds goes. The third one is the summit, the fourth comes down again. */
const ROUNDS = [-.06, .03, .12, -.1];
/**
 * How tense bar inSect of a section is, 0..1: it rises over the round, a little inside every section, more towards the
 * end of a bigger part, and lets go where the next round begins. J: the sliders; TENSION makes the way longer.
 */
export function tensionAt(s, inSect, J = null) {
  const x = s.L > 1 ? (s.at * SECTION + inSect) / (s.L * SECTION - 1) : 0;
  let up = s.L > 1 ? .12 + .88 * x ** 1.25 : .4;
  // another section is another room: a step back, unless the song's own parts say how full it is
  if (s.full !== null) up = .45 * up + .55 * s.full; else if (s.letter !== 'A') up *= .7;
  const ramp = ((inSect + 1) / SECTION) ** 2 * [0, .06, .16, .26][s.bound], long = s.L > 1 ? ROUNDS[s.round % 4] : 0;
  return clamp01(.05 + .72 * up + ramp + long + (J?.t ?? 0) * .1);
}

/**
 * The picture for one bar. form: FormCount's place, mode, map: readSong; hand: what the user agreed for this song row.
 * { n, L, at, round, letter, nth, bound, inSect, close (bound in the last bar, else 0), t, level (added to everybody's
 * energy), build (the last two bars before a big end), land (a big end has just passed), left (bars to the next big end) }
 */
export function storyAt({ form, mode, map, J = null, hand = null }) {
  const repeat = mode === 'REPEAT', sects = Math.ceil(form.len / SECTION), ctx = { sects, map, repeat };
  const s = sectionAt(repeat ? form.sect : form.pass * sects + form.sect, ctx), { inSect } = form;
  const t = tensionAt(s, inSect, J), size = 1 + (J ? (J.t > 0 ? .5 : .7) * J.t : 0);
  const before = s.n ? sectionAt(s.n - 1, ctx) : repeat ? sectionAt(s.L - 1, ctx) : null;
  let left = SECTION - inSect;
  for (let n = s.n, b = s; b.bound < 2 && b.at < s.L - 1; b = sectionAt(++n, ctx)) left += SECTION;
  // an intensity set by hand says how much; only the way to the end of the section is left to the band
  const level = hand?.int != null ? ((inSect + 1) / SECTION) ** 2 * .04 * s.bound : (t - .42) * .5;
  return { ...s, ctx, inSect, close: form.last ? s.bound : 0, t, level: level * size, build: s.bound >= 2 && inSect >= 2, land: inSect === 0 && before && before.bound >= 2 ? before.bound : 0, left, repeat };
}

/* ---------- who stands where ---------- */
const COLOURS = ['PAD', 'STRINGS', 'ARP', 'PERC', 'GUITAR', 'WINDS', 'KEYS']; // (a TEXTURE waits for the others anyway)
const CHORDS = ['KEYS', 'GUITAR', 'PAD', 'STRINGS'];
/**
 * Who leads in a section: the user's own melody first, else the soloist where the theme is and somebody else where
 * it is not. players: [{ inst, role }] who can (heard, free enough). Returns an instrument or null.
 */
export function frontOf(s, players, seed) {
  if (s.tune !== null) return s.tune;
  const of = (...roles) => roles.flatMap((r) => players.filter((x) => x.role === r).map((x) => x.inst));
  const main = of('LEAD', 'WINDS')[0] ?? null, rest = of('WINDS', 'LEAD', 'KEYS', 'GUITAR', 'BASS').filter((i) => i !== main);
  if (main === null) return rest.length && s.L > 1 ? rest[(s.at + s.round) % rest.length] : null;
  const away = s.letter !== 'A' || (s.round % 4 === 3 && s.nth === 0);
  if (!away || !rest.length) return main;
  return rest[(s.round + (s.letter === 'A' ? 1 : LETTERS.indexOf(s.letter) - 1) + Math.floor(roll(seed, 'second') * 2)) % rest.length];
}
/** Who could wait in a section, and how many do. */
function waiting(s, players, front, J) {
  if (s.L < 3 || players.length < 5) return [[], 0];
  const drummer = players.some((x) => x.role === 'DRUMS'), chords = (x) => CHORDS.includes(x.role);
  const can = players.filter((x) => x.inst !== front && COLOURS.includes(x.role) && (x.role !== 'PERC' || drummer) && (!chords(x) || players.some((y) => y !== x && chords(y) && y.inst !== front)));
  let want = s.at === s.L - 1 ? 0 : s.at === 0 ? (players.length > 6 && can.length > 3 ? 2 : 1) : s.letter !== 'A' && can.length > 1 ? 1 : 0;
  if (J) want += J.d > .3 ? -1 : J.s > .5 ? 1 : 0;
  return [can, want];
}
/**
 * Who waits in section n: colours come in one after the other, and make room again where another section begins. In
 * turns: whoever has waited longest ago is next. ctx: { sects, map, repeat }.
 */
export function restsOf(n, ctx, players, seed, J = null) {
  const last = new Map(), size = roundOf(ctx.sects, ctx.repeat) * 4;
  let out = [];
  for (let i = Math.floor(n / size) * size; i <= n; i++) {
    const s = sectionAt(i, ctx), front = frontOf(s, players, seed), [can, want] = waiting(s, players, front, J), chords = (x) => CHORDS.includes(x.role);
    out = [];
    const list = can.map((x) => [last.get(x.inst) ?? -1, roll(seed, 'waits', x.uid ?? x.inst), x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
    // somebody always goes on playing chords
    for (const x of list) if (out.length < want && (!chords(x) || players.some((y) => y !== x && chords(y) && !out.includes(y.inst)))) out.push(x.inst);
    for (const x of out) last.set(x, i);
  }
  return out;
}

/**
 * The round section n belongs to, as it is planned, for looking at it: [{ letter, nth, bound, front, t: [per bar] }].
 */
export function roundPlan(n, ctx, players, seed, J = null) {
  const L = roundOf(ctx.sects, ctx.repeat), from = Math.floor(n / L) * L;
  return Array.from({ length: L }, (_, i) => { const x = sectionAt(from + i, ctx); return { ...x, front: frontOf(x, players, seed), t: Array.from({ length: SECTION }, (_, k) => tensionAt(x, k, J)) }; });
}

/* ---------- where a repetition is broken ---------- */
/** What a player can do instead of playing the figure once more, with how much it wants to (st: the bar's picture). */
const WAYS = {
  bass: (P, st, idea) => [['NEW END', 1 + (P.line ?? 0)], ['LEAVE', (st.t < .5 ? .9 : .4) * (P.appr >= 1 && P.line > .8 ? .1 : 1)], ['HIGH', st.t > .5 ? .5 + .6 * (P.line ?? 0) : .15], ['QUOTE', idea ? .3 + .9 * (P.riff ?? .3) : 0]],
  keys: (P, st, idea) => [['HOLD', st.build ? .4 : .8], ['LEAVE', st.t < .5 ? .8 : .3], ['NEW END', .7], ['QUOTE', idea ? 1 : 0]],
  drums: (P, st) => [['KICK MOVES', 1], ['OPEN', P.o || P.h ? .8 : 0]],
};
/**
 * The breaks of one bar: { inst → { kind, from } }. Never while the figure is new; at the end of four bars one player,
 * at bigger ends more; what does not break goes on, so that the change is heard against something.
 * players: [{ inst, uid, role, P, vary (0..1) }]; busy: who already does something there (the fill, the solo).
 */
export function breaksOf(st, players, { seed, salt = 0, J = null, busy = [], idea = false }) {
  const out = new Map();
  const small = st.inSect === 1 && (st.n > 0 || st.L === 1);
  if (st.inSect !== SECTION - 1 && !small) return out;
  const u = J?.u ?? 0, most = small ? 1 : Math.max(1, st.bound);
  const list = players.filter((x) => WAYS[ENGINE[x.role]] && !busy.includes(x.inst)).map((x) => [roll(seed, 'breaks', x.uid, st.n, st.inSect, salt), x]).sort((a, b) => a[0] - b[0]);
  for (const [r, x] of list) {
    if (out.size >= most) break;
    const wish = small ? .22 * x.vary + .1 * u : .3 + .5 * x.vary + .12 * st.bound + .25 * u;
    if (r >= wish) continue;
    const ways = WAYS[ENGINE[x.role]](x.P, st, idea).filter((w) => w[1] > 0);
    let at = roll(seed, 'way', x.uid, st.n, st.inSect, salt) * ways.reduce((a, w) => a + w[1], 0), kind = ways[0][0];
    for (const [k, w] of ways) { kind = k; if ((at -= w) < 0) break; }
    const late = small || st.bound === 1 ? 12 : 8;
    out.set(x.inst, { kind, from: kind === 'QUOTE' ? 8 : kind === 'LEAVE' && st.bound > 1 && roll(seed, 'long', x.uid, st.n) < .5 ? 8 : kind === 'LEAVE' ? 12 : late });
  }
  return out;
}
/** Everybody together on the next chord a little early: the step (14, or 15 where eighths swing), or null. */
export function pushOf(st, { seed, salt = 0, swing, moves, J = null }) {
  if (!moves || st.inSect === 0 || st.close === 3) return null;
  return roll(seed, 'push', st.n, st.inSect, salt) < (st.close ? .22 : .1) + .3 * Math.max(0, J?.x ?? 0) ? (swing ? 15 : 14) : null;
}
/**
 * How the end of a section is played by whoever leads over: { from (step), stop (steps of silence for the others) }
 * or null: the band just goes on. A bigger end is a bigger gesture, and not every four bars have one.
 */
export function leadOver(st, { seed, salt = 0, energy, J = null }) {
  if (!st.close) return null;
  const r = roll(seed, 'over', st.n, salt), u = J?.u ?? 0;
  if (st.close === 1) return r < .35 + .3 * energy ? { from: r < .14 + .1 * energy ? 12 : 14, stop: 0 } : null;
  if (st.close === 2) return { from: st.t > .6 && r < .4 ? 8 : r < .85 ? 12 : 14, stop: 0 };
  const from = st.t > .85 && r < .3 ? 4 : r < .8 ? 8 : 12;
  return { from, stop: st.round > 0 || st.L > 4 ? (roll(seed, 'stop', st.n, salt) < .3 + .3 * u ? 4 : 0) : 0 };
}
