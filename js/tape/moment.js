// A moment is a piece of the tape: bars with all that was played and moved in them (tape.js). Here it becomes music that can
// be edited: a phrase, a chain, a song. Nothing is changed while it is worked out; what comes back is a plan (planPhrase,
// planChain, planHere: applyPlan writes it) or a song of its own (songOf, also for LISTEN and WAV).
//   moment { kind ('live', 'moment', 'performance'), no, name, song, focus, from, to (bars), bars, moves, events, notes }
// How a bar of a track is written:
//   notes   HEARD: every note as it was played, chance, musicians and machines decided once and for all
//           LIVE:  the phrase as it is written; musicians, machines and chance go on deciding
//   moves   what hands did to knobs, as curves; a macro is one curve, not one for each of its knobs
import { emptyPhrase, emptyChain } from '../state/demo.js';
import { NOTE_OFF, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { bandOf } from '../state/band.js';
import { migrateProject } from '../state/migrate.js';
import { setTracks } from '../state/tracks.js';
import { targets, instOn, ofTrack, scoped, writeNote } from '../state/steps.js';
import { trackOf, chOf } from '../state/fxdefs.js';
import { PAGE, pagesOf } from '../state/phrases.js';
import { curveValues } from '../sequencer/locks.js';
import { phraseOf, DONE } from '../ensemble/take.js';
import { slim, cornerAt } from './tape.js';
import { Line, lineOf, linesOf, shaped, pointsOf, putPoints } from './line.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
export const MAX_BARS = 1024; // 64 song rows of 16 bars

/** A touch as far as a piece from a to b needs it: of one that goes on for minutes only that part (with the corner before and after it). */
function part(m, a, b) {
  const { pts } = m, i = Math.max(0, cornerAt(pts, a) - 2), j = Math.min(pts.length, cornerAt(pts, b) + 2);
  if (m.thin && j - i > pts.length / 2) return m;
  const x = { ...m, pts: pts.slice(i, j), done: Math.max(0, Math.min(j, m.done ?? 0) - i) };
  if (i) x.from = pts[i + 1];
  return slim(x);
}
/** Bars from..to of the tape with everything that belongs to them. */
export function cut(tape, from, to, more = {}) {
  const a = from * 16, b = (to + 1) * 16, within = (x) => x.at >= a - .5 && x.at < b - .5;
  return { kind: 'live', no: 0, name: '', song: '', focus: null, from, to, bars: tape.bars.filter((x) => x.no >= from && x.no <= to).map((x) => (x === tape.cur ? { ...x, len: x.last + 1, tracks: x.tracks.map((t) => t && { ...t, steps: [...t.steps] }) } : x)),
    moves: tape.moves.filter((m) => m.end >= a && m.start < b).map((m) => part(m, a, b)), events: tape.events.filter((x) => x.at >= a && x.at < b), notes: tape.notes.filter(within), ...more };
}
/** A shorter piece of a moment. */
export const trimmed = (m, from, to) => ({ ...cut({ bars: m.bars, moves: m.moves, events: m.events, notes: m.notes }, from, to), kind: m.kind, no: m.no, name: m.name, song: m.song, focus: m.focus });

/** The song as it was in a bar: sounds, effects, levels, musicians. Without notes. */
export function stateAt(bar) {
  const s = bar.state, p = { v: 7, name: '', song: [], chains: {}, phrases: {}, motion: {}, rec: { click: 0, countIn: 0, motion: 1, launch: 0 }, input: { monitor: 1 }, instruments: {}, fx: s.fx.map((x) => JSON.parse(x)) };
  for (const k of ['tracks', 'master', 'groups', 'morphs', 'band', 'machines', 'turing', 'key', 'bpm', 'swing', 'grooves', 'seed']) { const v = JSON.parse(s[k]); if (v !== null) p[k] = v; }
  for (const [id, x] of Object.entries(s.inst)) p.instruments[id] = JSON.parse(x);
  return p;
}

/* ---------- knobs ---------- */
/** The knob a move belongs to, as targets() knows it, or null: it has no curve. */
export function knobOf(p, { tr, key, inst }) {
  if (tr === null || tr === undefined || tr >= p.tracks.length) return null;
  return targets(p, tr, ofTrack(key) ? null : inst, key.startsWith('pad.') ? [Number(key.split('.')[1])] : []).find((d) => d.key === key && !d.bend) ?? null;
}
const idOf = (x) => `${x.tr}|${x.key}|${x.inst ?? ''}`;
/**
 * The knobs that were moved in a moment: [{ tr, key, inst, def, moves (touches in order), line }]. A knob that only went along
 * with a macro is not one of them: the macro's own curve moves it. One that was turned by hand as well is, with both.
 */
export function movedKnobs(m, p, want = () => true) {
  const all = new Map();
  for (const x of m.moves) {
    const id = idOf(x);
    if (!all.has(id)) all.set(id, { tr: x.tr, key: x.key, inst: x.inst, moves: [], hand: false });
    const k = all.get(id);
    k.moves.push(x);
    k.hand ||= x.src === 'HAND';
  }
  const out = [];
  for (const k of all.values()) {
    if (!k.hand || !want(k)) continue;
    k.def = knobOf(p, k);
    if (!k.def) continue;
    k.moves.sort((a, b) => a.start - b.start);
    k.line = lineOf(k.moves);
    out.push(k);
  }
  return out;
}

/* ---------- one bar of one track ---------- */
/** Did the phrase play just as it is written (no chance, nobody added or changed anything)? */
function asWritten(t, page) {
  return page.every((st, i) => {
    const r = t.steps[i];
    if (!r) return st.n === null && !st.locks?.length && !st.fx.some(Boolean) && st.i === null;
    if (r.gen || r.fired?.skip || r.st.fx.some((f) => f && DONE.includes(f.c))) return false;
    return r.st.n === st.n && r.st.v === st.v && (r.st.n === null || r.st.n === NOTE_OFF || !r.fired || r.fired.n === r.st.n + r.transpose) && (r.st.notes?.length ?? 0) === (st.notes?.length ?? 0);
  });
}
/** The curves of a long phrase on one of its pages, as points of that page alone. */
function pageCurves(ph, page) {
  const out = clone(ph.slice(page * PAGE, page * PAGE + PAGE));
  while (out.length < PAGE) out.push(emptyPhrase()[0]);
  if (ph.length <= PAGE || !ph.some((st) => st.locks?.length)) return out;
  for (const st of out) delete st.locks;
  for (const l of linesOf(ph, page * PAGE, PAGE).values()) putPoints(out, l.from, l.key, l.inst, pointsOf(l.line, l.from, l.n));
  return out;
}

/** What is worked out once for a moment and used for every bar. */
export function prepare(m, { notes = 'HEARD', live = () => false, moves = true, only = null, shape = 'ORIGINAL', hands = true, levels = false, keep = true } = {}) {
  const bars = m.bars, then = stateAt(bars[0]), a = m.from * 16, b = (m.to + 1) * 16;
  const knobs = moves ? movedKnobs(m, then, (k) => !only || only(k)) : [];
  for (const k of knobs) k.line = shaped(k.line, shape, a, b);
  const byTrack = new Map();
  for (const k of knobs) { if (!byTrack.has(k.tr)) byTrack.set(k.tr, []); byTrack.get(k.tr).push(k); }
  const x = { m, then, a, b, notes, live, hands, byTrack, knobs, keep, base: null, left: { points: 0, notes: 0, fx: 0 }, extra: new Map(), decides: decides(then) };
  if (levels) {
    x.levels = levelLines(moves && (!only || then.tracks.some((_, tr) => only({ tr, key: 'mix.vol', inst: null }))) ? m : { ...m, moves: [] }, then);
    for (const [tr, l] of byTrack) byTrack.set(tr, l.filter((k) => k.key !== 'mix.vol')); // (the faders are in there)
  }
  return x;
}

/** The phrase that plays what track tr did in a bar: { ph (16 steps), t (transpose of its chain row), frozen, from }. */
export function barOf(x, bar, tr, { whole = true } = {}) {
  const t = bar.tracks[tr], { m } = x, at = bar.no * 16;
  let ph = null, tp = 0, frozen = false;
  if (t) {
    const text = t.ph && t.ph !== 'null' ? JSON.parse(t.ph) : null, page = text && pageCurves(text, Math.min(t.page, pagesOf(text) - 1)), stays = x.live(tr);
    const straight = page && text.length % PAGE === 0;
    if (x.notes === 'NONE') { ph = page?.map((st) => ({ ...emptyPhrase()[0], ...(st.locks ? { locks: st.locks } : {}) })) ?? emptyPhrase(); }
    else if (stays && straight) { ph = page; tp = t.t; }
    else if (straight && asWritten(t, page)) { ph = page; tp = t.t; frozen = x.decides; }
    else {
      const made = phraseOf(t);
      frozen = true;
      if (made) { ph = made.ph; tp = made.t; if (straight) keepCurves(ph, page); } else { x.left.notes++; ph = page ?? emptyPhrase(); tp = t.t; }
    }
    if (!whole && bar.len < 16 && ph) { ph = clone(ph); for (let s = bar.len; s < 16; s++) ph[s] = emptyPhrase()[0]; if (bar.len > 0) ph[bar.len].n = NOTE_OFF; }
  }
  if (x.decides && x.notes === 'HEARD' && !x.live(tr)) frozen = true; // (a bar in which a machine kept silent stays silent)
  const byHand = x.hands && x.notes !== 'NONE' ? m.notes.filter((n) => n.tr === tr && Math.round(n.at) >= at && Math.round(n.at) < at + 16) : [];
  if (byHand.length) {
    ph = ph ? clone(ph) : emptyPhrase();
    for (const n of byHand) if (!handNote(ph, n, Math.round(n.at) - at, tp)) {
      // no room beside what the track plays: a track of its own, or it is said
      if (!x.extra.has(tr)) x.extra.set(tr, new Map());
      const mine = x.extra.get(tr);
      if (!mine.has(bar.no)) mine.set(bar.no, emptyPhrase());
      if (!handNote(mine.get(bar.no), n, Math.round(n.at) - at, 0)) x.left.notes++;
    }
  }
  const curves = x.byTrack.get(tr);
  if (curves && (ph || curves.some((k) => ofTrack(k.key)))) {
    ph = ph ? clone(ph) : emptyPhrase();
    for (const k of curves) x.left.points += handCurve(x, ph, k, at);
  }
  return ph ? { ph, t: tp, frozen, from: t?.p ?? null, mo: t?.mo ?? null } : null;
}
/** The curves of the written page over notes that were written anew. */
function keepCurves(ph, page) { page.forEach((st, i) => { if (st.locks?.length) ph[i].locks = clone(st.locks); else delete ph[i].locks; }); }

/** A note played by hand into a step. False: something else is there. */
function handNote(ph, n, step, t) {
  const st = ph[step], micro = Math.max(-48, Math.min(48, Math.round((n.at - Math.round(n.at)) * 96))), note = n.n - t;
  if (note < NOTE_MIN || note > NOTE_MAX) return false;
  if (st.n !== null && (st.n === NOTE_OFF || st.i !== n.inst || Math.abs((st.micro ?? 0) - micro) > 12)) return false;
  const alone = st.n === null; if (!writeNote(st, { n: note, i: n.inst, v: n.v, micro, len: n.len ?? null }, !alone)) return false;
  if (n.tied && alone) command(st, 'SYL', 0); // (sung on the syllable before)
  return true;
}

/**
 * One knob's way through a bar. Where the phrase has a curve of its own for it, the hand counts while it was on the knob (x.keep),
 * as it was heard; else the whole bar follows the hand's line.
 */
function handCurve(x, ph, k, at) {
  const id = scoped(k.key, k.inst), own = x.keep && ph.some((st, i) => st.locks?.some((q) => q.key === k.key) && (ofTrack(k.key) || instOn(ph, i, k.inst) === k.inst));
  const base = x.base?.(k) ?? null, max = k.def.max;
  if (!own) return putPoints(ph, 0, k.key, k.inst, pointsOf(k.line, at, 16, { base, max }));
  const touched = Array.from({ length: 16 }, (_, s) => k.moves.some((q) => q.start < at + s + 1 && q.end + .5 >= at + s));
  if (!touched.some(Boolean)) return 0;
  const line = new Line(k.line.at(at), []);
  for (let s = 0; s < 16; s++) {
    const q = curveValues(ph, s, k.inst).get(id);
    if (touched[s] || !q) { line.pts.push(at + s, k.line.at(at + s)); for (let i = cornerAt(k.line.pts, at + s); i < k.line.pts.length && k.line.pts[i] < at + s + 1; i += 2) line.pts.push(k.line.pts[i], k.line.pts[i + 1]); line.pts.push(at + s + 1 - 1e-6, k.line.at(at + s + 1 - 1e-6)); }
    else for (const [f, v] of [[0, q.value], ...(q.sub ?? [[1, q.value + q.delta]])]) line.pts.push(at + s + Math.min(f, 1 - 1e-6), v);
  }
  return putPoints(ph, 0, k.key, k.inst, pointsOf(line, at, 16, { max }));
}

/** Levels as they were heard: the faders, with mutes and solos (of the track and its group) as nothing at all. By track. */
function levelLines(m, then) {
  const n = then.tracks.length, now = then.tracks.map((t) => ({ mute: !!t.mute, solo: !!t.solo })), groups = (then.groups ?? []).map((g) => !!g.mute);
  const faders = then.tracks.map((t, tr) => { const l = m.moves.filter((x) => x.tr === tr && x.key === 'mix.vol').sort((a, b) => a.start - b.start); return l.length ? lineOf(l) : new Line(t.vol, []); });
  const heard = (tr) => !now[tr].mute && (now[tr].solo || !now.some((x) => x.solo)) && !groups[(then.tracks[tr].group ?? 0) - 1];
  const spans = then.tracks.map((_, tr) => [[m.from * 16, heard(tr)]]);
  for (const e of m.events) {
    const name = e.key;
    if (name === 'mix.mute' || name === 'mix.solo') { if (now[e.tr]) now[e.tr][name.slice(4)] = !!e.to; }
    else if (/^grp\.\d\.mute$/.test(name)) groups[Number(name[4])] = !!e.to;
    else continue;
    for (let tr = 0; tr < n; tr++) if (spans[tr].at(-1)[1] !== heard(tr)) spans[tr].push([e.at, heard(tr)]);
  }
  return then.tracks.map((t, tr) => {
    const sw = spans[tr], f = faders[tr];
    const line = new Line(sw[0][1] ? f.from : 0, []);
    sw.forEach(([at, on], i) => {
      const end = sw[i + 1]?.[0] ?? Infinity;
      if (i) line.jump(at, on ? f.at(at) : 0);
      if (on) for (let k = 0; k < f.pts.length; k += 2) if (f.pts[k] > at && f.pts[k] < end) line.pts.push(f.pts[k], f.pts[k + 1]);
    });
    return { line, spans: sw, on: (from, to) => sw.some(([at, on], i) => on && at < to && (sw[i + 1]?.[0] ?? Infinity) > from), base: t.vol };
  });
}

/* ---------- a song ---------- */
/**
 * The whole moment as a song that plays it again in the order it was heard. opts: notes 'HEARD'; live(tr): that track goes on
 * being played by its musicians; tracks: only these; title. Returns { song, bars, left (what found no place), said: [text] } or { error, fits }.
 */
export function songOf(m, opts = {}) {
  const { bars } = m;
  if (!bars.length || !bars[0].state) return { error: 'NOTHING WAS PLAYED THERE' };
  const x = prepare(m, { ...opts, levels: true });
  const p = x.then, said = new Set();
  if (m.notes.length && x.hands) makeRoom(p, m, x);
  x.base = (k) => k.def.base; // (while a knob stands where the song has it, it needs no curve)
  const n = p.tracks.length, want = (tr) => !opts.tracks || opts.tracks.includes(tr);
  const changes = switches(m, x, said), sounds = new Variants(m, p, said);
  const lanes = Array.from({ length: 16 }, () => Array(bars.length).fill(null)); // by track and bar: { ph, t, frozen }
  const quiet = () => { const ph = emptyPhrase(); ph[0].locks = [{ key: 'mix.vol', mode: 'HOLD', value: 0 }]; return { ph, t: 0, frozen: true, from: null }; };
  bars.forEach((bar, i) => {
    for (let tr = 0; tr < n; tr++) {
      if (!want(tr)) continue;
      const L = x.levels[tr], at = bar.no * 16;
      if (!L.on(at, at + 16)) { if (L.on(-Infinity, at) && lanes[tr].some(Boolean)) lanes[tr][i] = quiet(); continue; }
      const made = barOf(x, bar, tr, { whole: i < bars.length - 1 && bars[i + 1].run === bar.run });
      if (!made && !changes.has(tr)) { if (!L.line.moving) continue; }
      const cell = made ?? { ph: emptyPhrase(), t: 0, frozen: true, from: null };
      const level = pointsOf(L.line, at, 16, { base: L.base });
      if (level.some(Boolean)) { cell.ph = clone(cell.ph); x.left.points += putPoints(cell.ph, 0, 'mix.vol', null, level); }
      for (const c of changes.get(tr) ?? []) if (c.step >= at && c.step < at + 16) { cell.ph = clone(cell.ph); if (!command(cell.ph[c.step - at], c.c, c.a)) x.left.fx++; }
      if (!x.live(tr)) sounds.put(cell, bar);
      lanes[tr][i] = cell;
    }
  });
  // what was played by hand beside the tracks: tracks of their own
  for (const [tr, byBar] of x.extra) {
    const to = x.free?.shift();
    if (to === undefined) { x.left.notes += [...byBar.values()].reduce((a, ph) => a + ph.filter((st) => st.n !== null).length, 0); continue; }
    Object.assign(p.tracks[to], { ...clone(p.tracks[tr]), name: 'PLAYED', mute: false, solo: false });
    p.fx[chOf(to)] = clone(p.fx[chOf(tr)]);
    bars.forEach((bar, i) => { const ph = byBar.get(bar.no); if (ph) lanes[to][i] = { ph, t: 0, frozen: true, from: null }; });
  }
  tempo(p, m, bars, lanes, x);
  p.tracks.forEach((t) => { t.mute = t.solo = false; });
  p.groups?.forEach((g) => { g.mute = false; });
  const made = arrange(p, bars, lanes, said);
  if (made.error) {
    let lo = 0, hi = Math.min(MAX_BARS, bars.length - 1); // how much of it does fit?
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (arrange(p, bars.slice(0, mid), lanes, said, true).error) hi = mid - 1; else lo = mid; }
    return { ...made, fits: lo };
  }
  if (p.band?.on) bandRows(p, bars, made.rows);
  p.name = (opts.title ?? `${m.song || 'JAM'}`).slice(0, 12).trimEnd();
  if (x.left.points) said.add(`${x.left.points} CURVE POINT${x.left.points > 1 ? 'S' : ''}`);
  if (x.left.notes) said.add(`${x.left.notes} NOTE${x.left.notes > 1 ? 'S' : ''}`);
  if (x.left.fx) said.add(`${x.left.fx} EFFECT SWITCH${x.left.fx > 1 ? 'ES' : ''}`);
  return { song: migrateProject(p), bars: bars.length, rows: made.rows, said: [...said], left: x.left };
}

