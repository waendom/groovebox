// FREEZE: what a track (or a whole group) plays is rendered and played from samples instead: its instruments, its
// effects and its musician rest, and a group needs one track where it had several. The song stays a song: every chain
// becomes a chain with one phrase whose note picks the bar (a slice of the sample) by the chain's transpose. What was
// there before is kept in p.frozen and comes back with UNFREEZE.
//   p.frozen[track] = { tracks, cells: [{ r, t, was, now }], fx: { channel: [on] }, vol: { track }, tm: { track: mode },
//                       ids: { inst, phr, chn }, bpm, secs }
import { emptyPhrase, emptyChain } from './demo.js';
import { defaults, SAMPLER_PARAMS, SLICE_FREE, conv } from './schema.js';
import { chOf, FX_DEFS } from './fxdefs.js';
import { migrateInst } from './migrate.js';
import { instOn } from './steps.js';
import { PAGE, emptyStep, chainBars as barsOf, rowBars, runsOn } from './phrases.js';

export const UNITY = 0xd8; // the volume byte nearest to 0 dB; the samples make up for the rest
export const MOST_SECONDS = 60;
const free = (o, n, from = 0) => { const out = []; for (let i = from; i < 256 && out.length < n; i++) if (!o[i]) out.push(i); return out; };
const chainBars = (p, cid) => Math.max(1, barsOf(p, p.chains[cid]));
/** The instruments written on a track. */
const instsOf = (p, tr) => {
  const out = new Set();
  for (const row of p.song) for (const { p: pid } of p.chains[row[tr]] ?? []) if (pid !== null) p.phrases[pid]?.forEach((st, i, ph) => { const x = instOn(ph, i, null); if (x !== null) out.add(x); });
  const home = p.band?.home?.[tr];
  if (home != null) out.add(home);
  return out;
};
/** Does the track play something else in every place of the song: a musician, a machine, the older Turing machine, a phrase that runs on over the bars? */
const moves = (p, tr) => {
  if (p.turing?.[tr]?.mode || p.song.some((row) => (p.chains[row[tr]] ?? []).some((x) => x.p !== null && runsOn(p.phrases[x.p])))) return true;
  return [...instsOf(p, tr)].some((i) => p.machines?.[i]?.mode || (p.band?.on && p.band.players[i]?.auto > 0));
};
/** Tracks another one listens to: a sidechain, a GRAIN instrument with a track as its SOURCE. */
const needs = (p, tr) => [
  ...p.fx[chOf(tr)].slots.filter((s) => s.on && s.type === 'sidechain').map((s) => s.params.sidechain?.[0] ?? FX_DEFS.sidechain.ctrl[0].def),
  ...[...instsOf(p, tr)].map((i) => p.instruments[i]).filter((x) => x?.type === 'grain' && x.p.src).map((x) => x.p.src - 1),
];

/**
 * What has to be rendered to freeze these tracks: { q (a song to render), tracks, parts: [{ row (of q), bars, cells:
 * [song rows] }], scale }, or { error }. A track that plays the same wherever its chain stands needs each chain once: it
 * is rendered twice in a row, so that its echoes run over into its own beginning, and then left to ring out. A track
 * with a musician is taken as it sounds in every row of the song, also where only its last notes ring.
 */
