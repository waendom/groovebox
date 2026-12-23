// Text-mode canvas: 44 x 21 character cells. Each cell holds a char and a style code.
// Style codes: '' normal, d dim, e empty (put() uses it for dim -- and ·), q empty on a beat (PHRASE 0, 4, 8, C), h bright, b bold (where you are), t bolder (the page's name), a accent, r alert, i inverse, c the cursor (with i: it shows the held SHIFT, EDIT, OPTION), combinable: 'i a'.
// ox, oy: where the coordinates of put, zone, enc, gfx and paint start. panel.js title() sets ox to 1: a page draws in
// its own area (column 0 stands one cell from the frame), the furniture around it in cells of the screen (screen()).

export const COLS = 44;
export const ROWS = 21;
export const CW = 8;
export const LH = 17;
const DOTTED = { Ä: 'A', Ö: 'O', Ü: 'U' };

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
export const hex = (n) => n.toString(16).toUpperCase().padStart(2, '0');

/** Position and size of a block of cells, in the screen's cell units. */
const cellBox = (x, y, w, h) => `left:calc(${x} * var(--cw));top:calc(${y} * var(--lh));width:calc(${w} * var(--cw));height:calc(${h} * var(--lh))`;

export class Grid {
  constructor() {
    this.rows = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => [' ', '']));
    this.overlays = [];
    this.encs = [];
    this.ox = this.oy = 0;
  }

  /** Draw in cells of the whole screen, then go on in the page's area. */
  screen(draw) {
    const { ox, oy } = this;
    this.ox = this.oy = 0;
    draw();
    Object.assign(this, { ox, oy });
    return this;
  }

  /** Touch encoder over a block of cells: dragging up or right turns it up. */
  enc(x, y, w, h, def) {
    const i = this.encs.push(def) - 1;
    return this.zone(x, y, w, h, `${def.label} ${def.fmt(def.get())}`, `data-enc="${i}"`);
  }

  put(x, y, text, cls = '') {
    x += this.ox; y += this.oy;
    if (y < 0 || y >= ROWS) return this;
    if (cls === 'd' && /^[-·░ ]+$/.test(text)) cls = 'e';
    [...String(text)].forEach((ch, i) => {
      const cx = x + i;
      if (cx < 0 || cx >= COLS) return;
      // Ä Ö Ü (on German keys) are not in the pixel font, and another font's would be wider than a cell: the letter and two dots
      const under = DOTTED[ch];
      if (under) this.gfx(cx - this.ox, y - this.oy, 1, 1, '<rect x="2" y="1" width="1" height="2"/><rect x="5" y="1" width="1" height="2"/>', `arrow${/^[dha]$/.test(cls) ? ` arrow-${cls}` : ''}`);
      this.rows[y][cx] = [under ?? ch, cls];
    });
    return this;
  }

  /** Restyle cells without changing the text. */
  paint(x, y, w, cls) {
    x += this.ox; y += this.oy;
    for (let i = 0; i < w && x + i < COLS; i++) this.rows[y][x + i][1] = cls;
    return this;
  }

  /** Pixel graphic (SVG) placed over a block of cells; cls: more classes for the svg. */
  gfx(x, y, w, h, inner, cls = '') {
    // drawn in 8 x 17 units per cell; placed and sized in the screen's cells (--cw, --lh: main.js snaps them
    // to whole device pixels, so they can be a hair off 8 x 17)
    this.overlays.push(`<svg class="gfx${cls ? ` ${cls}` : ''}" style="${cellBox(x + this.ox, y + this.oy, w, h)}" viewBox="0 0 ${w * CW} ${h * LH}" preserveAspectRatio="none" aria-hidden="true">${inner}</svg>`);
    return this;
  }

  /** Invisible touch target over a block of cells. */
  zone(x, y, w, h, label, data = '') {
    this.overlays.push(`<button class="zone" style="${cellBox(x + this.ox, y + this.oy, w, h)}" aria-label="${label}" ${data}></button>`);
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
