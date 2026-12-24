// Factory songs under PROJECT/LEARN/DEMOS, for everyone. Four original pieces that together use every feature
// of the app (tests/suite.js `demoCoverageTest` checks it):
//   DUSTY CRATES  boom bap, 89 BPM, C minor: SAMPLE pads, chord chops (sampler, REV), sliced break (8),
//                 E.PIANO (FM), MacrySyn FORMANT with a table and HARMONIC, a bass ducked by a TRIG mod,
//                 grooves and track swing, motion, lo-fi effects, BACKSPIN and DOWNER switched by FXO
//   VELVET HOUR   psychedelic funk, 108 BPM, E dorian: organ chords (CHD), arpeggio with a TIC 00 table
//                 and chain transpose, MacrySyn VA lead (slides, vibrato, mods), MacrySyn CHORD, brass,
//                 a sliced stab (4, band pass), a Turing machine (FREE) on percussion, wah, phaser
//   ROLLING SOUL  jungle, 172 BPM, F minor: break on its own slice points (FREE) with RET, OFS, HOP and
//                 STUTTER, a kit table for snare rolls, reese with mods, side-chained pad, SWARM, NOISE
//   NIGHT BUS     late-night house, 118 then 122 BPM (TPO), A minor: acid bass with a table and four
//                 mods, KEY chords over chain transposes, Turing machine (PITCH) on the lead, FOLD, FM
//                 marimba, a BRANCH blip, 16 chops with LOOPER, a reversed riser, TAPE STOP at the end
// Numbered as a good example (byTrack): track 1 uses chains, phrases and instruments 10–19, track 2
// 20–29 and so on; what several tracks share keeps the number of the leftmost one (a kit for kick and
// hats is 10). Each song has one track that is not drums and runs through the whole song on one chain
// of one phrase with transposes (the tour goes down it, the playhead always in view): DUSTY CRATES
// KEYS, VELVET HOUR KEYS, ROLLING SOUL PAD, NIGHT BUS CHORDS.
// A held sound ends where its track falls silent (endBeforeSilence), also at the loop back to the start.
// A first visit (no autosave yet) and RANDOM on DEMOS open one of the four at random. The old NIGHT BUS
// (`createDemo` in demo.js) stays the test fixture for `?test` pages.
import { ph, emptyProject, emptyChain } from './demo.js';
import { synthPreset, kitPreset, samplerPreset, macryPreset, fmPreset } from './presets.js';
import { realPad } from './realdrums.js';
import { defaultFx, fxSlot } from './fxdefs.js';
import { defaults, DRUM_PARAMS, DRUM_SAMPLE, FM_ALGOS } from './schema.js';
import { modSlot } from './mods.js';
import { emptyTableRow } from './migrate.js';
import { defaultGrooves } from './groove.js';
import { defaultTuring } from './turing.js';
import { parseNote, NOTE_OFF } from './notes.js';

/* ---------------- helpers ---------------- */
const songRows = (rows) => { const s = Array.from({ length: 64 }, () => Array(8).fill(null)); rows.forEach((r, i) => { s[i] = r; }); return s; };
/** Tracks: names, volumes and per track { swing, groove }. */
const trackList = (names, vols = [], extra = {}) => names.map((name, i) => ({ name, vol: vols[i] ?? 0xc0, mute: false, solo: false, swing: null, groove: 0, ...(extra[i] ?? {}) }));
/** Effects: [channel, slot, type, values, on = true]. */
const effects = (list) => { const fx = defaultFx(); for (const [ch, slot, type, values, on = true] of list) fx[ch].slots[slot] = fxSlot(type, on, values); return fx; };
/** A chain from phrase ids or [phrase, transpose] pairs; null leaves a row empty. */
const chain = (...rows) => { const c = emptyChain(); rows.forEach((r, i) => { if (Array.isArray(r)) { c[i].p = r[0]; c[i].t = r[1]; } else c[i].p = r; }); return c; };
/** Steps every `every` from `from`, built by f(step). */
const steps = (from, every, f) => { const o = {}; for (let s = from; s < 16; s += every) { const v = f(s); if (v) o[s] = v; } return o; };
/** Modulation amount byte from a signed percentage (128 = 0 %). */
const amt = (pct) => Math.max(0, Math.min(255, 128 + Math.round((pct / 100) * 127)));
/** An instrument with modulators: [slot, type, dest, percent, values]. */
function withMods(inst, list) {
  inst.mods ??= [modSlot('ahd', 'volume'), modSlot('lfo', 'cutoff'), modSlot('off', 'pitch'), modSlot('off', 'pan')];
  for (const [slot, type, dest, pct, values] of list) inst.mods[slot] = modSlot(type, dest, amt(pct), values);
  return inst;
}
/** An instrument table: TABLE TIC and rows { row: 'N V FX FX FX' } (N signed hex, -- for no volume). */
function withTable(inst, tic, rows) {
  const tb = { rows: Array.from({ length: 16 }, emptyTableRow) };
  for (const [r, str] of Object.entries(rows)) {
    const [n, v, ...fx] = str.split(/\s+/);
    const row = tb.rows[+r];
    row.n = parseInt(n, 16) & 255;
    row.v = v && v !== '--' ? parseInt(v, 16) : null;
    fx.forEach((f, k) => { if (f && f !== '---') row.fx[k] = { c: f.slice(0, 3), a: parseInt(f.slice(3), 16) }; });
  }
  inst.tic = tic;
  inst.table = tb;
  return inst;
}
const named = (inst, name, p = {}) => { inst.name = name; inst.p = { ...inst.p, ...p }; return inst; };
/** A kit of single sounds, in this order on the pads. */
const padsOf = (...sounds) => ({ type: 'kit', name: 'KIT', p: { cutoff: 255, reso: 0 }, pads: sounds.map((s) => { const { label, ...pad } = realPad(s); return pad; }) });
/** A SAMPLE pad (SP-404 style) playing a sample of the library; TUNE 128 = as recorded, DECAY FF = whole. */
const samplePad = (name, sample, p = {}) => ({ name, model: DRUM_SAMPLE, route: 0, choke: 0, sample, p: { ...defaults(DRUM_PARAMS), tune: 128, decay: 255, ...p } });
/** A Turing machine: mode 1 = PITCH (the phrase's rhythm), 2 = FREE (its own gates); knob 100 = locked. */
const turing = (tr, mode, recv, values) => { const tm = { ...defaultTuring(tr), mode, recv, ...values }; tm.rnd = 100 - Math.abs(tm.knob); tm.dbl = tm.knob < 0 ? 1 : 0; return tm; };
const turings = (list) => Array.from({ length: 8 }, (_, i) => list[i] ?? defaultTuring(i));

