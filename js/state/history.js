// History is independent of the last-session autosave. The browser only reads
// headers to draw the list. All changes to a version and its audio commit together.
import { db, idb } from './idb.js';
import { storage } from './storage.js';
import { usedUserSamples, remapSamples, freeName } from './transfer.js';
import { migrateProject } from './migrate.js';

const AUTO_LIMIT = 10;
const stores = ['versions', 'scores', 'recordings'];
const request = (r) => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});

// Inside work only await IDB requests. In particular never hash samples in a transaction.
async function transact(names, mode, work) {
  if (storage.readonly || !storage.database) throw new Error('VERSION STORAGE UNAVAILABLE');
  const tx = (await db()).transaction(names, mode);
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error ?? new Error('VERSION NOT SAVED'));
  });
  const result = work(...names.map(name => tx.objectStore(name))).catch(error => {
    try { tx.abort(); } catch { /* already aborted */ }
    throw error;
  });
  return (await Promise.all([result, done]))[0];
}

async function digest(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, '0')).join('');
}
const fingerprint = text => digest(new TextEncoder().encode(text));
// User audio is immutable. Replacing U01 creates new channel arrays, even
// when its name, root, duration and rate have not changed.
const cache = new WeakMap();
async function audioKey(ch) {
  if (!ch?.length || !ch[0]?.length || ch.some(c => !(c instanceof Float32Array) || c.length !== ch[0].length))
    throw new Error('BROKEN SAMPLE AUDIO');
  if (!cache.has(ch)) cache.set(ch, (await Promise.all(ch.map(digest))).join('/'));
  return cache.get(ch);
}

async function capture(project, library, json = JSON.stringify(project)) {
  const ids = usedUserSamples(project);
  const entries = await Promise.all(ids.map(id => library.ensure(id)));
  const refs = [], audio = new Map();
  for (const [i, e] of entries.entries()) {
    if (!e?.ch || library.info(ids[i]) !== e) throw new Error('MISSING SAMPLE ' + ids[i]);
    const key = await audioKey(e.ch);
    refs.push({ id: e.id, name: e.name, root: e.root, sr: e.sr, key });
    audio.set(key, e.ch);
  }
  return { json, refs, audio, signature: await fingerprint(json + JSON.stringify(refs)) };
}

function prune(rows, removed, versions, scores, recordings) {
  const keep = new Set(rows.filter(r => !removed.includes(r)).flatMap(r => r.refs.map(s => s.key)));
  for (const row of removed) {
    versions.delete(row.id);
    scores.delete(row.id);
    for (const ref of row.refs) if (!keep.has(ref.key)) recordings.delete(ref.key);
  }
}

// Serialize captures, including hashing, so a slow previous save cannot overtake a new one.
let queue = Promise.resolve();
export function checkpoint(project, library, reason = 'AUTO', label = '') {
  if (storage.readonly) return Promise.resolve(false);
  const name = project.name, saved = Date.now();
  const data = capture(project, library);
  const task = Promise.all([queue, data]).then(([, { json, refs, audio, signature }]) =>
    transact(stores, 'readwrite', async (versions, scores, recordings) => {
      const rows = await request(versions.getAll());
      const own = rows.filter(r => r.name === name && !r.take).reverse();
      const last = own[0];
      if (last?.signature === signature) {
        if (!label || last.label === label) return false;
        // Pin an existing automatic point instead of saving it twice.
        if (!last.label) {
          versions.put({ ...last, label, reason, saved });
          return true;
        }
      }
      const row = { name, reason, label, saved, refs, signature };
      const id = await request(versions.add(row));
      scores.add(json, id);
      for (const [key, ch] of audio) {
        if (!await request(recordings.count(key))) recordings.add(ch, key);
      }
      const expired = own.filter(r => !r.label).slice(AUTO_LIMIT - (label ? 0 : 1));
      if (expired.length) prune([...rows, row], expired, versions, scores, recordings);
      return true;
    }));
  queue = task.catch(() => {}).then(() => { stale = true; });
  return task;
}

// How many versions each song has, for PROJECT: read once, and again after something was saved or deleted.
let counts = null, stale = true, asking = false;
/** Versions of the song called so, null while they are being counted for the first time. then: called when the number is there. */
export function versionCount(name, then) {
  if (stale && !asking) {
    asking = true; stale = false;
    versionList().catch(() => []).then((rows) => {
      counts = new Map();
      for (const r of rows) counts.set(r.name, (counts.get(r.name) ?? 0) + 1);
      asking = false;
      then?.();
    });
  }
  return counts ? counts.get(name) ?? 0 : null;
}

