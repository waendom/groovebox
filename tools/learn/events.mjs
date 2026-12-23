// Time-aligned events: what every importer delivers and every estimate reads. A session is one recording
// (or one own example) of one band:
//   { id, group, context, source, sync, bpm, bars, roles, events, chords, kind }
//   group    what must never be split between training and test: a recording, or a player's session
//   context  what a profile is estimated for: a style, a band, a player in a band
//   sync     all roles come from the same performance on one clock; only then interplay is counted
//   chords   per bar: [{ at (0..15), root (0..11), name }], optional
//   event    { role, bar, pos (0..15), off (1/96 of a 16th, -48..47), n (MIDI) or part (k s g p h o r c t x),
//              len (16ths), v (0..1) }
// Only 4/4 is read; positions are 16ths of a bar, as in the tracker.

export const ROLES = ['DRUMS', 'PERC', 'BASS', 'KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP', 'LEAD', 'WINDS'];
const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** A place in 16ths (with a fraction) as bar, step and what is left over in 1/96 of a step. */
export function place(sixteenths) {
  const at = Math.round(sixteenths), off = Math.round((sixteenths - at) * 96);
  return { bar: Math.floor(at / 16), pos: ((at % 16) + 16) % 16, off: Math.max(-48, Math.min(47, off)) };
}
/** Seconds to 16ths along a list of beat times: [{ t, bar, beat (0..3) }], straight between two beats. */
export function beatClock(beats) {
  const list = beats.filter((b) => Number.isFinite(b.t)).sort((a, b) => a.t - b.t);
  const abs = list.map((b) => (b.bar * 4 + b.beat) * 4);
  return (t) => {
    let i = 0, j = list.length - 1;
    if (j < 1 || t < list[0].t - .25 || t > list[j].t + 1) return null;
    while (j - i > 1) { const m = (i + j) >> 1; if (list[m].t <= t) i = m; else j = m; }
    const d = list[j].t - list[i].t;
    if (d <= 0 || abs[j] - abs[i] !== 4) return null; // a beat is missing here: no guess
    return abs[i] + ((t - list[i].t) / d) * 4;
  };
}

