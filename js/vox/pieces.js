// From syllables to the ways of the mouth a voice needs: for each syllable how it starts out of silence, how it ends in
// silence, and how it goes over into the next one. A piece begins and ends inside a vowel (or in silence), so a note can
// stand there as long as it likes. A phrase is worked out in one go, so the ways through it are one movement, cut in
// the vowels. Runs beside the audio thread; the voice only gets finished numbers.
import { PHONES, isVowel } from './phones.js';
import { lengthsOf } from './lengths.js';
import { SUNG, SHUT } from './sung-data.js';
import { KIND } from './tune-data.js';

export const FRAME = 0.005;
const ARRIVE = 40, LEAVE = 24, STAY = 240, QUIET = 40, OUT = 100, STOPS = new Set(Object.keys(SHUT)), LIKE = { Q: 'Q', AX: 'AX' }; // frames a vowel takes from its onset to where a note stands on it, and from there to its end
const willing = (id) => { const p = PHONES[id], t = p?.type; return t === 'vowel' || t === 'diph' ? 1.6 : t === 'stop' || t === 'affr' ? (p.voiced ? 1 : 0.7) : t === 'fric' ? 1.2 : 1; };
const sungMs = (id, where, n) => { const x = SUNG[id]; if (!x) return PHONES[id]?.ms ?? 60; const r = x[{ mid: 0, start: 1, end: 2 }[where]] ?? x[0]; return r[Math.min(n, 3) - 1] ?? r[0]; };

/** The sounds of a syllable with their lengths in ms. sung: as people sing them, else as they speak (lengths.js); k: how carefully; before, after: consonants of the neighbours that stand together with these (some-where: an m and a w between two vowels are both shorter). */
function soundsOf(s, sung, k, where, before = 0, after = 0) {
  const len = lengthsOf(s), ms = (list, w, l, more) => list.map((id, i) => ({ id, ms: Math.max(15, k * (sung ? sungMs(id, w, list.length + more) : 1000 * l[i])) }));
  return { on: ms(s.on, where, len.on, before), core: s.core, held: isVowel(s.core), ms: sung ? 5 * (ARRIVE + LEAVE) : Math.max(5 * 16, Math.min(260, 1000 * len.core)), off: ms(s.off, where === 'mid' ? 'mid' : 'end', len.off, after) };
}

/** A row of sounds as the network wants them, and where each unit begins. */
class Row {
  constructor() { this.tok = []; this.ids = []; this.who = []; this.n = 0; }
  add(id, ms, share = null) { const n = Math.max(1, Math.round(ms / 5)), u = this.ids.push(id) - 1, at = this.n; if (STOPS.has(id) && n > 1) { const c = Math.min(n - 1, Math.max(1, Math.round(n * (share ?? SHUT[id])))); this.tok.push({ t: id + 'c', n: c }, { t: id, n: n - c }); } else this.tok.push({ t: LIKE[id] ?? id, n }); for (let i = 0; i < n; i++) this.who.push(u); this.n += n; return at; }
}
/** A stretch [a, b) of a row as a piece: { n, H: frames × width, D: length of each frame (s), W: how willingly it stretches, beat: frame where the last vowel is heard or -1, who, ids, kind, next, since; stay: how it moves while it is held, said: made by the mouth that speaks }. */
function cut(row, H, width, a, b, beat) {
  // what the pitch goes by: the kind of sound now and next, and how long it has been there
  const n = b - a, kind = new Uint8Array(n), next = new Uint8Array(n), since = new Uint16Array(n); let f0 = 0; row.tok.forEach((x, i) => { for (let p = 0; p < x.n; p++, f0++) if (f0 >= a && f0 < b) { kind[f0 - a] = KIND[x.t] ?? 0; next[f0 - a] = KIND[row.tok[i + 1]?.t] ?? 0; since[f0 - a] = p; } });
  const u0 = row.who[a], who = Int16Array.from({ length: n }, (_, f) => row.who[a + f] - u0), ids = row.ids.slice(u0, row.who[b - 1] + 1), W = new Float32Array(n); for (let f = 0; f < n; f++) W[f] = willing(ids[who[f]]);
  return { n, H: H.slice(a * width, b * width), D: new Float32Array(n).fill(FRAME), W, beat: beat < 0 ? -1 : beat - a, who, ids, kind, next, since };
}