/**
 * Numbers by track: chains, phrases and instruments of track 1 become 10–19, of track 2 20–29 … in the
 * order they come up; one that several tracks share gets the number of the leftmost. Chains and phrases
 * no track uses are dropped. Also renumbers recorded motion (by phrase) and Turing receivers.
 */
function byTrack(p) {
  const maps = { c: {}, p: {}, i: {} };
  const count = { c: Array(8).fill(0), p: Array(8).fill(0), i: Array(8).fill(0) };
  const take = (kind, t, id) => {
    if (id === null || id === undefined || maps[kind][id] !== undefined) return;
    if (count[kind][t] >= 10) throw new Error(`${p.name}: track ${t + 1} has more than 10 ${kind}`);
    maps[kind][id] = (t + 1) * 16 + count[kind][t]++;
  };
  const chainsOf = (t) => [...new Set(p.song.map((r) => r[t]).filter((v) => v !== null))];
  const phrasesOf = (t) => [...new Set(chainsOf(t).flatMap((c) => p.chains[c].map((r) => r.p).filter((v) => v !== null)))];
  for (let t = 0; t < 8; t++) chainsOf(t).forEach((c) => take('c', t, c));
  for (let t = 0; t < 8; t++) phrasesOf(t).forEach((ph0) => take('p', t, ph0));
  for (let t = 0; t < 8; t++) phrasesOf(t).forEach((ph0) => p.phrases[ph0].forEach((st) => take('i', t, st.i)));
  p.turing.forEach((tm, t) => take('i', t, tm.recv));
  for (const id of Object.keys(p.instruments)) if (maps.i[id] === undefined) throw new Error(`${p.name}: instrument ${id} is not used`);
  const re = (kind, id) => (id === null || id === undefined ? id : maps[kind][id]);
  p.song = p.song.map((row) => row.map((v) => re('c', v)));
  p.chains = Object.fromEntries(Object.entries(maps.c).map(([old, n]) => [n, p.chains[old].map((r) => ({ ...r, p: re('p', r.p) }))]));
  p.phrases = Object.fromEntries(Object.entries(maps.p).map(([old, n]) => [n, p.phrases[old].map((st) => ({ ...st, i: re('i', st.i) }))]));
  p.instruments = Object.fromEntries(Object.entries(maps.i).map(([old, n]) => [n, p.instruments[old]]));
  p.motion = Object.fromEntries(Object.entries(p.motion ?? {}).filter(([old]) => maps.p[old] !== undefined).map(([old, m]) => [maps.p[old], m]));
  p.turing.forEach((tm) => { tm.recv = re('i', tm.recv) ?? null; });
  return p;
}

function base(name, bpm, swing, key) {
  const b = emptyProject();
  // field order as after migrateProject (turing, then grooves), so a saved and reloaded demo compares equal
  return { ...b, name, bpm, swing, key, seed: 7, motion: {}, master: { ...b.master, verb: 24 }, turing: turings({}), grooves: defaultGrooves() };
}

