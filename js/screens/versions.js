import { hints, info, rightPanel, title, who } from '../ui/panel.js';
import { checkpoint, deleteVersion, restoreCopy, versionList } from '../state/history.js';
import { clamp } from '../state/notes.js';

export function versionError(err) {
  if (err?.name === 'QuotaExceededError') return 'STORAGE FULL. EXPORT YOUR SONG';
  return err?.message?.match(/^[A-Z 0-9]{1,39}$/)?.[0] ?? 'VERSION ERROR. EXPORT YOUR SONG';
}

async function run(app, action) {
  const state = app.ui.versions;
  if (!state || state.busy) return;
  state.busy = true;
  app.dirty();
  try {
    await action?.(state);
    if (app.ui.versions === state) {
      state.rows = await versionList();
      state.error = null;
    }
  } catch (error) {
    state.error = versionError(error);
    app.msg(state.error);
  } finally { state.busy = false; app.dirty(); }
}

export function openVersions(app, all = false) {
  app.ui.versions = { row: 0, top: 0, all, rows: [] };
  run(app);
}

function list(app) {
  const s = app.ui.versions;
  return s.all ? s.rows : s.rows.filter(x => x.name === app.project.name);
}

export function renderVersions(g, app) {
  const s = app.ui.versions, rows = list(app);
  title(g, 'PROJECT/VERSIONS');
  who(g, app);
  g.oy = 1;
  g.put(0, 1, s.all ? '< ALL PROJECTS >' : '< ' + app.project.name + ' >', 'a');
  s.row = clamp(s.row, 0, rows.length);
  g.put(0, 2, '+ SAVE NAMED VERSION', s.row === 0 ? 'i c' : 'h');
  s.top = clamp(s.top, Math.max(0, s.row - 7), Math.max(0, s.row - 1));
  rows.slice(s.top, s.top + 7).forEach((r, i) => {
    const y = 4 + i * 2, d = new Date(r.saved);
    const date = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
    g.put(0, y, r.name, s.row === s.top + i + 1 ? 'i c' : 'h')
      .put(13, y, r.reason, 'a')
      .put(0, y + 1, date + ' ' + d.toTimeString().slice(0, 5), 'd')
      .put(12, y + 1, r.label || '', 'h');
  });
  if (!rows.length) g.put(0, 5, s.busy ? 'LOADING...' : 'NO VERSIONS', 'd');
  const sel = rows[s.row - 1];
  rightPanel(g, app, 'project');
  info(g, app, [[s.error || (s.busy ? 'WORKING...' : sel
    ? '#' + sel.id + '  ' + new Date(sel.saved).toLocaleString('de-DE') + '  COPY'
    : 'THE LAST 10 ARE KEPT. NAMED ONES STAY'), s.error ? 'r' : 'd']]);
  hints(g, [['←→', 'FILTER'], ['A', sel ? 'COPY' : 'NAME'], ...(sel ? [['A+B', 'DEL']] : [])]);
  return g;
}

export function versionInput(app, ev, namePoint) {
  const s = app.ui.versions, rows = list(app);
  if (ev.type === 'b') { app.ui.versions = null; return true; }
  if (s.busy) return true;
  const item = rows[s.row - 1];
  if (ev.type === 'move') {
    s.confirm = null;
    if (ev.dir === 'left' || ev.dir === 'right') { s.all = !s.all; s.row = s.top = 0; }
    else s.row = clamp(s.row + (ev.dir === 'up' ? -1 : 1), 0, rows.length);
  } else if (ev.type === 'del' && item) {
    if (s.confirm === item.id && performance.now() < s.until) {
      s.confirm = null;
      run(app, () => deleteVersion(item.id));
    } else {
      s.confirm = item.id; s.until = performance.now() + 2500;
      app.msg('EDIT+OPT AGAIN DELETES VERSION');
    }
  } else if (ev.type === 'a') {
    s.confirm = null;
    if (!item) {
      if (s.error && !s.rows.length) { run(app); return true; }
      namePoint(label => run(app, async () => {
        const made = await checkpoint(app.project, app.engine.samples, 'MANUAL', label);
        app.msg(made ? 'VERSION SAVED' : 'ALREADY SAVED');
      }));
    } else run(app, async () => {
      // Save the copy first. A full disk or missing sample must never replace
      // the active session, nor can the pre-open checkpoint evict our source.
      const current = JSON.stringify(app.project);
      const copy = await restoreCopy(item.id, app.engine.samples, app.project.name);
      try {
        await checkpoint(app.project, app.engine.samples, 'BEFORE');
      } catch {
        app.msg('THE COPY IS IN LOAD. NO VERSION WAS SAVED');
        return;
      }
      if (app.ui.versions !== s || app.ui.screen !== 'project' || current !== JSON.stringify(app.project)) {
        app.msg('THE COPY IS IN LOAD');
        return;
      }
      app.ui.versions = null;
      await app.loadProject(copy);
      app.go('song');
      app.msg('OPENED COPY ' + copy.name);
    });
  }
  return true;
}
