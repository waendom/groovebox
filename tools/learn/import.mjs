// Importers. Each one turns files of a published data set, or of the groovebox, into sessions (events.mjs).
// They read files that are already on this computer; nothing is downloaded and nothing is sent anywhere.
// No recording goes into a session: only when, how long, how loud and which note or drum.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { place, beatClock, chordOf, check, parseText } from './events.mjs';
import { instOn } from '../../js/state/steps.js';
import { NOTE_OFF } from '../../js/state/notes.js';
import { kitParts, partOfPad } from '../../js/ensemble/drums.js';
import { guessRole, chainRows } from '../../js/ensemble/setup.js';
import { chordsAt } from '../../js/ensemble/harmony.js';

/* ---------- standard MIDI files ---------- */
/** Notes of a MIDI file: { ppq, bpm, meter, notes: [{ tick, dur, n, v (0..1), ch, track }], names }. */
export function readMidi(bytes) {
  const b = Buffer.from(bytes);
  if (b.toString('latin1', 0, 4) !== 'MThd') throw new Error('not a MIDI file');
  const tracks = b.readUInt16BE(10), ppq = b.readUInt16BE(12);
  if (ppq & 0x8000) throw new Error('SMPTE time is not read');
  const notes = [], names = [];
  let at = 8 + b.readUInt32BE(4), bpm = 120, meter = '4/4', tempi = 0;
  for (let t = 0; t < tracks && at + 8 <= b.length; t++) {
    const end = at + 8 + b.readUInt32BE(at + 4);
    if (b.toString('latin1', at, at + 4) !== 'MTrk') { at = end; continue; }
    let p = at + 8, tick = 0, run = 0;
    const open = new Map();
    const vlq = () => { let v = 0, x; do { x = b[p++]; v = v * 128 + (x & 127); } while (x & 128); return v; };
    while (p < end) {
      tick += vlq();
      let s = b[p];
      if (s & 128) { p++; if (s < 0xf0) run = s; } else s = run;
      if (s === 0xff) {
        const type = b[p++], len = vlq();
        if (type === 0x51) { if (!tempi++) bpm = 60000000 / b.readUIntBE(p, 3); } else if (type === 0x58) meter = `${b[p]}/${2 ** b[p + 1]}`; else if (type === 3) names[t] = b.toString('latin1', p, p + len);
        p += len; continue;
      }
      if (s === 0xf0 || s === 0xf7) { p += vlq(); continue; }
      const kind = s >> 4, ch = s & 15, d1 = b[p++], d2 = kind === 12 || kind === 13 ? 0 : b[p++], key = ch * 128 + d1;
      if (kind === 9 && d2) { const x = { tick, dur: ppq / 4, n: d1, v: d2 / 127, ch, track: t }; notes.push(x); (open.get(key) ?? open.set(key, []).get(key)).push(x); }
      else if (kind === 8 || kind === 9) { const x = open.get(key)?.shift(); if (x) x.dur = Math.max(1, tick - x.tick); }
    }
    at = end;
  }
  return { ppq, bpm, meter, tempi, notes: notes.sort((x, y) => x.tick - y.tick), names };
}

/** Drum notes (Roland TD-11 as in the Groove MIDI Dataset, and General MIDI) as parts of our kits. */
export const DRUM_NOTE = { 35: 'k', 36: 'k', 38: 's', 40: 's', 37: 'p', 39: 's', 42: 'h', 22: 'h', 44: 'h', 46: 'o', 26: 'o', 51: 'r', 59: 'r', 53: 'r', 49: 'x', 55: 'x', 57: 'x', 52: 'x', 41: 't', 43: 't', 45: 't', 47: 't', 48: 't', 50: 't', 58: 't', 54: 'c', 56: 'c', 60: 'c', 61: 'c', 62: 'c', 63: 'c', 64: 'c' };
/** A soft stroke on the snare is a ghost note. */
const drumPart = (n, v) => { const p = DRUM_NOTE[n]; return p === 's' && v < .36 ? 'g' : p; };

/** A MIDI file with one role per track or channel: roles { 'track name' or channel number: ROLE }. Channel 10 is drums. */
export function fromMidi(bytes, { id, group = id, context, roles = {}, source = 'OWN', kind = 'midi', sync = true, chords = null } = {}) {
  const m = readMidi(bytes);
  if (m.meter !== '4/4') return null;
  const events = [];
  for (const x of m.notes) {
    const role = roles[m.names[x.track]] ?? roles[x.ch + 1] ?? (x.ch === 9 ? 'DRUMS' : null);
    if (!role) continue;
    const kit = role === 'DRUMS' || role === 'PERC', part = kit ? drumPart(x.n, x.v) : null;
    if (kit && !part) continue;
    events.push({ role, ...place(x.tick / (m.ppq / 4)), n: kit ? null : x.n, part, len: x.dur / (m.ppq / 4), v: x.v });
  }
  return events.length ? check({ id, group, context, source, kind, sync, bpm: m.bpm, chords, events }) : null;
}