/** Free tracks for notes that were played beside others; bank B when the first eight are full. */
function makeRoom(p, m, x) {
  const used = new Set();
  for (const b of m.bars) b.tracks.forEach((t, tr) => { if (t) used.add(tr); });
  for (const n of m.notes) used.add(n.tr);
  if (p.tracks.length < 16 && p.tracks.every((_, tr) => used.has(tr))) { p.song = [Array(p.tracks.length).fill(null)]; setTracks(p, 16); while (x.levels.length < 16) x.levels.push({ line: new Line(0xc0, []), on: () => true, base: 0xc0 }); }
  x.free = p.tracks.map((_, tr) => tr).filter((tr) => !used.has(tr));
}
function command(st, c, a) {
  const at = st.fx.findIndex((f) => f?.c === c && (c !== 'FXO' || f.a >> 4 === a >> 4)), k = at >= 0 ? at : st.fx.findIndex((f) => !f);
  if (k >= 0) st.fx[k] = { c, a };
  return k >= 0;
}
/** Effects A and B switched on and off: commands. What has no command is said. */
function switches(m, x, said) {
  const out = new Map(), seen = new Set();
  for (const e of m.events) {
    const [kind, slot, name] = e.key.split('.');
    if (kind === 'fx' && name === 'on' && e.tr !== null) {
      if (Number(slot) > 1) { said.add('EFFECTS C AND D ON/OFF'); continue; }
      if (!out.has(e.tr)) out.set(e.tr, []);
      // (a command stays when the song starts over: so it begins with how it was)
      const id = `${e.tr}.${slot}`;
      if (!seen.has(id)) { seen.add(id); out.get(e.tr).push({ step: x.a, c: 'FXO', a: (Number(slot) << 4) | (x.then.fx[chOf(e.tr)].slots[slot].on ? 1 : 0) }); }
      out.get(e.tr).push({ step: Math.min(x.b - 1, Math.round(e.at)), c: 'FXO', a: (Number(slot) << 4) | (e.to ? 1 : 0) });
    } else if (kind === 'fx') said.add('ANOTHER EFFECT CHOSEN');
    else if (kind === 'cfx') said.add('MASTER AND GROUP EFFECTS');
  }
  for (const v of m.moves) {
    if (v.key.startsWith('cfx.') || v.key.startsWith('mst.')) said.add('MASTER AND GROUP EFFECTS');
    else if (v.key.startsWith('grp.')) said.add('GROUP LEVELS');
    else if (v.key === 'song.swing') said.add('SWING');
  }
  return out;
}
/** The tempo, where it changed: TPO on the step. */
function tempo(p, m, bars, lanes, x) {
  const l = m.moves.filter((v) => v.key === 'song.bpm').sort((a, b) => a.start - b.start);
  if (!l.length) return;
  const line = lineOf(l);
  let was = null;
  p.bpm = Math.max(60, Math.min(240, Math.round(line.at(bars[0].no * 16))));
  bars.forEach((bar, i) => {
    for (let s = 0; s < 16; s++) {
      const v = Math.max(60, Math.min(240, Math.round(line.at(bar.no * 16 + s))));
      if (v === was) continue;
      was = v;
      if (lanes.some((q) => q[i]?.ph[s].fx.some((f) => f?.c === 'TPO'))) continue; // (the song sets it there itself)
      const lane = lanes.find((q) => q[i] && q[i].ph[s].fx.some((f) => !f));
      if (!lane) { x.left.fx++; continue; }
      lane[i].ph = clone(lane[i].ph);
      command(lane[i].ph[s], 'TPO', v);
    }
  });
}

