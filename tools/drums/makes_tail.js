const SIGNS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => !"\\'`~".includes(c)).slice(0, 88), VALUE = Object.fromEntries(SIGNS.map((c, i) => [c, i]));
const read = (s, f, n = s.length) => Float64Array.from({ length: n }, (_, i) => f(VALUE[s[i]])), loud = (v) => (v < 67 ? 6 - v : 105 - 2.5 * v), secs = (v) => 0.001 * 20000 ** (v / 87);
const open = new Map();
/** One make, its numbers unpacked: kind and place in the list. A number the list does not have (yet) is the first. */
export function makeOf(model, at = 0) {
  const kind = KINDS[model] ?? 'kick', list = LIST[kind], i = list[Math.round(at)] ? Math.round(at) : 0, id = `${kind}${i}`;
  if (open.has(id)) return open.get(id);
  const [n, hz, ring, spot, bend, own, w, ev, more, f, sh, st] = list[i];
  const make = { n, hz, ring, spot, bend, own, w, ev, ...more,
    f: Float64Array.from({ length: f.length / 2 }, (_, k) => 2 ** ((VALUE[f[2 * k]] * 88 + VALUE[f[2 * k + 1]]) / 7744 * 10 - 2)), sh: [...sh].map((c) => VALUE[c]),
    st: st.map(([at, a, ph, t, b, , pk, end, gone]) => ({ at, pk, end, gone, a: read(a, loud), ph: ph ? read(ph, (v) => v / 88 * 2 * Math.PI) : null, t: read(t, secs),
      a1: read(b.slice(0, NB), loud), t1: read(b.slice(NB, 2 * NB), secs), a2: read(b.slice(2 * NB, 3 * NB), loud), ta: read(b.slice(3 * NB, 4 * NB), secs), t2: read(b.slice(4 * NB), secs) })) };
  open.set(id, make);
  return make;
}
/** Names of a kind's drums (model: 0 kick, 1 snare ... as KINDS), and what a pad of one starts with: { hz, ring, spot, bend }. */
export const makeNames = (model) => LIST[KINDS[model] ?? 'kick'].map((m) => m[0]);
export const makeInfo = (model, at) => { const list = LIST[KINDS[model] ?? 'kick'], [n, hz, ring, spot, bend, , , , more] = list[at] ?? list[0]; return { n, hz, ring, spot, bend, ...more }; };
/** Seconds until such a drum has all but gone (-46 dB); on: how far the knob is that goes through its states (OPEN, SPOT). */
export function makeHeard(model, at, on = 0) {
  const list = LIST[KINDS[model] ?? 'kick'], st = (list[at] ?? list[0])[11];
  let i = 0; while (i < st.length - 2 && st[i + 1][0] < on) i++;
  const a = st[i], z = st[Math.min(st.length - 1, i + 1)], k = a === z ? 0 : Math.max(0, Math.min(1, (on - a[0]) / (z[0] - a[0])));
  return a[5] ** (1 - k) * z[5] ** k;
}
