// Oscilloscope of the selected channel, drawn in 2 px pixels on a small canvas. A rising zero
// crossing starts each frame, so a steady tone stands still, like on a triggered scope. draw() returns the peak.
export class Scope {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.buf = new Float32Array(2048);
    this.silent = false;
    this.colors = null;
  }

  setColors(fg, dim) { this.colors = { fg, dim }; this.silent = false; }

  /** (Asked for only when it has changed: in every frame that was a fifth of what the page had to do.) */
  fit() {
    if (!this.sized) { this.watch ??= typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { this.sized = null; }); this.watch?.observe(this.c); }
    else return this.sized;
    const r = this.c.getBoundingClientRect();
    const w = Math.max(20, Math.round(r.width / 2));
    const h = Math.max(6, Math.round(r.height / 2));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.silent = false; }
    if (this.watch) this.sized = [w, h];
    return [w, h];
  }

  draw(analyser) {
    const [w, h] = this.fit();
    const g = this.g;
    const mid = Math.floor(h / 2);
    let peak = 0;
    if (analyser) {
      analyser.getFloatTimeDomainData(this.buf);
      for (const v of this.buf) if (v > peak) peak = v; else if (-v > peak) peak = -v;
    }
    const quiet = peak <= 0.002;
    if (quiet && this.silent) return peak;
    g.clearRect(0, 0, w, h);
    g.fillStyle = this.colors?.dim ?? '#888';
    for (let x = 0; x < w; x += 2) g.fillRect(x, mid, 1, 1);
    this.silent = quiet;
    if (quiet) return peak;
    const d = this.buf;
    const N = d.length;
    let start = 0;
    for (let i = 1; i < N / 2; i++) if (d[i - 1] < 0 && d[i] >= 0) { start = i; break; }
    const span = N / 2;
    const amp = (h / 2 - 1) * 1.4;
    g.fillStyle = this.colors?.fg ?? '#000';
    let prev = null;
    for (let x = 0; x < w; x++) {
      const a = start + Math.floor((x * span) / w);
      const b = start + Math.floor(((x + 1) * span) / w);
      let lo = 1, hi = -1;
      for (let i = a; i < Math.max(a + 1, b); i++) { const v = d[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      let y0 = Math.round(mid - hi * amp), y1 = Math.round(mid - lo * amp);
      if (prev !== null) { y0 = Math.min(y0, prev); y1 = Math.max(y1, prev); }
      y0 = Math.max(0, Math.min(h - 1, y0)); y1 = Math.max(0, Math.min(h - 1, y1));
      g.fillRect(x, y0, 1, Math.max(1, y1 - y0 + 1));
      prev = Math.round(mid - ((hi + lo) / 2) * amp);
    }
    return peak;
  }
}
