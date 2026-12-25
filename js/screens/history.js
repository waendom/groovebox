// JAM HISTORY: what was just played and moved, without REC (js/tape/). REC held opens it from any page, with what that page is
// about chosen already: the macro on MACROS, the knob on TRACK FX, the track on PHRASE, everybody on JAM, BAND and SONG. It is no
// page of the map: it belongs to the page it was opened from, and OPTION goes back there.
//   HISTORY   what (SOURCE), from where to where (RANGE, FROM, TO), a picture of it, and what becomes of it (USE AS)
//   OPTIONS   how it is taken     TRACKS  which tracks     EVENTS  every single thing in it     MOMENTS  what was kept (MARK)
//   PERFORM.  the recorder for long sessions (from PROJECT/RECORDING)
// ui.hist: { take (null: the tape, else a moment or performance), src { type: 'knob'|'track'|'all', tr, key, inst }, kind, from, to (bars), as, hear,
//            what, shape, band, how, put, off (tracks left out), free (tracks that go on being played by their musicians), hold }
import { CW, LH } from '../ui/grid.js';
import { hex, NOTE_OFF } from '../state/notes.js';
import { bankTracks } from '../state/tracks.js';
import { chOf } from '../state/fxdefs.js';
import { home, PARENT } from './map.js';
import { rowsPage, choice, sure } from './rows.js';
import { cut, trimmed, songOf, planPhrase, planChain, planHere, applyPlan, knobOf, stateAt, usesOf, MAX_BARS } from '../tape/moment.js';
import { SHAPES, lineOf, shaped } from '../tape/line.js';
import { eventsOf } from '../tape/events.js';
import { listPage } from './listpage.js';

