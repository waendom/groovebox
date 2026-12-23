// Rhythm masks: which steps are played. CYCLE is the length of the mask (1 to 32 steps); it runs on from
// bar to bar, so 15 steps against a phrase of 16 meet again after 240.
import { clamp } from './notes.js';
import { sanitizeLanes } from './lanes.js';

/** Euclidean rhythm: k hits as even as possible over n steps, turned by rot. */
export function euclid(k, n = 16, rot = 0) {
  const hits = Array(n).fill(false);
  for (let j = 0; j < k; j++) hits[Math.floor((j * n) / k)] = true;
  return Array.from({ length: n }, (_, i) => hits[(((i - rot) % n) + n) % n]);
}

export const SOURCES = ['PHRASE', 'EUCLID', 'CUSTOM', 'LANES'];
export const CYCLE_MAX = 32;
/** A step of a CUSTOM rhythm: on, accent, length in steps, chance in %, micro in 1/96 step, rest: kept free. */
export const emptyCell = () => ({ on: 0, acc: 0, len: 1, cha: 100, mic: 0, rest: 0 });

/** The rhythm part of a machine (state/turing.js). */
export const defaultRhythm = () => ({ src: 'PHRASE', hits: 5, cycle: 16, rot: 0, count: 'HITS' });

export function sanitizeRhythm(m) {
  if (!SOURCES.includes(m.src)) m.src = 'PHRASE';
  m.cycle = clamp((m.cycle ?? 16) | 0, 1, CYCLE_MAX);
  m.hits = clamp((m.hits ?? 5) | 0, 0, m.cycle);
  m.rot = ((((m.rot ?? 0) | 0) % m.cycle) + m.cycle) % m.cycle;
  if (!['HITS', 'STEPS'].includes(m.count)) m.count = 'HITS';
  if (m.src === 'LANES' && !m.lanes) m.src = 'PHRASE';
  sanitizeLanes(m); // (LANES: a patch of its own, state/lanes.js)
  if (m.cells !== undefined) {
    m.cells = (Array.isArray(m.cells) ? m.cells : []).slice(0, CYCLE_MAX).map((c) => ({
      on: c?.on ? 1 : 0, acc: c?.acc ? 1 : 0, len: clamp((c?.len ?? 1) | 0, 1, 16), cha: clamp((c?.cha ?? 100) | 0, 0, 100),
      mic: clamp((c?.mic ?? 0) | 0, -48, 48), rest: c?.rest ? 1 : 0,
    }));
    if (!m.cells.length) delete m.cells;
  }
  return m;
}

/** What the mask says at a step counted since the start: null (nothing) or a cell. PHRASE has no mask. */
export function maskAt(m, abs) {
  const n = Math.max(1, m.cycle);
  const at = (((abs - m.rot) % n) + n) % n;
  if (m.src === 'EUCLID') {
    if (!m.hits) return null;
    // the same places as euclid(hits, cycle), asked for one step
    const j = Math.ceil((at * m.hits) / n);
    if (j >= m.hits || Math.floor((j * n) / m.hits) !== at) return null;
    let next = 1;
    while (next < n && !onEuclid(m, (at + next) % n, n)) next++;
    return { on: 1, acc: at === 0 ? 1 : 0, len: next, cha: 100, mic: 0, rest: 0, legato: true };
  }
  if (m.src === 'CUSTOM') {
    const c = m.cells?.[at];
    return c && (c.on || c.rest) ? c : null;
  }
  return null;
}
function onEuclid(m, at, n) {
  const j = Math.ceil((at * m.hits) / n);
  return j < m.hits && Math.floor((j * n) / m.hits) === at;
}
/** The mask over `steps` steps from `from` on: ' ' none, 'x' hit, 'X' accent, 'o' kept free. */
export const maskLine = (m, steps = 16, from = 0) => Array.from({ length: steps }, (_, i) => {
  const c = maskAt(m, from + i);
  return !c ? ' ' : c.rest ? 'o' : c.acc ? 'X' : 'x';
}).join('');
/** CUSTOM starts from the rhythm there is now. */
export function cellsFrom(m) {
  const cells = Array.from({ length: m.cycle }, (_, i) => {
    const c = m.src === 'CUSTOM' ? m.cells?.[i] : maskAt({ ...m, rot: 0 }, i);
    return c ? { on: c.on, acc: c.acc, len: c.legato ? Math.max(1, Math.min(4, c.len)) : c.len, cha: c.cha, mic: c.mic, rest: c.rest } : emptyCell();
  });
  return cells;
}