/**
 * Sounds that were changed in a way no curve can play (another preset, a knob without a curve): from that bar on the notes go to
 * a copy of the instrument as it was then.
 */
class Variants {
  constructor(m, p, said) {
    this.p = p; this.said = said; this.made = new Map(); this.n = 0;
    this.touched = new Set();
    for (const v of [...m.moves, ...m.events]) if (v.inst !== null && v.inst !== undefined && !/^(plr|mch|lane)\./.test(v.key) && !knobOf(p, v)) this.touched.add(v.inst);
    this.first = new Map();
  }
  /** Which instrument id plays inst as it was in this bar. */
  at(bar, inst) {
    if (!this.touched.has(inst)) return inst;
    const text = bar.state?.inst[inst];
    if (!text) return inst;
    const x = JSON.parse(text), p0 = { ...this.p, instruments: { [inst]: x } };
    // knobs that have a curve stand as in the first bar
    const base = this.p.instruments[inst];
    if (base && base.type === x.type && base.name === x.name) for (const d of targets(p0, 0, inst, x.pads ? x.pads.map((_, i) => i) : [])) {
      if (ofTrack(d.key) || d.bend || d.key === 'pitch') continue;
      const [a, b] = [cell(x, d.key), cell(base, d.key)];
      if (a && b && b[0][b[1]] !== undefined) a[0][a[1]] = b[0][b[1]];
    }
    const key = `${inst}|${JSON.stringify(x)}`;
    if (key === `${inst}|${JSON.stringify(base)}`) return inst;
    if (!this.made.has(key)) {
      let id = 0;
      while (id < 256 && this.p.instruments[id]) id++;
      if (id > 255 || this.n >= 48) { this.said.add('SOME SOUND CHANGES'); return inst; }
      this.n++;
      this.p.instruments[id] = x;
      if (this.p.band?.players?.[inst]) this.p.band.players[id] = { ...this.p.band.players[inst], auto: 0 };
      this.made.set(key, id);
    }
    return this.made.get(key);
  }
  put(cell_, bar) {
    if (!this.touched.size) return;
    const ids = new Map();
    const to = (i) => { if (i === null || i === undefined) return i; if (!ids.has(i)) ids.set(i, this.at(bar, i)); return ids.get(i); };
    if (cell_.ph.some((st) => st.i !== null && to(st.i) !== st.i)) { cell_.ph = clone(cell_.ph); for (const st of cell_.ph) st.i = to(st.i); }
  }
}
/** Where a knob of an instrument is kept: [object, name]. */
function cell(x, key) {
  const [kind, a, b] = key.split('.');
  if (kind === 'pad') return x.pads?.[a] ? [x.pads[a].p, b] : null;
  const m = x.modules?.find((q) => q.type === (['cutoff', 'reso'].includes(key) ? 'filter' : 'output'));
  return [m?.p ?? x.p, kind === 'pm' ? a : key];
}

