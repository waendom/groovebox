// The band of a song, p.band. It is only there when the song uses it, so older songs stay as they are.
//   on        the musicians play (1/0); neither this nor play rolls anything again
//   play      they listen to each other: 0 not at all, 1 beat by beat (SIMPLE: songs from before play as they did), 2 also
//             to the whole piece: ideas, room, tension, roles (DEEP: ensemble/story.js, ear.js, motifs.js)
//   mode      REPEAT, EVOLVE, FREE JAM (ensemble/random.js); seed: where all their choices start
//   home      by track: the instrument whose musician plays a track where the phrase names no instrument
//   players   by instrument: { role, prof (profile id), auto, feel, human, skill, energy, expr, vari, harm,
//             open (1: may also reshape written notes), uid (names its random numbers), kit?, lock? }
//   links     who listens to whom: { a, b, how, amt, win, on } (ensemble/listen.js)
//   chords    by song row (ensemble/harmony.js); form: by song row { int, brk, fill, lead, out }
//   cond      the conductor (ensemble/form.js); part: track whose chain says where the chords are (PERFORM)
//   jam       the eight sliders of the JAM page, only there once one was moved (ensemble/jam.js)
//   fixed     phrases that came from a take: nobody adds anything there
//   profiles  the user's profiles these players use: { name, role, base, over }
import { clamp } from './notes.js';
import { ROLES, KNOBS, factoryProfile, factoryProfiles, PROFILE_VERSION } from '../ensemble/profiles.js';
import { PLAY_MODES } from '../ensemble/random.js';
import { defaultConductor, BREAKS } from '../ensemble/form.js';
import { CHORD_NAMES } from '../ensemble/harmony.js';
import { HOWS, WINDOWS } from '../ensemble/listen.js';
import { setKnob } from './turing.js';
import { sanitizeJam } from '../ensemble/jam.js';

export const HARMS = ['FOLLOW', 'OWN KEY', 'IGNORE'];

export function defaultBand(seed = 1, tracks = 8) {
  return { on: 0, play: 2, mode: 'EVOLVE', seed, style: null, home: Array(tracks).fill(null), players: {}, links: [], chords: {}, form: {}, cond: defaultConductor(), part: null, fixed: {}, profiles: {}, v: PROFILE_VERSION };
}
/** The band, made when something is set up for the first time. */
export const bandOf = (p) => (p.band ??= defaultBand(p.seed ?? 1, p.tracks.length));

export const defaultPlayer = (role, uid, prof = null) => ({ role, prof: prof ?? factoryProfiles(role)[0].id, ...KNOBS, harm: 'FOLLOW', open: 0, uid });
/** A number no other player has. */
export function freeUid(band) {
  let n = 1;
  const used = new Set(Object.values(band.players).map((x) => x.uid));
  while (used.has(n)) n++;
  return n;
}

/** The profile a player uses, ready to play: a built-in one, or the user's (its base with their changes). */
export function profileOf(p, player) {
  const own = p.band?.profiles?.[player.prof];
  if (own) return { ...(factoryProfile(own.base) ?? factoryProfiles(player.role)[0]), ...own.over, id: player.prof, name: own.name, from: 'YOURS' };
  return factoryProfile(player.prof) ?? factoryProfiles(player.role)[0];
}

/** Links to or from an instrument that is gone go with it. */
export function dropPlayer(band, inst) {
  delete band.players[inst];
  band.links = band.links.filter((l) => l.a !== inst && l.b !== inst);
  band.home = band.home.map((x) => (x === inst ? null : x));
  for (const f of Object.values(band.form)) { if (f.lead === inst) delete f.lead; if (f.fill === inst) delete f.fill; if (f.out) { f.out = f.out.filter((x) => x !== inst); if (!f.out.length) delete f.out; } }
}

