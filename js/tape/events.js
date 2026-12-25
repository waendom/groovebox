// EVENTS of HISTORY: everything a moment holds as lines of text, in order, each with who did it:
//   HAND   a knob, a switch or a key           MACRO  a knob that went along with a macro (the macro's own line stands above it)
//   CURVE  a curve the phrase has              GEN    a musician or a machine            SONG  the song itself
import { noteName } from '../state/notes.js';
import { conv } from '../state/schema.js';
import { hex } from '../state/notes.js';
import { FX_DEFS, SLOT } from '../state/fxdefs.js';
import { knobOf } from './moment.js';

const GROUPS = 'ABCD';
const WORDS = { vol: 'LEVEL', mute: 'MUTE', solo: 'SOLO', on: '', bpm: 'TEMPO', auto: 'AUTONOMY', vari: 'VARIATION', expr: 'EXPRESSION', prof: 'PROFILE', harm: 'HARMONY', cohere: 'COHESION', complex: 'COMPLEXITY', sound: 'SOUND', p: '' };
const word = (k) => WORDS[k] ?? String(k).toUpperCase();
const plain = (v) => (v === true ? 'ON' : v === false ? 'OFF' : v === null || v === undefined ? '--' : String(v).toUpperCase().slice(0, 9));

/** Name and values of a move or switch: [name, from, to]. */
export function wording(p, x) {
  const def = typeof x.from === 'number' ? knobOf(p, x) : null, end = x.pts ? x.pts.at(-1) : x.to, t = x.tr !== null && x.tr !== undefined ? `T${x.tr + 1} ` : '';
  const say = def?.fmt ? (v) => String(def.fmt(Math.round(v))) : /\.(mute|solo|on)$/.test(x.key) ? (v) => (v ? 'ON' : 'OFF') : plain;
  if (def) return [`${t}${def.label}`, say(x.from), say(end)];
  const part = x.key.split('.'), last = part.at(-1);
  switch (part[0]) {
    case 'fx': return [`${t}FX ${SLOT[part[1]]}${last === 'on' ? '' : last === 'type' ? '' : ` ${word(last)}`}`, last === 'type' ? '' : say(x.from), last === 'type' ? FX_DEFS[end]?.name ?? plain(end) : say(end)];
    case 'cfx': return ['MASTER FX', say(x.from), say(end)];
    case 'mix': return [`${t}${word(last)}`, say(x.from), last === 'vol' ? conv.db(end) : say(end)];
    case 'grp': return [`GROUP ${GROUPS[part[1]]} ${word(last)}`, say(x.from), say(end)];
    case 'mst': return [`MASTER ${word(last)}`, say(x.from), say(end)];
    case 'jam': return [`JAM ${word(last)}`, say(x.from), say(end)];
    case 'plr': return [`${p.band?.players?.[x.inst]?.role ?? 'PLAYER'} ${word(last)}`, say(x.from), say(end)];
    case 'lfo': return [`${t}MOD ${Number(part[1]) + 1} ${word(last)}`, say(x.from), say(end)];
    case 'mch': return [`${t}MACHINE ${word(last)}`, say(x.from), say(end)];
    case 'lane': return [`${t}LANE ${Number(part[1]) + 1} ${word(last)}`, say(x.from), say(end)];
    case 'form': return [`FORM ROW ${hex(Number(part[1]))} ${word(last)}`, say(x.from), say(end)];
    case 'break': return ['BREAK', '', end];
    case 'trg': return [`${t}TURING ${word(last)}`, say(x.from), say(end)];
    case 'sound': return [`${t}SOUND`, '', plain(String(end).replace(/^\w+ /, ''))];
    case 'song': case 'band': case 'cond': case 'link': return [`${part[0] === 'song' ? '' : `${part[0].toUpperCase()} `}${word(last)}`, say(x.from), say(end)];
    default: return [`${t}${word(last)}`, say(x.from), say(end)];
  }
}