/** What the musicians read by song row, for those who go on playing: chords, form, and the eight sliders as they stood when a row was played. */
function bandRows(p, bars, rows) {
  const { chords, form } = p.band;
  p.band.chords = {}; p.band.form = {};
  rows.forEach(({ at }, r) => {
    const from = bars[at].mode === 'song' ? bars[at].row : 0;
    if (chords?.[from] !== undefined) p.band.chords[r] = clone(chords[from]);
    if (form?.[from] !== undefined) p.band.form[r] = clone(form[from]);
  });
  if (!p.band.jam) return;
  let was = JSON.stringify(p.band.jam);
  rows.forEach(({ at }, r) => {
    const b = JSON.parse(bars[at].state?.band ?? 'null')?.jam;
    if (!b) return;
    const { rows: own, glide, ...eight } = b;
    if (JSON.stringify(eight) !== was) { p.band.jam.rows ??= {}; p.band.jam.rows[r] = eight; }
    was = JSON.stringify(eight);
  });
}

/* ---------- bars into phrases, chains and rows ---------- */
/** Several bars in a row as one phrase: { ph, t, frozen }. */
export function joined(list) {
  const cells = list.map((c) => c ?? { ph: emptyPhrase(), t: 0, frozen: false, empty: true });
  const t = cells.find((c) => !c.empty)?.t ?? 0;
  const ph = cells.flatMap((c) => clone(c.ph).map((st) => {
    if (c.t !== t && st.n !== null && st.n !== NOTE_OFF) { st.n += c.t - t; st.notes?.forEach((x) => { x.n += c.t - t; }); }
    return st;
  }));
  const mo = cells.find((c) => c.mo)?.mo ?? null;
  return { ph, t, mo: cells.length === 1 ? mo : null, lanes: cells.length > 1 && !!mo, frozen: cells.some((c) => c.frozen), from: cells.find((c) => c.from !== null && c.from !== undefined)?.from ?? null, empty: cells.every((c) => c.empty) };
}
/** Bars that begin a song row: where the player began another row or another chain, so the song looks like what was done. */
function cuts(bars, most) {
  const n = bars.length;
  for (const least of [1, 2, 4, 8, 16]) {
    const out = [0];
    for (let i = 1; i < n; i++) {
      const a = bars[i - 1], b = bars[i], here = i - out.at(-1);
      const other = a.run !== b.run || a.row !== b.row || a.tracks.some((t, tr) => t?.cid !== b.tracks[tr]?.cid || !!t !== !!b.tracks[tr]) || (b.crow === 0 && a.crow !== 0 && b.mode === 'song');
      if (here >= 16 || (other && here >= least)) out.push(i);
    }
    if (out.length <= most) return out;
  }
  return Array.from({ length: Math.ceil(n / 16) }, (_, i) => i * 16);
}
/** What a run of bars is made of, to find the same one again: written once for each cell. */
const nameOf = (list) => {
  const t = list.find(Boolean)?.t ?? 0;
  return list.map((c) => (c ? `${c.key ??= (c.frozen ? 'F' : 'L') + JSON.stringify(c.ph) + (c.mo ?? '')}@${c.t - t}` : '-')).join('|');
};
/** Phrases, chains and rows from lanes[track][bar]. Writes into p, unless only asked (dry); { rows: [{ at, bars }] } or { error }. */
function arrange(p, bars, lanes, said, dry = false) {
  if (bars.length > MAX_BARS) return { error: `A SONG HAS ROOM FOR ${MAX_BARS} BARS` };
  const starts = cuts(bars, 64);
  for (const size of [1, 2, 4, 8]) {
    const phrases = new Map(), chains = new Map(), song = [], frozen = {}, rows = [];
    let full = false, old = false;
    const free = (map, want) => { const used = map.used ??= new Set(); let id = want ?? 0; if (id === null || used.has(id)) { id = 0; while (used.has(id)) id++; } if (id > 255) { full = true; return 0; } used.add(id); return id; };
    for (let r = 0; r < starts.length && !full; r++) {
      const at = starts[r], len = (starts[r + 1] ?? bars.length) - at, cells = Array(p.tracks.length).fill(null);
      const lists = lanes.slice(0, p.tracks.length).map((lane) => {
        if (!lane.slice(at, at + len).some(Boolean)) return null;
        const out = [];
        for (let b = 0; b < len; b += size) {
          const cells = lane.slice(at + b, at + Math.min(len, b + size)), text = nameOf(cells);
          if (!phrases.has(text)) {
            const one = joined(cells), id = free(phrases, one.empty ? null : one.from);
            if (full) return null;
            if (one.lanes) old = true;
            phrases.set(text, { id, ph: one.ph, mo: one.mo });
            if (one.frozen) frozen[id] = 1;
          }
          out.push({ p: phrases.get(text).id, t: cells.find(Boolean)?.t ?? 0, n: Math.min(size, len - b) });
        }
        return out;
      });
      // a chain that repeats itself is written once; one track at least takes the whole row
      const short = lists.map((l) => (l ? round(l) : null)), longest = Math.max(0, ...short.map((l) => (l ? sum(l) : 0)));
      if (!longest) { const text = '-'; if (!phrases.has(text)) phrases.set(text, { id: free(phrases, null), ph: emptyPhrase() }); short[0] = Array.from({ length: len }, () => ({ p: phrases.get(text).id, t: 0, n: 1 })); }
      else if (longest < len) { const k = short.findIndex((l) => l && sum(l) === longest); short[k] = lists[k]; }
      short.forEach((l, tr) => {
        if (!l) return;
        const text = JSON.stringify(l.map(({ p: a, t }) => [a, t]));
        if (!chains.has(text)) chains.set(text, { id: free(chains, null), l });
        cells[tr] = chains.get(text).id;
      });
      song.push(cells);
      rows.push({ at, bars: len });
    }
    if (full) continue;
    if (dry) return { rows, size };
    p.phrases = Object.fromEntries([...phrases.values()].map((q) => [q.id, q.ph]));
    p.motion = Object.fromEntries([...phrases.values()].filter((q) => q.mo).map((q) => [q.id, JSON.parse(q.mo)]));
    if (old) said.add('OLD KNOB LANES');
    p.chains = Object.fromEntries([...chains.values()].map((q) => { const c = emptyChain(); q.l.forEach((y, i) => { c[i] = { p: y.p, t: y.t }; }); return [q.id, c]; }));
    p.song = [...song, ...Array.from({ length: 64 - song.length }, () => Array(p.tracks.length).fill(null))];
    if (decides(p)) Object.assign(bandOf(p), { fixed: frozen });
    return { rows, size };
  }
  return { error: 'TOO MANY DIFFERENT PHRASES FOR ONE SONG' };
}
/** Is there anything in the song that adds notes or changes them by itself? */
const decides = (p) => !!p.band || Object.values(p.machines ?? {}).some((x) => x?.mode) || !!p.turing?.some((t) => t?.mode);
const sum = (l) => l.reduce((a, x) => a + x.n, 0);
function round(l) {
  for (let d = 1; d <= l.length / 2; d++) if (l.length % d === 0 && l.every((x, i) => x.p === l[i % d].p && x.t === l[i % d].t && x.n === l[i % d].n)) return l.slice(0, d);
  return l;
}

