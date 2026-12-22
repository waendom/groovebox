// The controls, drawn as 2 px pixel graphics on the same display as the screen.
// Layout after the M8: D-pad left; on the right four big keys, OPTION and EDIT on top,
// SELECT (shift) and START (play) below and shifted left, so SELECT is far from the D-pad
// and SELECT+arrow is a clean two-thumb grip. A small bridge between OPTION and EDIT presses both.
// Underneath, a one-octave piano with REC on the
// left and the octave shift (+ above, - below) on the right.

const P = 2;           // pixel size of the control graphics
const WIDTH = 390;     // drawing width of the whole deck
const W = WIDTH;
const H_FULL = 330, H_MIN = 240; // drawing height: full on tall screens, compact on short ones
const PIANO_X0 = 6;    // margin left of REC/REH and right of the octave keys

/**
 * Vertical layout for a drawing height H. On short screens (375x667) the deck box is wide and
 * low; a lower drawing then scales up instead of shrinking the whole deck to fit the height.
 */
function layout(H) {
  const t = (H - H_MIN) / (H_FULL - H_MIN);
  const L = (a, b) => Math.round(a + (b - a) * t);
  return {
    H,
    dpad: { cy: L(80, 96), r: L(70, 74) },
    row1: { y: L(8, 30), h: L(66, 74) },
    row2: { y: L(86, 132), h: L(62, 70) },
    pianoY: H - 82,
  };
}

/** The drawing height that fills the deck box at full width (between compact and full). */
function deckHeight(el) {
  const w = el.clientWidth, h = el.clientHeight;
  if (!w || !h) return H_FULL;
  return Math.max(H_MIN, Math.min(H_FULL, Math.round((W * h) / w)));
}

/**
 * Left and right edge of the emulated display (the frame around the screen) in drawing units: the
 * D-pad and the key block line up with it. Without the display: the edges of the deck box.
 */
function frameEdges(el, H) {
  const d = el.getBoundingClientRect();
  if (!d.width || !d.height) return [0, W];
  const scale = Math.min(d.width / W, d.height / H);
  const x0 = d.left + (d.width - W * scale) / 2;
  const f = (document.querySelector('.window') ?? el).getBoundingClientRect();
  return [Math.round((f.left - x0) / scale), Math.round((f.right - x0) / scale)];
}

function rect(x, y, w, h, cls) {
  return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
}

/** Rectangle outline with stepped corners. */
function pixelBox(x, y, w, h) {
  const n = 4;
  return rect(x + n, y + P, w - 2 * n, h - 2 * P, 'k-fill') + rect(x + P, y + n, w - 2 * P, h - 2 * n, 'k-fill')
    + rect(x + n, y, w - 2 * n, P, 'k-line') + rect(x + n, y + h - P, w - 2 * n, P, 'k-line')
    + rect(x, y + n, P, h - 2 * n, 'k-line') + rect(x + w - P, y + n, P, h - 2 * n, 'k-line')
    + rect(x + P, y + P, P, P, 'k-line') + rect(x + w - 2 * P, y + P, P, P, 'k-line')
    + rect(x + P, y + h - 2 * P, P, P, 'k-line') + rect(x + w - 2 * P, y + h - 2 * P, P, P, 'k-line');
}

/** Stepped arrow: dir up/down/left/right, tip at (x, y). */
function arrow(x, y, dir) {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const s = i * P;
    const len = P + i * 2 * P;
    if (dir === 'up') out += rect(x - len / 2, y + s, len, P, 'k-glyph k-line');
    if (dir === 'down') out += rect(x - len / 2, y - s - P, len, P, 'k-glyph k-line');
    if (dir === 'left') out += rect(x + s, y - len / 2, P, len, 'k-glyph k-line');
    if (dir === 'right') out += rect(x - s - P, y - len / 2, P, len, 'k-glyph k-line');
  }
  return out;
}

