// Browser storage for user presets, saved projects and the autosave.
// localStorage belongs to this browser only and can be cleared by it; every access is guarded.
const KEYS = { presets: 'groovebox.presets.v1', projects: 'groovebox.projects.v1', autosave: 'groovebox.autosave.v1' };
// automated tests open the app with ?test: they must never overwrite the user's saves
let readonly = false;
export function setStorageReadonly(on) { readonly = !!on; }

function read(key, fallback) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}
function write(key, value) {
  if (readonly) return false;
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const storage = {
  available() { try { localStorage.setItem('groovebox.test', '1'); localStorage.removeItem('groovebox.test'); return true; } catch { return false; } },

  /* user presets: category = synth | kit | voice */
  presets(cat) { return read(KEYS.presets, {})[cat] ?? []; },
  savePreset(cat, data) {
    const all = read(KEYS.presets, {});
    const list = (all[cat] ?? []).filter((x) => x.name !== data.name);
    list.push(data);
    list.sort((a, b) => a.name.localeCompare(b.name));
    all[cat] = list;
    return write(KEYS.presets, all);
  },
  deletePreset(cat, name) {
    const all = read(KEYS.presets, {});
    all[cat] = (all[cat] ?? []).filter((x) => x.name !== name);
    return write(KEYS.presets, all);
  },

  /* projects */
  projects() { return Object.entries(read(KEYS.projects, {})).map(([name, v]) => ({ name, saved: v.saved })).sort((a, b) => b.saved - a.saved); },
  saveProject(project) {
    const all = read(KEYS.projects, {});
    all[project.name] = { saved: Date.now(), data: project };
    return write(KEYS.projects, all);
  },
  loadProject(name) { return read(KEYS.projects, {})[name]?.data ?? null; },
  deleteProject(name) { const all = read(KEYS.projects, {}); delete all[name]; return write(KEYS.projects, all); },

  autosave(project) { return write(KEYS.autosave, { saved: Date.now(), data: project }); },
  loadAutosave() { return read(KEYS.autosave, null); },
};