/* ---------- into the song that is open ---------- */
const idsFree = (o) => { let n = 0; for (let i = 0; i < 256; i++) if (!o[i]) n++; return n; };
const firstFree = (o, from, taken) => { for (let i = 0; i < 256; i++) { const id = (from + i) % 256; if (!o[id] && !taken.has(id)) return id; } return null; };

/** The bars a track played in a moment, each as it goes into the open song. */
function laneOf(m, tr, opts) {
  const x = prepare(m, opts), cells = m.bars.map((bar) => barOf(x, bar, tr));
  for (const byBar of x.extra.values()) for (const ph of byBar.values()) x.left.notes += ph.filter((st) => st.n !== null).length;
  return { x, cells };
}
const leftText = ({ left }) => [left.points ? `${left.points} POINTS` : '', left.notes ? `${left.notes} NOTES` : ''].filter(Boolean).join(', ');

/**
 * One new phrase from up to eight bars of a track: { phrases: [{ id, ph, from, frozen }], left } or { error }.
 * What it came from stays as it is.
 */
export function planPhrase(p, m, tr, opts = {}) {
  if (m.bars.length > 8) return { error: 'A PHRASE HAS 8 BARS AT MOST. USE NEW CHAIN' };
  const { x, cells } = laneOf(m, tr, opts);
  if (!cells.some(Boolean)) return { error: `TRACK ${tr + 1} PLAYED NOTHING THERE` };
  const one = joined(cells), id = firstFree(p.phrases, ((one.from ?? 0) + 1) % 256, new Set());
  if (id === null) return { error: 'NO FREE PHRASE', full: true };
  return { tr, phrases: [{ id, ph: one.ph, from: one.from, frozen: one.frozen }], chains: [], rows: [{ p: id, t: one.t }], left: leftText(x) };
}
/** As many new phrases as it takes, one for each different bar, and a chain of them. */
export function planChain(p, m, tr, opts = {}) {
  const { x, cells } = laneOf(m, tr, opts);
  if (!cells.some(Boolean)) return { error: `TRACK ${tr + 1} PLAYED NOTHING THERE` };
  const size = [1, 2, 4, 8].find((n) => Math.ceil(cells.length / n) <= 16);
  if (!size) return { error: 'A CHAIN HAS ROOM FOR 128 BARS' };
  const phrases = [], rows = [], taken = new Set();
  let need = 0;
  for (let b = 0; b < cells.length; b += size) {
    const one = joined(cells.slice(b, b + size)), text = JSON.stringify([one.ph, one.frozen]);
    let hit = phrases.find((q) => q.text === text);
    if (!hit) {
      need++;
      const id = firstFree(p.phrases, ((phrases.at(-1)?.id ?? one.from ?? 0) + 1) % 256, taken);
      if (id === null) continue;
      taken.add(id);
      phrases.push(hit = { id, ph: one.ph, from: one.from, frozen: one.frozen, text });
    }
    rows.push({ p: hit.id, t: one.t });
  }
  if (taken.size < need) return { error: `NEEDS ${need} PHRASES, ${idsFree(p.phrases)} ARE FREE`, full: true };
  const cid = firstFree(p.chains, ((m.bars[0].tracks[tr]?.cid ?? 0) + 1) % 256, new Set());
  if (cid === null) return { error: 'NO FREE CHAIN', full: true };
  return { tr, phrases, chains: [{ id: cid, rows }], rows, left: leftText(x) };
}