/** D-pad: a = half arm width, r = reach from the centre. */
function dpad(cx, cy, a, r) {
  const arm = (key, x, y, w, h, hit, tip) => `
    <g data-key="${key}" aria-label="${key}" role="button">
      ${rect(...hit, 'k-hit')}
      ${rect(x, y, w, h, 'k-fill')}
      ${arrow(...tip, key)}
    </g>`;
  // outline of the cross, 2 px, with stepped arm ends
  const L = (x, y, w, h) => rect(x, y, w, h, 'k-line');
  const outline =
    L(cx - a + 4, cy - r, 2 * a - 8, P) + L(cx - a + 4, cy + r - P, 2 * a - 8, P)
    + L(cx - r, cy - a + 4, P, 2 * a - 8) + L(cx + r - P, cy - a + 4, P, 2 * a - 8)
    + L(cx - a + P, cy - r + P, P, P) + L(cx + a - 2 * P, cy - r + P, P, P)
    + L(cx - a + P, cy + r - 2 * P, P, P) + L(cx + a - 2 * P, cy + r - 2 * P, P, P)
    + L(cx - r + P, cy - a + P, P, P) + L(cx - r + P, cy + a - 2 * P, P, P)
    + L(cx + r - 2 * P, cy - a + P, P, P) + L(cx + r - 2 * P, cy + a - 2 * P, P, P)
    + L(cx - a, cy - r + 4, P, r - a - 4) + L(cx + a - P, cy - r + 4, P, r - a - 4)
    + L(cx - a, cy + a, P, r - a - 4) + L(cx + a - P, cy + a, P, r - a - 4)
    + L(cx - r + 4, cy - a, r - a - 4, P) + L(cx - r + 4, cy + a - P, r - a - 4, P)
    + L(cx + a, cy - a, r - a - 4, P) + L(cx + a, cy + a - P, r - a - 4, P);
  const centre = rect(cx - a + P, cy - a + P, 2 * a - 2 * P, 2 * a - 2 * P, 'k-fill')
    + rect(cx - 7, cy - 7, 14, P, 'k-dim') + rect(cx - 7, cy + 5, 14, P, 'k-dim')
    + rect(cx - 7, cy - 7, P, 14, 'k-dim') + rect(cx + 5, cy - 7, P, 14, 'k-dim');
  return `<g class="dpad">
    ${centre}
    ${arm('up', cx - a + P, cy - r + P, 2 * a - 2 * P, r - a, [cx - a - 8, cy - r - 8, 2 * a + 16, r - a + 8], [cx, cy - r + 14])}
    ${arm('down', cx - a + P, cy + a - P, 2 * a - 2 * P, r - a, [cx - a - 8, cy + a, 2 * a + 16, r - a + 8], [cx, cy + r - 14])}
    ${arm('left', cx - r + P, cy - a + P, r - a, 2 * a - 2 * P, [cx - r - 8, cy - a - 8, r - a + 8, 2 * a + 16], [cx - r + 14, cy])}
    ${arm('right', cx + a - P, cy - a + P, r - a, 2 * a - 2 * P, [cx + a, cy - a - 8, r - a + 8, 2 * a + 16], [cx + r - 14, cy])}
    ${outline}
  </g>`;
}

/** One big key of the right-hand block, labelled with its name only. */
function blockKey(key, x, y, w, h, label, sub = '') {
  return `<g data-key="${key}" role="button" aria-label="${label}">
      ${rect(x - 4, y - 4, w + 8, h + 8, 'k-hit')}
      ${pixelBox(x, y, w, h)}
      <text x="${x + w / 2}" y="${y + h / 2 + (sub ? 0 : 6)}" text-anchor="middle" font-size="16">${label}</text>
      ${sub ? `<text class="k-sub" x="${x + w / 2}" y="${y + h / 2 + 20}" text-anchor="middle" font-size="${sub.includes('/') ? 15 : 16}">${sub}</text>` : ''}
    </g>`;
}

/**
 * Chord bridge: a narrow key over the gap between OPTION and EDIT that presses both at once
 * (delete), so one thumb can do it. Held, the arrows delete along the way.
 */
function chordBridge(x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2;
  return `<g data-chord="b a" role="button" aria-label="OPTION and EDIT together: delete">
      ${rect(x - 8, y - 6, w + 16, h + 12, 'k-hit')}
      ${pixelBox(x, y, w, h)}
      ${rect(cx - 5, cy - 1, 10, P, 'k-glyph k-line')}${rect(cx - 1, cy - 5, P, 10, 'k-glyph k-line')}
    </g>`;
}

/* ---------- mini piano: one octave, shifted by half octaves ---------- */
export const HOME = 60;            // C-4 .. B-4 is the home octave
const BLACK_SEMIS = [1, 3, 6, 8, 10];
const isBlack = (n) => BLACK_SEMIS.includes(((n % 12) + 12) % 12);

/** Darkness level of a key: 0 inside the home octave, +1 for every half octave away from it. */
export function shadeOf(n) {
  const d = n < HOME ? HOME - n : n > HOME + 11 ? n - HOME - 11 : 0;
  return Math.min(5, Math.ceil(d / 6));
}

