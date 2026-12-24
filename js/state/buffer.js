// How far ahead the sound is worked out: the output buffer of this device. Short: keys and pads answer at once, but the
// processor has only a few milliseconds for a block, and a phone that has clocked down needs about 100 ms to wake up. Long:
// a song may be uneven to work out, everything answers later. AUTO starts short and grows for a song that drops out here.
// It belongs to the device, never to a song file. An open audio context keeps its buffer: a change counts from the next PLAY.
export const HINTS = ['interactive', 0.04, 0.08]; // latencyHint of an AudioContext, by level
export const MODES = ['auto', 'short', 'long'];
const KEY = 'groovebox.buffer', GROWN = 'groovebox.buffers', MOST = 40;
/** So many dropouts in so many ms are no chance; the start of a song (voices are built) does not count. */
export const ENOUGH = 3, WITHIN = 5000, SETTLE = 1500;

export class SoundBuffer {
  /** store: like localStorage (or null); readonly: nothing is written (test pages). */
  constructor(store = null, readonly = false) {
    Object.assign(this, { store, readonly, mode: 'auto', grown: {}, seen: null });
    try { const m = store?.getItem(KEY); if (MODES.includes(m)) this.mode = m; } catch { /* private mode */ }
    try { const g = JSON.parse(store?.getItem(GROWN) ?? '{}'); for (const [k, v] of Object.entries(g ?? {})) if (HINTS[v] !== undefined) this.grown[k] = v; } catch { /* damaged or private mode */ }
  }
  keep(k, v) { if (!this.readonly) try { this.store?.setItem(k, v); } catch { /* full or private mode */ } }
  setMode(m) { this.mode = MODES.includes(m) ? m : 'auto'; this.keep(KEY, this.mode); }
  /** The level a song gets on this device. */
  level(song) { return this.mode === 'short' ? 0 : this.mode === 'long' ? HINTS.length - 1 : this.grown[song] ?? 0; }
  grow(song) {
    const at = Math.min(HINTS.length - 1, this.level(song) + 1);
    delete this.grown[song]; this.grown[song] = at; // (the newest one last)
    for (const k of Object.keys(this.grown).slice(0, -MOST)) delete this.grown[k];
    this.keep(GROWN, JSON.stringify(this.grown));
    return at;
  }
  /**
   * Looks at the browser's count of dropouts while a song plays (now in ms, id: anything that changes with a new start or
   * context). True when the song has just got a longer buffer.
   */
  watch(now, count, song, open, id) {
    if (count === null || this.mode !== 'auto' || this.level(song) > open || open >= HINTS.length - 1) { this.seen = null; return false; }
    const s = this.seen;
    if (!s || s.id !== id) { this.seen = { id, from: now + SETTLE, count }; return false; }
    if (now < s.from || now - s.from > WITHIN) { s.from = Math.max(s.from, now); s.count = count; return false; }
    if (count - s.count < ENOUGH) return false;
    this.seen = null;
    this.grow(song);
    return true;
  }
}
