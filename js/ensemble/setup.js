// Setting a band up: who could play what in this song, a ready-made band over it, a song of its own.
// Everything here plans first and writes only when all of it fits.
import { emptyProject, emptyPhrase, emptyChain } from '../state/demo.js';
import { bandOf, defaultPlayer, dropPlayer, freeUid, defaultBand } from '../state/band.js';
import { defaultConductor } from './form.js';
import { styleOf } from './styles.js';
import { ENGINE, KNOBS, ORDER, factoryProfiles } from './profiles.js';
import { keyRange } from '../state/acoustic.js';
import { NOTE_OFF } from '../state/notes.js';
import { mod12 } from './harmony.js';
import { kitParts } from './drums.js';
import { rowBars } from '../state/phrases.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const isNote = (st) => st.n !== null && st.n !== NOTE_OFF;
export const chainRows = (p, cid) => { let last = 0; p.chains[cid]?.forEach((x, i) => { if (x.p !== null) last = i + 1; }); return last; };

/** The block of song rows with chains around `row` (or the first one of the song): { from, to } or null. */
export function blockOf(p, row) {
  const has = (r) => (p.song[r] ?? []).some((c) => c !== null);
  if (!has(row)) row = p.song.findIndex((_, r) => has(r));
  if (row < 0) return null;
  let from = row, to = row;
  while (from > 0 && has(from - 1)) from--;
  while (has(to + 1)) to++;
  return { from, to };
}
export { rowBars };

/** The instruments of a track in a block, with the notes written for each: [{ inst, notes, hits }]. */
export function trackInsts(p, tr, block) {
  const found = new Map();
  if (!block) return [];
  for (let r = block.from; r <= block.to; r++) {
    const cid = p.song[r][tr];
    if (cid === null) continue;
    for (const row of p.chains[cid] ?? []) {
      let i = null;
      for (const st of (row.p === null ? [] : p.phrases[row.p]) ?? []) {
        i = st.i ?? i;
        if (i === null) continue;
        if (!found.has(i)) found.set(i, { inst: i, notes: [] });
        if (isNote(st)) for (const x of [st, ...(st.notes ?? [])]) found.get(i).notes.push(x.n + row.t);
      }
    }
  }
  return [...found.values()];
}

/** What an instrument most likely does in a band, from its type, its name and the notes written for it. */
export function guessRole(p, inst, notes = []) {
  const x = p.instruments[inst];
  if (!x) return null;
  if (x.type === 'grain') return 'TEXTURE';
  if (x.type === 'kit') { const k = kitParts(x); return k.k.length || k.s.length ? 'DRUMS' : 'PERC'; }
  const name = (x.name ?? '').toUpperCase();
  const mean = notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null;
  if (/BASS|SUB|REESE|808|WALKING|UPRIGHT|FINGER|PICKED|FRETLESS|TUBA/.test(name)) return 'BASS';
  if (/PAD|WARM/.test(name)) return 'PAD';
  if (/STRING|ENSEMBLE|CELLO/.test(name)) return 'STRINGS';
  if (/PIANO|ORGAN|GRAND|FELT|CLAV|CHORD|STAB/.test(name)) return 'KEYS';
  if (/GTR|NYL|STEEL|GUITAR/.test(name)) return 'GUITAR';
  if (/BRASS|HORN|TROMB/.test(name)) return 'WINDS';
  if (mean !== null && mean < 46) return 'BASS';
  const range = keyRange(x);
  if (range && range[1] < 60) return 'BASS';
  return 'LEAD';
}

