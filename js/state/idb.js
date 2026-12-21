// One IndexedDB database for the app, belonging to this browser and this site only:
//   samples   user samples (audio as Float32 channels), key: id (U01 ...)
//   projects  saved projects, key: name
// Version 1 had only the samples store; opening version 2 adds the projects store.
const NAME = 'groovebox';
// Version 3 separates light history rows from project JSON and immutable sample audio.
const VERSION = 3;
let dbp = null;

export function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      try {
        const r = indexedDB.open(NAME, VERSION);
        r.onupgradeneeded = () => {
          const d = r.result;
          if (!d.objectStoreNames.contains('versions')) d.createObjectStore('versions', { keyPath: 'id', autoIncrement: true });
          if (!d.objectStoreNames.contains('scores')) d.createObjectStore('scores');
          if (!d.objectStoreNames.contains('recordings')) d.createObjectStore('recordings');
          if (!d.objectStoreNames.contains('samples')) d.createObjectStore('samples', { keyPath: 'id' });
          // Metadata can be read with a key cursor without cloning the audio.
          r.transaction.objectStore('samples').createIndex('metadata', ['id', 'name', 'root', 'sr']);
          if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'name' });
        };
        let blocked = false;
        r.onsuccess = () => {
          const conn = r.result;
          if (blocked) { conn.close(); return; }
          conn.onversionchange = () => { conn.close(); dbp = null; };
          conn.onclose = () => { dbp = null; };
          res(conn);
        };
        r.onerror = () => rej(r.error);
        r.onblocked = () => { blocked = true; rej(new Error('CLOSE OTHER GROOVEBOX TABS')); };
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
