// Moments and performances on this device. A moment is stored as one text in which every state, phrase and step stands once
// (bars name them by number), beside the versions of the songs and with the samples it plays (state/history.js).
import { remapSamples } from '../state/transfer.js';
import { addTake, takeRows, readTake, changeTake, deleteVersion } from '../state/history.js';

/** A moment as text. */
export function pack(m) {
  const texts = [], index = new Map();
  const no = (t) => { if (t === null || t === undefined) return -1; if (!index.has(t)) { index.set(t, texts.length); texts.push(t); } return index.get(t); };
  const steps = new WeakMap(), step = (s) => { if (!s) return -1; if (!steps.has(s)) steps.set(s, no(JSON.stringify(s))); return steps.get(s); };
  const states = new Map();
  const state = (s) => {
    if (!s) return -1;
    if (!states.has(s)) { const { rev, inst, fx, ...parts } = s; states.set(s, no(JSON.stringify({ inst: Object.fromEntries(Object.entries(inst).map(([k, v]) => [k, no(v)])), fx: fx.map(no), ...Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, no(v)])) }))); }
    return states.get(s);
  };
  const { bars, moves, events, notes, ...head } = m;
  return JSON.stringify({ v: 1, ...head,
    bars: bars.map(({ tracks, state: s, ...b }) => ({ ...b, s: state(s), t: tracks.map((t) => { if (!t) return 0; const { ph, mo, steps: l, ...x } = t; return { ...x, ph: no(ph), mo: no(mo), st: l.map(step) }; }) })),
    moves: moves.map(({ wall, hold, over, thin, done, ...x }) => ({ ...x, thin: true })), events, notes: notes.map(({ t, ...x }) => x), texts });
}
export function unpack(text) {
  const { v, texts, bars, ...m } = JSON.parse(text);
  const get = (i) => (i < 0 ? null : texts[i]), objects = new Map(), obj = (i) => { if (i < 0) return null; if (!objects.has(i)) objects.set(i, JSON.parse(texts[i])); return objects.get(i); };
  const states = new Map();
  const state = (i) => {
    if (i < 0) return null;
    if (!states.has(i)) { const { inst, fx, ...parts } = JSON.parse(texts[i]); states.set(i, { rev: 0, inst: Object.fromEntries(Object.entries(inst).map(([k, n]) => [k, get(n)])), fx: fx.map(get), ...Object.fromEntries(Object.entries(parts).map(([k, n]) => [k, get(n)])) }); }
    return states.get(i);
  };
  return { ...m, bars: bars.map(({ s, t, ...b }) => ({ ...b, state: state(s), tracks: t.map((x) => { if (!x) return null; const { ph, mo, st, ...y } = x; return { ...y, ph: get(ph), mo: get(mo ?? -1), steps: st.map(obj) }; }) })) };
}

/** Every instrument the moment ever had: for the samples that must stay with it. */
function allSounds(m) {
  const seen = new Set();
  for (const b of m.bars) for (const x of Object.values(b.state?.inst ?? {})) seen.add(x);
  return { instruments: Object.fromEntries([...seen].map((x, i) => [i, JSON.parse(x)])) };
}
export const saveTake = (t, library) => addTake(allSounds(t.moment), library, pack(t.moment), { kind: t.kind, no: t.no, name: t.name, song: t.song, bars: t.bars, saved: t.saved });
export const takeList = async () => (await takeRows()).map((r) => ({ ...r.take, id: r.id, moment: null }));
/** A stored moment. A sample that was deleted since then comes back, into a free place when its own is taken. */
export async function loadTake(id, library) {
  const { json, refs, audio } = await readTake(id), m = unpack(json), map = {};
  for (const r of refs) {
    const here = library.info(r.id), ch = audio.get(r.key);
    if (here && here.name === r.name && here.root === r.root && here.sr === r.sr) continue;
    if (ch) map[r.id] = (await library.add(r.name, ch, r.sr, r.root)).id;
  }
  if (Object.keys(map).length) {
    const done = new Map();
    for (const s of new Set(m.bars.map((b) => b.state))) if (s) for (const [k, text] of Object.entries(s.inst)) {
      if (!done.has(text)) { const p = { instruments: { x: JSON.parse(text) } }; remapSamples(p, map); done.set(text, JSON.stringify(p.instruments.x)); }
      s.inst[k] = done.get(text);
    }
  }
  return m;
}
export const nameTake = (id, name) => changeTake(id, { name });
export const dropTake = (id) => deleteVersion(id);
