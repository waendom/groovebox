// From syllables to the ways of the mouth a voice needs: for each syllable how it starts out of silence, how it ends in
// silence, and how it goes over into the next one. A piece begins and ends in the middle of a vowel (or in silence), so
// a note can stand there as long as it likes. Runs beside the audio thread; the voice only gets finished numbers.
import { BANDS, loudness } from './tract.js';
import { FRAME, HISS_BANDS } from './mouth.js';
import { PHONES, isVowel } from './phones.js';
import { clean } from './clean.js';
import { lengthsOf } from './lengths.js';

const QUIET = { id: '_', ms: 45, stress: 0, coda: false, word: false };
const willing = (id, voiced) => { const t = PHONES[id].type; return t === 'vowel' || t === 'diph' ? 1.6 : t === 'stop' || t === 'affr' ? (voiced ? 1 : 0.7) : t === 'fric' ? 1.2 : 1; };
/** Where a held note stands in a vowel (frames x to y): a diphthong waits on its first half, a weak vowel where it is loudest, or it would be held as a whisper. */
const stand = (id, S, x, y) => {
  const at = (k) => Math.round(x + (y - x) * k); if (PHONES[id].type === 'diph') return at(0.32); if (id !== 'AX') return at(0.5);
  let best = at(0.5), top = loudness(S, best * BANDS) + 0.15; for (let f = at(0.2); f <= at(0.8); f++) { const l = loudness(S, f * BANDS); if (l > top) { top = l; best = f; } } return best;
};

/** The sounds of a syllable for the mouth: { on, core, off }, each { id, ms, shut, stress, coda, word }. */
function unitsOf(s, len, { sung, k }) {
  const stress = s.stress >= 1 ? 1 : s.stress ? 2 : 0, cons = (id, i, coda) => { const p = PHONES[id], ms = 1000 * (coda ? len.off : len.on)[i] * k; return { id, ms, shut: p.shut ? ms * p.shut / (p.shut + p.open) : 0, stress: 0, coda: coda || (!!s.linked && i === 0), word: !coda && i === 0 && s.first && !s.linked }; };
  const v = isVowel(s.core), ms = sung ? (v ? (s.core === 'AX' ? 130 : PHONES[s.core].type === 'diph' ? 250 : 190) : 200) : Math.max(PHONES[s.core].min, Math.min(230, 1000 * len.core));
  return { on: s.on.map((id, i) => cons(id, i, false)), core: { id: s.core, ms, shut: 0, stress: s.core === 'AX' ? 0 : sung && !stress ? 2 : stress, coda: false, word: s.first && (!s.on.length || !!s.linked) }, off: s.off.map((id, i) => cons(id, i, true)) };
}

/**
 * The way through `units`, of which only [a, b] is wanted: from the middle of a (if it is a vowel) to the middle of b.
 * → { n, S, A, V, D: length of each frame (s), W: how willingly it stretches, beat: frame where the last vowel is heard or -1, who, ids }
 */
function way(mouth, units, a, b, care, tidy) {
  const r = mouth.frames(units, care, a, b), span = (u) => { let x = -1, y = -1; for (let f = 0; f < r.n; f++) if (r.who[f] === u) { if (x < 0) x = f; y = f; } return [x, y]; };
  const [a0, a1] = span(a), [b0, b1] = span(b), va = units[a].id !== '_' , vb = units[b].id !== '_';
  const from = va ? stand(units[a].id, r.S, a0, a1) : a0, to = vb ? stand(units[b].id, r.S, b0, b1) : b1, n = to - from + 1;
  const cut = (x, w) => x.slice(from * w, (to + 1) * w), S = cut(r.S, BANDS), A = cut(r.A, HISS_BANDS), V = cut(r.V, 1), who = r.who.slice(from, to + 1).map((x) => x - a), ids = units.slice(a, b + 1).map((u) => u.id), W = new Float32Array(n);
  for (let f = 0; f < n; f++) W[f] = willing(ids[who[f]], V[f] > 0.5);
  clean(S, A, V, n, who, ids); if (tidy) tidy(S, n, who, ids, V);
  const fade = (f, x) => { for (let j = 0; j < BANDS; j++) S[f * BANDS + j] += x; }; if (!vb) for (let i = 0; i < 8; i++) fade(n - 1 - i, -8 * (1 - i / 8)); if (!va) fade(0, -2);
  const f1 = (id) => PHONES[id]?.f?.[0] ?? 500, l0 = va ? loudness(S) : 0, l1 = vb ? loudness(S, (n - 1) * BANDS) : l0;
  return { n, S, A, V, D: new Float32Array(n).fill(FRAME), W, beat: vb ? Math.min(n - 1, b0 - from + 1) : -1, who, ids, f1: [f1(ids[0]), f1(ids.at(-1))], loud: [va ? l0 : l1, l1].map((l) => Math.max(-2.8, l)) };
}

