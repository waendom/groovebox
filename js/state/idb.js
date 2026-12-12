// One IndexedDB database for the app, belonging to this browser and this site only:
//   samples   user samples (audio as Float32 channels), key: id (U01 ...)
//   projects  saved projects, key: name
// Version 1 had only the samples store; opening version 2 adds the projects store.
const NAME = 'groovebox';
const VERSION = 2;
let dbp = null;

export function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open(NAME, VERSION);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('samples')) d.createObjectStore('samples', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'name' });
        };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('database blocked by another tab'));
      } catch (e) { rej(e); }
    });
    dbp.catch(() => { dbp = null; }); // a later call may try again
  }
  return dbp;
}

/** Run fn(store) in a transaction; resolves with the last request's result when it commits. */
export async function idb(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => res(req?.result);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error ?? new Error('transaction aborted'));
  });
}