const csv = (text) => { const rows = text.split(/\r?\n/).filter(Boolean).map((l) => l.split(',')); const head = rows.shift(); return rows.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i]]))); };

/**
 * Groove MIDI Dataset v1.0.0 (folder with info.csv). One drummer against a metronome: timing, loudness and
 * places, no interplay. context: `by(row)`, by default the first word of the style. Fills are left out.
 */
export function readGroove(dir, { by = (r) => 'GMD ' + r.style.split('/')[0].toUpperCase(), max = Infinity } = {}) {
  const out = [];
  for (const r of csv(readFileSync(join(dir, 'info.csv'), 'utf8'))) {
    if (out.length >= max) break;
    if (r.beat_type !== 'beat' || r.time_signature !== '4-4' || !existsSync(join(dir, r.midi_filename))) continue;
    // the drums are the only track, whatever channel the file names
    const m = fromMidi(readFileSync(join(dir, r.midi_filename)), { id: r.id, group: r.session, context: by(r), roles: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, 'DRUMS'])), source: 'GMD', kind: 'measured MIDI', sync: false });
    if (m) out.push({ ...m, bpm: Number(r.bpm) || m.bpm });
  }
  return out;
}

const seconds = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/).map((l) => Number(l.split(',')[0])).filter((x) => Number.isFinite(x) && x > 0) : []);
/**
 * Jazz Trio Database (folder of tracks, each with beats.csv, piano_/bass_/drums_onsets.csv, optional
 * piano_midi.mid and metadata.json). Onsets come from automatic separation and transcription: which drum
 * was hit and what the bass played is not known, so drums are read as one part (r) and only counted for
 * timing and interplay. All three are on one clock: interplay is counted.
 */
export function readTrios(dir, { by = (m) => 'JTD ' + String(m.bandleader ?? 'TRIO').toUpperCase(), max = Infinity } = {}) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const d = join(dir, name), file = join(d, 'beats.csv');
    if (out.length >= max || !existsSync(file)) continue;
    const meta = existsSync(join(d, 'metadata.json')) ? JSON.parse(readFileSync(join(d, 'metadata.json'), 'utf8')) : {};
    if (meta.time_signature && Number(meta.time_signature) !== 4) continue;
    // beat_number, beat, piano, bass, drums, metre (1..4)
    const rows = readFileSync(file, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split(','));
    let bar = -1;
    const beats = rows.map((r) => { const beat = Math.round(Number(r[5])) - 1; if (beat === 0) bar++; return { t: r[1] === '' ? NaN : Number(r[1]), bar, beat }; }).filter((b) => b.bar >= 0 && b.beat >= 0 && b.beat < 4);
    const clock = beatClock(beats), events = [];
    for (const [role, file2] of [['KEYS', 'piano'], ['BASS', 'bass'], ['DRUMS', 'drums']]) {
      const midi = join(d, 'piano_midi.mid');
      if (role === 'KEYS' && existsSync(midi)) {
        const m = readMidi(readFileSync(midi)), sec = 60 / m.bpm / m.ppq;
        for (const x of m.notes) { const at = clock(x.tick * sec), end = clock((x.tick + x.dur) * sec); if (at !== null) events.push({ role, ...place(at), n: x.n, len: end === null ? 1 : end - at, v: x.v }); }
        continue;
      }
      for (const t of seconds(join(d, file2 + '_onsets.csv'))) { const at = clock(t); if (at !== null) events.push({ role, ...place(at), n: null, part: role === 'DRUMS' ? 'r' : null, len: 1, v: .7 }); }
    }
    if (events.length) out.push(check({ id: name, group: meta.mbz_id ?? name, context: by(meta), source: 'JTD', kind: 'automatic annotation', sync: true, bpm: Number(meta.tempo) || 0, events }));
  }
  return out;
}

/**
 * Weimar Jazz Database (wjazzd.db, SQLite 3). One soloist, transcribed by hand, with the beats and chords
 * of the band: phrases, intervals and timing of a solo. The band itself is not in it, so no interplay.
 */
