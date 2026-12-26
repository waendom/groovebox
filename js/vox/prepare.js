// The words of a SINGER instrument, ready to sing: asked for by instrument, worked out once per text and voice in a
// worker, kept outside the song (undo copies and files hold only the text).
import { habitsOf } from './express.js';

let worker = null, seq = 0, local = false;
const jobs = new Map(), pending = new Map(), recent = new Map(), ready = new WeakMap();
const run = async (job) => (await import('./words.js')).prepareWords(job);
function request(job) {
  if (local || typeof Worker === 'undefined') return run(job);
  if (!worker) {
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { local = true; return run(job); }
    worker.onmessage = ({ data: { id, error, result } }) => { const j = jobs.get(id); jobs.delete(id); if (error) j?.reject(Error(error)); else j?.resolve(result); };
    worker.onerror = () => { local = true; worker.terminate(); worker = null; for (const j of jobs.values()) run(j.job).then(j.resolve, j.reject); jobs.clear(); };
  }
  return new Promise((resolve, reject) => { const id = ++seq; jobs.set(id, { job, resolve, reject }); worker.postMessage({ id, job }); });
}

/** What the pieces depend on. say: the song's own pronunciations. */
export function jobOf(inst, say = null) {
  const p = inst.p, sung = p.mode === 2, h = habitsOf(p.mood, p.second, p.mix / 255, p.much / 255).artic, artic = Math.round(8 * Math.max(-1, Math.min(1, (p.artic - 128) / 128 + h))) / 8;
  const low = inst.text.toLowerCase(), mine = say ? Object.fromEntries(Object.entries(say).filter(([w]) => low.includes(w))) : {};
  return { text: inst.text, voice: p.voice, sung, artic, say: mine };
}
const keyOf = (job) => JSON.stringify([job.text, job.voice, job.sung, job.artic, job.say]);
/** Ready words of an instrument, or null: { words, syl, lines, pieces, lost, unsure, key }. Older ones while new ones are made: `stale`. */
export function preparedWords(inst, say = null) {
  const key = keyOf(jobOf(inst, say)); let x = ready.get(inst); if (x?.key === key) return x;
  x = recent.get(key); if (x) ready.set(inst, x); return x ?? null; // (a copy of an instrument, an undo: the words are still there)
}
export const lastWords = (inst) => ready.get(inst) ?? null;
export async function prepareSinger(inst, say = null) {
  const job = jobOf(inst, say), key = keyOf(job); let x = preparedWords(inst, say) ?? recent.get(key);
  if (!x) {
    if (!pending.has(key)) pending.set(key, request(job).then((r) => { const e = { ...r, key }; recent.set(key, e); if (recent.size > 12) recent.delete(recent.keys().next().value); return e; }).finally(() => pending.delete(key)));
    x = await pending.get(key);
  }
  if (key === keyOf(jobOf(inst, say))) ready.set(inst, x);
  return x;
}
export const prepareSingers = (project) => Promise.all(Object.values(project.instruments ?? {}).filter((o) => o?.type === 'singer').map((o) => prepareSinger(o, project.say)));
