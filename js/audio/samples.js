// Sample library: factory samples rendered from the app's own presets (no recordings are
// shipped), user samples imported from files or resampled from the master output.
// User samples: names in localStorage, audio in IndexedDB (both belong to this browser).
import { atSourceLevel } from '../state/levels.js';
import { SynthVoice } from './voice.js';
import { playDrum } from './drums.js';
import { synthPreset } from '../state/presets.js';
import { bakedKit } from '../state/bakedkits.js';
import { idb, db } from '../state/idb.js';

const META_KEY = 'groovebox.samples.v1';
const MAX_SECONDS = 30;
/** The skip back recording: one fixed slot, overwritten by every skip back, not in the sample list. */
export const SKIP_ID = 'SKB';
const SKIP_KEY = 'groovebox.skipback.v1';
const PEAKS = 224;

/* ---------- factory samples ---------- */
const hits = (pattern) => pattern.split(' ').map((x) => x.split(':').map(Number)); // "step:pad:vel%"
export const FACTORY = [
  { id: 'F01', name: 'BREAK 170', root: 60, render: (c) => drumLoop(c, 'JUNGLE', 170, 32, hits(
    '0:0:100 0:5:70 2:5:45 4:2:100 4:5:70 6:5:45 7:2:30 8:5:70 10:0:90 10:5:45 11:0:60 12:2:100 12:5:70 14:5:45 15:2:35 '
    + '16:0:100 16:5:70 18:5:45 20:2:100 20:5:70 22:5:45 23:2:30 24:5:70 25:0:70 26:0:80 28:2:100 29:2:40 30:6:60 31:2:30')) },
  { id: 'F02', name: 'BOOMBAP 90', root: 60, render: (c) => drumLoop(c, 'LOFI KIT', 90, 16, hits(
    '0:0:100 0:5:60 2:5:40 4:2:100 4:5:60 6:5:40 7:0:70 8:5:60 10:0:90 10:5:40 12:2:100 12:5:60 14:5:40 15:0:50')) },
  { id: 'F03', name: 'REESE C2', root: 36, render: (c) => synthNotes(c, 'REESE', [[36, 0, 1.6]], 2.1) },
  { id: 'F04', name: 'PAD CM9', root: 48, render: (c) => synthNotes(c, 'WARM PAD', [48, 51, 55, 58, 62].map((n) => [n, 0, 2.4]), 3.3) },
  { id: 'F05', name: 'STAB CM', root: 60, render: (c) => synthNotes(c, 'SUPERSAW', [60, 63, 67, 72].map((n) => [n, 0, 0.25]), 0.9) },
  { id: 'F06', name: 'BELL C4', root: 60, render: (c) => synthNotes(c, 'FM BELL', [[60, 0, 0.3]], 2.2) },
  { id: 'F07', name: '808 BOOM', root: 31, render: (c) => drumLoop(c, '808 KIT', 120, 0, [[0, 0, 100]], 1.6) },
  { id: 'F08', name: 'RISER', root: 60, render: (c) => synthNotes(c, 'RISER', [[60, 0, 2.8]], 3.2) },
  { id: 'F09', name: 'ACID 130', root: 36, render: (c) => synthLine(c, 'ACID BASS', 130,
    [36, 36, 48, 36, 39, 36, 46, 48, 36, 36, 51, 36, 43, 36, 46, 39], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1]) },
];

const fakeEngine = (ctx, bpm) => ({ ctx, stepDur: () => 60 / bpm / 4, gridPhase: () => 0 });

function drumLoop(ctx, kitName, bpm, steps, list, len) {
  const kit = atSourceLevel(bakedKit(kitName));
  const sd = 60 / bpm / 4;
  const chokes = new Map();
  for (const [s, pad, vel] of list) playDrum(ctx, ctx.destination, kit.pads[pad], 0.005 + s * sd, vel / 100, chokes, null, null, kit);
  return len ?? steps * sd;
}
function synthNotes(ctx, preset, notes, len) {
  const inst = atSourceLevel(synthPreset(preset));
  const out = ctx.createGain();
  out.gain.value = 1 / Math.sqrt(notes.length);
  out.connect(ctx.destination);
  for (const [n, t0, dur] of notes) {
    const v = new SynthVoice(fakeEngine(ctx, 120), inst, [out, out]);
    v.noteOn(n, 0.9, 0.005 + t0, { glide: 0 });
    v.noteOff(0.005 + t0 + dur);
  }
  return len;
}
function synthLine(ctx, preset, bpm, notes, slides) {
  const inst = atSourceLevel(synthPreset(preset));
  const sd = 60 / bpm / 4;
  const v = new SynthVoice(fakeEngine(ctx, bpm), inst, [ctx.destination, ctx.destination]);
  notes.forEach((n, i) => {
    const t = 0.005 + i * sd;
    v.noteOn(n, 0.85, t, { glide: slides[i] ? 0.05 : 0 });
    if (!slides[(i + 1) % notes.length]) v.noteOff(t + sd * 0.6);
  });
  return notes.length * sd;
}