const int = (v, lo, hi, def) => (Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : def);
/** Stored bands: everything in its range, nothing that points at something that is not there. */
export function sanitizeBand(p) {
  const b = p.band;
  if (b === undefined) return;
  if (!b || typeof b !== 'object' || Array.isArray(b)) { delete p.band; return; }
  const d = defaultBand(p.seed ?? 1), has = (i) => Number.isInteger(i) && !!p.instruments?.[i];
  b.play ??= 1; // (a band from before)
  b.mode ??= 'REPEAT';
  for (const k of Object.keys(d)) if (b[k] === undefined || b[k] === null) b[k] = d[k];
  b.on = b.on ? 1 : 0;
  b.play = int(b.play, 0, 2, 1);
  if (!PLAY_MODES.includes(b.mode)) b.mode = 'REPEAT';
  b.seed = int(b.seed, 0, 0x7fffffff, 1);
  b.home = Array.from({ length: p.tracks?.length ?? 8 }, (_, i) => (has(b.home[i]) ? b.home[i] : null));
  for (const [id, x] of Object.entries(b.players)) {
    if (!has(Number(id)) || !ROLES.includes(x?.role)) { delete b.players[id]; continue; }
    if (!(b.profiles[x.prof] || factoryProfile(x.prof))) x.prof = factoryProfiles(x.role)[0].id;
    for (const [k, def] of Object.entries(KNOBS)) x[k] = int(x[k], k === 'feel' ? -50 : 0, k === 'feel' ? 50 : 100, def);
    if (!HARMS.includes(x.harm)) x.harm = 'FOLLOW';
    x.open = x.open ? 1 : 0;
    if (!Number.isInteger(x.uid)) x.uid = freeUid(b);
    if (x.lock !== undefined && !(Array.isArray(x.lock?.bars) && x.lock.bars.length && x.lock.bars.every((bar) => Array.isArray(bar) && bar.length === 16))) delete x.lock;
  }
  b.links = (Array.isArray(b.links) ? b.links : []).filter((l) => l && l.a !== l.b && has(l.a) && has(l.b)).slice(0, 48)
    .map((l) => ({ a: l.a, b: l.b, how: int(l.how, 0, HOWS.length - 1, 0), amt: int(l.amt, 0, 100, 50), win: int(l.win, 0, WINDOWS.length - 1, 1), on: l.on === 0 ? 0 : 1 }));
  for (const [row, c] of Object.entries(b.chords)) {
    const list = (Array.isArray(c?.list) ? c.list : []).filter((x) => Number.isInteger(x?.at) && x.at >= 0 && x.at < 256 && CHORD_NAMES.includes(x.n)).map((x) => ({ at: x.at, r: ((x.r | 0) % 12 + 12) % 12, n: x.n }));
    if (!list.length || !(row >= 0 && row < 64)) delete b.chords[row];
    else b.chords[row] = { len: int(c.len, 1, 16, 4), list: list.sort((x, y) => x.at - y.at) };
  }
  for (const [row, f] of Object.entries(b.form)) {
    const o = {};
    if (Number.isFinite(f?.int)) o.int = int(f.int, 0, 100, 60);
    if (BREAKS.includes(f?.brk)) o.brk = f.brk;
    if (has(f?.lead)) o.lead = f.lead;
    if (has(f?.fill) || f?.fill === -1) o.fill = f.fill;
    if (Array.isArray(f?.out) && f.out.some(has)) o.out = f.out.filter(has);
    if (Object.keys(o).length && row >= 0 && row < 64) b.form[row] = o; else delete b.form[row];
  }
  b.cond = { ...d.cond, ...b.cond, on: b.cond.on ? 1 : 0, change: int(b.cond.change, 0, 100, 50), len: int(b.cond.len, 2, 16, 8), reg: int(b.cond.reg, 0, 0xffff, d.cond.reg) };
  setKnob(b.cond, b.cond.knob ?? 100);
  sanitizeJam(b, int);
  if (!(Number.isInteger(b.part) && b.part >= 0 && b.part < (p.tracks?.length ?? 8))) b.part = null;
  for (const pid of Object.keys(b.fixed)) if (!p.phrases?.[pid]) delete b.fixed[pid];
}