/** The computer keys of the piano (by position, like the DAWs): A W S E D F T G Z H U J K O L P Ö Ä on QWERTZ. */
export const PIANO_CODES = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK', 'KeyO', 'KeyL', 'KeyP', 'Semicolon', 'Quote'];
const PIANO_LABELS = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Z', 'H', 'U', 'J', 'K', 'O', 'L', 'P', 'Ö', 'Ä'];
/** Lowest note the computer keys play: the C at or below the piano's first key. */
export const keyboardC = (base) => Math.floor(base / 12) * 12;

function piano(y0, base, rec, W = WIDTH, letters = false, reh = false) {
  const KH = 76, BH = 46, BW = 22;
  const x0 = PIANO_X0, recW = 40, gap = 6, octW = 34;
  const keysX = x0 + recW + gap;
  const octX = W - x0 - octW;
  const KW = octX - gap - keysX;
  const notes = Array.from({ length: 12 }, (_, i) => base + i);
  const lead = isBlack(notes[0]) ? BW / 2 : 0;
  const whites = notes.filter((n) => !isBlack(n));
  const WW = (KW - lead) / whites.length;
  let wx = keysX + lead;
  let whiteSvg = '', blackSvg = '';
  const shade = (x, y, w, h, n) => { const k = shadeOf(n); return k ? `<rect class="k-shade" x="${x}" y="${y}" width="${w}" height="${h}" style="opacity:${(k * 0.13).toFixed(2)}"/>` : ''; };
  notes.forEach((n) => {
    if (isBlack(n)) {
      const bx = Math.round(wx - BW / 2);
      const kc = n - keyboardC(base);
      const letter = letters && kc >= 0 && kc < PIANO_LABELS.length ? `<text class="k-inv k-sub" x="${bx + BW / 2}" y="${y0 + 18}" text-anchor="middle" font-size="16">${PIANO_LABELS[kc]}</text>` : '';
      blackSvg += `<g data-note="${n}" class="bk" role="button" aria-label="Note ${n}">${rect(bx, y0, BW, BH, 'k-black')}${shade(bx, y0, BW, BH, n)}${rect(bx + 6, y0 + BH - 14, BW - 12, 8, 'k-play')}${letter}</g>`;
      return;
    }
    const x = Math.round(wx);
    const w = Math.round(wx + WW) - x;
    const kc = n - keyboardC(base);
    const letter = letters && kc >= 0 && kc < PIANO_LABELS.length ? `<text class="k-sub" x="${x + w / 2 + 1}" y="${y0 + 18}" text-anchor="middle" font-size="16">${PIANO_LABELS[kc]}</text>` : '';
    const label = n % 12 === 0 ? `<text class="${shadeOf(n) >= 3 ? 'k-inv' : ''}" x="${x + w / 2 + 1}" y="${y0 + KH - 7}" text-anchor="middle" font-size="16">C${Math.floor(n / 12) - 1}</text>` : '';
    whiteSvg += `<g data-note="${n}" role="button" aria-label="Note ${n}">
        ${rect(x, y0, w, KH, 'k-fill')}${shade(x, y0, w, KH, n)}
        ${rect(x, y0, P, KH, 'k-line')}${label}${letter}
        ${rect(Math.round(x + 1 + (w - Math.round(w * 0.42)) / 2), y0 + KH - 7, Math.round(w * 0.42), 4, 'k-play')}
      </g>`;
    wx += WW;
  });
  const right = keysX + KW;
  const frame = rect(keysX, y0, KW + P, P, 'k-line') + rect(keysX, y0 + KH - P, KW + P, P, 'k-line') + rect(right, y0, P, KH, 'k-line')
    + (lead ? rect(keysX, y0, P, KH, 'k-line') : '');
  const half = (KH - 4) / 2;
  const btn = (attr, x, y, w, h, label, size, cls = '') => `<g ${attr} role="button" class="${cls}">
      ${rect(x - 3, y - 3, w + 6, h + 6, 'k-hit')}
      ${pixelBox(x, y, w, h)}
      <text x="${x + w / 2}" y="${y + h / 2 + 6}" text-anchor="middle" font-size="${size}">${label}</text>
    </g>`;
  // REC above, REH (rehearsal: the keys only sound, nothing is written) below
  return btn(`data-rec="1" aria-label="Record" aria-pressed="${rec}"`, x0, y0, recW, half, rec ? '●REC' : 'REC', 16, rec ? 'is-down' : '')
    + btn(`data-reh="1" aria-label="Rehearsal: keys play without writing" aria-pressed="${reh}"`, x0, y0 + half + 4, recW, half, 'REH', 16, reh ? 'is-down' : '')
    + whiteSvg + frame + blackSvg
    + btn('data-oct="up" aria-label="Piano half an octave up"', octX, y0, octW, half, '+', 20)
    + btn('data-oct="down" aria-label="Piano half an octave down"', octX, y0 + half + 4, octW, half, '-', 20);
}