/* ---------- IndexedDB (shared with the saved projects, see state/idb.js) ---------- */
const idbSamples = (mode, fn) => idb('samples', mode, fn);

function readMeta() { try { return JSON.parse(localStorage.getItem(META_KEY) ?? '[]'); } catch { return []; } }
function writeMeta(list) { try { localStorage.setItem(META_KEY, JSON.stringify(list)); return true; } catch { return false; } }

function peaksOf(ch) {
  const d = ch[0];
  const out = new Float32Array(PEAKS);
  const per = Math.max(1, Math.floor(d.length / PEAKS));
  for (let i = 0; i < PEAKS; i++) {
    let m = 0;
    for (let j = i * per; j < Math.min(d.length, (i + 1) * per); j++) { const a = Math.abs(d[j]); if (a > m) m = a; }
    out[i] = m;
  }
  return out;
}

/* ---------- the library ---------- */
export class SampleLibrary {
  constructor() {
    this.entries = new Map();        // id -> { id, name, src, root, sr, ch, peaks }
    this.pending = new Map();        // id -> promise
    this.buffers = new Map();        // `${id}:${rev}` -> AudioBuffer
    this.onChange = () => {};
    this.sampleRate = 44100;
    for (const f of FACTORY) this.entries.set(f.id, { id: f.id, name: f.name, src: 'F', root: f.root, ch: null });
    for (const m of readMeta()) this.entries.set(m.id, { ...m, src: 'U', ch: null });
    try { const k = JSON.parse(localStorage.getItem(SKIP_KEY) || 'null'); if (k?.sr) this.entries.set(SKIP_ID, { id: SKIP_ID, name: 'SKIP BACK', src: 'K', root: 60, sr: k.sr, ch: null }); } catch { /* none */ }
  }

  hasSkip() { return this.entries.has(SKIP_ID); }
  /** Put a new skip back recording in its slot; the one before is gone. */
  async setSkip(ch, sr) {
    const max = Math.floor(sr * MAX_SECONDS);
    const cut = ch.slice(0, 2).map((d) => d.slice(0, max));
    for (const k of [...this.buffers.keys()]) if (k.startsWith(`${SKIP_ID}:`)) this.buffers.delete(k);
    const e = { id: SKIP_ID, name: 'SKIP BACK', src: 'K', root: 60, sr, ch: cut, peaks: peaksOf(cut) };
    this.entries.set(SKIP_ID, e);
    await idbSamples('readwrite', (s) => s.put({ id: SKIP_ID, sr, ch: cut })).catch(() => {});
    try { localStorage.setItem(SKIP_KEY, JSON.stringify({ sr, at: Date.now() })); } catch { /* storage full or off */ }
    this.onChange(SKIP_ID);
    return e;
  }
  async clearSkip() {
    if (!this.entries.has(SKIP_ID)) return false;
    this.entries.delete(SKIP_ID);
    for (const k of [...this.buffers.keys()]) if (k.startsWith(`${SKIP_ID}:`)) this.buffers.delete(k);
    await idbSamples('readwrite', (s) => s.delete(SKIP_ID)).catch(() => {});
    try { localStorage.removeItem(SKIP_KEY); } catch { /* storage off */ }
    this.onChange(SKIP_ID);
    return true;
  }

  list() { return [...this.entries.values()]; }
  user() { return this.list().filter((x) => x.src === 'U'); }
  info(id) { return this.entries.get(id) ?? null; }
  ready(id) { return !!this.entries.get(id)?.ch; }
  seconds(id) { const e = this.entries.get(id); return e?.ch ? e.ch[0].length / e.sr : null; }

  /** Load or render a sample; resolves to the entry (or null). */
  ensure(id) {
    const e = this.entries.get(id);
    if (!e) return Promise.resolve(null);
    if (e.ch) return Promise.resolve(e);
    if (this.pending.has(id)) return this.pending.get(id);
    const p = (e.src === 'F' ? this.renderFactory(id) : this.loadUser(id))
      .then((x) => { this.pending.delete(id); this.onChange(id); return x; })
      .catch(() => { this.pending.delete(id); e.failed = true; this.onChange(id); return null; });
    this.pending.set(id, p);
    return p;
  }

