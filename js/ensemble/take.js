// TAKE: the last bars as they were heard become phrases. The band keeps the last two whole bars of every
// track (band.windows); a take writes them into new phrases and new chains, so that what was there stays
// where it is, and what sounded sounds again: no chance, no random note, no musician and no machine
// decides anything a second time. All of it is planned first; what does not fit is said before anything
// is written.
import { emptyPhrase, emptyStep, emptyChain } from '../state/demo.js';
import { NOTE_OFF, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { bandOf } from '../state/band.js';
import { defaultTuring } from '../state/turing.js';
import { PAGE, chainLength, chainBars, chainAt, pagesOf, rowBars } from '../state/phrases.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
/** Commands that have done their work: whether, which and where a step plays is decided now. */
export const DONE = ['CHA', 'NTH', 'RND', 'HOP'];

/** The whole bars that can be taken, newest first. */
export const heardBars = (band) => band.windows.filter((w) => w.full && w.tracks.some(Boolean)).slice(-2).reverse();

/** One recorded step as a step of a phrase that is played with transpose t. null when it does not fit. */
function written(rec, t) {
  const out = emptyStep();
  if (!rec || rec.fired?.skip) return out;
  const { st, transpose, fired } = rec;
  st.fx.forEach((f, i) => { if (f && !DONE.includes(f.c)) out.fx[i] = { ...f }; });
  if (st.locks) out.locks = clone(st.locks);
  if (st.n === NOTE_OFF) { out.n = NOTE_OFF; if (st.micro) out.micro = st.micro; return out; }
  if (st.n === null || !fired) { out.v = st.v; out.i = st.i; return out; }
  const fits = (n) => n >= NOTE_MIN && n <= NOTE_MAX;
  out.n = fired.n - t;
  const loud = st.fx.some((f) => f?.c === 'VOL');
  out.v = loud || (st.v === null && fired.vel === 1) ? st.v : Math.round(fired.vel * 127);
  out.i = rec.inst;
  if (st.len) out.len = st.len;
  if (st.rep) { out.rep = st.rep; if (st.up) out.up = 1; }
  if (st.micro) out.micro = st.micro;
  if (st.notes?.length) out.notes = st.notes.map((x) => ({ n: x.n + transpose - t, v: x.v, len: x.len ?? 16, ...(x.rep ? { rep: x.rep, ...(x.up ? { up: 1 } : {}) } : {}) }));
  if (!fits(out.n) || out.notes?.some((x) => !fits(x.n)) || (out.notes?.length ?? 0) > 7) return null;
  return out;
}
/** A track's bar as a phrase and the transpose its chain row needs (or gets: only). */
export function phraseOf(track, only = null) {
  for (const t of only !== null ? [only] : track.t ? [track.t, 0] : [0]) {
    const ph = emptyPhrase();
    if (track.steps.every((rec, i) => { const st = written(rec, t); if (st) ph[i] = st; return st; })) return { ph, t };
  }
  return null;
}
const nextFree = (o, from, taken) => { for (let i = 0; i < 256; i++) { const id = (from + i) % 256; if (!o[id] && !taken.has(id)) return id; } return null; };

/**
 * What taking bars (oldest first) of some tracks means. at: { row, chain, crow }: the cell the user is in,
 * for a loop that is not the song. Returns { phrases: [{ id, ph, from }], chains: [{ id, rows, from }],
 * cells: [{ row, tr, chain }], fixed: [phrase ids], tracks } or { error, copy } (copy: it would fit in a
 * copy of the song without its unused phrases).
 */
export function planTake(p, bars, tracks, at = {}) {
  const phrases = [], chains = [], cells = [], usedP = new Set(), usedC = new Set();
  let need = 0, needC = 0, full = false;
  const done = [];
  for (const tr of tracks) {
    const mine = bars.filter((w) => w.tracks[tr]);
    if (!mine.length) continue;
    // bars by the chain that played them: one new chain for each
    const groups = new Map();
    for (const w of mine) {
      const t = w.tracks[tr], row = t.live ? t.live.row : w.mode === 'song' ? w.row : at.row ?? null;
      const key = `${row}:${t.cid ?? 'p' + t.p}`;
      if (!groups.has(key)) groups.set(key, { row, cid: t.cid, live: t.live, mode: w.mode, list: [] });
      groups.get(key).list.push({ w, t });
    }
    for (const g of groups.values()) {
      const src = g.cid !== undefined && g.cid !== null ? p.chains[g.cid] : null;
      let list, bars = 0;
      if (src) {
        const len = chainLength(src), want = g.mode === 'song' && !g.live ? rowBars(p, g.row) : 0;
        list = src.slice(0, len).map((r) => ({ ...r }));
        // a chain that was played round and round gets rows for every bar of its song row
        while (list.length < 16 && chainBars(p, list) < want) list.push({ ...src[list.length % len] });
        bars = chainBars(p, list);
      } else { list = [{ p: g.list[0].t.p, t: 0 }]; bars = pagesOf(p.phrases[g.list[0].t.p]); }
      // which row and which page of its phrase a bar is
      const place = (x) => (g.live ? { row: x.t.crow, page: x.t.page ?? 0 } : src ? chainAt(p, list, x.w.crow) ?? { row: 0, page: 0 } : { row: 0, page: x.t.page ?? 0 });
      const same = g.list.length > 1 && new Set(g.list.map((x) => { const { row, page } = place(x); return row * 8 + page; })).size < g.list.length;
      if (same && bars > 1) return { error: 'BOTH BARS ARE THE SAME ROW. TAKE ONE' };
      // the bars of a phrase of several pages go into one copy of it, the page they were played on
      const long = new Map();
      if (!same) for (const x of [...g.list]) {
        const { row, page } = place(x), was = p.phrases[list[row]?.p];
        if (pagesOf(was) < 2) continue;
        const made = phraseOf(x.t, long.get(row)?.t.t ?? null);
        if (!made) { full = 'A STEP CANNOT HOLD ALL THESE NOTES'; continue; }
        if (!long.has(row)) long.set(row, { w: x.w, t: { p: x.t.p, t: made.t }, row, ph: Array.from({ length: pagesOf(was) * PAGE }, (_, i) => clone(was[i % was.length])) });
        long.get(row).ph.splice(page * PAGE, PAGE, ...made.ph);
        g.list.splice(g.list.indexOf(x), 1);
      }
      g.list.push(...long.values());
      g.list.forEach((x, i) => {
        const made = x.ph ? { ph: x.ph, t: x.t.t } : phraseOf(x.t);
        if (!made) { full = 'A STEP CANNOT HOLD ALL THESE NOTES'; return; }
        const text = JSON.stringify(made.ph);
        let hit = phrases.find((y) => y.text === text);
        if (!hit) {
          need++;
          const id = nextFree(p.phrases, (x.t.p + 1) % 256, usedP);
          if (id === null) { full ||= 'NO FREE PHRASE'; return; }
          usedP.add(id);
          phrases.push(hit = { id, ph: made.ph, text, from: x.t.p });
        }
        const r = same ? i : x.row ?? place(x).row;
        list[r] = { p: hit.id, t: made.t };
      });
      needC++;
      const cid = nextFree(p.chains, ((g.cid ?? 0) + 1) % 256, usedC);
      if (cid === null) { full ||= 'NO FREE CHAIN'; continue; }
      usedC.add(cid);
      chains.push({ id: cid, rows: list, from: g.cid ?? null });
      if (g.row !== null && (g.live || g.mode === 'song' || p.song[g.row]?.[tr] === g.cid || p.song[g.row]?.[tr] === null)) cells.push({ row: g.row, tr, chain: cid, live: !!g.live });
      done.push({ tr, chain: cid, phrases: list.map((r) => r.p) });
    }
  }
  if (full) return { error: full, need, copy: full !== 'A STEP CANNOT HOLD ALL THESE NOTES' && roomFor(p, need, needC) };
  if (!phrases.length) return { error: 'NOTHING WAS PLAYED THERE' };
  return { phrases, chains, cells, fixed: phrases.map((x) => x.id), tracks: done };
}

/** Write a planned take. The musicians and machines leave the new phrases alone. */
export function applyTake(p, plan) {
  const b = bandOf(p);
  for (const x of plan.phrases) {
    p.phrases[x.id] = clone(x.ph);
    if (p.motion?.[x.from]) p.motion[x.id] = clone(p.motion[x.from]);
    b.fixed[x.id] = 1;
  }
  for (const x of plan.chains) { const c = emptyChain(); x.rows.forEach((r, i) => { c[i] = { p: r.p, t: r.t }; }); p.chains[x.id] = c; }
  for (const x of plan.cells) p.song[x.row][x.tr] = x.chain;
}

/** Phrases and chains the song uses. */
function inUse(p) {
  const c = new Set(p.song.flat().filter((x) => x !== null)), ph = new Set();
  for (const id of c) for (const r of p.chains[id] ?? []) if (r.p !== null) ph.add(r.p);
  return { c, ph };
}
const roomFor = (p, need, needC) => { const u = inUse(p); return u.ph.size + need <= 256 && u.c.size + needC <= 256; };
/** A copy of the song without the phrases and chains no track plays, so a take finds room. */
export function roomyCopy(p) {
  const x = clone(p), u = inUse(p);
  for (const id of Object.keys(x.phrases)) if (!u.ph.has(Number(id))) delete x.phrases[id];
  for (const id of Object.keys(x.chains)) if (!u.c.has(Number(id))) delete x.chains[id];
  x.name = `${p.name}`.slice(0, 10).trimEnd() + ' 2';
  return x;
}

/** The bars as a small song of their own, for listening: the same steps, nobody decides. */
export function takeSong(p, bars, tracks) {
  const x = { ...p, band: undefined, machines: undefined, turing: p.tracks.map((_, i) => defaultTuring(i)), phrases: {}, chains: {}, motion: {}, song: [Array(p.tracks.length).fill(null)] };
  let id = 0;
  for (const tr of tracks) {
    const c = emptyChain();
    let any = false;
    bars.forEach((w, i) => {
      const t = w.tracks[tr], made = t && phraseOf(t);
      const pid = id++;
      x.phrases[pid] = made ? made.ph : emptyPhrase();
      c[i] = { p: pid, t: made?.t ?? 0 };
      if (made) { any = true; if (p.motion?.[t.p]) x.motion[pid] = p.motion[t.p]; }
    });
    if (any) { x.chains[tr] = c; x.song[0][tr] = tr; }
  }
  return x;
}

/** What a musician played in the bars, to be repeated from now on: { bars } for player.lock, or null. */
export function lockOf(bars, tr, inst) {
  let any = false;
  const list = bars.map((w) => Array.from({ length: 16 }, (_, i) => {
    const rec = w.tracks[tr]?.steps[i];
    if (!rec?.gen || !rec.fired || rec.fired.skip || (rec.st.n !== NOTE_OFF && rec.inst !== inst)) return null;
    if (rec.st.n === NOTE_OFF) return { n: NOTE_OFF, fx: [null, null, null] };
    any = true;
    const { st, fired, transpose } = rec, out = { n: fired.n, v: st.v, fx: st.fx.map((f) => (f ? { ...f } : null)) };
    if (st.notes) out.notes = st.notes.map((x) => ({ n: x.n + transpose, v: x.v }));
    if (st.len) out.len = st.len;
    if (st.micro) out.micro = st.micro;
    if (!st.len) { let d = 1; while (i + d < 16 && w.tracks[tr].steps[i + d]?.st.n !== NOTE_OFF) d++; out.off = d; }
    return out;
  }));
  return any ? { bars: list } : null;
}