export function planFreeze(p, tracks) {
  if (!p.song.some((row) => tracks.some((t) => row[t] !== null))) return { error: 'NOTHING ON THIS TRACK' };
  const q = JSON.parse(JSON.stringify(p)), alive = tracks.some((t) => moves(p, t)), parts = new Map();
  p.song.forEach((row, r) => {
    const cids = tracks.map((t) => row[t]), none = cids.every((c) => c === null);
    if (alive ? row.every((c) => c === null) : none) return;
    const bars = alive || tracks.length > 1 ? rowBars(p, r) : chainBars(p, cids[0]), key = alive ? `r${r}` : `${cids}:${bars}`;
    if (!parts.has(key)) parts.set(key, { row: r, bars, cells: [] });
    parts.get(key).cells.push(r);
  });
  const list = [...parts.values()];
  if (!alive) {
    // only the rows that are needed, and nobody else but whom these tracks listen to
    const keep = new Set([...tracks, ...tracks.flatMap((t) => needs(p, t))]), none = () => p.song[0].map(() => null);
    const [pid] = free(q.phrases, 1), [cid] = free(q.chains, 1), quiet = none();
    q.phrases[pid] = emptyPhrase();
    q.chains[cid] = emptyChain();
    for (let b = 0; b < 2; b++) q.chains[cid][b].p = pid;
    quiet[tracks[0]] = cid;
    q.song = list.flatMap((x) => { const row = p.song[x.row].map((c, t) => (keep.has(t) ? c : null)); return [row, [...row], [...quiet]]; });
    while (q.song.length < p.song.length) q.song.push(none());
    list.forEach((x, i) => { x.row = 3 * i + 1; x.tail = true; });
  }
  // the track's own volume stays a fader; in a group the faders are part of what is frozen
  q.tracks.forEach((t) => { delete t.group; });
  if (tracks.length === 1) q.tracks[tracks[0]].vol = 0xff;
  return { q, tracks, parts: list, scale: tracks.length === 1 ? 1 / conv.level(0xff) : 1 };
}

/**
 * The sound of a part out of the render: { ch, cuts (0..1, where each bar begins), secs }, or null when it is silent.
 * marks: { t, row, crow } of every bar in ch, which begins at `start` (s). The last bar holds what rings on after it.
 */
export function cutPart(part, marks, ch, start, sr, gain) {
  const i = marks.findIndex((m) => m.row === part.row && m.crow === 0);
  if (i < 0) return null;
  const at = (k) => Math.min(ch[0].length, Math.round(((marks[k]?.t ?? Infinity) - start) * sr)), a = at(i), z = at(i + part.bars), LOW = 3e-4;
  let end = z;
  if (part.tail) { end = at(i + part.bars + 2); while (end > z && ch.every((d) => Math.abs(d[end - 1]) < LOW)) end--; }
  const out = ch.map((d) => d.slice(a, end).map((v) => v * gain));
  if (!out.some((d) => d.some((v) => Math.abs(v) > LOW))) return null;
  if (end > z) { const n = Math.min(end - z, Math.round(.05 * sr)); for (const d of out) for (let k = 0; k < n; k++) d[d.length - 1 - k] *= k / n; }
  return { ch: out, secs: (end - a) / sr, cuts: Array.from({ length: part.bars }, (_, k) => (at(i + k) - a) / (end - a)) };
}

