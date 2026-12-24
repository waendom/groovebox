// The tracks of a song: 8, or 16 in two banks (A: 1 to 8, B: 9 to 16), chosen on PROJECT. The pages show one bank at a
// time, that of the track the cursor is on. Everything with one entry per track has as many entries as p.tracks: the
// columns of p.song, p.turing, p.morphs, p.band.home; the channels of bank B stand behind those of the first eight (fxdefs.js chOf).
import { defaultTuring } from './turing.js';
import { fillChannels } from './groups.js';
import { chOf, BANK_CH, FX_DEFS } from './fxdefs.js';

export const BANK = 8, MAX_TRACKS = 16;
export const bankFrom = (tr) => Math.floor(tr / BANK) * BANK;
/** The tracks of the bank track tr is in. */
export const bankTracks = (p, tr) => p.tracks.map((_, i) => i).slice(bankFrom(tr), bankFrom(tr) + BANK);
const track = (i) => ({ name: i < BANK ? `TRACK${i + 1}` : `TR${i + 1}`, vol: 0xc0, mute: false, solo: false, swing: null, groove: 0 });

/** Every list per track as long as p.tracks says (8 or 16). Called for every song that is opened. */
export function fitTracks(p) {
  const n = p.tracks.length > BANK ? MAX_TRACKS : BANK;
  while (p.tracks.length < n) p.tracks.push(track(p.tracks.length));
  p.tracks.length = n;
  const fit = (list, make) => { while (list.length < n) list.push(make(list.length)); list.length = n; };
  for (const row of p.song) fit(row, () => null);
  if (p.turing) fit(p.turing, (i) => defaultTuring(i));
  if (p.morphs) fit(p.morphs, () => []);
  if (p.band?.home) fit(p.band.home, () => null);
  fillChannels(p);
}
/** Is anything on the tracks of bank B? */
export const bankUsed = (p) => p.tracks.length > BANK && p.song.some((row) => row.slice(BANK).some((c) => c !== null));
/** 8 or 16 tracks. Bank B only goes when nothing is on it: returns false then. */
export function setTracks(p, n) {
  if (n === p.tracks.length) return true;
  if (n < p.tracks.length) {
    if (bankUsed(p)) return false;
    p.tracks.length = BANK;
    p.fx.length = Math.min(p.fx.length, p.groups ? BANK_CH : 10);
  } else p.tracks.push(track(BANK));
  fitTracks(p);
  return true;
}

/** Two tracks change places with all that is theirs: chains, name, level, effects, macros, musicians, and who listens to them. */
export function swapTracks(p, a, b) {
  const flip = (list) => { if (list) [list[a], list[b]] = [list[b], list[a]]; }, to = (t) => (t === a ? b : t === b ? a : t);
  for (const row of p.song) flip(row);
  flip(p.tracks); flip(p.turing); flip(p.morphs); flip(p.band?.home);
  [p.fx[chOf(a)], p.fx[chOf(b)]] = [p.fx[chOf(b)], p.fx[chOf(a)]];
  for (const c of p.fx) for (const s of c.slots) if (s.params.sidechain) s.params.sidechain[0] = to(s.params.sidechain[0] ?? FX_DEFS.sidechain.ctrl[0].def);
  for (const x of Object.values(p.instruments)) {
    if (x?.type === 'grain' && x.p.src) x.p.src = to(x.p.src - 1) + 1;
    for (const m of x?.mods ?? []) if (m?.p?.src > 0) m.p.src = to(m.p.src - 1) + 1;
  }
  if (p.band && Number.isInteger(p.band.part)) p.band.part = to(p.band.part);
  if (p.frozen) p.frozen = Object.fromEntries(Object.entries(p.frozen).map(([k, f]) => [to(Number(k)), {
    ...f, tracks: f.tracks.map(to), cells: f.cells.map((x) => ({ ...x, t: to(x.t) })), vol: move(f.vol, to), tm: move(f.tm, to), fx: Object.fromEntries(Object.entries(f.fx).map(([c, on]) => [c === String(chOf(a)) ? chOf(b) : c === String(chOf(b)) ? chOf(a) : c, on])),
  }]));
}
const move = (o, to) => Object.fromEntries(Object.entries(o).map(([k, v]) => [to(Number(k)), v]));