/** All ways a line of syllables needs: start[i] out of silence, end[i] into silence, join[i] on to the next, again once more (a text of one syllable). */
export function piecesOf(mouth, syl, { artic = 0.6, loop = false, sung = true, tidy = null } = {}) {
  const k = 0.8 + 0.4 * artic, care = Math.min(1, 0.45 + 0.55 * artic), U = syl.map((s, i) => unitsOf(s, lengthsOf(s), { sung, k })), n = syl.length, all = (u) => [...u.on, u.core, ...u.off];
  // what stands before and after a syllable when it is sung on: the sounds of its neighbours, silence at a pause
  const before = (i) => (i > 0 && !syl[i - 1].punct ? all(U[i - 1]) : [QUIET]), after = (i) => (i + 1 < n && !syl[i].punct ? all(U[i + 1]) : [QUIET, QUIET]);
  const go = (pre, mid, post, tail) => way(mouth, [...pre, ...mid, ...post], pre.length, pre.length + mid.length - 1, care, tail ? tidy : tidy);
  // the closure of a stop that begins out of silence is silence too: only the end of it
  const first = (on) => on.map((u, i) => (i || !u.shut ? u : { ...u, ms: u.ms - u.shut + (PHONES[u.id].voiced ? 32 : 12), shut: PHONES[u.id].voiced ? 32 : 12 }));
  return syl.map((s, i) => {
    const u = U[i], j = i + 1 < n ? i + 1 : loop ? 0 : -1, v = U[j];
    return {
      start: go([QUIET], [{ ...QUIET, ms: 10 }, ...first(u.on), u.core], [...u.off, ...after(i)]),
      end: go([...before(i), ...u.on], [u.core, ...u.off, { ...QUIET, ms: 60 }], [QUIET]),
      join: v ? go([...before(i), ...u.on], [u.core, ...u.off, ...v.on, v.core], [...v.off, ...after(j)]) : null, next: j,
      again: n === 1 && (u.on.length || u.off.length) ? go([...before(i), ...u.on], [u.core, ...u.off, ...u.on, u.core], [...u.off, ...after(i)]) : null,
    };
  });
}

/** A breath taken in: the open mouth without voice, swelling and cut off; it ends at its beat. */
export function breathOf(mouth, seconds = 0.34) {
  const n = Math.round(seconds / FRAME), S = new Float32Array(n * BANDS), A = new Float32Array(n * HISS_BANDS).fill(1), m = mouth.mid('HH');
  let top = 0; for (let j = 8; j < 34; j++) top += m[j] / 26;
  for (let f = 0; f < n; f++) { const x = f / (n - 1), e = -5.2 * (1 - Math.min(1, x / 0.55)) - 7 * Math.max(0, (x - 0.86) / 0.14); for (let j = 0; j < BANDS; j++) S[f * BANDS + j] = 0.55 * (m[j] - top) - 5.6 + e + 0.9 * Math.exp(-(((j - 25) / 6) ** 2)); }
  return { n, S, A, V: new Float32Array(n), D: new Float32Array(n).fill(FRAME), W: new Float32Array(n).fill(1), beat: -1, f1: [500, 500] };
}