export async function readSolos(file, { by = (r) => 'WJD ' + String(r.style).toUpperCase(), max = Infinity } = {}) {
  let sqlite;
  try { sqlite = await import('node:sqlite'); } catch { throw new Error('reading wjazzd.db needs Node 22.13 or newer (node:sqlite)'); }
  const db = new sqlite.DatabaseSync(file, { readOnly: true }), out = [];
  const wind = /^(ts|as|ss|bs|tp|tb|cl|bcl|fl|cor|ss|ts-c)$/;
  for (const r of db.prepare('SELECT melid, recordid, performer, title, style, instrument, avgtempo, signature FROM solo_info ORDER BY melid').all()) {
    if (out.length >= max) break;
    if (!String(r.signature).startsWith('4/4')) continue;
    const beats = db.prepare('SELECT onset, bar, beat, chord FROM beats WHERE melid = ? ORDER BY onset').all(r.melid);
    if (beats.length < 8) continue;
    const first = Math.min(...beats.map((b) => b.bar)), clock = beatClock(beats.map((b) => ({ t: b.onset, bar: b.bar - first, beat: b.beat - 1 })));
    const chords = [];
    let now = null;
    for (const b of beats) { const c = chordOf(b.chord); const list = (chords[b.bar - first] ??= []); if (c) { now = c; list.push({ at: (b.beat - 1) * 4, ...c }); } else if (b.beat === 1 && now) list.push({ at: 0, ...now }); }
    const loud = db.prepare('SELECT max(loud_med) AS hi, min(loud_med) AS lo FROM melody WHERE melid = ?').get(r.melid), events = [];
    for (const x of db.prepare('SELECT onset, pitch, duration, loud_med FROM melody WHERE melid = ? ORDER BY onset').all(r.melid)) {
      const at = clock(x.onset), end = clock(x.onset + x.duration);
      if (at !== null && at >= 0) events.push({ role: wind.test(r.instrument) ? 'WINDS' : 'LEAD', ...place(at), n: Math.round(x.pitch), len: end === null ? 1 : Math.max(.2, end - at), v: x.loud_med && loud.hi > loud.lo ? .4 + .5 * (x.loud_med - loud.lo) / (loud.hi - loud.lo) : .7 });
    }
    if (events.length) out.push(check({ id: 'melid ' + r.melid, group: 'record ' + (r.recordid ?? r.melid), context: by(r), source: 'WJD', kind: 'transcription', sync: false, bpm: r.avgtempo, chords, events }));
  }
  db.close();
  return out;
}

/* ---------- songs of the groovebox itself ---------- */
/**
 * A song file or project: what is written, bar by bar through the song. Every track is one player; roles
 * come from the song's band or are guessed from the sound. Notes a musician adds while playing are not
 * written, so they are not in here: save a TAKE first to learn from a jam.
 */
export function fromSong(project, { id = project.name, group = id, context = id, rows = 64 } = {}) {
  const p = project.project ?? project, events = [], chords = [], parts = new Map();
  let bar = 0;
  for (let row = 0; row < rows; row++) {
    const cells = p.song[row] ?? [];
    const len = Math.max(0, ...cells.map((c) => (c === null || !p.chains[c] ? 0 : chainRows(p, c))));
    if (!len) { if (bar) break; continue; }
    for (let b = 0; b < len; b++, bar++) {
const line = [];
      for (let i = 0; i < 16; i++) { const c = chordsAt(p, row, b, i)?.now, last = line.at(-1); if (c && !(last && last.root === c.r && last.name === c.n)) line.push({ at: i, root: c.r, name: c.n }); }
      if (line.length) chords[bar] = line;
      cells.forEach((cid, tr) => {
        const chain = p.chains[cid], cell = chain?.[b % Math.max(1, chainRows(p, cid))], ph = cell && p.phrases[cell.p];
        if (!ph) return;
        ph.forEach((st, i) => {
          if (st.n === null || st.n === NOTE_OFF) return;
          const inst = instOn(ph, i, p.band?.home?.[tr] ?? null), obj = p.instruments[inst];
          if (!obj) return;
          const kit = obj.type === 'kit', role = p.band?.players?.[inst]?.role ?? guessRole(p, inst, [st.n + cell.t]);
          if (kit && !parts.has(inst)) parts.set(inst, p.band?.players?.[inst]?.kit ?? kitParts(obj));
          let gap = 1;
          while (i + gap < 16 && ph[i + gap].n === null) gap++;
          for (const x of [st, ...(st.notes ?? [])]) {
            const n = x.n + cell.t, len16 = x.len ?? st.len;
            events.push({ role, bar, pos: i, off: st.micro ?? 0, n: kit ? null : n, part: kit ? partOfPad(parts.get(inst), n - 60) : null, len: len16 ? len16 / 16 : gap, v: (x.v ?? st.v ?? 127) / 127 });
          }
        });
      });
    }
  }
  return check({ id, group, context, source: 'OWN', kind: 'own song', sync: true, bpm: p.bpm, bars: bar, chords: chords.length ? chords : null, events });
}

/** Every session in a folder or file: .txt own examples, .json songs or events, .mid files. */
export function readOwn(path, { context = null, roles = {} } = {}) {
  const files = existsSync(path) && !/\.\w+$/.test(basename(path)) ? readdirSync(path).sort().map((f) => join(path, f)) : [path], out = [];
  for (const f of files) {
    const name = basename(f).replace(/\.\w+$/, '');
    if (f.endsWith('.txt')) out.push(parseText(readFileSync(f, 'utf8'), name));
    else if (f.endsWith('.json')) { const d = JSON.parse(readFileSync(f, 'utf8')); out.push(...(Array.isArray(d) ? d.map(check) : d.events ? [check(d)] : [fromSong(d, { id: name, context: context ?? basename(dirname(f)) })])); }
    else if (/\.midi?$/.test(f)) { const m = fromMidi(readFileSync(f), { id: name, context: context ?? basename(dirname(f)), roles }); if (m) out.push(m); }
  }
  return out;
}