/* ---------------- DUSTY CRATES (boom bap, C minor) ---------------- */
function dustyCrates() {
  const hats = (open) => steps(0, 1, (s) => (s % 2 === 0 ? (open && s === 14 ? 'F#4 38 01' : `F-4 ${s % 4 ? '2C' : '44'} 01`) : s === 7 || s === 15 ? 'F-4 16 01 CHA80' : null));
  const phrases = {
    0x00: ph({ 0: 'C-4 70 01', 7: 'C-4 30 01', 10: 'C-4 60 01', 13: 'C#4 28 01 CHA80' }),
    0x01: ph({ 0: 'C-4 70 01', 3: 'C-4 38 01', 10: 'C-4 60 01', 11: 'C-4 40 01 CHA80', 15: 'C#4 30 01' }),
    0x02: ph({ 4: 'D-4 70 01', 12: 'D-4 70 01', 15: 'D-4 18 01 CHA60' }),
    // a laid-back rim (DEL) and the STAB sample pad on every second pass (NTH)
    0x03: ph({ 4: 'D-4 70 01', 7: 'C-5 34 01 NTH21', 9: 'D#4 20 01 DEL06', 12: 'D-4 70 01', 14: 'D#4 18 01 CHA80' }),
    0x04: ph(hats(false)),
    0x05: ph(hats(true)),
    // chopped minor-9 chords: Cm9, a Bbm9 pickup; then Fm9, Abm9 and a Gm9 that dips down (PIT) like tape
    0x06: ph({ 0: 'C-3 60 02 FXAA0', 3: 'C-3 40 02 KIL08', 6: 'C-3 50 02 KIL06', 10: 'C-3 58 02', 14: 'A#2 40 02 KIL08' }),
    0x07: ph({ 0: 'F-3 58 02', 3: 'F-3 38 02 KIL08', 6: 'F-3 48 02 KIL06', 10: 'G#2 58 02', 14: 'G-2 40 02', 15: '--- -- -- PITFE' }),
    0x08: ph({ 0: 'C-2 70 03', 6: 'C-2 40 03 KIL08', 7: 'D#2 50 03 GLD10', 10: 'C-2 60 03', 13: 'A#1 50 03', 15: 'OFF' }),
    0x09: ph({ 0: 'F-1 70 03', 6: 'F-1 40 03 KIL08', 7: 'G#1 50 03 GLD10', 10: 'G#1 60 03', 13: 'G-1 55 03 GLD10' }),
    // E.PIANO comping: min7 chords (CHD50, an inversion on the offbeat), vibrato on the last one; the
    // chain plays it as Cm7, then a fourth up as Fm7 (the tour's track: one chain through the song)
    0x0a: ph({ 0: 'C-4 38 04 CHD50', 6: 'C-4 28 04 CHD51 KIL0C', 10: 'C-4 30 04 CHD50 VIB10', 14: '--- -- -- VSL10' }),
    // the break in 8 slices: as recorded, then rearranged with a retrigger and a sample offset (OFS)
    0x0c: ph({ ...steps(0, 2, (s) => `${['C-4', 'C#4', 'D-4', 'D#4', 'E-4', 'F-4', 'F#4', 'G-4'][s / 2]} ${s % 4 ? '20' : '2A'} 05`), 0: 'C-4 2A 05 FXO10' }),
    0x0d: ph({ 0: 'C-4 2A 05', 2: 'C#4 20 05', 4: 'D-4 2A 05', 6: 'C#4 20 05', 8: 'E-4 2A 05', 10: 'F-4 20 05', 12: 'D-4 2A 05 RET02', 14: 'G-4 20 05 OFS40' }),
    // the last bar: BACKSPIN switched on (FXO), off again when the song starts over
    0x0e: ph({ 0: 'C-4 2A 05', 2: 'C#4 20 05', 4: 'D-4 2A 05', 6: 'C#4 20 05', 8: 'E-4 2A 05', 10: 'F-4 20 05', 12: 'D-4 2A 05 FXO11' }),
    0x0f: ph({ 0: '--- -- -- FXO10' }),
    0x10: ph({ 8: 'C-3 50 06' }),
    // MacrySyn FORMANT: its table (TIC 0C) walks root, fifth and octave under each held note
    0x11: ph({ 0: 'C-4 30 07 FXO10', 8: 'D#4 28 07' }),
    0x12: ph({ 0: 'F-3 30 07', 10: 'G#3 28 07', 14: 'G-3 28 07' }),
    0x13: ph({ 0: 'C-4 2C 08', 10: 'C-4 26 08', 14: 'A#3 26 08' }),
    0x14: ph({ 0: 'F-3 2C 08', 10: 'G#3 26 08', 14: 'G-3 26 08' }),
    // into the drop: DOWNER makes the organ sink
    0x15: ph({ 0: 'F-3 2C 08', 10: 'G#3 26 08', 12: '--- -- -- FXO11', 14: 'G-3 26 08' }),
    // intro: the two SAMPLE pads (808 BOOM, vinyl STAB)
    0x16: ph({ 0: 'C#5 50 01', 8: 'C-5 30 01' }),
    0x17: ph({ 4: 'D-4 70 01', 12: 'D-4 60 01 RET02', 13: 'D-4 40 01 RET03', 14: 'D-4 50 01 RET04', 15: 'E-4 60 01' }),
  };
  const chains = {
    0x00: chain(0x00, 0x01), 0x01: chain(0x02, 0x03), 0x02: chain(0x02, 0x17), 0x03: chain(0x04, 0x05), 0x04: chain(0x06, 0x07),
    0x05: chain(0x08, 0x09), 0x06: chain([0x0a, 0], [0x0a, 5]), 0x07: chain(0x0c, 0x0d), 0x08: chain(0x0c, 0x0e), 0x09: chain(0x11, 0x12),
    0x0a: chain(0x13, 0x14), 0x0b: chain(0x13, 0x15), 0x0c: chain(0x16, 0x16), 0x0d: chain(0x0f, 0x0f), 0x0e: chain(0x06, 0x10),
  };
  const kit = kitPreset('LOFI KIT');
  kit.pads[12] = samplePad('STAB', 'F05', { level: 170 });
  kit.pads[13] = samplePad('BOOM', 'F07', { level: 205 });
  const chop = named(samplerPreset('BELL'), 'CHOP CM9', { cutoff: 190 });
  chop.sample = 'F04';
  const rev = named(samplerPreset('BELL'), 'REV CM9', { play: 1, length: 110, cutoff: 180 });
  rev.sample = 'F04';
  const p = {
    ...base('DUSTY CRATES', 89, 62, { root: 0, scale: 2 }),
    song: songRows([
      [0x0c, null, 0x03, 0x04, null, 0x06, 0x0d, 0x09],
      [0x00, 0x01, 0x03, 0x04, 0x05, 0x06, null, 0x09],
      [0x00, 0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x09],
      [0x00, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x0a],
      [null, null, 0x03, 0x0e, null, 0x06, null, 0x0b],
      [0x00, 0x02, 0x03, 0x04, 0x05, 0x06, 0x08, 0x09],
    ]),
    chains,
    phrases,
    // drums on a shuffle groove (01), the break on its own groove (05), the keys with their own swing
    tracks: trackList(['KICK', 'SNARE', 'HATS', 'CHOP', 'BASS', 'KEYS', 'BREAK', 'VOX'], [0xc8, 0xc0, 0xa8, 0xb8, 0xc0, 0xa8, 0x90, 0x98],
      { 0: { groove: 1 }, 1: { groove: 1 }, 2: { groove: 1 }, 5: { swing: 58 }, 6: { groove: 5 } }),
    instruments: {
      0x01: kit,
      // the chop's filter breathes with an LFO (restarted on every note)
      0x02: withMods(chop, [[1, 'lfo', 'cutoff', 30, { shape: 0, trig: 1, rate: 10 }]]),
      // the bass ducks under the kick: a TRIG envelope from track 1 on its volume
      0x03: withMods(synthPreset('FAT BASS'), [[2, 'trig', 'volume', -45, { src: 1, a: 20, h: 40, d: 120 }]]),
      // E.PIANO: harder notes open the filter (TRACKING on velocity)
      0x04: withMods(named(fmPreset('E.PIANO'), 'E.PIANO', { cutoff: 170 }), [[2, 'track', 'cutoff', 40, { tsrc: 1, lo: 0, hi: 127 }]]),
      0x05: samplerPreset('BOOMBAP'),
      0x06: rev,
      0x07: withTable(named(macryPreset('INIT'), 'VOX OOH', { model: 3, harm: 120, timbre: 90, morph: 140, color: 150, decay: 255, vol: 205 }), 0x0c,
        { 0: '00', 1: '07', 2: '0C 60', 3: '07 -- HOP00' }),
      0x08: named(macryPreset('INIT'), 'ORGAN', { model: 4, harm: 60, timbre: 140, morph: 40, color: 170, decay: 255, vol: 150 }),
    },
    fx: effects([
      [0, 0, 'eq', [155, 120, 128]],
      [1, 1, 'reverb', [70, 120, 50]],
      [2, 0, 'cassette', [150, 50, 90]],
      [3, 0, 'lofi', [160, 110, 220]], [3, 1, 'vinyl', [140, 0, 70]],
      [4, 0, 'saturator', [110, 160, 200]],
      [5, 1, 'tapeecho', [140, 100, 90]],
      [6, 0, 'crusher', [170, 170, 120]], [6, 1, 'backspin', [1, 150, 255], false],
      [7, 0, 'reverb', [150, 150, 80]], [7, 1, 'downer', [12, 120, 160], false],
    ]),
    // the chop's LO-FI bits move with the music (recorded knob movement)
    motion: { 0x07: { A0: [160, null, null, null, 140, null, null, null, 120, null, null, null, 140, null, 160, null] } },
  };
  p.grooves[5] = { t: [7, 5, 6, 6] };
  return p;
}

