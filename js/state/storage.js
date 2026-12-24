// Browser storage, all of it belonging to this browser and this site only:
//   localStorage  user presets and the autosave (small, read synchronously at start)
//   IndexedDB     saved projects, one record each (and the user samples, see audio/samples.js)
// Up to 12/2026 all saved projects sat in one localStorage key; init() moves them over once.
// Every access is guarded: a full or blocked storage returns false instead of throwing.
import { idb } from './idb.js';

const KEYS = { presets: 'groovebox.presets.v1', projectsV1: 'groovebox.projects.v1', autosave: 'groovebox.autosave.v1' };
// automated tests open the app with ?test: they must never overwrite the user's saves
let readonly = false;
export function setStorageReadonly(on) { readonly = !!on; }

function read(key, fallback) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; } catch { return fallback; }
}
/** true: written, false: failed (storage full or blocked), null: not tried (read-only test mode) */
const write = (key, value) => writeText(key, JSON.stringify(value));
function writeText(key, text) {
  if (readonly) return null;
  try { localStorage.setItem(key, text); return true; } catch { return false; }
}

let index = [];          // saved projects, newest first: { name, saved }
let useIdb = true;       // false when IndexedDB is not available: projects stay in localStorage
let persistAsked = false;
const sortIndex = () => index.sort((a, b) => b.saved - a.saved);

export const storage = {
  get readonly() { return readonly; },
  get database() { return useIdb; },
  trackCopy(name, saved) {
    index.push({ name, saved });
    sortIndex();
    this.refreshInfo();
  },
  available() { try { localStorage.setItem('groovebox.test', '1'); localStorage.removeItem('groovebox.test'); return true; } catch { return false; } },

  /** Persistence and usage of this site's storage, refreshed by refreshInfo(). */
  info: { persisted: null, usage: null, quota: null },

  /** Load the list of saved projects; moves projects from the old single key into IndexedDB. */
  async init() {
    try {
      const recs = await idb('projects', 'readonly', (s) => s.getAll());
      index = recs.map((r) => ({ name: r.name, saved: r.saved }));
      const old = read(KEYS.projectsV1, null);
      if (old && !readonly) {
        const known = new Set(index.map((x) => x.name));
        const move = Object.entries(old).filter(([name, v]) => v?.data && !known.has(name));
        if (move.length) await idb('projects', 'readwrite', (s) => { for (const [name, v] of move) s.put({ name, saved: v.saved ?? Date.now(), data: v.data }); return null; });
        // only after every record is in IndexedDB the old key goes, freeing localStorage
        const check = await idb('projects', 'readonly', (s) => s.getAllKeys());
        if (Object.keys(old).every((name) => check.includes(name))) localStorage.removeItem(KEYS.projectsV1);
        index = (await idb('projects', 'readonly', (s) => s.getAll())).map((r) => ({ name: r.name, saved: r.saved }));
      }
    } catch {
      useIdb = false;
      index = Object.entries(read(KEYS.projectsV1, {})).map(([name, v]) => ({ name, saved: v.saved }));
    }
    sortIndex();
    await this.refreshInfo();
    return index;
  },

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

  /* saved projects: the list is kept in memory, the projects themselves are read on demand */
  projects() { return index.slice(); },
  hasProject(name) { return index.some((x) => x.name === name); },
  async saveProject(project) {
    if (readonly) return false;
    const rec = { name: project.name, saved: Date.now(), data: JSON.parse(JSON.stringify(project)) };
    try {
      if (useIdb) await idb('projects', 'readwrite', (s) => s.put(rec));
      else {
        const all = read(KEYS.projectsV1, {});
        all[rec.name] = { saved: rec.saved, data: rec.data };
        if (!write(KEYS.projectsV1, all)) return false;
      }
    } catch { return false; }
    index = index.filter((x) => x.name !== rec.name);
    index.push({ name: rec.name, saved: rec.saved });
    sortIndex();
    this.persist();
    this.refreshInfo();
    return true;
  },
  async loadProject(name) {
    try {
      if (useIdb) return (await idb('projects', 'readonly', (s) => s.get(name)))?.data ?? null;
      return read(KEYS.projectsV1, {})[name]?.data ?? null;
    } catch { return null; }
  },
  async deleteProject(name) {
    if (readonly) return false;
    try {
      if (useIdb) await idb('projects', 'readwrite', (s) => s.delete(name));
      else { const all = read(KEYS.projectsV1, {}); delete all[name]; write(KEYS.projectsV1, all); }
    } catch { return false; }
    index = index.filter((x) => x.name !== name);
    this.refreshInfo();
    return true;
  },

  /** text: the project as JSON. */
  autosave(text) { return writeText(KEYS.autosave, `{"saved":${Date.now()},"data":${text}}`); },
  loadAutosave() { return read(KEYS.autosave, null); },
  hasSession() {
    try { return localStorage.getItem(KEYS.autosave) !== null; }
    catch { return false; }
  },

  /**
   * Ask the browser to keep this site's data even when space runs low. Chrome decides without
   * asking (it looks at how the site is used); Firefox asks the user. Asked once per session.
   */
  async persist(force = false) {
    if (readonly || (persistAsked && !force) || !navigator.storage?.persist) return this.info.persisted;
    persistAsked = true;
    try { this.info.persisted = await navigator.storage.persist(); } catch { /* not allowed here */ }
    return this.info.persisted;
  },
  async refreshInfo() {
    try {
      if (navigator.storage?.persisted) this.info.persisted = await navigator.storage.persisted();
      if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); this.info.usage = e.usage; this.info.quota = e.quota; }
    } catch { /* unknown */ }
    return this.info;
  },
};
