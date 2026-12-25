// Pages that are a long list of lines (EVENTS, MOMENTS): ↑↓ one line, OPTION+↑↓ 16, EDIT does something with the line,
// EDIT+arrows changes it, EDIT+OPT takes it away. Short lists of settings are made with rows.js.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { tapped } from './rows.js';

const LINES = 16;
/** def: { id, path, parent, help, empty, lines(app) -> [{ left, right, cls, about }], act(app, i), edit(app, i, dir), del(app, i, cursor), play(app), hint } */
export function listPage(def) {
  const cur = (app) => (app.ui.band ??= {})[def.id] ??= { row: 0, top: 0 };
  const at = (app) => { const c = cur(app), l = def.lines(app); c.row = Math.max(0, Math.min(l.length - 1, c.row)); c.top = Math.max(0, Math.min(c.top ?? 0, c.row, Math.max(0, l.length - LINES))); if (c.row >= c.top + LINES) c.top = c.row - LINES + 1; return [c, l]; };
  return {
    help: def.help, cursor: cur, edits: () => false,
    render(app) {
      const [c, l] = at(app), g = new Grid();
      title(g, typeof def.path === 'function' ? def.path(app) : def.path);
      who(g, app, { inst: false, extra: l.length ? `${c.row + 1} OF ${l.length}` : '' });
      if (!l.length) g.put(0, 4, def.empty, 'd');
      l.slice(c.top, c.top + LINES).forEach((x, i) => {
        const y = 2 + i, on = c.top + i === c.row, right = String(x.right ?? ''), room = 28 - (right ? right.length + 1 : 0);
        g.put(0, y, [...x.left].slice(0, room).join('').padEnd(on ? room : 0), on ? 'i c' : x.cls ?? '');
        if (right) g.put(28 - right.length, y, right, on ? 'h' : x.cls ?? '');
        g.zone(0, y, 28, 1, x.left, `data-tap="${c.top + i}"`);
      });
      if (c.top > 0) g.put(28, 2, '↑', 'd');
      if (c.top + LINES < l.length) g.put(28, 1 + LINES, '↓', 'd');
      rightPanel(g, app, def.id);
      info(g, app, [[l[c.row]?.about ?? '', 'd']]);
      hints(g, l.length ? def.hint ?? [] : []);
      return g;
    },
    input(app, ev) {
      const [c, l] = at(app), n = l.length, up = ev.dir === 'up';
      switch (ev.type) {
        case 'move': if (n && (up || ev.dir === 'down')) c.row = (c.row + (up ? n - 1 : 1)) % n; return true;
        case 'opt': if (up || ev.dir === 'down') c.row = Math.max(0, Math.min(n - 1, c.row + (up ? -LINES : LINES))); return true;
        case 'edit': if (n) def.edit?.(app, c.row, ev.dir); c.pressed = false; return true;
        case 'a': case 'aDouble': case 'aUp': if (tapped(c, ev) && n) def.act?.(app, c.row); return true;
        case 'del': c.pressed = false; if (n) def.del?.(app, c.row, c); return true;
        case 'play': if (def.play) { def.play(app); return true; } return false;
        case 'b': app.go(def.parent); return true;
        default: return false;
      }
    },
    tap(app, id) { const [c] = at(app); if (c.row === Number(id)) def.act?.(app, c.row); else c.row = Number(id); },
  };
}