export const HISTORY_PAGES = ['hist', 'hopt', 'htracks', 'hev', 'takes', 'perf'];
const two = (n) => String(n).padStart(2, '0');
/** A place on the tape as it is shown: bar (from 1) and step. */
export const place = (at) => `${String(Math.floor(at / 16) % 999 + 1).padStart(3, '0')}:${two(Math.floor(at + 1e-6) % 16)}`;
/** The same as the page says it: a kept moment counts from its own first bar. */
const here = (app, at) => place(at - (state(app).take ? pieceOf(app).bars[0].no * 16 : 0));
const idOf = (k) => `${k.tr}|${k.key}|${k.inst ?? ''}`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 'S'}`;

/* ---------- what is chosen ---------- */
const fresh = () => ({ take: null, src: { type: 'all' }, kind: 'ALL', from: 0, to: 0, as: null, hear: 'SOLO', what: 'ALL', shape: 'ORIGINAL', band: null, how: null, put: null, off: new Set(), free: new Set(), hold: null, seen: null });
const state = (app) => (app.ui.hist ??= fresh());
/** The tape or the kept moment that is looked at: { bars, moves, events, notes }. */
const pieceOf = (app) => state(app).take?.moment ?? app.recorder.tape;
/** The song its names are read from. */
const songs = new WeakMap();
function songNow(app) { const m = state(app).take?.moment; if (!m) return app.project; if (!songs.has(m)) songs.set(m, stateAt(m.bars[0])); return songs.get(m); }
const openBar = (app) => (!state(app).take && app.player.playing ? app.recorder.tape.cur : null);

/** Knobs that were moved, the last one first: { tr, key, inst, def, moves }. */
function knobsIn(app) {
  const piece = pieceOf(app), p = songNow(app), map = new Map();
  for (const m of piece.moves) {
    if (m.src !== 'HAND') continue;
    const id = idOf(m);
    if (!map.has(id)) map.set(id, { type: 'knob', tr: m.tr, key: m.key, inst: m.inst, moves: [] });
    map.get(id).moves.push(m);
  }
  return [...map.values()].map((k) => ({ ...k, def: knobOf(p, k) })).filter((k) => k.def).sort((a, b) => b.moves.at(-1).end - a.moves.at(-1).end);
}
/** Passes of the phrases of a track: [{ p, run, from, to }]. */
function passesOf(bars, tr) {
  const out = [];
  let cur = null;
  for (const b of bars) {
    const t = b.tracks[tr];
    if (!t) { cur = null; continue; }
    if (cur && cur.p === t.p && cur.run === b.run && t.page === cur.page + 1 && b.no === cur.to + 1) { cur.to = b.no; cur.page = t.page; } else out.push(cur = { p: t.p, run: b.run, from: b.no, to: b.no, page: t.page });
  }
  return out;
}

/** Everything the page shows about the selection, worked out once until something changes. */
let kept = { key: null, v: null };
function look(app) {
  const s = state(app), piece = pieceOf(app), { bars } = piece, last = piece.moves.at(-1), open = openBar(app);
  const key = [s.take ? `${s.take.kind}${s.take.no}` : 'TAPE', bars[0]?.no, bars.length, app.player.playing, piece.moves.length, last?.end, piece.notes.length, JSON.stringify(s.src), s.kind, s.from, s.to, app.ui.track].join('/');
  if (kept.key === key && kept.piece === piece) return kept.v;
  const v = { piece, bars: bars.filter((b) => b !== open), knobs: knobsIn(app), open };
  v.knob = s.src.type === 'knob' ? v.knobs.find((k) => idOf(k) === idOf(s.src)) ?? null : null;
  v.tr = s.src.type === 'track' ? app.ui.track : s.src.tr ?? app.ui.track;
  if (s.src.type !== 'all') {
    const all = passesOf(open && s.src.type === 'knob' ? bars : v.bars, v.tr), here = all.find((x) => x.from <= s.from && x.to >= s.from) ?? all.at(-1);
    v.passes = all.filter((x) => x.p === here?.p && (!v.knob || v.knob.moves.some((m) => m.end >= x.from * 16 && m.start < (x.to + 1) * 16)));
  } else v.passes = [];
  kept = { key, piece, v };
  return v;
}
/** The chosen piece as a moment of its own. */
function chosen(app) {
  const s = state(app);
  if (s.take) return trimmed(s.take.moment, s.from, s.to);
  return cut(app.recorder.tape, s.from, s.to, { song: app.project.name });
}

/** Look at something: src { type, tr, key, inst }; the range that fits it best. */
function aim(app, src) {
  const s = state(app), piece = pieceOf(app), open = openBar(app), done = piece.bars.filter((b) => b !== open);
  s.src = src; s.as = null;
  const b = done.length ? done : piece.bars;
  if (!b.length) { s.from = s.to = 0; s.kind = 'ALL'; return; }
  const first = b[0].no, last = b.at(-1).no;
  if (src.type === 'all') {
    if (s.take) { s.kind = 'ALL'; s.from = first; s.to = last; return; }
    s.kind = 'RUN'; s.to = last; s.from = b.find((x) => x.run === b.at(-1).run).no;
    return;
  }
  const all = passesOf(src.type === 'knob' ? piece.bars : b, src.type === 'track' ? app.ui.track : src.tr);
  const move = src.type === 'knob' ? piece.moves.findLast((m) => m.src === 'HAND' && idOf(m) === idOf(src)) : null;
  const pass = move ? all.find((x) => x.from * 16 <= move.start && (x.to + 1) * 16 > move.start) : all.at(-1);
  if (pass && (!move || move.end < (pass.to + 1) * 16)) { s.kind = 'PASS'; s.from = pass.from; s.to = pass.to; return; }
  if (move) { s.kind = 'MOVE'; s.from = Math.max(piece.bars[0].no, Math.floor(move.start / 16)); s.to = Math.floor((move.end - 1e-6) / 16); return; }
  s.kind = 4; s.to = last; s.from = Math.max(first, last - 3);
}
/** Another kind of range, as near as can be to where one is. */
function setKind(app, kind) {
  const s = state(app), v = look(app), b = v.bars.length ? v.bars : v.piece.bars;
  s.kind = kind; s.as = null;
  if (!b.length || kind === 'FREE') return;
  const first = b[0].no, last = b.at(-1).no;
  if (kind === 'ALL') { s.from = first; s.to = last; }
  else if (kind === 'RUN') { s.to = last; s.from = b.find((x) => x.run === b.at(-1).run).no; }
  else if (kind === 'PASS') { const x = v.passes.find((q) => q.to >= s.from) ?? v.passes.at(-1); if (x) { s.from = x.from; s.to = x.to; } }
  else if (kind === 'MOVE') { const m = v.knob?.moves.at(-1); if (m) { s.from = Math.max(v.piece.bars[0].no, Math.floor(m.start / 16)); s.to = Math.floor((m.end - 1e-6) / 16); } }
  else { s.to = Math.min(last, Math.max(s.to, first + kind - 1)); s.from = Math.max(first, s.to - kind + 1); }
}
const kindsFor = (app) => { const { type } = state(app).src, n = look(app).piece.bars.length, few = [1, 2, 4, 8, 16, 32, 64].filter((x) => x <= n); return type === 'knob' ? ['MOVE', 'PASS', ...few, 'ALL', 'FREE'] : type === 'track' ? ['PASS', ...few, 'ALL', 'FREE'] : [...few, 'RUN', 'ALL', 'FREE']; };
/** ←→: the pass, move or piece before or after this one. */
function step(app, d) {
  const s = state(app), v = look(app), b = v.bars.length ? v.bars : v.piece.bars;
  if (!b.length) return;
  s.as = null;
  if (s.kind === 'PASS' && v.passes.length) {
    let i = v.passes.findIndex((x) => x.from === s.from);
    i = i < 0 ? v.passes.length - 1 : Math.max(0, Math.min(v.passes.length - 1, i + d));
    s.from = v.passes[i].from; s.to = v.passes[i].to;
  } else if (s.kind === 'MOVE' && v.knob && d < 0 && v.passes.filter((x) => x.from >= s.from && x.to <= s.to).length > 1) {
    // a move over several passes: first pass by pass, the last one to begin with
    const x = v.passes.findLast((q) => q.to <= s.to);
    s.kind = 'PASS'; s.from = x.from; s.to = x.to;
  } else if (s.kind === 'MOVE' && v.knob) {
    const l = v.knob.moves, i = Math.max(0, Math.min(l.length - 1, moveNo(s, l) + d)), m = l[i];
    s.from = Math.max(v.piece.bars[0].no, Math.floor(m.start / 16)); s.to = Math.floor((m.end - 1e-6) / 16); s.move = m.id;
  } else {
    const n = s.to - s.from + 1, first = b[0].no, last = b.at(-1).no, from = Math.max(first, Math.min(Math.max(first, last - n + 1), s.from + d * n));
    if (s.kind === 'RUN') s.kind = 'FREE';
    s.from = from; s.to = Math.min(last, from + n - 1);
  }
}
const moveNo = (s, l) => { const i = l.findIndex((m) => m.id === s.move); return i >= 0 ? i : Math.max(0, l.findLastIndex((m) => Math.floor(m.start / 16) <= s.from)); };
function edge(app, which, d) {
  const s = state(app), b = pieceOf(app).bars;
  if (!b.length) return;
  s.kind = 'FREE'; s.as = null;
  const first = b[0].no, last = b.at(-1).no;
  if (which === 'from') s.from = Math.max(first, Math.min(s.to, s.from + d)); else s.to = Math.min(last, Math.max(s.from, s.to + d));
}

/** What a page is about when REC is held on it. */
function contextOf(app) {
  const { ui, project: p } = app, page = home(ui.screen), tr = ui.track, knobs = knobsIn(app), all = { type: 'all' }, track = { type: 'track' };
  const last = (f) => { const k = knobs.find(f); return k ? { type: 'knob', tr: k.tr, key: k.key, inst: k.inst } : null; };
  switch (page) {
    case 'macros': return last((k) => k.tr === tr && k.key === `mac.${ui.macros?.k ?? 0}`) ?? last((k) => k.tr === tr && k.key.startsWith('mac.')) ?? last((k) => k.tr === tr) ?? track;
    case 'fx': {
      const s = Math.floor((ui.fx.row ?? 0) / 2), type = p.fx[chOf(tr)]?.slots[s]?.type;
      return last((k) => k.tr === tr && k.key === `fx.${s}.${type}.${ui.fx.col}`) ?? last((k) => k.tr === tr && k.key.startsWith('fx.')) ?? track;
    }
    case 'inst': case 'mods': return last((k) => k.inst === ui.instId) ?? track;
    case 'voice': case 'pads': return last((k) => k.key.startsWith(`pad.${ui.pad}.`)) ?? last((k) => k.key.startsWith('pad.')) ?? track;
    case 'mixer': return last((k) => k.tr === tr && k.key === 'mix.vol') ?? track;
    case 'curves': return last((k) => k.tr === tr) ?? track;
    case 'phrase': case 'step': case 'chain': case 'turing': case 'rhythm': case 'groove': return track;
    default: return all;
  }
}
export function openHistory(app) {
  const { ui, recorder } = app;
  if (['hist', 'hopt', 'htracks', 'hev'].includes(ui.screen)) { app.go(PARENT.hist); return; }
  if (!recorder.on) { app.msg('HISTORY IS OFF: PROJECT > RECORDING'); return; }
  const s = Object.assign(state(app), { take: null });
  if (!recorder.tape.bars.length) { app.msg('NOTHING PLAYED YET. PRESS PLAY FIRST'); return; }
  aim(app, contextOf(app));
  s.off = new Set(); s.free = new Set();
  enter(app, ui.screen);
}
function enter(app, from) {
  // (a moment opened from the list: the list goes back to where the history had come from)
  if (from === 'takes' && PARENT.takes === 'hist') PARENT.takes = PARENT.hist;
  PARENT.hist = from;
  const c = (app.ui.band ??= {}).hist ??= { row: 0 };
  app.go('hist');
  c.row = Math.max(0, hist.index(app, 'USE AS'));
}
/** A kept moment or performance on the HISTORY page. */
export async function openTake(app, t, from = 'takes') {
  app.msg('OPENING...');
  try { await app.recorder.open(t); } catch (e) { console.warn(e); app.msg('THIS MOMENT CANNOT BE READ'); return; }
  for (const x of app.recorder.takes) x.open = x === t; // (what is looked at stays in memory)
  const s = Object.assign(state(app), { take: t, off: new Set(), free: new Set() }), f = t.moment.focus;
  const k = f && knobsIn(app).find((x) => idOf(x) === idOf(f));
  aim(app, k && t.kind === 'moment' ? { type: 'knob', tr: k.tr, key: k.key, inst: k.inst } : { type: 'all' });
  if (k && f.id) s.move = f.id;
  app.ui.msg = null;
  enter(app, from);
}
/** MARK on these pages keeps the piece that is chosen here. Returns the text to show, or null: not here. */
export function markHere(app) {
  const s = state(app), r = app.recorder;
  if (!['hist', 'hopt', 'htracks', 'hev'].includes(app.ui.screen) || !pieceOf(app).bars.length) return null;
  const no = r.nextNo(), k = s.src;
  r.keep({ ...chosen(app), kind: 'moment', no, name: '', song: s.take?.song ?? app.project.name, focus: k.type === 'knob' ? { tr: k.tr, key: k.key, inst: k.inst } : null });
  return `MOMENT ${two(no)} SAVED: ${plural(s.to - s.from + 1, 'BAR')}`;
}
/** Called with every drawing: what is looked at stays on the tape for as long as one looks. */
export function historyOpen(app) {
  const s = app.ui.hist;
  if (!s) return;
  const { tape } = app.recorder;
  if (HISTORY_PAGES.includes(app.ui.screen)) {
    if (s.hold) s.hold.from = s.take ? Infinity : s.from;
    else tape.held.add(s.hold = { from: s.take ? Infinity : s.from });
    if (app.preview.playing) app.dirty();
  } else if (s.hold) { tape.held.delete(s.hold); s.hold = null; app.preview.stop(); }
}

/* ---------- taking it ---------- */
const USES = { knob: ['NEW PHRASE', 'THIS PHRASE', 'NEW CHAIN', 'NEW SONG', 'SAMPLE', 'WAV FILE'], track: ['NEW PHRASE', 'THIS PHRASE', 'NEW CHAIN', 'NEW SONG', 'SAMPLE', 'WAV FILE'], all: ['NEW SONG', 'NEW CHAINS', 'SAMPLE', 'WAV FILE'] };
function useNow(app) {
  const s = state(app);
  if (s.as) return s.as;
  if (s.src.type === 'all') return 'NEW SONG';
  const v = look(app), one = v.passes.some((x) => x.from === s.from && x.to === s.to);
  return one || s.from === s.to ? 'NEW PHRASE' : s.to - s.from >= 128 ? 'NEW SONG' : 'NEW CHAIN';
}
/** FREEZE, KEEP or HYBRID: a knob leaves the musicians to play on, a take of the notes keeps what they played. */
const bandNow = (app) => state(app).band ?? (state(app).src.type === 'knob' || state(app).what === 'MOVES' ? 'KEEP' : 'FREEZE');
const liveIn = (app) => { const s = state(app), b = bandNow(app); return b === 'KEEP' ? () => true : b === 'HYBRID' ? (tr) => s.free.has(tr) : () => false; };
/** How moment.js is to read the selection for a phrase or a chain. */
function phraseOpts(app) {
  const s = state(app), k = s.src, one = k.type === 'knob', keep = s.how !== 'REPLACE'; // (a curve that was there counts where no hand was on the knob: as it was heard)
  if (one || s.what === 'MOVES') return { live: liveIn(app), hands: false, shape: s.shape, keep, only: one ? (x) => idOf(x) === idOf(k) : null };
  return { live: liveIn(app), moves: s.what !== 'NOTES', shape: s.shape, keep };
}
const songOpts = (app, more = {}) => { const s = state(app); return { live: liveIn(app), shape: s.shape, moves: s.what !== 'NOTES', tracks: s.off.size ? songNow(app).tracks.map((_, i) => i).filter((i) => !s.off.has(i)) : null, ...more }; };
const foreign = (app) => { const t = state(app).take; return !!t && t.song !== app.project.name; };
const title = (app) => { const s = state(app), t = s.take; return t?.name || (t ? `${t.kind === 'moment' ? 'MOMENT' : 'LIVE'} ${two(t.no)}` : `${app.project.name.slice(0, 7)} JAM`); };

/** Where in the song the chosen piece was played: { chain, row, cell }. */
function spotOf(app, tr) {
  const { project: p, ui } = app, bar = pieceOf(app).bars.find((b) => b.no === state(app).from), t = bar?.tracks[tr];
  if (!t) return null;
  if (t.cid !== undefined && t.cid !== null) {
    const row = t.live ? t.live.row : bar.mode === 'song' ? bar.row : ui.song.row;
    return { chain: t.cid, row: t.crow, cell: p.song[row]?.[tr] === t.cid ? [row, tr] : null };
  }
  const c = ui.chainId, r = p.chains[c]?.[ui.chain.row]?.p === t.p ? ui.chain.row : p.chains[c]?.findIndex((x) => x.p === t.p) ?? -1;
  return c !== null && c !== undefined && r >= 0 ? { chain: c, row: r, cell: p.song[ui.song.row]?.[tr] === c ? [ui.song.row, tr] : null } : null;
}

/** Do it. */
async function take(app) {
  const { project: p, ui, player } = app, s = state(app), v = look(app), as = useNow(app), c = hist.cursor(app);
  if (!v.piece.bars.length) { app.msg('NOTHING PLAYED YET. PRESS PLAY FIRST'); return; }
  if (foreign(app) && !['NEW SONG', 'SAMPLE', 'WAV FILE'].includes(as)) { app.msg(`FROM "${s.take.song}": ONLY A NEW SONG CAN HOLD IT`); return; }
  const m = chosen(app), tr = v.tr;
  if (as === 'NEW SONG') {
    const made = songOf(m, songOpts(app, { title: title(app) }));
    if (made.error) { if (made.fits > 0) { s.kind = 'FREE'; s.to = s.from + made.fits - 1; } app.msg(made.fits ? `TOO MUCH FOR ONE SONG. ${made.fits} BARS FIT: CHOSEN` : made.error); return; }
    app.preview.stop();
    if (!await app.openBand(made.song)) return;
    app.go('song');
    app.msg(made.said.length ? `NEW SONG. NOT IN IT: ${made.said.join(', ')}` : `NEW SONG "${p.name}", ${plural(made.bars, 'BAR')}`);
    return;
  }
  if (as === 'SAMPLE' || as === 'WAV FILE') {
    const made = songOf(m, songOpts(app, s.src.type === 'all' ? {} : { tracks: [tr] }));
    if (made.error) { app.msg(made.error); return; }
    app.preview.stop();
    await app.renderMoment(made.song, title(app), as === 'SAMPLE' ? 'sample' : 'wav');
    return;
  }
  if (as === 'THIS PHRASE') {
    const plan = planHere(p, m, tr, ui.phraseId, { what: s.src.type === 'knob' ? 'MOVES' : s.what, how: s.how ?? 'REPLACE', shape: s.shape, only: phraseOpts(app).only });
    if (plan.error) { app.msg(plan.error); return; }
    if (plan.clash.length && !s.how) { app.go('hopt'); hopt.find(app, 'OLD CURVES'); app.msg(`${plan.clash[0]} IS THERE ALREADY: CHOOSE HERE`.slice(0, 43)); return; }
    const uses = usesOf(p, ui.phraseId).length, ask = uses > 1 && `USED IN ${uses} PLACES. EDIT AGAIN CHANGES ALL`;
    if (ask && !sure(app, c, `HERE${ui.phraseId}`, ask)) return;
    app.snapshot();
    applyPlan(p, plan);
    done(app, 'phrase', `PHRASE ${hex(ui.phraseId)} CHANGED${plan.left ? `. NOT IN IT: ${plan.left}` : ''}`);
    return;
  }
  // new phrases and chains
  const many = as === 'NEW CHAINS', tracks = many ? p.tracks.map((_, i) => i).filter((i) => !s.off.has(i) && m.bars.some((b) => b.tracks[i]?.loud)) : [tr];
  const work = many ? JSON.parse(JSON.stringify(p)) : p, plans = [];
  for (const t of tracks) {
    const plan = as === 'NEW PHRASE' ? planPhrase(work, m, t, phraseOpts(app)) : planChain(work, m, t, phraseOpts(app));
    if (plan.error && many && !plan.full && /PLAYED NOTHING/.test(plan.error)) continue;
    if (plan.error) { app.msg(plan.full ? `${plan.error}. A NEW SONG HAS ROOM` : plan.error); if (plan.full) s.as = 'NEW SONG'; return; }
    if (many) applyPlan(work, plan);
    plans.push(plan);
  }
  if (!plans.length) { app.msg('NOTHING WAS PLAYED THERE'); return; }
  const row = many ? p.song.findIndex((r, i) => r.every((x) => x === null) && p.song.slice(i).every((q) => q.every((x) => x === null))) : -1;
  if (many && row < 0) { app.msg('NO FREE ROW AT THE END OF THE SONG'); return; }
  const spot = s.put ? spotOf(app, tr) : null;
  if (s.put && !many && !spot) { app.msg('IT PLAYED OUTSIDE A CHAIN: PUT IN NOWHERE'); return; }
  app.snapshot();
  const stays = player.playing ? tracks.map((t) => [t, player.phraseAt(t)]) : [];
  let got = null;
  for (const plan of plans) { got = applyPlan(p, plan, many ? null : s.put, spot); if (many) p.song[row][plan.tr] = plan.chains[0].id; }
  // what plays now plays to its bar line; from there on it is the new one
  if (s.put || many) for (const [t, at] of stays) if (at) player.stays[t] = at;
  if (many) { ui.song.row = row; done(app, 'song', `${plural(plans.length, 'TRACK')} IN SONG ROW ${hex(row)}`); return; }
  ui.phraseWas = ui.phraseId; // (where one is again after an undo)
  ui.track = tr; ui.phraseId = got.pid; ui.phrase.row = 0;
  if (got.cid !== null) { ui.chainId = got.chain ?? got.cid; ui.chain.row = got.chain !== undefined ? spot.row + (s.put === 'NEXT' ? 1 : 0) : 0; }
  if (player.playing && player.mode.mode === 'phrase' && player.mode.track === tr) player.then = got.pid;
  const n = plans[0].phrases.length, what = as === 'NEW PHRASE' ? `PHRASE ${hex(got.pid)}, ${plural(m.bars.length, 'BAR')}` : `CHAIN ${hex(got.cid)}, ${plural(n, 'PHRASE')}`;
  done(app, as === 'NEW PHRASE' ? 'phrase' : 'chain', got.full ? `${what}. THE CHAIN HAD NO ROW FREE` : plans[0].left ? `${what}. NOT IN IT: ${plans[0].left}` : `${what}. THE OLD ONE STAYS`);
}
function done(app, page, text) { app.preview.stop(); app.go(page); app.msg(text.slice(0, 43)); app.dirty(); app.changed(); }

/** LISTEN: the piece with the sounds it had, round and round. */
function listen(app) {
  const s = state(app), v = look(app);
  if (app.preview.playing) { app.preview.stop(); return; }
  if (!v.piece.bars.length) { app.msg('NOTHING PLAYED YET. PRESS PLAY FIRST'); return; }
  const k = s.src, solo = k.type !== 'all' && s.hear !== 'MIX';
  const more = { live: () => false, tracks: solo ? [v.tr] : songOpts(app).tracks };
  if (k.type === 'knob' && s.hear === 'SOLO') more.only = (x) => idOf(x) === idOf(k);
  if (s.hear === 'BEFORE') more.moves = false;
  const m = chosen(app), made = songOf(m, songOpts(app, more));
  if (made.error) { app.msg(made.error); return; }
  app.preview.play(made.song, made.bars).then((ok) => { app.msg(ok ? app.player.playing ? 'PREVIEW. THE SONG GOES ON SILENTLY' : 'PREVIEW. EDIT OR PLAY STOPS IT' : 'NOTHING TO HEAR THERE'); });
}
const heardAgain = (app) => { if (app.preview.playing) { app.preview.stop(true); listen(app); } };

/* ---------- pictures ---------- */
const GX = 28 * CW, GH = 7 * LH;
const rect = (c, x, y, w, h) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/** A picture is drawn once and kept until something in it is another one; what moves in it (the preview's place) comes on top. */
let drawn = { key: null, piece: null, out: '' };
const once = (piece, key, make) => { if (drawn.piece !== piece || drawn.key !== key) drawn = { piece, key, out: make() }; return drawn.out; };
/** Bar lines. */
function frame(n, foot) {
  let out = '';
  const w = GX / n, every = [1, 2, 4, 8, 16, 32, 64, 128].find((k) => w * k >= 10);
  for (let b = 0; b <= n; b += every) out += rect('px-d', Math.min(GX - 2, Math.round(b * w / 2) * 2), foot, 2, b % (4 * every) ? 4 : 6);
  return out;
}
/** Where the preview is. */
function playhead(app, n, width, height) {
  const at = app.preview.at;
  return at && at.bar < n ? rect('px', Math.round((at.bar + at.step / 16) * width / n / 2) * 2, 0, 2, height) : '';
}
function knobPicture(app, v) {
  const s = state(app), { def, moves } = v.knob, a = s.from * 16, b = (s.to + 1) * 16, foot = GH - 10, top = 4;
  const mine = moves.filter((m) => m.end >= a && m.start < b);
  if (!mine.length) return '';
  const line = shaped(lineOf(mine), s.shape, a, b), y = (x) => Math.round((foot - Math.max(0, Math.min(1, x / def.max)) * (foot - top)) / 2) * 2;
  let out = '';
  const stood = y(mine[0].from);
  for (let x = 0; x < GX; x += 8) out += rect('px-d', x, stood, 2, 2); // where it stood before
  let last = null;
  for (let x = 0; x < GX; x += 2) {
    const h = y(line.at(a + (b - a) * x / GX)), lo = last === null ? h : Math.min(h, last), hi = last === null ? h : Math.max(h, last);
    out += rect('px-a', x, lo, 2, Math.max(2, hi - lo + 2));
    last = h;
  }
  return out + frame(s.to - s.from + 1, foot + 4);
}
const heardNotes = (r) => (!r?.fired || r.fired.skip || r.fired.n === undefined || r.fired.n === NOTE_OFF || r.st.n === null || r.st.n === NOTE_OFF ? [] : [[r.fired.n, r.fired.vel], ...(r.st.notes ?? []).map((x) => [x.n + r.transpose, x.v / 127])]);
function notePicture(app, v) {
  const s = state(app), bars = v.piece.bars.filter((b) => b.no >= s.from && b.no <= s.to), foot = GH - 10, w = GX / (bars.length * 16), all = [];
  bars.forEach((b, i) => b.tracks[v.tr]?.steps.forEach((r, k) => heardNotes(r).forEach(([n, vel]) => all.push([i * 16 + k, n, vel, r.gen]))));
  for (const n of v.piece.notes) if (n.tr === v.tr && n.at >= s.from * 16 && n.at < (s.to + 1) * 16) all.push([n.at - s.from * 16, n.n, n.v / 127, 2]);
  if (!all.length) return '';
  const lo = Math.min(...all.map((x) => x[1])), hi = Math.max(...all.map((x) => x[1]), lo + 7), h = Math.max(2, Math.floor((foot - 4) / (hi - lo + 1) / 2) * 2);
  let out = '';
  for (const [at, n, vel, gen] of all) out += rect(gen ? 'px-a' : vel < .4 ? 'px-d' : 'px', Math.round(at * w / 2) * 2, Math.round((foot - h - (n - lo) / (hi - lo + 1) * (foot - 4)) / 2) * 2, Math.max(2, Math.floor(w / 2) * 2 - (w > 4 ? 2 : 0)), Math.max(2, h - (h > 4 ? 2 : 0)));
  return out + frame(bars.length, foot + 4);
}
function trackPicture(app, g, y0, lines, from, to, bars, off) {
  const p = songNow(app), list = bars.filter((b) => b.no >= from && b.no <= to), shown = bankTracks(p, app.ui.track), n = list.length;
  if (!n) return;
  const W = 26 * CW, H = lines * LH, h = Math.floor((H - 8) / shown.length / 2) * 2, w = W / (n * 16), last = list.at(-1);
  const pic = once(bars, ['ALL', from, to, n, last.last, shown[0], [...off ?? []].join()].join('/'), () => {
    let out = '';
    shown.forEach((tr, i) => {
      const y = i * h, hits = new Map();
      list.forEach((b, k) => { const t = b.tracks[tr]; t?.steps.forEach((r, q) => { if (!t.loud) return; const l = heardNotes(r); if (!l.length) return; const x = Math.floor((k * 16 + q) * w / 2) * 2, was = hits.get(x); if (!was || was[0] < l[0][1]) hits.set(x, [l[0][1], r.gen]); }); });
      for (let x = 0; x < W; x += 8) out += rect('px-e', x, y + h - 4, 2, 2);
      for (const [x, [vel, gen]] of hits) { const q = Math.max(2, Math.round(vel * (h - 4) / 2) * 2); out += rect(off?.has(tr) ? 'px-e' : gen ? 'px-a' : 'px', x, y + h - 2 - q, 2, q); }
    });
    const w0 = W / n, every = [1, 2, 4, 8, 16, 32, 64, 128].find((k) => w0 * k >= 10);
    for (let b = 0; b <= n; b += every) out += rect('px-d', Math.min(W - 2, Math.round(b * w0 / 2) * 2), H - 6, 2, b % (4 * every) ? 4 : 6);
    return out;
  });
  g.gfx(2, y0, 26, lines, pic + playhead(app, n, W, H - 6));
  // the numbers stand beside their lines
  g.gfx(0, y0, 1, lines, shown.map((tr, i) => (tr === app.ui.track ? rect('px-a', 2, i * h + h / 2 - 2, 4, 4) : rect(i % 4 ? 'px-e' : 'px-d', 2, i * h + h / 2 - 2, 2, 2))).join(''));
}

/* ---------- pages ---------- */
const nameOf = (app, v) => { const s = state(app); return s.src.type === 'all' ? 'ALL TRACKS' : s.src.type === 'track' ? `TRACK ${v.tr + 1}` : v.knob ? `T${v.knob.tr + 1} ${v.knob.def.label}` : 'NO MOVES'; };
const rangeName = (app, v) => {
  const s = state(app), n = s.to - s.from + 1;
  if (s.kind === 'PASS') { const i = v.passes.findIndex((x) => x.from === s.from); return i >= 0 ? `PASS ${two(i + 1)} OF ${two(v.passes.length)}` : 'PASS'; }
  if (s.kind === 'MOVE' && v.knob) { const i = moveNo(s, v.knob.moves), l = v.knob.moves.length; return i === l - 1 ? 'LAST MOVE' : `MOVE ${two(i + 1)} OF ${two(l)}`; }
  if (s.kind === 'ALL') return s.take ? 'ALL OF IT' : 'EVERYTHING';
  if (s.kind === 'RUN') return 'SINCE PLAY';
  return s.kind === 'FREE' ? `FREE: ${plural(n, 'BAR')}` : `${s.to === v.bars.at(-1)?.no ? 'LAST ' : ''}${plural(n, 'BAR')}`;
};
const HEAR = { SOLO: 'TRACK ALONE', MIX: 'IN THE MIX', BEFORE: 'WITHOUT MOVES' };
const back = (app) => (state(app).take ? `${state(app).take.kind === 'moment' ? 'MOMENT' : 'PERFORMANCE'} ${two(state(app).take.no)}` : '');

export const hist = rowsPage({
  id: 'hist', path: (app) => `${pathOf(PARENT.hist)}/HISTORY`, get parent() { return PARENT.hist; }, width: 9, flush: true, sub: back,
  extra: (app) => { const s = state(app); return pieceOf(app).bars.length ? `${plural(s.to - s.from + 1, 'BAR')}` : ''; },
  help: {
    about: 'WHAT YOU JUST PLAYED AND TURNED, THOUGH REC WAS OFF. CHOOSE A PIECE OF IT AND KEEP IT AS A NEW PHRASE, CHAIN OR SONG.',
    keys: [['A ON USE AS', 'KEEP IT (OLD ONE STAYS)'], ['←→', 'EARLIER, LATER'], ['PLAY', 'HEAR IT'], ['A+ARROWS', 'CHANGE THE LINE'], ['SOURCE', 'KNOB, TRACK, ALL TRACKS'], ['RANGE', 'A PASS, A MOVE, BARS'], ['FROM, TO', 'ANY BARS YOU LIKE'], ['OPTIONS', 'SHAPE, NOTES, WHERE TO'], ['REC HELD', 'OPENS AND CLOSES THIS'], ['A+REC', 'KEEP A MOMENT ANY TIME']],
  },
  rows(app) {
    const s = state(app), v = look(app), has = v.piece.bars.length > 0, a = has ? here(app, s.from * 16) : '--', type = s.src.type;
    const srcs = [...v.knobs.map((k) => ({ type: 'knob', tr: k.tr, key: k.key, inst: k.inst })), { type: 'track' }, { type: 'all' }], at = srcs.findIndex((x) => x.type === type && (type !== 'knob' || idOf(x) === idOf(s.src)));
    const src = (d) => { aim(app, srcs[(Math.max(0, at) + d + srcs.length) % srcs.length]); heardAgain(app); };
    const kinds = kindsFor(app), uses = USES[type], as = useNow(app), hears = type === 'all' ? ['MIX', 'BEFORE'] : ['SOLO', 'MIX', 'BEFORE'], hear = hears.includes(s.hear) ? s.hear : hears[0];
    const about = v.knob ? `${plural(v.knob.moves.length, 'MOVE')}${v.knob.inst !== null ? ` OF ${songNow(app).instruments[v.knob.inst]?.name ?? hex(v.knob.inst)}` : ''}. EDIT+←→: ANOTHER KNOB` : type === 'track' ? 'NOTES AND MOVES OF THIS TRACK' : 'EVERYTHING THAT WAS HEARD';
    const q = { quiet: true };
    return [
      { ...q, label: 'SOURCE', value: nameOf(app, v), about, edit: (dir) => src(dir === 'left' || dir === 'down' ? -1 : 1), act: () => src(1), hint: [['A+←→', 'ANOTHER']] },
      { ...choice('RANGE', RANGES[s.kind] ?? 'SO MANY BARS IN A ROW', kinds, s.kind, (k) => { setKind(app, k); heardAgain(app); }, () => rangeName(app, v)), ...q },
      { ...q, label: 'FROM', value: a, about: 'THE BAR IT BEGINS WITH', edit: (dir) => { edge(app, 'from', { left: -1, right: 1, up: 4, down: -4 }[dir]); heardAgain(app); }, hint: [['A+←→', '±1 BAR'], ['A+↑↓', '±4']] },
      { ...q, label: 'TO', value: has ? here(app, s.to * 16 + 15) : '--', about: 'THE BAR IT ENDS WITH', edit: (dir) => { edge(app, 'to', { left: -1, right: 1, up: 4, down: -4 }[dir]); heardAgain(app); }, hint: [['A+←→', '±1 BAR'], ['A+↑↓', '±4']] },
      { ...q, label: 'USE AS', gap: 7, cls: 'a', value: as, about: ABOUT[as], edit: (dir) => { s.as = uses[(uses.indexOf(as) + (dir === 'left' || dir === 'down' ? -1 : 1) + uses.length) % uses.length]; }, act: () => take(app), hint: [['A', 'DO IT'], ['A+←→', 'SOMETHING ELSE']] },
      { ...q, label: 'LISTEN', value: app.preview.playing ? 'PLAYING. EDIT STOPS' : HEAR[hear], cls: app.preview.playing ? 'a' : 'h', about: 'AS IT WAS THEN. NOTHING IS CHANGED', edit: (dir) => { s.hear = hears[(hears.indexOf(hear) + (dir === 'left' || dir === 'down' ? -1 : 1) + hears.length) % hears.length]; heardAgain(app); }, act: () => { s.hear = hear; listen(app); }, hint: [['A', app.preview.playing ? 'STOP' : 'HEAR'], ['A+←→', 'HOW']] },
      { ...q, label: 'OPTIONS', opens: true, value: optionText(app), about: 'WHAT IS TAKEN, AND WHERE IT GOES', act: () => app.go('hopt'), hint: [['A', 'OPEN']] },
      { ...q, label: 'EVENTS', opens: true, value: has ? 'ONE BY ONE' : '', about: 'EVERY CHANGE, AND WHO MADE IT', act: () => { (app.ui.band.hev ??= { row: 0 }).row = 0; app.go('hev'); }, hint: [['A', 'OPEN']] },
      { ...q, label: 'MOMENTS', opens: true, value: momentText(app), about: 'WHAT YOU KEPT WITH EDIT+REC', act: () => { if (PARENT.hist !== 'takes') PARENT.takes = 'hist'; app.go('takes'); }, hint: [['A', 'OPEN']] },
    ];
  },
  draw(app, g) {
    const s = state(app), v = look(app);
    if (!v.piece.bars.length) { g.put(0, 8, 'NOTHING PLAYED YET', 'd'); return; }
    if (s.src.type === 'all') { trackPicture(app, g, 6, 7, s.from, s.to, v.piece.bars, s.off); return; }
    const pic = once(v, [s.from, s.to, s.shape, s.src.type].join('/'), () => (v.knob ? knobPicture(app, v) : notePicture(app, v)));
    if (pic) g.gfx(0, 6, 28, 7, pic + playhead(app, s.to - s.from + 1, GX, GH - 6)); else g.put(0, 9, v.knob ? 'IT DID NOT MOVE HERE' : 'NO NOTES HERE', 'd');
  },
  hint: () => [['←→', 'EARLIER, LATER'], ['PLAY', 'HEAR']],
  input(app, ev) {
    if (ev.type === 'move' && (ev.dir === 'left' || ev.dir === 'right')) { step(app, ev.dir === 'left' ? -1 : 1); heardAgain(app); return true; }
    if (ev.type === 'play') { listen(app); return true; }
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) {
      app.nextTrack(ev.dir === 'left' ? -1 : 1);
      const k = state(app).src.type === 'knob' && knobsIn(app).find((x) => x.tr === app.ui.track);
      if (state(app).src.type !== 'all') aim(app, k ? { type: 'knob', tr: k.tr, key: k.key, inst: k.inst } : { type: 'track' });
      return true;
    }
    return false;
  },
});
const RANGES = { MOVE: 'FROM TOUCHING THE KNOB TO LETTING GO', PASS: 'ONCE THROUGH THE PHRASE', ALL: 'ALL BARS THAT ARE STILL THERE', RUN: 'SINCE PLAY WAS PRESSED', FREE: 'SET FROM AND TO YOURSELF' };
const ABOUT = {
  'NEW PHRASE': 'A COPY WITH THIS IN IT. THE OLD ONE STAYS', 'THIS PHRASE': 'WRITES IT INTO THE PHRASE YOU ARE ON', 'NEW CHAIN': 'ONE PHRASE FOR EVERY DIFFERENT BAR', 'NEW CHAINS': 'A NEW SONG ROW WITH A CHAIN PER TRACK',
  'NEW SONG': 'YOUR SONG IS SAVED, THIS ONE OPENS', SAMPLE: 'RENDERS IT INTO THE SAMPLE LIST', 'WAV FILE': 'RENDERS IT INTO A FILE',
};
const PATHS = { macro: 'MACRO', macropre: 'MACRO', inst: 'INST', hist: 'HISTORY', prec: 'RECORDING', takes: 'MOMENTS', perf: 'PERFORM.', step: 'NOTE', voice: 'DRUM', pads: 'PADS', mixer: 'MIXER', fx: 'FX', groove: 'GROOVE' };
const pathOf = (id) => PATHS[id] ?? home(id).toUpperCase().slice(0, 9);
const momentText = (app) => { const n = app.recorder.list().filter((t) => t.kind === 'moment').length; return n ? `${n} KEPT` : 'NONE YET'; };
const optionText = (app) => { const s = state(app); return [s.shape === 'ORIGINAL' ? '' : s.shape, s.src.type !== 'knob' && s.what !== 'ALL' ? s.what : '', s.put ? PUTS[s.put] : ''].filter(Boolean).join(', ') || 'AS PLAYED'; };
const PUTS = { SPOT: 'THIS SPOT', NEXT: 'NEXT ROW' };

export const hopt = rowsPage({
  id: 'hopt', path: 'HISTORY/OPTIONS', parent: 'hist', width: 12, flush: true,
  help: {
    about: 'HOW THE PIECE IS TAKEN. THE HISTORY ITSELF NEVER CHANGES, SO YOU CAN TAKE IT AGAIN IN ANOTHER WAY.',
    keys: [['SHAPE', 'HOW MOVES ARE DRAWN'], ['TAKE', 'NOTES, MOVES OR BOTH'], ['PLAYERS', 'FREEZE WHAT THEY PLAYED'], ['PUT IN', 'STRAIGHT INTO THE CHAIN'], ['OLD CURVES', 'REPLACE OR MERGE'], ['TRACKS', 'LEAVE SOME OUT'], ['A+ARROWS', 'CHANGE'], ['B', 'BACK TO HISTORY']],
  },
  rows(app) {
    const s = state(app), q = { quiet: true }, knob = s.src.type === 'knob', p = songNow(app), b = bandNow(app), n = p.tracks.length - s.off.size;
    return [
      { ...choice('SHAPE', SHAPED[s.shape], SHAPES, s.shape, (v) => { s.shape = v; }), ...q },
      !knob && { ...choice('TAKE', 'WHAT GOES INTO THE NEW ONE', ['ALL', 'MOVES', 'NOTES'], s.what, (v) => { s.what = v; }, (v) => ({ ALL: 'NOTES AND MOVES', MOVES: 'MOVES ONLY', NOTES: 'NOTES ONLY' })[v]), ...q },
      { ...choice('PLAYERS', BANDS[b], ['FREEZE', 'KEEP', 'HYBRID'], b, (v) => { s.band = v; }, (v) => ({ FREEZE: 'FREEZE', KEEP: 'KEEP PLAYING', HYBRID: 'BY TRACK' })[v]), ...q },
      { ...choice('PUT IN', 'WHERE THE NEW PHRASE GOES', [null, 'SPOT', 'NEXT'], s.put, (v) => { s.put = v; }, (v) => PUTS[v] ?? 'NOWHERE YET'), ...q, info: () => [[{ SPOT: 'ONLY WHERE IT PLAYED, OTHERS STAY', NEXT: 'BEHIND IT, FROM THE NEXT ROUND' }[s.put] ?? 'PLACE IT YOURSELF, IT IS IN THE PHRASES', 'd']] },
      { ...choice(s.what === 'NOTES' && !knob ? 'OLD NOTES' : 'OLD CURVES', { REPLACE: 'WHAT WAS THERE GOES', MERGE: 'STAY WHEREVER YOU DID NOTHING' }[s.how] ?? 'NEW ONES AS HEARD; THIS PHRASE ASKS YOU', [null, 'REPLACE', 'MERGE'], s.how, (v) => { s.how = v; }, (v) => ({ REPLACE: 'REPLACE', MERGE: 'MERGE' })[v] ?? 'AS HEARD'), ...q },
      { ...q, label: 'TRACKS', opens: true, value: s.off.size ? `${n} OF ${p.tracks.length}` : 'ALL', about: 'WHICH TRACKS COME ALONG', act: () => app.go('htracks'), hint: [['A', 'OPEN']] },
    ];
  },
});
const SHAPED = { ORIGINAL: 'EXACTLY AS YOU MOVED IT', SMOOTH: 'WITHOUT SHAKING', STEPPED: 'ONE VALUE PER STEP', QUANTIZED: 'TURNS ON THE STEPS, LINES BETWEEN' };
const BANDS = { FREEZE: 'WHAT THEY PLAYED BECOMES FIXED NOTES', KEEP: 'MUSICIANS AND MACHINES GO ON DECIDING', HYBRID: 'CHOOSE THE FREE ONES UNDER TRACKS' };

export const htracks = rowsPage({
  id: 'htracks', path: 'HISTORY/TRACKS', parent: 'hopt', width: 14, flush: true,
  help: { about: 'WHICH TRACKS COME ALONG. FREE: ITS MUSICIAN GOES ON DECIDING. OUT: LEFT OUT.', keys: [['A', 'NEXT STATE'], ['FIXED', 'THE NOTES YOU HEARD'], ['FREE', 'THE PLAYER GOES ON'], ['OUT', 'LEFT OUT'], ['B', 'BACK TO OPTIONS']] },
  rows(app) {
    const s = state(app);
    return songNow(app).tracks.map((t, i) => {
      const now = s.off.has(i) ? 'OUT' : bandNow(app) === 'KEEP' || (bandNow(app) === 'HYBRID' && s.free.has(i)) ? 'FREE' : 'FIXED';
      const set = (v) => { s.off.delete(i); if (v === 'OUT') s.off.add(i); if (v === 'FREE' || s.free.has(i)) { if (bandNow(app) === 'KEEP') songNow(app).tracks.forEach((_, k) => s.free.add(k)); s.band = 'HYBRID'; } if (v === 'FREE') s.free.add(i); else if (v === 'FIXED') { if (bandNow(app) === 'KEEP') { songNow(app).tracks.forEach((_, k) => s.free.add(k)); s.band = 'HYBRID'; } s.free.delete(i); } };
      return { ...choice(`${i + 1} ${t.name}`.slice(0, 13), { FIXED: 'NOTES AS THEY WERE HEARD', FREE: 'ITS PLAYER GOES ON DECIDING', OUT: 'NOT IN THE NEW ONE' }[now], ['FIXED', 'FREE', 'OUT'], now, set), quiet: true, cls: now === 'OUT' ? 'd' : now === 'FREE' ? 'a' : 'h' };
    });
  },
});

/* ---------- every single event ---------- */
let listed = { key: null, list: [] };
function eventList(app) {
  const s = state(app), v = look(app), key = `${kept.key}`;
  if (listed.key === key && listed.piece === v.piece) return listed.list;
  if (!v.piece.bars.length) return [];
  const list = eventsOf(chosen(app), songNow(app), { tr: s.src.type === 'all' ? null : v.tr, knob: v.knob });
  // (too long for a line: where it ended counts more than where it began)
  listed = { key, piece: v.piece, list, lines: list.map((e) => ({ left: `${here(app, e.at)} ${e.name}`, right: [...e.name].length + [...e.value].length > 20 && e.value.includes('>') ? e.value.slice(e.value.indexOf('>')) : e.value, cls: e.src === 'HAND' ? 'h' : e.src === 'GEN' ? 'a' : 'd', about: e.about })) };
  return list;
}
export const hev = listPage({
  id: 'hev', path: 'HISTORY/EVENTS', parent: 'hist', empty: 'NOTHING HAPPENED IN THIS PIECE',
  help: {
    about: 'EVERYTHING IN THE CHOSEN PIECE, IN ORDER. BRIGHT: YOU DID IT. DARK: A MACRO, A CURVE OR THE SONG DID.',
    keys: [['↑↓', 'ONE BY ONE'], ['B+↑↓', '16 LINES'], ['A', 'LOOK AT THIS KNOB'], ['PLAY', 'HEAR THE PIECE'], ['B', 'BACK TO HISTORY']],
  },
  lines: (app) => (eventList(app).length ? listed.lines : []),
  act(app, i) {
    const e = eventList(app)[i];
    if (!e?.move || !knobOf(songNow(app), e.move)) { app.msg(e?.move ? 'THIS CHANGE HAS NO CURVE' : 'NOTHING TO SHOW ABOUT THIS'); return; }
    const m = e.move.src === 'MACRO' ? pieceOf(app).moves.find((x) => x.tr === e.move.tr && x.key === e.move.of && x.end >= e.move.start) ?? e.move : e.move;
    aim(app, { type: 'knob', tr: m.tr, key: m.key, inst: m.inst });
    Object.assign(state(app), { kind: 'MOVE', move: m.id, from: Math.max(pieceOf(app).bars[0].no, Math.floor(m.start / 16)), to: Math.floor((m.end - 1e-6) / 16) });
    app.go('hist');
  },
  hint: [['A', 'THIS KNOB'], ['B+↑↓', '16 LINES']],
  play: listen,
});

/* ---------- what was kept ---------- */
const ago = (t) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toTimeString().slice(0, 5) : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }); };
export const takes = listPage({
  id: 'takes', path: (app) => `${pathOf(PARENT.takes)}/MOMENTS`, get parent() { return PARENT.takes; }, empty: 'NONE YET. EDIT+REC KEEPS ONE',
  help: {
    about: 'WHAT YOU KEPT: MOMENTS (EDIT+REC WHILE IT PLAYS) AND PERFORMANCES. THEY STAY ON THIS DEVICE.',
    keys: [['A', 'OPEN IT'], ['A+ARROWS', 'GIVE IT A NAME'], ['A+B', 'DELETE (PRESS TWICE)'], ['A+REC', 'KEEP THE LAST BARS'], ['B', 'BACK']],
  },
  lines: (app) => app.recorder.list().map((t) => ({
    left: `${t.kind === 'moment' ? two(t.no) : `P${t.no}`} ${t.name || (t.kind === 'moment' ? 'MOMENT' : 'PERFORMANCE')}`, right: plural(t.bars, 'BAR'), cls: t.song === app.project.name ? 'h' : 'd',
    about: t.loose ? 'NOT SAVED YET: GONE WHEN YOU CLOSE THE APP' : `${ago(t.saved)}, SONG "${t.song}"`,
  })),
  act: (app, i) => { const t = app.recorder.list()[i]; if (t) openTake(app, t); },
  edit(app, i) {
    const t = app.recorder.list()[i];
    if (!t) return;
    app.nameSomething(t.name, 'MOMENTS/NAME', (name) => { app.recorder.rename(t, name); app.go('takes'); }, () => app.go('takes'));
  },
  del: (app, i, c) => { const t = app.recorder.list()[i]; if (t && sure(app, c, `DEL${t.no}${t.kind}`, 'EDIT+OPT AGAIN DELETES IT FOR GOOD')) { app.recorder.drop(t); app.msg('DELETED'); } },
  hint: [['A', 'OPEN'], ['A+←→', 'NAME'], ['A+B', 'DELETE']],
});

/* ---------- the performance recorder ---------- */
const current = (app) => app.recorder.takes.find((t) => t.kind === 'performance' && t.moment);
const clock = (bars, bpm) => { const s = Math.round(bars * 240 / bpm); return `${Math.floor(s / 60)}:${two(s % 60)}`; };
export const perf = rowsPage({
  id: 'perf', path: 'RECORDING/PERFORMANCE', parent: 'prec', width: 9, flush: true,
  help: {
    about: 'RECORDS A WHOLE SESSION: PARTS YOU LAUNCH, MUTES, KNOBS, NOTES, AND ALL THE MUSICIANS PLAY. THEN MAKE A SONG OF IT.',
    keys: [['A ON RECORD', 'START AND STOP'], ['LISTEN', 'HEAR IT WITH ITS SOUNDS'], ['START, END', 'TRIM IT'], ['ARRANGE', 'MAKE A SONG YOU CAN EDIT'], ['EXPORT', 'A WAV FILE'], ['SAVE', 'KEEP IT ON THIS DEVICE'], ['LOOK', 'PARTS OF IT, EVENTS'], ['A+B', 'DISCARD ON ITS LINE']],
  },
  enter(app) { const t = current(app); if (t) Object.assign(state(app), { take: t }), aim(app, { type: 'all' }); },
  rows(app) {
    const { recorder: r, player } = app, t = current(app), s = state(app), q = { quiet: true }, on = !!r.perf, len = on ? (r.tape.now?.no ?? r.perf.from) - r.perf.from + 1 : 0;
    if (t && s.take !== t && !on) { Object.assign(s, { take: t }); aim(app, { type: 'all' }); }
    const mine = t && !on;
    const needs = (f) => () => { if (on) { app.msg('STOP THE RECORDING FIRST'); return; } if (!t) { app.msg('RECORD A PERFORMANCE FIRST'); return; } s.src = { type: 'all' }; f(); };
    const none = mine ? 'h' : 'd';
    return [
      { ...q, label: 'RECORD', cls: on ? 'r' : 'a', value: on ? `● BAR ${two(len)}` : t ? 'ANOTHER ONE' : 'READY', about: on ? 'GO TO ANY PAGE AND PLAY. IT RUNS ON' : 'EVERYTHING YOU DO, UNTIL YOU STOP IT', act: () => {
        if (!on) { r.startPerformance(); app.msg(player.playing ? 'RECORDING FROM THIS BAR ON' : 'READY. IT BEGINS WITH PLAY'); return; }
        const got = r.stopPerformance();
        app.msg(got ? `PERFORMANCE ${two(got.no)}: ${plural(got.bars, 'BAR')}` : 'NOTHING WAS PLAYED');
        if (got) { Object.assign(s, { take: got, off: new Set(), free: new Set() }); aim(app, { type: 'all' }); }
      }, hint: [['A', on ? 'STOP' : 'START']] },
      { ...q, label: 'LISTEN', gap: 8, cls: app.preview.playing ? 'a' : none, value: app.preview.playing ? 'PLAYING. EDIT STOPS' : mine ? `${plural(s.to - s.from + 1, 'BAR')}, ${clock(s.to - s.from + 1, app.project.bpm)}` : '--', about: 'WITH THE SOUNDS IT HAD', act: needs(() => { s.hear = 'MIX'; listen(app); }), hint: [['A', 'HEAR']] },
      { ...q, label: 'START', cls: none, value: mine ? here(app, s.from * 16) : '--', about: 'TRIM: THE FIRST BAR', edit: (dir) => { if (mine) edge(app, 'from', { left: -1, right: 1, up: 4, down: -4 }[dir]); }, hint: [['A+←→', '±1 BAR'], ['A+↑↓', '±4']] },
      { ...q, label: 'END', cls: none, value: mine ? here(app, s.to * 16 + 15) : '--', about: 'TRIM: THE LAST BAR', edit: (dir) => { if (mine) edge(app, 'to', { left: -1, right: 1, up: 4, down: -4 }[dir]); }, hint: [['A+←→', '±1 BAR'], ['A+↑↓', '±4']] },
      { ...q, label: 'ARRANGE', cls: mine ? 'a' : 'd', value: 'AS A NEW SONG', about: 'IN THE ORDER YOU PLAYED IT', act: needs(() => { s.as = 'NEW SONG'; take(app); }), hint: [['A', 'DO IT']] },
      { ...q, label: 'EXPORT', cls: none, value: 'WAV FILE', about: 'THE SOUND OF IT AS A FILE', act: needs(() => { s.as = 'WAV FILE'; take(app); }), hint: [['A', 'RENDER']] },
      { ...q, label: 'SAVE', cls: none, value: !mine ? '--' : t.loose ? 'NOT SAVED YET' : 'SAVED', about: 'ON THIS DEVICE, IN MOMENTS', act: needs(() => { if (t.loose) { r.savePerformance(t); app.msg(`PERFORMANCE ${two(t.no)} SAVED`); } else app.msg('IT IS SAVED ALREADY'); }), hint: [['A', 'SAVE']] },
      { ...q, label: 'DISCARD', cls: none, value: mine ? `PERFORMANCE ${two(t.no)}` : '--', about: 'THROWS IT AWAY', act: needs(() => { if (sure(app, perf.cursor(app), 'DISCARD', 'EDIT AGAIN THROWS IT AWAY')) { app.preview.stop(); r.drop(t); s.take = null; app.msg('DISCARDED'); } }), hint: [['A', 'CONFIRM ×2']] },
      { ...q, label: 'LOOK', opens: true, value: 'TRACKS, EVENTS', about: 'KEEP PARTS OF IT, SEE EVERY EVENT', act: needs(() => { enter(app, 'perf'); }), hint: [['A', 'OPEN']] },
    ];
  },
  draw(app, g) {
    const { recorder: r } = app, t = current(app), s = state(app);
    if (r.perf) { const { bars } = r.tape, to = bars.at(-1)?.no ?? 0; trackPicture(app, g, 3, 7, Math.max(r.perf.from, to - 15), to, bars, null); return; }
    if (!t) { g.put(0, 5, 'RECORDS WHAT YOU DO ON EVERY', 'd').put(0, 6, 'PAGE, NOT ONLY NOTES. AT', 'd').put(0, 7, `MOST ${MAX_BARS} BARS`, 'd'); return; }
    if (s.take === t) trackPicture(app, g, 3, 7, s.from, s.to, t.moment.bars, s.off);
  },
  input(app, ev) { if (ev.type === 'play' && current(app) && !app.recorder.perf) { state(app).hear = 'MIX'; listen(app); return true; } return false; },
});
hist.index = (app, label) => hist.rowsOf(app).findIndex((r) => r.label === label);