  async renderFactory(id) {
    const f = FACTORY.find((x) => x.id === id);
    const sr = this.sampleRate;
    const probe = new OfflineAudioContext(2, 128, sr); // only to learn the length
    const len = f.render(probe);
    const ctx = new OfflineAudioContext(2, Math.ceil(sr * (len + 0.01)), sr);
    f.render(ctx);
    const buf = await ctx.startRendering();
    const ch = [buf.getChannelData(0).slice(), buf.getChannelData(1).slice()];
    normalise(ch, 0.9);
    const e = this.entries.get(id);
    Object.assign(e, { sr, ch, peaks: peaksOf(ch) });
    return e;
  }

  async loadUser(id) {
    const rec = await idbSamples('readonly', (s) => s.get(id));
    if (!rec) throw new Error('missing');
    const e = this.entries.get(id);
    Object.assign(e, { sr: rec.sr, ch: rec.ch, peaks: peaksOf(rec.ch) });
    return e;
  }

  /** AudioBuffer for a context (reversed copy for reverse playback); null while loading. */
  buffer(ctx, id, rev = false) {
    const key = `${id}:${rev ? 1 : 0}:${ctx.sampleRate}`;
    if (this.buffers.has(key)) return this.buffers.get(key);
    const e = this.entries.get(id);
    if (!e?.ch) { this.ensure(id); return null; }
    const b = ctx.createBuffer(e.ch.length, e.ch[0].length, e.sr);
    e.ch.forEach((d, i) => { const x = rev ? d.slice().reverse() : d; b.copyToChannel(x, i); });
    this.buffers.set(key, b);
    return b;
  }

  // Newly written samples carry metadata in the same transaction as the audio.
  // Keep the old local index for samples written by earlier releases.
  async syncMetadata() {
    const d = await db();
    await new Promise((resolve, reject) => {
      const tx = d.transaction('samples');
      const req = tx.objectStore('samples').index('metadata').openKeyCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return;
        const [id, name, root, sr] = c.key;
        if (!this.entries.get(id)?.ch) this.entries.set(id, { id, name, root, sr, src: 'U', ch: null });
        c.continue();
      };
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  }

  acceptRecovered(samples) {
    for (const e of samples) {
      this.entries.set(e.id, { ...e, src: 'U', peaks: peaksOf(e.ch) });
      this.onChange(e.id);
    }
  }

  nextUserId(taken = this.entries) {
    for (let i = 1; i < 256; i++) { const id = `U${i.toString(16).toUpperCase().padStart(2, '0')}`; if (!taken.has(id)) return id; }
    return null;
  }

  /** Store a new user sample. ch: [Float32Array, Float32Array?] */
  async add(name, ch, sr, root = 60, seconds = MAX_SECONDS) {
    const id = this.nextUserId();
    if (!id) throw new Error('NO FREE SAMPLE SLOTS');
    const max = Math.floor(sr * seconds);
    const cut = ch.slice(0, 2).map((d) => d.slice(0, max));
    const e = { id, name: name.toUpperCase().replace(/[^A-Z0-9 _.#-]/g, '').slice(0, 12) || id, src: 'U', root, sr, ch: cut, peaks: peaksOf(cut) };
    await idbSamples('readwrite', (s) => s.add({ id, name: e.name, root, sr, ch: cut }));
    this.entries.set(id, e);
    writeMeta(this.user().map(({ id: i, name: n, root: r, sr: s }) => ({ id: i, name: n, root: r, sr: s })));
    this.onChange(id);
    return { id, truncated: ch[0].length > max };
  }

  async importFile(file, ctx) {
    const data = await file.arrayBuffer();
    const buf = await new Promise((res, rej) => ctx.decodeAudioData(data, res, rej));
    const ch = [];
    for (let i = 0; i < Math.min(2, buf.numberOfChannels); i++) ch.push(buf.getChannelData(i).slice());
    normalise(ch, 0.95);
    return this.add(file.name.replace(/\.[a-z0-9]+$/i, ''), ch, buf.sampleRate);
  }

  async remove(id) {
    const e = this.entries.get(id);
    if (!e || e.src !== 'U') return false;
    await idbSamples('readwrite', (s) => s.delete(id)).catch(() => {});
    this.entries.delete(id);
    for (const k of [...this.buffers.keys()]) if (k.startsWith(`${id}:`)) this.buffers.delete(k);
    writeMeta(this.user().map(({ id: i, name: n, root: r, sr: s }) => ({ id: i, name: n, root: r, sr: s })));
    this.onChange(id);
    return true;
  }
}

function normalise(ch, target) {
  let m = 0;
  for (const d of ch) for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > m) m = a; }
  if (m < 1e-5) return;
  const g = target / m;
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] *= g;
}