/** Where a phrase is used: [{ chain, row }], and in how many cells of the song these chains stand. */
export function usesOf(p, pid) {
  const rows = [];
  for (const [c, chain] of Object.entries(p.chains)) chain.forEach((r, i) => { if (r.p === pid) rows.push({ chain: Number(c), row: i }); });
  return rows;
}
/**
 * The moves and notes of a moment written over the phrase pid itself: { ph, clash: [names], left }. how: REPLACE (what the phrase had
 * for these knobs and steps goes) or MERGE (it stays wherever no hand was on the knob, and no note was played).
 */
export function planHere(p, m, tr, pid, { what = 'MOVES', how = 'REPLACE', only = null, shape = 'ORIGINAL' } = {}) {
  const ph = clone(p.phrases[pid] ?? emptyPhrase()), x = prepare(m, { moves: what !== 'NOTES', only, shape, hands: what !== 'MOVES', notes: 'HEARD', keep: how === 'MERGE' });
  const pages = pagesOf(ph), clash = new Set(), bars = m.bars.slice(0, pages);
  let changed = 0;
  bars.forEach((bar, i) => {
    const page = ph.slice(i * PAGE, i * PAGE + PAGE), at = bar.no * 16;
    if (page.length < PAGE) return;
    if (what !== 'MOVES') {
      const heard = barOf({ ...x, byTrack: new Map() }, bar, tr);
      heard?.ph.forEach((st, s) => {
        if (st.n === null) { if (how === 'REPLACE' && page[s].n !== null) { Object.assign(page[s], { n: null, v: null, i: null }); delete page[s].notes; delete page[s].len; delete page[s].micro; delete page[s].rep; delete page[s].up; changed++; } return; }
        const n = { ...clone(st), n: st.n === NOTE_OFF ? st.n : st.n + heard.t - (bar.tracks[tr]?.t ?? 0) };
        if (page[s].n !== null && (page[s].n !== n.n || page[s].v !== n.v)) { clash.add('NOTES'); if (how === 'MERGE') return; }
        const { locks } = page[s];
        for (const k of ['notes', 'len', 'micro', 'rep', 'up']) delete page[s][k];
        Object.assign(page[s], n, { locks });
        if (!locks) delete page[s].locks;
        changed++;
      });
    }
    for (const k of x.byTrack.get(tr) ?? []) {
      if (ph.some((st) => st.locks?.some((q) => q.key === k.key))) clash.add(k.def.label);
      x.left.points += handCurve(x, page, k, at);
      changed++;
    }
  });
  if (!changed) return { error: 'NOTHING TO TAKE FOR THIS PHRASE' };
  return { pid, ph, clash: [...clash], left: leftText(x) };
}

