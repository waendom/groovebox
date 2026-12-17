// Text-mode canvas: 42 x 21 character cells. Each cell holds a char and a style code.
// Style codes: '' normal, d dim, h bright, a accent, r alert, i inverse, c the cursor (with i: it shows the held SHIFT, EDIT, OPTION), combinable: 'i a'.

export const COLS = 42;
export const ROWS = 21;
export const CW = 8;
export const LH = 17;

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
export const hex = (n) => n.toString(16).toUpperCase().padStart(2, '0');

export class Grid {
  constructor() {
    this.rows = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => [' ', '']));
    this.overlays = [];
    this.encs = [];
  }

  /** Touch encoder over a block of cells: dragging up or right turns it up. */
  enc(x, y, w, h, def) {
    const i = this.encs.push(def) - 1;
    return this.zone(x, y, w, h, `${def.label} ${def.fmt(def.get())}`, `data-enc="${i}"`);
  }

  put(x, y, text, cls = '') {
    if (y < 0 || y >= ROWS) return this;
    [...String(text)].forEach((ch, i) => {
      const cx = x + i;
      if (cx >= 0 && cx < COLS) this.rows[y][cx] = [ch, cls];
    });
    return this;
  }

  /** Restyle cells without changing the text. */
  paint(x, y, w, cls) {
    for (let i = 0; i < w && x + i < COLS; i++) this.rows[y][x + i][1] = cls;
    return this;
  }

  /** Pixel graphic (SVG) placed over a block of cells; cls: more classes for the svg. */
  gfx(x, y, w, h, inner, cls = '') {
    this.overlays.push(`<svg class="gfx${cls ? ` ${cls}` : ''}" style="left:${x * CW}px;top:${y * LH}px" width="${w * CW}" height="${h * LH}" viewBox="0 0 ${w * CW} ${h * LH}" aria-hidden="true">${inner}</svg>`);
    return this;
  }

  /** Invisible touch target over a block of cells. */
  zone(x, y, w, h, label, data = '') {
    this.overlays.push(`<button class="zone" style="left:${x * CW}px;top:${y * LH}px;width:${w * CW}px;height:${h * LH}px" aria-label="${label}" ${data}></button>`);
    return this;
  }

  /** Inner markup of each text row; the screen keeps one element per row and replaces only rows that changed. */
  lines() {
    return this.rows.map((row) => {
      let out = '';
      let cur = null;
      let buf = '';
      const flush = () => {
        if (!buf) return;
        out += cur ? `<span class="${cur.split(' ').map((c) => `s-${c}`).join(' ')}">${buf}</span>` : buf;
        buf = '';
      };
      for (const [ch, c] of row) {
        if (c !== cur) { flush(); cur = c; }
        buf += ESC[ch] ?? ch;
      }
      flush();
      return out;
    });
  }

  /** Graphics and touch targets, drawn over the rows. */
  overlayHtml() { return this.overlays.join(''); }

  html() { return this.lines().map((l) => `<div class="ln">${l}</div>`).join('') + this.overlayHtml(); }
}

/** Horizontal bar from full and half blocks; returns [filled, empty]. */
export function bar(v, w) {
  const halves = Math.round(Math.max(0, Math.min(1, v)) * w * 2);
  const filled = '█'.repeat(Math.floor(halves / 2)) + (halves % 2 ? '▌' : '');
  return [filled, '░'.repeat(w - filled.length)];
}