/** Put the frozen parts into the song: samples[i] = { id, cuts, secs } for plan.parts[i], null for a silent one. Returns null or an error. */
export function applyFreeze(p, plan, samples) {
  const n = samples.filter(Boolean).length, insts = free(p.instruments, n, 1), phr = free(p.phrases, n), chn = free(p.chains, n), to = plan.tracks[0];
  if (insts.length < n || phr.length < n || chn.length < n) return 'NO ROOM FOR THE FROZEN PARTS';
  const f = { tracks: [...plan.tracks], cells: [], fx: {}, vol: {}, tm: {}, ids: { inst: insts, phr, chn }, bpm: p.bpm, secs: Math.round(samples.reduce((a, x) => a + (x?.secs ?? 0), 0)) };
  const name = (plan.name ?? p.tracks[to].name ?? `T${to + 1}`).slice(0, 8);
  let i = 0;
  plan.parts.forEach((part, k) => {
    const x = samples[k], chain = x ? chn[i] : null;
    if (x) {
      p.instruments[insts[i]] = migrateInst({ type: 'sampler', name, sample: x.id, flat: 1, cuts: x.cuts, cutsFor: x.id, p: { ...defaults(SAMPLER_PARAMS), slice: SLICE_FREE, fmode: 0, d: 255, r: 24, vol: UNITY } });
      // (a chain has 16 rows: a longer part gets a phrase of eight bars, a slice on each of its pages)
      const c = emptyChain(), per = part.bars > 16 ? 8 : 1, ph = Array.from({ length: per * PAGE }, emptyStep);
      for (let b = 0; b < per; b++) Object.assign(ph[b * PAGE], { n: 60 + b, v: 127, i: insts[i] });
      p.phrases[phr[i]] = ph;
      for (let b = 0; b < part.bars; b += per) c[b / per] = { ...c[b / per], p: phr[i], t: b };
      p.chains[chain] = c;
      if (p.band) p.band.fixed[phr[i]] = 1;
      i++;
    }
    for (const r of part.cells) for (const t of plan.tracks) { const now = t === to ? chain : null; f.cells.push({ r, t, was: p.song[r][t], now }); p.song[r][t] = now; }
  });
  for (const t of plan.tracks) {
    const c = chOf(t);
    f.fx[c] = p.fx[c].slots.map((s) => !!s.on);
    p.fx[c].slots.forEach((s) => { s.on = false; });
    if (p.turing?.[t]?.mode) { f.tm[t] = p.turing[t].mode; p.turing[t].mode = 0; }
  }
  if (plan.tracks.length > 1) { f.vol[to] = p.tracks[to].vol; p.tracks[to].vol = UNITY; }
  (p.frozen ??= {})[to] = f;
  return null;
}

/** Everything back as it was; cells the user has changed since stay. */
export function unfreeze(p, to) {
  const f = p.frozen?.[to];
  if (!f) return false;
  for (const { r, t, was, now } of f.cells) if (p.song[r]?.[t] === now) p.song[r][t] = was !== null && p.chains[was] ? was : null;
  for (const [c, on] of Object.entries(f.fx)) p.fx[c]?.slots.forEach((s, i) => { if (on[i]) s.on = true; });
  for (const [t, v] of Object.entries(f.vol)) p.tracks[t].vol = v;
  for (const [t, m] of Object.entries(f.tm)) if (p.turing?.[t]) p.turing[t].mode = m;
  // what was made for it goes, unless the user plays it somewhere else by now
  const chains = new Set(p.song.flat());
  for (const id of f.ids.chn) if (!chains.has(id)) delete p.chains[id];
  const phrases = new Set(Object.values(p.chains).flatMap((c) => c.map((x) => x.p)));
  for (const id of f.ids.phr) if (!phrases.has(id)) { delete p.phrases[id]; if (p.band) delete p.band.fixed[id]; }
  const used = new Set(Object.values(p.phrases).flatMap((ph) => ph.map((st) => st.i)));
  for (const id of f.ids.inst) if (!used.has(id)) delete p.instruments[id];
  delete p.frozen[to];
  if (!Object.keys(p.frozen).length) delete p.frozen;
  return true;
}
/** The frozen track a track belongs to (itself, or the one its group went into), or null. */
export const frozenIn = (p, t) => { const k = Object.keys(p.frozen ?? {}).find((x) => p.frozen[x].tracks.includes(t)); return k === undefined ? null : Number(k); };
export function sanitizeFrozen(p) {
  if (p.frozen === undefined) return;
  const ok = (f, k) => p.tracks[k] && Array.isArray(f?.tracks) && f.tracks.every((t) => p.tracks[t]) && Array.isArray(f.cells) && f.fx && f.vol && f.tm && ['inst', 'phr', 'chn'].every((x) => Array.isArray(f.ids?.[x]));
  if (!p.frozen || typeof p.frozen !== 'object') { delete p.frozen; return; }
  for (const [k, f] of Object.entries(p.frozen)) if (!ok(f, k)) delete p.frozen[k];
  if (!Object.keys(p.frozen).length) delete p.frozen;
}