/**
 * Write a plan into the song. where: null (the new phrases are only there), 'SPOT' (in place of what played, there alone: a chain that
 * is used elsewhere is copied first) or 'NEXT' (behind it). spot: { chain, row, cell: [song row, track] | null }. Returns { pid, cid }.
 */
export function applyPlan(p, plan, where = null, spot = null) {
  if (plan.ph) { p.phrases[plan.pid] = clone(plan.ph); return { pid: plan.pid, cid: null }; }
  for (const x of plan.phrases) {
    p.phrases[x.id] = clone(x.ph);
    if (p.motion?.[x.from] && x.ph.length === PAGE) p.motion[x.id] = clone(p.motion[x.from]);
    if (x.frozen && decides(p)) bandOf(p).fixed[x.id] = 1; else if (p.band?.fixed?.[x.from]) p.band.fixed[x.id] = 1;
  }
  for (const x of plan.chains) p.chains[x.id] = chainOf(x.rows);
  const pid = plan.phrases[0].id, cid = plan.chains[0]?.id ?? null;
  if (!where || !spot) return { pid, cid };
  const { chain, row, cell: at } = spot, src = p.chains[chain];
  if (!src) return { pid, cid };
  let to = chain;
  const rows = src.map((r) => ({ ...r })), put = plan.rows.map((r) => ({ p: r.p, t: r.t }));
  if (where === 'NEXT') rows.splice(row + 1, 0, ...put); else rows.splice(row, 1, ...put);
  while (rows.length > 16 && rows.at(-1).p === null) rows.pop();
  if (rows.length > 16) return { pid, cid, full: true };
  // only this place changes: a chain that stands elsewhere too is copied for it
  const used = p.song.reduce((a, r) => a + r.filter((c) => c === chain).length, 0);
  if (used > 1 && at) { const id = firstFree(p.chains, (chain + 1) % 256, new Set()); if (id === null) return { pid, cid, full: true }; to = id; p.song[at[0]][at[1]] = id; }
  p.chains[to] = chainOf(rows);
  return { pid, cid: cid ?? to, chain: to };
}
const chainOf = (rows) => { const c = emptyChain(); rows.forEach((r, i) => { c[i] = { p: r.p, t: r.t }; }); return c; };
