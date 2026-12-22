// Parameter rows: LABEL  HEX ██████░░░░ VALUE   (enums show their name instead of hex and bar)
import { bar } from './grid.js';
import { hex, clamp } from '../state/notes.js';

/** curve(k): null, or { value } for a knob with a curve in the phrase (value: where it is now, or null). */
export function paramRows(g, y0, defs, values, cursor, curve = null) {
  defs.forEach((d, i) => {
    const y = y0 + i;
    const moving = curve?.(d.k);
    const v = moving?.value ?? values[d.k];
    if (moving) g.put(8, y, '~', 'a');
    const cur = i === cursor;
    g.put(0, y, d.label, cur ? 'h b' : 'd');
    if (d.enumLabels) {
      g.put(9, y, d.enumLabels[v], cur ? 'i c' : 'h');
      return;
    }
    g.put(9, y, hex(v), cur ? 'i c' : 'h');
    const [on, off] = bar(v / d.max, 10);
    g.put(12, y, on, cur ? 'a' : '').put(12 + on.length, y, off, 'd');
    g.put(23, y, String((d.fmtCtx && d.fmtCtx(v, values)) || d.fmt(v)).slice(0, 6));
  });
}

const STEP = { left: -1, right: 1, up: 16, down: -16 };

/** A + arrow on a parameter. Returns true when the value changed. */
export function editParam(def, values, dir) {
  const old = values[def.k];
  let d = STEP[dir];
  if (def.enumLabels || def.max < 16) d = Math.sign(d);
  values[def.k] = clamp(old + d, 0, def.max);
  return values[def.k] !== old;
}

export const PARAM_HINTS = [['A+←→', '±1'], ['A+↑↓', '±10']];