/* ---------------- VELVET HOUR (psychedelic funk, E dorian) ---------------- */
function velvetHour() {
  const hats = (alt) => steps(0, 1, (s) => ((s === 6 || s === 14) && !alt ? 'F#4 34 01 PAN60' : (alt && s === 10 ? 'F#4 34 01 PANA0' : `F-4 ${s % 2 ? '1E' : s % 4 ? '34' : '44'} 01${s % 4 === 3 ? ' RND02' : ''}`)));
  const phrases = {
    // kick and snare share a track (they never fall on the same step)
    0x00: ph({ 0: 'C-4 70 01', 3: 'C-4 40 01', 4: 'D-4 68 01', 6: 'C-4 50 01', 7: 'D-4 18 01 CHA70', 10: 'C-4 60 01', 12: 'D-4 68 01', 15: 'D-4 20 01 CHA70' }),
    0x01: ph({ 0: 'C-4 70 01', 2: 'C-4 34 01', 4: 'D-4 68 01', 6: 'C-4 50 01', 9: 'C-4 44 01', 10: 'C-4 60 01', 12: 'D-4 68 01', 14: 'D-4 30 01 RET02' }),
    0x02: ph(hats(false)),
    0x03: ph(hats(true)),
    // percussion from a Turing machine (FREE): this note only names the instrument it plays
    0x04: ph({ 0: 'C-4 30 07 FXO10' }),
    // octave bass: Em9 bar, A13 bar (dorian's major fourth)
    0x05: ph({ 0: 'E-2 70 02', 2: 'E-3 40 02 KIL06', 3: 'E-2 50 02', 5: 'G-2 50 02', 6: 'A-2 60 02 GLD08', 8: 'E-2 70 02', 10: 'E-3 40 02 KIL06', 11: 'D-3 45 02 KIL08', 12: 'B-2 55 02', 14: 'G-2 50 02 GLD08', 15: 'F#2 45 02' }),
    0x06: ph({ 0: 'A-2 70 02', 2: 'A-3 40 02 KIL06', 3: 'A-2 50 02', 5: 'C#3 50 02', 6: 'D-3 60 02 GLD08', 8: 'A-2 70 02', 10: 'G-3 40 02 KIL06', 11: 'E-3 45 02', 12: 'D-3 55 02', 14: 'C#3 50 02 GLD08', 15: 'B-2 45 02' }),
    // wah guitar: CUT and RES on single notes, the echo time set per section (FXB)
    0x07: ph({ 0: '--- -- -- FXB02', 2: 'B-4 50 03 KIL04', 6: 'D-5 45 03 KIL04', 7: 'B-4 30 03 KIL03', 10: 'E-5 50 03 KIL04 CUT90', 14: 'D-5 45 03 KIL04 RESC0', 15: 'B-4 30 03 KIL03' }),
    0x08: ph({ 2: 'C#5 50 03 KIL04', 6: 'E-5 45 03 KIL04', 7: 'C#5 30 03 KIL03', 10: 'A-5 50 03 KIL04', 14: 'E-5 45 03 KIL04', 15: 'C#5 30 03 KIL03' }),
    // organ chords from single notes (CHD70: the key's triads): Em, and under the chain's +5 A major,
    // dorian's bright fourth (the tour's track: one chain through the song)
    0x09: ph({ 0: 'E-4 40 04 CHD70', 6: 'E-4 30 04 CHD70 KIL0C', 10: 'E-4 38 04 CHD70' }),
    // MacrySyn lead: slides up and down, vibrato, a bluesy detune; MR2 restarts its filter LFO, MA1 sets the vibrato depth
    0x0b: ph({ 0: 'B-4 50 05 MR200', 3: 'D-5 45 05 PUP02', 6: 'E-5 55 05 VIB18', 10: 'D-5 40 05 FINF0', 12: 'B-4 45 05 PDN02', 14: 'A-4 40 05' }),
    0x0c: ph({ 0: 'C#5 50 05 MA1C0', 2: 'B-4 40 05', 4: 'A-4 55 05 VIB30', 10: 'OFF', 12: 'E-4 40 05 MA180', 14: 'F#4 45 05 PUP01' }),
    // the arpeggio walks the key's triads; its table (TIC 00) moves every second note up; TIC 02 speeds the table up
    0x0d: ph({ 0: 'E-4 40 06 ARP73', 8: 'G-4 34 06 ARP73' }),
    0x0e: ph({ 0: 'E-4 40 06 ARP73', 8: 'D-4 34 06 ARPF3 TIC02' }),
    // MacrySyn CHORD (a minor-7 shape): Em7, then F#m7 over the A bar
    0x0f: ph({ 0: 'E-4 40 0A', 6: 'E-4 30 0A', 10: 'E-4 38 0A' }),
    0x10: ph({ 0: 'F#4 40 0A', 6: 'F#4 30 0A', 10: 'F#4 38 0A' }),
    // the stab sample in 4 slices, through a band pass
    0x11: ph({ 0: 'C-4 40 09 FXB04', 3: 'C#4 30 09', 6: 'D-4 40 09', 10: 'D#4 35 09', 14: 'C#4 30 09' }),
    // brass stabs: chords on every note (on the ARP track while the arpeggio rests)
    0x12: ph({ 0: 'E-4 50 08 CHD20', 3: 'E-4 30 08 CHD20 KIL06', 6: 'G-4 45 08 CHD10', 10: 'A-4 50 08 CHD60', 14: 'B-4 40 08 CHD20' }),
    // the Turing percussion again, now through REVERSE
    0x13: ph({ 0: 'C-4 30 07 FXO11' }),
  };
  const chains = {
    0x00: chain(0x00, 0x00), 0x01: chain(0x00, 0x01), 0x02: chain(0x02, 0x02), 0x03: chain(0x02, 0x03), 0x04: chain(0x04, 0x04),
    0x05: chain(0x05, 0x06), 0x06: chain(0x07, 0x08), 0x07: chain([0x09, 0], [0x09, 5]), 0x08: chain(0x0b, 0x0c),
    // the same arpeggio phrase a fourth up in the second bar (chain transpose)
    0x09: chain([0x0d, 0], [0x0e, 5]),
    0x0a: chain(0x0f, 0x10), 0x0b: chain(0x11, 0x11), 0x0c: chain(0x12, 0x12), 0x0d: chain(0x13, 0x13),
  };
  const stab = named(samplerPreset('STAB'), 'STAB 4', { slice: 1, fmode: 3, cutoff: 170, reso: 60, tune: 28 });
  const p = {
    ...base('VELVET HOUR', 108, 56, { root: 4, scale: 3 }),
    song: songRows([
      [null, 0x02, 0x04, null, null, 0x07, 0x0a, 0x09],
      [0x00, 0x02, 0x04, 0x05, 0x06, 0x07, 0x0a, 0x09],
      [0x00, 0x02, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
      [0x01, 0x03, 0x0d, 0x05, 0x0b, 0x07, 0x08, 0x0c],
      [null, null, 0x0d, 0x05, 0x0b, 0x07, null, 0x09],
      [0x01, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09],
    ]),
    chains,
    phrases,
    // hats on their own groove (05), percussion on a heavy shuffle (02), the bass with its own swing
    tracks: trackList(['KIT', 'HATS', 'PERC', 'BASS', 'GTR', 'KEYS', 'LEAD', 'ARP'], [0xc8, 0xa0, 0x78, 0xc8, 0xa8, 0xa0, 0xc8, 0x98],
      { 1: { groove: 5 }, 2: { groove: 2 }, 3: { swing: 60 } }),
    instruments: {
      0x01: named(padsOf('MIX KICK', 'TIGHT KICK', 'STUDIO SNR', 'SIDE STICK', 'CLAPS', 'CLOSED HAT', 'OPEN HAT', 'RIDE', 'HIGH TOM', 'TIMBALE', 'AGOGO HIGH', 'BLOCK', 'TRIANGLE', 'TAMBOURIN', 'BONGO HIGH', 'HAND BELL'), 'ROOM KIT', { cutoff: 240, reso: 20 }),
      0x02: named(fmPreset('FM BASS'), 'FM BASS', { vol: 230 }),
      0x03: withMods(named(synthPreset('PLUCK'), 'WAH PLUCK'), [[2, 'drum', 'cutoff', 50, { peak: 160, body: 60, d: 140 }]]),
      0x04: fmPreset('ORGAN'),
      0x05: withMods(named(macryPreset('INIT'), 'VA LEAD', { model: 0, harm: 110, timbre: 150, morph: 180, color: 200, decay: 230, glide: 10, vol: 235 }), [
        [0, 'lfo', 'pitch', 3, { shape: 1, trig: 1, rate: 3 }],
        [1, 'lfo', 'cutoff', 40, { shape: 3, trig: 1, rate: 10 }],
      ]),
      0x06: withTable(named(synthPreset('PLUCK'), 'ARP PLUCK'), 0x00, { 0: '00', 1: '00', 2: '0C', 3: '07 -- HOP00' }),
      // the Turing machine's percussion, panned at random by an LFO
      0x07: withMods(kitPreset('HANDS'), [[1, 'lfo', 'pan', 70, { shape: 6, trig: 0, rate: 3 }]]),
      0x08: fmPreset('BRASS'),
      0x09: stab,
      0x0a: named(macryPreset('INIT'), 'CHORD MIN7', { model: 5, harm: 133, timbre: 60, morph: 30, color: 120, decay: 120, vol: 150 }),
    },
    fx: effects([
      [0, 0, 'compressor', [120, 80, 200]], [0, 1, 'overdrive', [90, 150, 170]],
      [1, 0, 'tremolo', [1, 6, 120]],
      [2, 0, 'flanger', [40, 150, 110]], [2, 1, 'reverse', [1, 40, 160], false],
      [3, 0, 'saturator', [90, 180, 200]],
      [4, 0, 'touchwah', [170, 80, 170]], [4, 1, 'syncdelay', [2, 70, 60]],
      [5, 0, 'phaser', [40, 210, 120]], [5, 1, 'ensemble', [0, 150, 120]],
      [6, 0, 'ringmod', [140, 128, 50]], [6, 1, 'chorus', [70, 110, 120]],
      [7, 0, 'pingpong', [4, 70, 70]],
    ]),
    turing: turings({ 2: turing(2, 2, 0x07, { knob: 70, len: 8, low: 60, notes: 7, div: 1 }) }),
  };
  p.grooves[5] = { t: [8, 4, 6, 6] };
  return p;
}

/* ---------------- ROLLING SOUL (jungle / DnB, F minor) ---------------- */
function rollingSoul() {
  // the break on its own slice points (SLICES FREE, found at the hits of F01): C-4 kick, C#4 snare,
  // D-4 hat, D#4 ghost, E-4 kick, F-4 ghost, F#4 kick, G-4 snare, G#4 hat, A-4 ghost, A#4 kick, B-4 snare, C-5 ghost
  const phrases = {
    0x00: ph({ 0: 'C-4 70 01 FXO10', 4: 'C#4 70 01', 6: 'D-4 40 01', 7: 'D#4 40 01', 10: 'E-4 60 01', 12: 'G-4 70 01', 15: 'F-4 40 01' }),
    0x01: ph({ 0: 'F#4 70 01', 2: 'C-5 40 01', 4: 'G-4 70 01', 6: 'A-4 40 01 RET02', 8: 'A#4 60 01', 10: 'E-4 60 01 OFS40', 12: 'B-4 70 01', 14: 'C-5 50 01 RET03', 15: 'D#4 40 01 KIL08' }),
    // HOP repeats steps 8 to 11 once (a stumble), the phrase keeps its length
    0x02: ph({ 0: 'C-4 70 01', 2: 'G#4 40 01', 4: 'C#4 70 01', 6: 'D-4 40 01', 7: 'A-4 50 01', 8: 'A#4 60 01 KIL0C', 10: 'E-4 60 01', 11: '--- -- -- HOP18', 12: 'B-4 70 01', 14: 'D#4 45 01 CHA90' }),
    // fill: rolls, then STUTTER switched on (FXO) until the next bar
    0x03: ph({ 0: 'C-4 70 01', 4: 'C#4 70 01', 8: 'G-4 60 01 RET02', 10: 'G-4 50 01 RET03', 12: 'B-4 65 01 RET04 FXO11', 14: 'B-4 70 01 RET06' }),
    0x04: ph({ 0: 'C-4 60 02', 10: 'C-4 55 02' }),
    0x05: ph({ 0: 'C-4 60 02', 10: 'C-4 50 02', 11: 'C-4 35 02' }),
    0x06: ph({ 4: 'D-4 -- 02 VOL48', 12: 'D-4 -- 02 VOL48', 15: 'D#4 -- 02 VOL14' }),
    0x07: ph(steps(0, 1, (s) => (s % 2 ? 'A#4 18 02 CHA90' : `A#4 ${s % 4 ? '24' : '30'} 02`))),
    // rolling sub: Fm9, Fm9, Bbm9, Cm9
    0x08: ph({ 0: 'F-1 70 03', 6: 'F-1 45 03', 8: 'G#1 60 03 GLD10', 10: 'F-1 50 03', 14: 'D#1 55 03 GLD10' }),
    0x09: ph({ 0: 'F-1 70 03', 7: 'C-2 50 03 GLD10', 10: 'D#1 50 03', 12: 'F-1 60 03' }),
    0x0a: ph({ 0: 'A#0 70 03', 6: 'A#0 45 03', 8: 'C#1 60 03 GLD10', 12: 'F-1 55 03 GLD10' }),
    0x0b: ph({ 0: 'C-1 70 03', 6: 'C-1 45 03', 8: 'D#1 60 03 GLD10', 12: 'G-1 55 03 GLD10', 14: 'E-1 45 03 GLD10' }),
    // reese: MR1 restarts its filter envelope, MA2 opens and closes the LFO, FXA darkens the FILTER DRIVE
    0x0c: ph({ 0: 'F-2 50 04 CUT30 MR100 FXAAA', 8: 'F-2 40 04 CUT70', 12: 'G#2 45 04 GLD10 CUT90' }),
    0x0d: ph({ 0: 'A#1 50 04 CUT30 MA2E0', 8: 'C#2 45 04 GLD10 CUT80 MR100' }),
    0x0e: ph({ 0: 'C-2 50 04 CUT40 MA280', 8: 'D#2 45 04 GLD10 CUT90', 15: '--- -- -- FXA60' }),
    // the pad: one note a bar, the chain moves it F, F, Bb, C (the tour's track: one chain through the song)
    0x0f: ph({ 0: 'F-3 40 05' }),
    0x12: ph({ 0: 'C-5 45 06', 3: 'G#4 35 06', 6: 'G-4 40 06', 10: 'F-4 45 06', 14: 'D#4 30 06' }),
    0x13: ph({ 2: 'F-4 40 06', 4: 'G-4 35 06', 6: 'G#4 45 06', 10: 'C-5 40 06', 13: 'A#4 30 06' }),
    0x14: ph({ 0: 'C#5 45 06', 3: 'C-5 35 06', 6: 'A#4 40 06', 10: 'F-4 40 06' }),
    0x15: ph({ 0: 'C-5 40 06', 4: 'A#4 35 06', 8: 'G-4 45 06', 12: 'E-4 35 06' }),
    // MacrySyn SWARM in the breakdown, on the reese's track
    0x16: ph({ 0: 'F-3 30 07' }),
    0x17: ph({ 0: 'A#2 30 07' }),
    0x18: ph({ 0: 'C-3 30 07' }),
    // the snare fill: a kit with a table, every hit rolls on and climbs (RET and N in the rows)
    0x19: ph({ 4: 'D-4 40 08', 12: 'D-4 50 08' }),
    // MacrySyn NOISE: air before the drums come in
    0x1a: ph({ 0: 'F-4 28 09' }),
  };
  const chains = {
    0x00: chain(0x00, 0x00, 0x00, 0x01), 0x01: chain(0x00, 0x01, 0x02, 0x03), 0x02: chain(0x04, 0x04, 0x04, 0x05), 0x03: chain(0x06, 0x06, 0x06, 0x19),
    0x04: chain(0x07, 0x07, 0x07, 0x07), 0x05: chain(0x08, 0x09, 0x0a, 0x0b), 0x06: chain(0x0c, 0x0c, 0x0d, 0x0e), 0x07: chain([0x0f, 0], [0x0f, 0], [0x0f, 5], [0x0f, 7]),
    0x08: chain(0x12, 0x13, 0x14, 0x15), 0x09: chain(0x16, 0x16, 0x17, 0x18), 0x0a: chain(0x1a, 0x1a, 0x1a, 0x1a), 0x0b: chain(0x06, 0x06, 0x06, 0x06),
  };
  const brk = named(samplerPreset('CHOPS'), 'BREAK FREE', { slice: 4 });
  const p = {
    ...base('ROLLING SOUL', 172, 52, { root: 5, scale: 2 }),
    song: songRows([
      [null, null, null, 0x0a, null, null, 0x07, 0x08],
      [0x01, 0x02, 0x0b, 0x04, 0x05, null, 0x07, 0x08],
      [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, null],
      [0x00, null, null, 0x04, null, 0x09, 0x07, 0x08],
      [0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08],
    ]),
    chains,
    phrases,
    // the shaker pushes ahead on a reversed shuffle (groove 04)
    tracks: trackList(['BREAK', 'KICK', 'SNARE', 'SHAKER', 'SUB', 'REESE', 'PAD', 'BELL'], [0xc8, 0xb0, 0x98, 0x90, 0xc8, 0xa0, 0xa8, 0xa8], { 3: { groove: 4 } }),
    instruments: {
      0x01: brk,
      0x02: kitPreset('BREAKS'),
      0x03: synthPreset('SUB BASS'),
      0x04: withMods(synthPreset('REESE'), [
        [0, 'ahd', 'cutoff', 45, { a: 20, h: 60, d: 180 }],
        [1, 'lfo', 'cutoff', 30, { shape: 0, trig: 0, rate: 8 }],
      ]),
      // the pad's resonance swells with every chord (AHD on RESO)
      0x05: withMods(named(samplerPreset('PAD'), 'PAD', { cutoff: 200 }), [[0, 'ahd', 'reso', 25, { a: 160, h: 120, d: 220 }]]),
      0x06: fmPreset('FM BELL'),
      0x07: named(macryPreset('INIT'), 'SWARM', { model: 6, harm: 90, timbre: 120, morph: 160, color: 100, decay: 255, vol: 140 }),
      0x08: withTable(kitPreset('DNB'), 0x02, { 0: '00 -- RET02', 1: '02 -- RET02', 2: '04 -- RET03', 3: '07 50 RET04', 4: '00 -- HOP04' }),
      0x09: named(macryPreset('INIT'), 'AIR', { model: 7, harm: 180, timbre: 100, morph: 60, color: 200, decay: 255, vol: 120 }),
    },
    fx: effects([
      [0, 0, 'compressor', [150, 70, 220]], [0, 1, 'stutter', [1, 160, 255], false],
      [1, 0, 'distortion', [50, 150, 150]],
      [2, 0, 'gated', [110, 190, 90]], [2, 1, 'reverb', [70, 150, 60]],
      [5, 0, 'filterdrive', [170, 90, 120]],
      [6, 0, 'sidechain', [1, 200, 90]], [6, 1, 'resonator', [100, 160, 80]],
      [7, 0, 'pitch', [24, 0, 70]], [7, 1, 'reverb', [130, 160, 90]],
    ]),
  };
  return p;
}

/* ---------------- NIGHT BUS (late-night house, A minor) ---------------- */
function nightBus() {
  const phrases = {
    // TPO: the intro runs at 118 BPM, the song at 122; the last bar halts the kick with TAPE STOP
    0x00: ph({ 0: 'C-4 70 01 TPO7A FXO10', 4: 'C-4 68 01', 8: 'C-4 70 01', 12: 'C-4 68 01' }),
    0x01: ph({ 0: 'C-4 60 01 TPO76 FXO10', 4: 'C-4 50 01', 8: 'C-4 60 01', 12: 'C-4 50 01' }),
    0x02: ph({ 0: 'C-4 70 01', 4: 'C-4 68 01', 8: 'C-4 70 01', 12: 'C-4 68 01 FXO11' }),
    // a ghost clap on pass 1 of every 4 (NTH); a rim roll by HOP (steps 10 and 11 twice more)
    0x03: ph({ 4: 'E-4 70 01', 12: 'E-4 70 01', 15: 'E-4 24 01 NTH41' }),
    0x04: ph({ 4: 'E-4 70 01', 10: 'D#4 34 01', 11: 'D#4 28 01 HOP2A', 12: 'E-4 70 01' }),
    0x05: ph(steps(0, 1, (s) => (s % 4 === 2 ? 'F#4 40 01' : s % 2 ? 'F-4 20 01' : null))),
    // an FM blip on the BRANCH algorithm
    0x06: ph({ 1: 'C-5 30 09', 5: 'G-5 24 09', 9: 'C-5 30 09', 11: 'E-5 20 09', 13: 'G-5 24 09' }),
    // acid: CUT, RES and glides on the steps; MR3 / MR4 restart LFO 3 and envelope 4, MA3 / MA4 change their depth, TIC 06 slows the table
    0x07: ph({ 0: 'A-1 60 02', 2: 'A-2 40 02 CUT80', 3: 'A-1 50 02', 5: 'C-2 55 02 GLD08', 6: 'A-1 50 02', 8: 'E-2 60 02 RESD0', 10: 'A-1 45 02', 11: 'G-2 50 02 GLD06', 13: 'A-1 50 02', 14: 'C-2 45 02 MR300', 15: 'A-2 40 02' }),
    0x08: ph({ 0: 'F-1 60 02 MA3E0', 2: 'F-2 40 02', 3: 'F-1 50 02 TIC06', 6: 'A-1 50 02', 8: 'C-2 60 02 MR400', 10: 'F-1 45 02', 11: 'G-1 50 02 GLD06', 13: 'G-1 50 02', 14: 'A-1 45 02 MA4C0', 15: 'C-2 40 02 MA380' }),
    // MacrySyn FOLD: PIT throws single notes an octave up or down
    0x09: ph({ 0: 'A-1 60 03', 6: 'A-1 40 03 PIT0C', 8: 'A-1 50 03', 10: 'E-2 50 03', 12: 'A-1 55 03 PITF4', 14: 'E-1 45 03' }),
    // KEY chords (CHD70) follow the key under every chain transpose: Am, F, G, Am
    // (the tour's track: one chain through the song)
    0x0b: ph({ 0: 'A-3 40 04 CHD70', 6: 'A-3 28 04 CHD70', 10: 'A-3 34 04 CHD70' }),
    // the stab through a high pass, slightly sharp (FIN), on the bells' track in the breakdown
    0x0d: ph({ 2: 'C-4 40 05', 10: 'C-4 30 05 FIN0C', 14: 'C-4 24 05' }),
    // the lead's rhythm; the Turing machine (PITCH, locked) picks the notes
    0x10: ph({ 0: 'A-4 50 06', 3: 'A-4 40 06', 6: 'A-4 45 06', 8: 'A-4 50 06', 11: 'A-4 40 06', 14: 'A-4 35 06' }),
    // marimba: random notes in the key (RND), late notes (DEL)
    0x11: ph({ 0: 'E-5 40 07 RND21', 3: 'C-5 30 07 DEL04', 6: 'A-4 35 07', 9: 'E-5 30 07 RND20', 12: 'G-4 30 07 DEL08' }),
    // the riser, played backwards in a loop, dives at the end (PDN)
    0x12: ph({ 0: 'A-3 40 08', 12: '--- -- -- PDN0C' }),
    // 16 chops of the acid loop; the LOOPER catches half a bar and lets go at the next phrase
    0x13: ph({ 0: 'C-4 40 0A', 2: 'C#4 30 0A', 4: 'E-4 40 0A', 6: 'D-4 30 0A', 8: 'C-4 40 0A FXO11', 12: 'F-4 30 0A' }),
    0x14: ph({ 0: 'G-4 40 0A FXO10', 4: 'A#4 30 0A', 8: 'C-5 40 0A', 12: 'D#5 30 0A' }),
  };
  const chains = {
    0x00: chain(0x01, 0x01, 0x01, 0x01), 0x01: chain(0x00, 0x00, 0x00, 0x00), 0x02: chain(0x00, 0x00, 0x00, 0x02),
    0x03: chain(0x03, 0x03, 0x03, 0x04), 0x04: chain(0x05, 0x05, 0x05, 0x05), 0x05: chain(0x06, 0x06, 0x06, 0x06),
    0x06: chain([0x07, 0], [0x08, 0], [0x08, 2], [0x07, 0]),
    0x07: chain([0x09, 0], [0x09, -4], [0x09, -2], [0x09, 0]),
    0x08: chain([0x0b, 0], [0x0b, -4], [0x0b, -2], [0x0b, 0]),
    0x0a: chain(0x0d, null, null, 0x0d),
    0x0b: chain(0x10, 0x10, 0x10, 0x10), 0x0c: chain(0x11, 0x11, 0x11, 0x11), 0x0d: chain(null, null, null, 0x12), 0x0e: chain(0x13, 0x14, 0x13, 0x14),
  };
  const kit = kitPreset('HOUSE'), eighties = kitPreset('80S KIT').pads;
  kit.pads[13] = eighties[8]; kit.pads[14] = eighties[15]; // a syntom and a bell to play with
  kit.pads[4].p.hold = 60; // the clap holds a little longer (pad ATTACK / HOLD)
  const blip = named(fmPreset('PLUCK'), 'BLIP', { algo: FM_ALGOS.indexOf('BRANCH'), d: 70, r: 50 });
  const chops = named(samplerPreset('CHOPS'), 'ACID CHOP', { slice: 3, tune: 21 });
  chops.sample = 'F09';
  const p = {
    ...base('NIGHT BUS', 118, 54, { root: 9, scale: 2 }),
    song: songRows([
      [0x00, null, 0x04, null, 0x08, null, 0x0c, 0x0d],
      [0x01, 0x03, 0x04, 0x06, 0x08, 0x0b, 0x0c, null],
      [0x01, 0x03, 0x05, 0x06, 0x08, 0x0b, 0x0c, 0x0e],
      [null, null, 0x05, 0x07, 0x08, 0x0b, 0x0a, 0x0d],
      [0x02, 0x03, 0x04, 0x06, 0x08, 0x0b, 0x0c, 0x0e],
    ]),
    chains,
    phrases,
    tracks: trackList(['KICK', 'CLAP', 'HATS', 'BASS', 'CHORDS', 'LEAD', 'BELLS', 'FX'], [0xd8, 0xd8, 0xa0, 0xd8, 0xb8, 0xc8, 0xb8, 0xa0], { 2: { groove: 1 } }),
    instruments: {
      0x01: kit,
      // acid: ADSR on the cutoff; LFO 2 scales LFO 3 (MOD AMT); LFO 3 on the cutoff; AHD on the resonance;
      // its table (TIC 03) adds the octave and the fifth to every note
      0x02: withTable(withMods(synthPreset('ACID BASS'), [
        [0, 'adsr', 'cutoff', 55, { a: 4, d: 160, s: 60, r: 80 }],
        [1, 'lfo', 'modamt', 60, { shape: 1, trig: 0, rate: 12 }],
        [2, 'lfo', 'cutoff', 35, { shape: 0, trig: 1, rate: 6 }],
        [3, 'ahd', 'reso', 40, { a: 10, h: 40, d: 200 }],
      ]), 0x03, { 0: '00', 1: '0C 50', 2: '00 -- CUTA0', 3: '07 40', 4: '00 -- HOP00' }),
      0x03: named(macryPreset('INIT'), 'FOLD BASS', { model: 1, harm: 100, timbre: 140, morph: 80, color: 120, decay: 140, glide: 8, vol: 180 }),
      0x04: fmPreset('GLASS'),
      0x05: named(samplerPreset('STAB'), 'STAB HP', { fmode: 2, cutoff: 120, tune: 21 }),
      0x06: named(macryPreset('INIT'), 'FM LEAD', { model: 2, harm: 130, timbre: 110, morph: 60, color: 200, decay: 150, vol: 235 }),
      0x07: named(fmPreset('MARIMBA'), 'MARIMBA', { vol: 240 }),
      0x08: named(samplerPreset('RISER'), 'REV RISER', { play: 3, loopst: 80 }),
      0x09: blip,
      0x0a: chops,
    },
    fx: effects([
      [0, 1, 'tapestop', [2, 200, 255], false],
      [1, 0, 'pingpong', [3, 60, 50]],
      [2, 0, 'isolator', [120, 200, 220]],
      [3, 0, 'multifilter', [0, 200, 60]],
      [4, 0, 'slicer', [3, 0, 200]], [4, 1, 'chordreso', [9, 150, 70]],
      [5, 0, 'cloud', [150, 120, 70]],
      [7, 0, 'wobble', [4, 150, 120]], [7, 1, 'looper', [2, 230, 255], false],
    ]),
    // the bass filter opens over the first acid bar (recorded knob movement)
    motion: { 0x07: { A1: [120, null, 140, null, 160, null, 180, null, 200, null, 220, null, 240, null, 200, null] } },
    turing: turings({ 5: turing(5, 1, 0x06, { knob: 100, len: 8, low: parseNote('A-3'), notes: 10, div: 1 }) }),
  };
  // PERFORM launches at the end of a chain in this song
  p.rec = { ...p.rec, launch: 1 };
  return p;
}

/** The factory songs of the DEMOS list. */
/**
 * A held sound (a pad, a bass, a long sample) ends where its track falls silent, instead of ringing on
 * into the quiet part: the last phrase a chain plays before an empty song cell (the loop back to the
 * first row too) gets OFF on its last step, or KIL on the note that sits there. Not for drum kits (their
 * hits end by themselves), FM without sustain, or a phrase whose one note on step 0 is meant to fill it
 * (a riser, a pad).
 */
function endBeforeSilence(p) {
  const last = p.song.reduce((m, row, r) => (row.some((v) => v !== null) ? r : m), -1);
  const seen = new Set();
  for (let t = 0; t < 8; t++) for (let r = 0; r <= last; r++) {
    const c = p.song[r][t];
    if (c === null || (r === last ? p.song[0][t] : p.song[r + 1][t]) !== null) continue;
    const rows = (p.chains[c] ?? []).filter((x) => x.p !== null);
    const id = rows[rows.length - 1]?.p;
    const steps = p.phrases[id];
    if (!steps || seen.has(id)) continue;
    seen.add(id);
    const notes = steps.flatMap((st, k) => (st.n !== null && st.n !== NOTE_OFF ? [k] : []));
    if (!notes.length || (notes.length === 1 && notes[0] === 0)) continue;
    const k = notes[notes.length - 1];
    const ik = steps.slice(0, k + 1).findLastIndex((st) => st.i !== null);
    const inst = p.instruments[steps[ik]?.i];
    if (!inst || inst.type === 'kit' || (inst.type === 'fm' && inst.p?.s === 0)) continue;
    const end = steps[15];
    if (end.n === null) end.n = NOTE_OFF;
    else if (k === 15 && !end.fx.some((f) => f?.c === 'KIL')) { const free = end.fx.findIndex((f) => !f); if (free >= 0) end.fx[free] = { c: 'KIL', a: 0x0C }; }
  }
  return p;
}

export const DEMOS = [
  { name: 'DUSTY CRATES', make: () => endBeforeSilence(byTrack(dustyCrates())) },
  { name: 'VELVET HOUR', make: () => endBeforeSilence(byTrack(velvetHour())) },
  { name: 'ROLLING SOUL', make: () => endBeforeSilence(byTrack(rollingSoul())) },
  { name: 'NIGHT BUS', make: () => endBeforeSilence(byTrack(nightBus())) },
];

/** One of the four, at random. */
export function randomDemo() {
  return DEMOS[Math.floor(Math.random() * DEMOS.length)].make();
}