/** All ways a line of syllables needs: start[i] out of silence, end[i] into silence, join[i] on to the next, again once more (a text of one syllable). */
export function piecesOf(mouth, who, syl, { artic = 0.6, loop = false, sung = true, seed = 1 } = {}) {
  const k = (sung ? 0.85 : 0.93) + 0.25 * artic, w = mouth.v.W, n = syl.length, out = syl.map((_, i) => ({ start: null, end: null, join: null, next: i + 1 < n ? i + 1 : loop ? 0 : -1, again: null }));
  const S = (i, where, before = 0, after = 0) => soundsOf(syl[i], sung, k, where, before, after), stand = (s, at) => at + (sung ? ARRIVE : Math.round(s.ms / 5 * 0.55)), run = (row, a, b) => mouth.frames(row.tok, who, seed + row.n * 7 + a);
  // a vowel that is held does not stand still: how the mouth goes on moving in it, once for every vowel of a singer
  const stayOf = (id) => {
    if (!sung || !isVowel(id)) return null; const key = `${who} ${id}`; let H = mouth.stays.get(key); if (H) return H; const row = new Row(), a = 70; row.add('_', 50); row.add(id, 5 * (STAY + 90)); row.add('_', 50); H = mouth.frames(row.tok, who, [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1e6, 7), a, a + STAY);
    for (let j = 0; j < w; j++) { let m = 0; for (let f = 0; f < STAY; f++) m += H[f * w + j] / STAY; for (let f = 0; f < STAY; f++) H[f * w + j] -= m; } mouth.stays.set(key, H); return H;
  };
  const vowel = (row, s) => row.add(s.core, s.held ? s.ms : 200);
  // phrases: everything that is sung on without a pause
  for (let a = 0; a < n;) {
    let b = a; while (b + 1 < n && !syl[b].punct) b++; const row = new Row(), at = []; row.add('_', 5 * QUIET);
    for (let i = a; i <= b; i++) { const s = S(i, i === a ? 'start' : 'mid', i > a ? syl[i - 1].off.length : 0, i < b ? syl[i + 1].on.length : 0); s.on.forEach((x) => row.add(x.id, x.ms)); at[i] = vowel(row, s); s.at = at[i]; at[i] = [at[i], stand(s, at[i])]; const off = i === b ? S(i, 'end').off : s.off; off.forEach((x) => row.add(x.id, x.ms)); }
    row.add('_', 5 * OUT); const H = run(row); out[a].start = cut(row, H, w, QUIET - 6, at[a][1] + 1, at[a][0]); out[b].end = cut(row, H, w, at[b][1], row.n - OUT + 44, -1); for (let i = a; i < b; i++) out[i].join = cut(row, H, w, at[i][1], at[i + 1][1] + 1, at[i + 1][0]);
    a = b + 1;
  }
  for (let i = 0; i < n; i++) {
    if (!out[i].start || !out[i].end) { const row = new Row(), s = S(i, 'start'); row.add('_', 5 * QUIET); s.on.forEach((x) => row.add(x.id, x.ms)); const at = vowel(row, s), m = stand(s, at); S(i, 'end').off.forEach((x) => row.add(x.id, x.ms)); row.add('_', 5 * OUT); const H = run(row); out[i].start ??= cut(row, H, w, QUIET - 6, m + 1, at); out[i].end ??= cut(row, H, w, m, row.n - OUT + 44, -1); }
    // over a pause, and from the last syllable back to the first
    const j = out[i].next, over = (x, y) => { const row = new Row(), s = S(x, 'mid', 0, syl[y].on.length), t = S(y, 'mid', syl[x].off.length); row.add('_', 20); s.on.forEach((q) => row.add(q.id, q.ms)); const m = stand(s, vowel(row, s)); s.off.forEach((q) => row.add(q.id, q.ms)); t.on.forEach((q) => row.add(q.id, q.ms)); const at = vowel(row, t); t.off.forEach((q) => row.add(q.id, q.ms)); row.add('_', 40); return cut(row, run(row), w, m, stand(t, at) + 1, at); };
    if (j >= 0 && !out[i].join) out[i].join = over(i, j); if (n === 1 && (syl[i].on.length || syl[i].off.length)) out[i].again = over(i, i);
  }
  for (let i = 0; i < n; i++) { const o = out[i], here = stayOf(syl[i].core); if (o.start) o.start.stay = here; if (o.again) o.again.stay = here; if (o.join) o.join.stay = stayOf(syl[o.next].core); for (const k of ['start', 'end', 'join', 'again']) if (o[k]) o[k].said = !sung; }
  return out;
}
/** A breath taken in: it ends at its beat. */
export function breathOf(mouth, who, seed = 1) { const row = new Row(); row.add('_', 30); row.add('AP', 270); const end = row.n; row.add('_', 60); const p = cut(row, mouth.frames(row.tok, who, seed), mouth.v.W, 0, row.n, end); p.air = true; return p; }
