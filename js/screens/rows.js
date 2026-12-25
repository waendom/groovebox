// Pages that are a list of settings: one line each, a cursor, a line that says what the row does. The band
// pages (rhythm.js, band.js) are made of these, so they all work the same: ↑↓ choose, EDIT+arrows change,
// EDIT acts or opens, EDIT+OPT takes back, OPTION goes back a level (a page of the map has none: SHIFT+arrows), OPT+←→ is the track.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { clamp } from '../state/notes.js';

/**
 * EDIT alone acts when it is let go: EDIT held with an arrow only changes the value (and never acts first).
 * c remembers the press; returns true at the tap. While it is down and for a combination: false.
 */
export function tapped(c, ev) {
  if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return false; }
  const tap = !!(ev.tap && c.pressed);
  c.pressed = false;
  return tap;
}
export const isEdit = (ev) => ev.type === 'a' || ev.type === 'aDouble' || ev.type === 'aUp';
/** Whether an event changes something, so that main.js keeps the state before it (its `edits` contract). */
export const willEdit = (c, ev) => ev.type === 'edit' || ev.type === 'del' || (ev.type === 'aUp' && !!ev.tap && !!c.pressed);

/** Asks once before something that cannot be taken back: true when the same thing is wanted again within 2.5 s. */
export function sure(app, c, what, say = 'PRESS EDIT AGAIN TO CONFIRM') {
  if (c.confirm === what && performance.now() < c.until) { c.confirm = null; return true; }
  c.confirm = what; c.until = performance.now() + 2500;
  app.msg(say);
  return false;
}

/** 0..1 as ten marks. */
export const marks = (v, n = 10) => '▮'.repeat(Math.round(clamp(v, 0, 1) * n)) + '·'.repeat(n - Math.round(clamp(v, 0, 1) * n));

/** A row with a number: { get, set, lo, hi, big (step of ↑↓), fmt, picture (with ten marks) }. */
export function number(label, about, { get, set, lo = 0, hi = 100, step = 1, big = 10, fmt = String, picture = false }, more = {}) {
  return {
    label, about, value: fmt(get()), bar: picture ? (get() - lo) / (hi - lo) : null,
    edit: (dir) => set(clamp(get() + { left: -step, right: step, up: big, down: -big }[dir], lo, hi)),
    enc: { get: () => get() - lo, set: (v) => set(clamp(v + lo, lo, hi)), max: hi - lo, fmt: () => fmt(get()) },
    hint: [['A+←→', `±${step}`], ['A+↑↓', `±${big}`]], ...more,
  };
}
/** A row with a choice out of a list (now: the one that counts); EDIT goes to the next one. */
export function choice(label, about, list, now, set, names = (x) => String(x), more = {}) {
  const go = (d) => { const i = list.indexOf(now); set(list[(i + d + list.length) % list.length]); };
  return { label, about, value: names(now), edit: (dir) => go(dir === 'left' || dir === 'down' ? -1 : 1), act: () => go(1), hint: [['A+←→', 'CHANGE']], ...more };
}
/** A row that opens a page. */
export const door = (app, label, about, to, value = '') => ({ label, about, value, opens: true, act: () => app.goView(to), hint: [['A', 'OPEN']] });

/**
 * def: { id, path, parent, sub(app), help, rows(app) → [row | null], gap (row index → empty lines before it),
 * draw(app, g, y) extra picture, input(app, ev) first look at an event, inst(app), width (column of the values),
 * flush: the values of doors stand in that column too, info(app, row) the info line, cursor(app) }. A row with
 * quiet: true changes nothing in the song, so it makes no undo step.
 */
export function rowsPage(def) {
  const cur = def.cursor ?? ((app) => (app.ui.band ??= {})[def.id] ??= { row: 0 });
  const list = (app) => def.rows(app).filter(Boolean);
  const pick = (app) => { const c = cur(app), l = list(app); c.row = clamp(c.row, 0, Math.max(0, l.length - 1)); return [c, l, l[c.row]]; };
  return {
    help: def.help,
    enter: def.enter,
    rowsOf: list,
    cursor: cur,
    mergeEdits: true,
    edits: (app, ev) => willEdit(cur(app), ev) && !pick(app)[2]?.quiet && !(ev.type === 'aUp' && pick(app)[2]?.opens),
    render(app) {
      const [c, l, row] = pick(app), g = new Grid();
      title(g, typeof def.path === 'function' ? def.path(app) : def.path, def.sub?.(app));
      who(g, app, { inst: def.inst ? def.inst(app) ?? false : null, extra: def.extra?.(app) ?? null });
      let y = 2;
      l.forEach((r, i) => {
        y += r.gap ?? 0;
        const on = c.row === i, w = def.width ?? 11;
        g.put(0, y, r.label, on ? 'h b' : 'd');
        const text = [...String(r.value ?? '')].slice(0, 28 - w - (r.bar != null ? 11 : 0)).join('');
        if (r.opens) {
          g.put([...r.label].length + 1, y, '▸', on ? 'i c' : 'a');
          const at = Math.max(def.flush ? w : w + 2, [...r.label].length + 3);
          if (text) g.put(at, y, [...String(r.value)].slice(0, 28 - at).join(''), r.cls ?? 'h');
        } else if (text || on) g.put(w, y, text || '--', on ? 'i c' : r.cls ?? 'h');
        if (r.bar != null) g.put(18, y, marks(r.bar), r.barCls ?? (on ? 'a' : ''));
        if (r.enc) g.enc(0, y, 28, 1, { label: r.label, focus: () => { c.row = i; }, ...r.enc });
        else g.zone(0, y, 28, 1, r.label, `data-tap="${i}"`);
        y++;
      });
      def.draw?.(app, g, y, c, row);
      rightPanel(g, app, def.id);
      info(g, app, row?.info?.() ?? def.info?.(app, row) ?? [[row?.about ?? '', 'd']]);
      hints(g, [...(row?.hint ?? []), ...(def.hint?.(app, row) ?? [])]);
      return g;
    },
    input(app, ev) {
      if (def.input?.(app, ev)) return true;
      const [c, l, row] = pick(app);
      switch (ev.type) {
        case 'move':
          if (ev.dir === 'up' || ev.dir === 'down') c.row = (c.row + (ev.dir === 'up' ? l.length - 1 : 1)) % l.length;
          return true;
        case 'opt':
          if (ev.dir === 'left' || ev.dir === 'right') app.nextTrack(ev.dir === 'left' ? -1 : 1);
          return true;
        case 'edit': row?.edit?.(ev.dir); return true;
        case 'a': case 'aDouble': case 'aUp': if (tapped(c, ev)) row?.act?.(); return true;
        case 'del': row?.del?.(); return true;
        case 'b': if (def.parent) app.go(def.parent); return true;
        default: return false;
      }
    },
    /** The cursor on the row called so (and with this value); false: there is none. */
    find(app, label, value = null) {
      const i = list(app).findIndex((r) => r.label === label && (value === null || r.value === value));
      if (i >= 0) cur(app).row = i;
      return i >= 0;
    },
    /** Touch: the first tap chooses a row, the next one does what EDIT does; a row that opens does so at once. */
    tap(app, id) {
      if (def.tap?.(app, id)) return;
      const c = cur(app), i = Number(id), row = list(app)[i];
      if (!row) return;
      if (c.row === i || row.opens) { c.row = i; if (!row.quiet) app.snapshot(); row.act?.(); } else c.row = i;
    },
  };
}