/** Give an instrument a role (null takes it away). tr: the track it plays where nothing names an instrument. */
export function assign(p, inst, role, { prof = null, tr = null, knobs = null } = {}) {
  const b = bandOf(p);
  if (!role) { dropPlayer(b, inst); return null; }
  const old = b.players[inst];
  if (old && old.role === role) { if (prof) old.prof = prof; Object.assign(old, knobs ?? {}); }
  else b.players[inst] = { ...defaultPlayer(role, old?.uid ?? freeUid(b), prof), ...(old ? Object.fromEntries(Object.keys(KNOBS).map((k) => [k, old[k]])) : {}), ...(knobs ?? {}) };
  if (tr !== null) b.home[tr] = inst;
  return b.players[inst];
}
/** The next or previous profile of the player's role, the user's own ones after the built-in ones. */
export function profileList(p, role, mine = []) {
  const own = Object.entries(p.band?.profiles ?? {}).filter(([, x]) => x.role === role).map(([id, x]) => ({ id, name: x.name, own: true }));
  const more = mine.filter((x) => x.role === role && !own.some((y) => y.id === x.id)).map((x) => ({ ...x, own: true, stored: true }));
  return [...factoryProfiles(role), ...own, ...more];
}

/** The players in the order they decide, with their instruments: [{ inst, role, uid }]. */
export const roster = (p) => Object.entries(p.band?.players ?? {}).map(([i, x]) => ({ inst: Number(i), role: x.role, uid: x.uid })).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.uid - b.uid);

/** Who gets a track first when there are not enough: the pulse, the bass, the harmony, the line, then the colours. */
export const FIRST = ['DRUMS', 'BASS', 'KEYS', 'LEAD', 'GUITAR', 'PERC', 'WINDS', 'PAD', 'TEXTURE', 'ARP', 'STRINGS'];
const freeIds = (o, n, from = 0) => { const out = []; for (let i = from; i < 256 && out.length < n; i++) if (!o[i]) out.push(i); return out; };

/**
 * What a ready-made band needs in this song: which parts that are there take which role, which new
 * instruments, phrases, chains and tracks the others get. { use: [{ player, inst, tr }], add: [{ player,
 * tr, inst, phrase, chains }], left: [player] } or { error }.
 */
export function planBand(p, id, row = 0) {
  const style = styleOf(id);
  if (!style) return { error: 'NO SUCH BAND' };
  const block = blockOf(p, row) ?? { from: 0, to: 0 };
  const parts = [];
  for (let tr = 0; tr < p.tracks.length; tr++) for (const x of trackInsts(p, tr, blockOf(p, row))) parts.push({ ...x, tr, role: p.band?.players[x.inst]?.role ?? guessRole(p, x.inst, x.notes) });
  for (let tr = 0; tr < p.tracks.length; tr++) { const h = p.band?.home[tr]; if (h != null && p.instruments[h] && !parts.some((x) => x.tr === tr)) parts.push({ inst: h, notes: [], tr, role: p.band.players[h]?.role ?? guessRole(p, h) }); }
  const used = new Set(), tracks = new Set(parts.map((x) => x.tr)), use = [], add = [], left = [];
  // the parts that are there first: the same role, else one played the same way
  for (const same of [(a, b) => a === b, (a, b) => ENGINE[a] === ENGINE[b]]) for (const pl of style.players) {
    if (use.some((x) => x.player === pl)) continue;
    const hit = parts.find((x) => !used.has(x.inst) && same(x.role, pl.role));
    if (hit) { used.add(hit.inst); use.push({ player: pl, inst: hit.inst, tr: hit.tr, written: hit.notes.length }); }
  }
  const free = p.tracks.map((_, i) => i).filter((tr) => !tracks.has(tr) && Array.from({ length: block.to - block.from + 1 }, (_, i) => p.song[block.from + i][tr]).every((c) => c === null));
  const need = style.players.filter((pl) => !use.some((x) => x.player === pl));
  const short = need.length > free.length; // (else the tracks stand in the band's own order)
  if (short) need.sort((a, b) => FIRST.indexOf(a.role) - FIRST.indexOf(b.role));
  const lengths = [...new Set(Array.from({ length: block.to - block.from + 1 }, (_, i) => Math.min(16, blockOf(p, row) ? rowBars(p, block.from + i) : style.chords.len)))];
  const insts = freeIds(p.instruments, need.length, 1), phrases = freeIds(p.phrases, need.length), chains = freeIds(p.chains, need.length * lengths.length);
  need.forEach((pl) => {
    if (!free.length || !insts.length || !phrases.length || chains.length < lengths.length) { left.push(pl); return; }
    add.push({ player: pl, tr: free.shift(), inst: insts.shift(), phrase: phrases.shift(), chains: Object.fromEntries(lengths.map((n) => [n, chains.shift()])) });
  });
  if (!use.length && !add.length) return { error: 'NO FREE TRACK AND NO PART FOR THE BAND' };
  return { style, block, use, add, left, written: parts.some((x) => x.notes.length) };
}