/** Landscape on a tablet or computer: D-pad left, keys right, a wider piano under the screen. */
export const isWide = () => window.innerWidth > window.innerHeight && window.innerWidth >= 700;

function renderWide(el, base, rec, reh, pad) {
  const labels = pad ?? ['Y', 'X', '⇧', 'SPACE'];
  el.dataset.mode = 'wide';
  const svg = (cls, w, h, body) => `<svg class="deck-part ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">${body}</svg>`;
  el.innerHTML = svg('deck-dpad', 172, 172, dpad(86, 86, 26, 74))
    + svg('deck-keys', 212, 176, blockKey('b', 40, 10, 76, 74, 'OPTION', labels[0]) + blockKey('a', 124, 10, 78, 74, 'EDIT', labels[1])
      + chordBridge(112, 30, 16, 34) + blockKey('select', 8, 98, 90, 70, 'SHIFT', labels[2]) + blockKey('start', 106, 98, 96, 70, 'PLAY', labels[3]))
    + svg('deck-piano', 620, 86, piano(4, base, rec, 620, !pad, reh));
}

export function renderDeck(el, base = HOME, rec = false, reh = false, pad = null) {
  if (isWide()) { renderWide(el, base, rec, reh, pad); return; }
  el.dataset.mode = 'tall';
  const L = layout(deckHeight(el));
  const { row1: r1, row2: r2 } = L;
  const [fL, fR] = frameEdges(el, L.H);
  el.dataset.h = L.H;
  el.dataset.f = `${fL},${fR}`;
  // the D-pad's left side sits halfway between REC/REH and the display's left edge; the right side of
  // EDIT and PLAY halfway between the octave keys and the display's right edge (the five keys keep their spacing)
  const cx = Math.round((PIANO_X0 + fL) / 2) + L.dpad.r;
  const R = Math.round((W - PIANO_X0 + fR) / 2);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${L.H}" width="${W}" height="${L.H}" preserveAspectRatio="xMidYMid meet" style="max-width:100%;max-height:100%;margin:auto">
    ${dpad(cx, L.dpad.cy, 26, L.dpad.r)}
    ${blockKey('b', R - 162, r1.y, 76, r1.h, 'OPTION', pad?.[0])}
    ${blockKey('a', R - 78, r1.y, 78, r1.h, 'EDIT', pad?.[1])}
    ${chordBridge(R - 90, r1.y + Math.round((r1.h - 34) / 2), 16, 34)}
    ${blockKey('select', R - 194, r2.y, 90, r2.h, 'SHIFT', pad?.[2])}
    ${blockKey('start', R - 96, r2.y, 96, r2.h, 'PLAY', pad?.[3])}
    ${piano(L.pianoY, base, rec, WIDTH, false, reh)}
  </svg>`;
}

/** True when the deck box now wants another drawing height (after a resize). */
export function deckNeedsLayout(el) {
  const wide = isWide();
  if ((wide ? 'wide' : 'tall') !== el.dataset.mode) return true;
  if (wide) return false;
  const H = deckHeight(el);
  return String(H) !== el.dataset.h || frameEdges(el, H).join(',') !== el.dataset.f;
}

export function setKeyDown(el, key, down) {
  el.querySelector(`[data-key="${key}"]`)?.classList.toggle('is-down', down);
  if (key === 'a' || key === 'b') {
    const both = el.querySelector('[data-key="a"]')?.classList.contains('is-down') && el.querySelector('[data-key="b"]')?.classList.contains('is-down');
    el.querySelector('[data-chord]')?.classList.toggle('is-down', !!both);
  }
}
/** The note a track just played: a small bar on its key, apart from the pressed look. */
export function setNotePlaying(el, note, on) {
  el.querySelector(`[data-note="${note}"]`)?.classList.toggle('is-playing', on);
}
export function setNoteDown(el, note, down) {
  el.querySelector(`[data-note="${note}"]`)?.classList.toggle('is-down', down);
}
