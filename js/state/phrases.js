// How long phrases and chains are. A phrase is an array of 1 to 128 steps, 16 unless the user makes it longer or
// shorter (PHRASE TOOLS, LENGTH); its length is the array's length and nothing else, so copies, takes and undo keep it.
// Long phrases are shown in pages of 16 steps, and in a chain each page takes one bar. A phrase whose length is no
// whole number of bars (12, 20 ...) holds its place in the chain for the bars it needs (one, two ...) and runs on
// against them for as long as the track plays it (sequencer/player.js placeIn): that is how rhythms of different
// lengths go on top of each other.

export function emptyStep() { return { n: null, v: null, i: null, fx: [null, null, null] }; }

export const PAGE = 16, MAX_STEPS = 128;
export const stepsOf = (ph) => ph?.length || PAGE;
/** Pages of a phrase, which are the bars it takes in a chain. */
export const pagesOf = (ph) => Math.ceil(stepsOf(ph) / PAGE);
export const runsOn = (ph) => stepsOf(ph) % PAGE !== 0;
export const pageOf = (step) => step & ~15;
/** A step's name: its hex digit, with the page before it in a phrase of several. */
export const stepName = (ph, step) => (pagesOf(ph) > 1 ? `${(step >> 4) + 1}.` : '') + (step & 15).toString(16).toUpperCase();
export const lengthName = (ph) => { const n = stepsOf(ph); return `${n} STEP${n === 1 ? '' : 'S'}`; };

/** Rows of a chain up to its last phrase. */
export function chainLength(chain) {
  if (!chain) return 0;
  let last = -1;
  chain.forEach((r, i) => { if (r.p !== null) last = i; });
  return last + 1;
}
const barsAt = (p, row) => (row?.p === null || row?.p === undefined ? 1 : pagesOf(p.phrases[row.p]));
/** Bars of a chain (an empty row is one). */
export function chainBars(p, chain) {
  let n = 0;
  for (let i = chainLength(chain) - 1; i >= 0; i--) n += barsAt(p, chain[i]);
  return n;
}
/** Where a bar of a chain is, the chain starting over at its end: { row, page }, or null in an empty chain. */
export function chainAt(p, chain, bar) {
  const rows = chainLength(chain);
  if (!rows) return null;
  let left = bar;
  for (let i = 0; i < rows; i++) { const n = barsAt(p, chain[i]); if (left < n) return { row: i, page: left }; left -= n; }
  return chainAt(p, chain, bar % chainBars(p, chain));
}
/** The bar in which a row of a chain begins. */
export const barOfRow = (p, chain, row) => { let n = 0; for (let i = 0; i < row; i++) n += barsAt(p, chain[i]); return n; };
/** Bars of a song row: its longest chain, at least one. */
export function rowBars(p, row) {
  let n = 1;
  for (const c of p.song[row] ?? []) if (c !== null && c !== undefined) n = Math.max(n, chainBars(p, p.chains[c]));
  return n;
}

/** Make a phrase longer or shorter. spare: the steps cut off before, which come back; returns the ones cut off now. */
export function setSteps(ph, n, spare = []) {
  const to = Math.max(1, Math.min(MAX_STEPS, n));
  if (to < ph.length) return [...ph.splice(to), ...spare];
  const rest = [...spare];
  while (ph.length < to) ph.push(rest.shift() ?? emptyStep());
  return rest;
}
const blank = (st) => st.n === null && st.v === null && st.i === null && !st.fx.some(Boolean) && !st.notes?.length && !st.locks?.length;
/** Nothing written on this page of a phrase that has several (only then can it be taken out). */
export const emptyPage = (ph, page) => pagesOf(ph) > 1 && ph.slice(page * PAGE, page * PAGE + PAGE).every(blank);
/** Takes one page out of a phrase, the ones after it move up; old recorded knob moves go with it. False when it is the only one. */
export function removePage(p, id, page) {
  const ph = p.phrases[id], from = page * PAGE;
  if (!ph || pagesOf(ph) < 2 || from >= ph.length) return false;
  ph.splice(from, PAGE);
  for (const lane of Object.values(p.motion?.[id] ?? {})) if (Array.isArray(lane)) lane.splice(from, PAGE);
  return true;
}
/** Twice as long, the second half like the first. False when that is too long. */
export function doublePhrase(ph) {
  if (ph.length * 2 > MAX_STEPS) return false;
  ph.push(...JSON.parse(JSON.stringify(ph)));
  return true;
}