/** The roles of a style's links as instruments; the links of players that are missing fall away. */
export function linksFor(style, who) {
  return style.links.filter(([a, b]) => who[a] != null && who[b] != null && who[a] !== who[b]).map(([a, b, how, amt, win]) => ({ a: who[a], b: who[b], how, amt, win, on: 1 }));
}
/** A progression in the song's key: { len, list }. */
export function chordsFor(style, key) {
  const move = key?.scale ? key.root - style.tonic : 0;
  return { len: style.chords.len, list: style.chords.list.map((t, i) => { const [r, n] = t.split(' '); return t ? { at: i * 16, r: mod12(Number(r) + move), n } : null; }).filter(Boolean) };
}

/** Put a planned band into the song. Written phrases stay as they are; their musicians play around them. */
export function applyBand(p, plan) {
  const { style, block, use, add } = plan;
  const b = bandOf(p), who = {};
  const had = Object.keys(b.players).length > 0, fresh = !plan.written && !had;
  for (const x of add) {
    p.instruments[x.inst] = x.player.sound();
    p.phrases[x.phrase] = emptyPhrase();
    for (const [n, cid] of Object.entries(x.chains)) { const c = emptyChain(); for (let i = 0; i < Number(n); i++) c[i].p = x.phrase; p.chains[cid] = c; }
    const has = (r) => p.song[r].some((c) => c !== null);
    const any = has(block.from);
    for (let r = block.from; r <= block.to; r++) p.song[r][x.tr] = x.chains[Math.min(16, any ? rowBars(p, r) : style.chords.len)] ?? Object.values(x.chains)[0];
    p.tracks[x.tr].name = x.player.role.slice(0, 8);
    p.tracks[x.tr].vol = x.player.vol;
  }
  for (const x of [...use, ...add]) {
    assign(p, x.inst, x.player.role, { prof: x.player.prof, tr: x.tr, knobs: x.player.knobs });
    who[x.player.role] = x.inst;
  }
  // a granular sound that hears a track hears the one who sings, else whoever leads
  const on = Object.fromEntries([...use, ...add].map((x) => [x.player.role, x.tr])), sung = on.LEAD ?? on.WINDS ?? on.KEYS;
  if (who.TEXTURE != null && sung !== undefined && p.instruments[who.TEXTURE].type === 'grain' && p.instruments[who.TEXTURE].p.src) p.instruments[who.TEXTURE].p.src = sung + 1;
  // links between players of this band are the band's; links of others stay
  const mine = new Set(Object.values(who));
  b.links = [...b.links.filter((l) => !(mine.has(l.a) && mine.has(l.b))), ...linksFor(style, who)];
  if (fresh) { p.bpm = style.bpm; if (!p.key?.scale) p.key = { ...style.key }; }
  const tonal = fresh || p.key?.scale;
  if (tonal && !Object.keys(b.chords).some((r) => r >= block.from && r <= block.to)) b.chords[block.from] = chordsFor(style, p.key?.scale ? p.key : style.key);
  if (!b.play || !had) b.play = 2;
  // (DEEP: the band plans its own way; the conductor is for whoever wants another one)
  if (style.cond && b.play < 2 && !b.cond.on) b.cond = { ...defaultConductor(), ...b.cond, ...style.cond };
  b.style = style.id;
  b.on = 1;
  return who;
}

/** A new song with nothing in it but this band. */
export function bandSong(id) {
  const p = emptyProject(), style = styleOf(id);
  p.instruments = {};
  p.phrases = {};
  p.name = `${id} BAND`.slice(0, 12);
  p.seed = 7;
  p.band = defaultBand(7);
  const plan = planBand(p, id, 0);
  applyBand(p, plan);
  p.master = { ...p.master, verb: 24 };
  if (style.swing) p.swing = style.swing;
  return p;
}
export { STYLES } from './styles.js';