/** A chord symbol: root and one of the tracker's chord names. null when it is no chord. */
export function chordOf(text) {
  const m = /^([A-G])([#b]?)(.*)$/.exec(String(text ?? '').split('/')[0].trim());
  if (!m) return null;
  const root = (PCS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12, q = m[3];
  const name = /^(m7b5|o7?|dim)/.test(q) ? (q.startsWith('m7') ? 'M7B5' : 'DIM') : /^(-|m(?!aj))/.test(q) ? (/9/.test(q) ? 'MIN9' : /7/.test(q) ? 'MIN7' : 'MIN')
    : /^(j|maj|M)/.test(q) ? (/9/.test(q) ? 'MAJ9' : 'MAJ7') : /^sus/.test(q) ? 'SUS4' : /^6/.test(q) ? '6TH' : /^(7|9|13)/.test(q) ? 'DOM7' : 'MAJ';
  return { root, name };
}
export const noteOf = (text) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(text); return m ? PCS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1) : null; };

/** Events in order, everything in its range; throws with the reason when a session cannot be used. */
export function check(s) {
  if (!s || !s.id || !s.group || !s.context) throw new Error('a session needs id, group and context');
  const events = (s.events ?? []).filter((e) => ROLES.includes(e.role) && e.bar >= 0 && e.pos >= 0 && e.pos < 16 && (Number.isFinite(e.n) || e.part || e.n === null))
    .map((e) => ({ role: e.role, bar: e.bar, pos: e.pos, off: Math.max(-48, Math.min(47, Math.round(e.off ?? 0))), n: e.n ?? null, part: e.part ?? null, len: Math.max(.1, e.len ?? 1), v: Math.max(0, Math.min(1, e.v ?? .7)) }))
    .sort((a, b) => a.bar - b.bar || a.pos - b.pos || a.off - b.off || (a.n ?? 0) - (b.n ?? 0));
  if (!events.length) throw new Error(`${s.id}: no events`);
  const roles = ROLES.filter((r) => events.some((e) => e.role === r));
  return { sync: false, source: 'OWN', kind: 'events', chords: null, ...s, bars: Math.max(s.bars ?? 0, events.at(-1).bar + 1), roles, events };
}

/**
 * An own example, written as text (tools/learn/sessions). Header lines `key: value`; then bars, each begun
 * by its number. A line of a bar: who, 16 places, notes. X loud, x normal, o soft, - held, . nothing; `=`
 * alone repeats this player's bar before. Drum lines are named by their part (k s g h r ...), B bass,
 * K keys, G guitar, L lead, W winds. `swing: 2` moves every fourth 16th to the triplet place; `time B: 3 0
 * -2 0` adds 1/96 steps, 4 or 16 of them; `hold: B L` lets these players' notes last until the next one.
 */
export function parseText(text, name = 'text') {
  const WHO = { B: 'BASS', K: 'KEYS', G: 'GUITAR', L: 'LEAD', W: 'WINDS' }, V = { X: .92, x: .7, o: .4 };
  const head = {}, time = {}, events = [], last = {}, chords = [];
  let bar = -1;
  const held = { has: (who) => (head.hold ?? '').split(/\s+/).includes(who) };
  const put = (who, grid, notes) => {
    let i = 0;
    for (let p = 0; p < 16; p++) {
      const v = V[grid[p]];
      if (!v) continue;
      let len = 1;
      while (p + len < 16 && grid[p + len] === '-') len++;
      const role = WHO[who] ?? 'DRUMS', names = role === 'DRUMS' ? [null] : (notes[Math.min(i, notes.length - 1)] ?? '?').split(','), t = time[role] ?? time[who] ?? [0];
      i++;
      const ratio = Number(head.swing ?? 1), late = ratio > 1 && p % 4 === 3 ? Math.round((4 * ratio / (1 + ratio) - 3) * 96) : 0;
      for (const x of names) events.push({ role, bar, pos: p, off: late + (t[p % t.length] ?? 0), n: role === 'DRUMS' ? null : noteOf(x), part: role !== 'DRUMS' ? null : who === 's' && v < .5 ? 'g' : who, len: held.has(who) && len === 1 ? 0 : len, v });
    }
  };
  for (const raw of text.split('\n')) {
    const l = raw.replace(/\s+$/, '');
    if (!l || l.startsWith('#')) continue;
    const h = /^(\w+)( \w+)?:\s*(.*)$/.exec(l);
    if (h && bar < 0) { if (h[1] === 'time') { const w = h[2].trim(); time[WHO[w] ?? w] = h[3].split(/\s+/).map(Number); } else head[h[1]] = h[3]; continue; }
    if (/^\d+$/.test(l)) { bar = Number(l) - 1; for (const k of Object.keys(last)) last[k].now = false; continue; }
    const m = /^\s*(\w)\s+([^\s|]+)\s*(?:\|\s*(.*))?$/.exec(l);
    if (!m || bar < 0) throw new Error(`${name}: cannot read "${l}"`);
    if (m[2] !== '=') { if (m[2].length !== 16) throw new Error(`${name} bar ${bar + 1}: ${m[2].length} places instead of 16 in "${l}"`); last[m[1]] = { grid: m[2], notes: (m[3] ?? '').split(/\s+/).filter(Boolean) }; }
    if (!last[m[1]]) throw new Error(`${name} bar ${bar + 1}: nothing to repeat for ${m[1]}`);
    put(m[1], last[m[1]].grid, last[m[1]].notes);
  }
  // `hold: B L`: notes of these players last until their next one (or a beat)
  for (const e of events) if (!e.len) { const next = events.filter((x) => x.role === e.role && (x.bar - e.bar) * 16 + x.pos - e.pos > 0).reduce((m, x) => Math.min(m, (x.bar - e.bar) * 16 + x.pos - e.pos), 4); e.len = next * .9; }
  (head.chords ?? '').split('|').map((x) => x.trim()).filter(Boolean).forEach((x, b) => {
    const two = x.split(/\s+/);
    chords[b] = two.map((c, i) => ({ at: i * 16 / two.length, ...chordOf(c) })).filter((c) => c.name);
  });
  const bars = bar + 1;
  if (chords.length) for (let b = chords.length; b < bars; b++) chords[b] = chords[b % chords.length];
  return check({ id: head.session ?? name, group: head.group ?? head.session ?? name, context: head.context, source: 'OWN', kind: 'own example', sync: true, bpm: Number(head.bpm ?? 100), bars, chords: chords.length ? chords : null, events });
}

/** Leave one group out: [{ name, train, test }]. Nothing of a recording is ever on both sides. */
export function folds(sessions) {
  const groups = [...new Set(sessions.map((s) => s.group))].sort();
  return groups.map((g) => ({ name: g, train: sessions.filter((s) => s.group !== g), test: sessions.filter((s) => s.group === g) }));
}
/** Many groups: about `share` of them are kept back, always the same ones (by their names, never by order). */
export function holdBack(sessions, share = .25) {
  const hash = (t) => { let h = 0x811c9dc5; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); h ^= h >>> 15; return (Math.imul(h, 0x2c1b3c6d) >>> 0) / 4294967296; };
  const groups = [...new Set(sessions.map((s) => s.group))].sort((a, b) => hash(a) - hash(b) || (a < b ? -1 : 1));
  const back = new Set(groups.slice(0, groups.length > 1 ? Math.max(1, Math.round(groups.length * share)) : 0));
  return { train: sessions.filter((s) => !back.has(s.group)), test: sessions.filter((s) => back.has(s.group)), back: [...back].sort() };
}