export async function versionList() {
  await queue;
  if (storage.readonly || !storage.database) throw new Error('VERSION STORAGE UNAVAILABLE');
  return (await idb('versions', 'readonly', s => s.getAll())).filter(r => !r.take).reverse();
}

/* ---------- moments and performances (js/tape/store.js): kept beside the versions, with the samples they play ---------- */
/** project: any song whose instruments hold every sample that is needed; json: what is stored; take: the row's own facts. Returns its id. */
export function addTake(project, library, json, take) {
  const data = capture(project, library, json);
  const task = Promise.all([queue, data]).then(([, { refs, audio, signature }]) =>
    transact(stores, 'readwrite', async (versions, scores, recordings) => {
      const id = await request(versions.add({ name: take.song, saved: take.saved, refs, signature, take }));
      scores.add(json, id);
      for (const [key, ch] of audio) if (!await request(recordings.count(key))) recordings.add(ch, key);
      return id;
    }));
  queue = task.catch(() => {});
  return task;
}
export async function takeRows() {
  await queue;
  if (!storage.database) return [];
  return (await idb('versions', 'readonly', s => s.getAll())).filter(r => r.take).reverse();
}
/** What was stored, and its samples: { json, refs, audio (by key) }. */
export async function readTake(id) {
  await queue;
  return transact(stores, 'readonly', async (versions, scores, recordings) => {
    const row = await request(versions.get(id)), json = row && await request(scores.get(id));
    if (!json) throw new Error('TAKE NOT FOUND');
    const audio = new Map();
    for (const { key } of row.refs) if (!audio.has(key)) audio.set(key, await request(recordings.get(key)));
    return { json, refs: row.refs, audio };
  });
}
export async function changeTake(id, take) {
  await queue;
  return transact(['versions'], 'readwrite', async (versions) => { const row = await request(versions.get(id)); if (row) versions.put({ ...row, take: { ...row.take, ...take } }); });
}

export async function deleteVersion(id) {
  await queue;
  return transact(stores, 'readwrite', async (versions, scores, recordings) => {
    const rows = await request(versions.getAll());
    prune(rows, rows.filter(r => r.id === id), versions, scores, recordings);
    stale = true;
  });
}

export async function restoreCopy(id, library, currentName) {
  await queue;
  const { row, json, audio } = await transact(stores, 'readonly', async (versions, scores, recordings) => {
    const row = await request(versions.get(id));
    if (!row) throw new Error('VERSION NOT FOUND');
    const json = await request(scores.get(id));
    const audio = new Map();
    for (const { key } of row.refs) if (!audio.has(key)) audio.set(key, await request(recordings.get(key)));
    return { row, json, audio };
  });
  if (!json || await fingerprint(json + JSON.stringify(row.refs)) !== row.signature) throw new Error('DAMAGED VERSION');
  for (const [key, ch] of audio) if (!ch || await audioKey(ch) !== key) throw new Error('MISSING OR DAMAGED AUDIO');
  const copy = migrateProject(JSON.parse(json));
  const map = Object.create(null), additions = [];
  const users = library.user();
  const taken = new Set(users.map(e => e.id));
  const claimed = new Set();
  for (const ref of row.refs) {
    // A previous restore may already have put this recording in a
    // different free slot. Preserve distinct source slots within one song.
    const candidates = users.filter(e => !claimed.has(e.id) && e.name === ref.name &&
      e.root === ref.root && e.sr === ref.sr);
    candidates.sort((a, b) => Number(b.id === ref.id) - Number(a.id === ref.id));
    for (const candidate of candidates) {
      const e = await library.ensure(candidate.id);
      if (e?.ch && await audioKey(e.ch) === ref.key) {
        map[ref.id] = e.id;
        claimed.add(e.id);
        break;
      }
    }
    if (map[ref.id]) continue;
    const slot = library.nextUserId(taken);
    if (!slot) throw new Error('NO FREE SAMPLE SLOTS');
    taken.add(slot);
    map[ref.id] = slot;
    additions.push({ id: slot, name: ref.name, sr: ref.sr, root: ref.root, ch: audio.get(ref.key) });
  }
  remapSamples(copy, map);
  const saved = Date.now();
  await transact(['projects', 'samples'], 'readwrite', async (projects, samples) => {
    const names = new Set([row.name, currentName, ...await request(projects.getAllKeys())]);
    copy.name = freeName(row.name, n => names.has(n));
    if (names.has(copy.name)) throw new Error('NO FREE COPY NAME');
    // add (never put) also protects against a concurrent write from another tab.
    for (const item of additions) samples.add(item);
    projects.add({ name: copy.name, saved, data: copy });
  });
  library.acceptRecovered(additions);
  storage.trackCopy(copy.name, saved);
  return copy;
}