/** opts: tr (null: all tracks), knob { tr, key, inst } or null. Returns [{ at, name, value, src, about, move }]. */
export function eventsOf(m, p, { tr = null, knob = null } = {}) {
  const out = [], mine = (t) => tr === null || t === tr || (t === null && !knob);
  const add = (at, name, value, src, about, more = {}) => out.push({ at, name, value, src, about, ...more });
  const same = (x) => !knob || (x.tr === knob.tr && x.key === knob.key && (x.inst ?? null) === (knob.inst ?? null)) || (x.of === knob.key && x.tr === knob.tr);
  for (const x of m.moves) {
    if (!mine(x.tr) || !same(x)) continue;
    const [name, a, b] = wording(p, x);
    add(Math.max(x.start, m.from * 16), x.src === 'MACRO' ? `· ${name}` : name, a ? `${a}>${b}` : b, x.src, x.src === 'MACRO' ? 'MOVED BY THE MACRO, SO NOT TAKEN TWICE' : knobOf(p, x) ? 'YOU TURNED IT' : 'YOU TURNED IT. NO CURVE CAN PLAY THIS', { move: x });
  }
  if (!knob) {
    for (const x of m.events) if (mine(x.tr)) { const [name, , b] = wording(p, x); add(x.at, name, b, 'HAND', 'YOU SWITCHED IT', {}); }
    for (const x of m.notes) if (mine(x.tr)) add(x.at, `T${x.tr + 1} ${p.instruments[x.inst]?.type === 'kit' ? `PAD ${x.n - 59}` : `KEY ${noteName(x.n)}`}`, `VEL ${x.v}`, 'HAND', 'YOU PLAYED IT', {});
  }
  let was = null;
  for (const b of m.bars) {
    const at = b.no * 16;
    if (!knob) {
      if (was && was.run !== b.run) add(at, 'PLAY', '', 'SONG', 'STOPPED AND STARTED AGAIN');
      if (b.mode === 'song' && was?.row !== b.row) add(at, `ROW ${hex(b.row)}`, '', 'SONG', 'THE SONG WENT ON TO THIS ROW');
    }
    b.tracks.forEach((t, i) => {
      if (!t || !mine(i)) return;
      if (!knob && t.cid !== undefined && t.cid !== null && was?.tracks[i]?.cid !== t.cid) add(at, `T${i + 1} CHAIN ${hex(t.cid)}`, '', t.live ? 'HAND' : 'SONG', t.live ? 'YOU STARTED IT IN PERFORM' : 'THIS CHAIN BEGAN');
      if (!knob && was?.tracks[i] && !t.live !== !was.tracks[i].live && !t.live) add(at, `T${i + 1} BACK`, '', 'HAND', 'IT FOLLOWS THE SONG AGAIN');
      if (!knob) { const n = t.steps.filter((r) => r?.gen && r.fired && !r.fired.skip).length; if (n && t.loud) add(at, `T${i + 1} ${p.band?.players?.[t.insts[0]]?.role ?? 'MACHINE'}`, `${n} NOTES`, 'GEN', 'MUSICIANS OR MACHINES PLAYED THESE'); }
      // curves the phrase had already
      const keys = new Set(t.steps.flatMap((r) => r?.st.locks?.map((q) => q.key) ?? []));
      for (const key of keys) { if (knob && key !== knob.key) continue; const def = knobOf(p, { tr: i, key, inst: t.insts[0] ?? null }); add(at, `T${i + 1} ${def?.label ?? key.toUpperCase()}`, 'CURVE', 'CURVE', 'A CURVE THIS PHRASE HAD ALREADY'); }
    });
    if (!knob) was?.tracks.forEach((t, i) => { if (t && !b.tracks[i] && mine(i) && was.run === b.run) add(at, `T${i + 1} STOPS`, '', 'SONG', 'NOTHING MORE TO PLAY ON THIS TRACK'); });
    was = b;
  }
  const order = { SONG: 0, CURVE: 1, HAND: 2, MACRO: 3, GEN: 4 };
  return out.sort((a, b) => a.at - b.at || order[a.src] - order[b.src]);
}
