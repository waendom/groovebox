// The band inside the player. Once per beat, before any track is played, everybody's next four 16ths are
// decided together: what is written, what already has been decided, what was heard, the chord and the form
// go in, steps like those of a phrase come out. The order is by role, never by track. The player then
// plays the steps as if they were written, and tells the band what really sounded. Nothing in here draws,
// reads files or keeps time, and drawing never calls anything here that decides.
import { Memory, line, motifOf } from './memory.js';
import { roll, bell, version } from './random.js';
import { chordsAt, chordOn, restingChord, mod12 } from './harmony.js';
import { ENGINE, ORDER, KNOBS } from './profiles.js';
import { clamp01 } from './choose.js';
import { listen } from './listen.js';
import { FormCount, conduct, agree } from './form.js';
import { readSong, storyAt, frontOf, restsOf, breaksOf, pushOf, leadOver } from './story.js';
import { chart, DrumReader, sense, crowd } from './ear.js';
import { Motifs } from './motifs.js';
import { drums, kitParts, partOfPad } from './drums.js';
import { bass } from './bass.js';
import { keys, pad, arp } from './keys.js';
import { lead } from './lead.js';
import { cloud } from './cloud.js';
import { STILL, Glide, jamAt, levels, lift, push, bent, hole, drift, timing, turnOf, colour, pull, filterOf, opened } from './jam.js';
import { profileOf } from '../state/band.js';
import { NOTE_OFF, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { instOn } from '../state/steps.js';
import { keyRange, pluckedStrings, expressiveReed } from '../state/acoustic.js';
import { maskAt } from '../state/rhythm.js';
import { trackGroove, groovePos } from '../state/groove.js';
import { PAGE, chainBars, chainAt, pagesOf, stepsOf } from '../state/phrases.js';

const PLAY = { drums, bass, keys, pad, arp, lead, cloud };
const isNote = (st) => st && st.n !== null && st.n !== NOTE_OFF;
/** A step that ends a chord which rings until somebody stops it. */
const OFF = () => ({ st: { n: NOTE_OFF, v: null, i: null, fx: [null, null, null], gen: 1 }, transpose: 0, gen: 1, adds: [] });
const AHEAD = 48; // 16ths of chords known in advance
const LOG = 512, SAID = 40;
/** How likely EVOLVE changes a figure in the four bars of a section: hardly where it is stated, rather where it ends. */
const LOOSE = [.35, .8, .5, 1.7];
/** How far a role goes along with the long arc. */
const ARC = { DRUMS: 1, PERC: 1.2, BASS: .85, KEYS: 1.05, GUITAR: 1.05, PAD: 1.1, STRINGS: 1.15, ARP: 1.1, LEAD: 1, WINDS: 1, TEXTURE: .8 };
/** Going down, the pulse stays: the groove stands from the first bar on. */
const CALM = { DRUMS: .35, PERC: .7, BASS: .2, KEYS: .7, GUITAR: .7 };

export class Band {
  constructor() {
    this.ears = null;  // mutes and solos the musicians go by, when the song's own were changed (stems)
    this.debug = false;
    this.salt = 0;     // FREE JAM: this run's own number
    this.tape = null;  // where every step that was played is written down (tape/tape.js), the player's
    this.view = new Map(); // per phrase: what was added to its steps last (for the screen)
    this.log = [];
    this.reset();
  }
  /** Nothing heard, nobody has played: as at the start of the song. */
  reset() {
    this.mem = new Memory();
    this.form = new FormCount();
    this.states = new Map();
    this.beat = -1;
    this.bar = -1;
    this.out = Array(16).fill(null);
    this.known = new Map();
    this.done = new Set();
    this.here = null;
    this.cue = null;
    this.calls = new Map();
    this.kits = new Map();
    this.chordBefore = null;
    this.harm = null;
    this.busy = false;
    this.J = STILL;    // the sliders of the JAM page as they count in this beat (jam.js)
    this.glide = new Glide();
    this.cuts = new Set(); // instruments whose filter ENERGY has moved
    this.halt = null;  // a BREAK played by hand: { ask (bars), from, until }
    this.enter = false;
    /* LISTENING: DEEP, what everybody has in mind (story.js, ear.js, motifs.js) */
    this.deep = false;
    this.story = null;       // this bar in the piece
    this.map = null;         // the song's sections (readSong)
    this.front = null;       // who leads, or null
    this.book = new Motifs();
    this.idea = null;        // the motif everybody has in the ear
    this.able = [];          // who can play something of their own in this bar
    this.said = [];          // the last things the players did for a reason, for the page
    this.lastLive = -Infinity;
    this.unwind();
  }
  /** Nothing agreed or noticed: as at the start, and in REPEAT at the start of every round. */
  unwind() {
    this.given = new Map();  // who answers whom
    this.stood = null;       // who stands in front, and since which bar
    this.reader = new DrumReader();
    this.written = null;     // a fill that is written in this bar: { by, from }
    this.pushed = new Set(); // who has played the chord of this bar already
    this.filled = this.noFill = false;
    this.handFill = -1;      // the beat in which somebody plays a fill on the pads
    this.over = 0;
    this.timed = this.chordal = true;
    this.book.list = this.book.list.filter((m) => m.src === 'L');
    this.idea = null;
  }
  /** BREAK on the JAM page: everybody stops from the next beat on and comes back together, on the first beat of a bar. */
  stopAll(bars) {
    if (this.halt) this.halt.back = true; else this.halt = { ask: bars, from: null, until: null };
  }
  /** Begins or ends a BREAK at this beat. */
  halting() {
    const h = this.halt, bar = Math.floor(this.abs / 16), step = this.abs & 12;
    if (!h) return;
    if (h.from === null) {
      if (h.back) { this.halt = null; return; }
      h.from = this.abs & ~3;
      h.until = h.ask < 0 ? Infinity : Math.max(bar + 1, Math.round((this.abs + h.ask * 16) / 16)) * 16;
    }
    if (h.back && h.until === Infinity) h.until = step ? (bar + 1) * 16 : this.abs & ~3;
    else if (h.back) h.until = Math.min(h.until, step ? (bar + 1) * 16 : this.abs & ~3);
    if (this.abs >= h.until) { this.halt = null; this.enter = true; }
  }
  /** The agreement of a bar with a BREAK in it: silence from `from` on, the drummer leads back in. */
  stopped(cue, from) {
    const last = this.halt.until <= (Math.floor(this.abs / 16) + 1) * 16, by = this.playersNow.find((x) => x.role === 'DRUMS')?.inst;
    const size = this.J.e > .3 ? 8 : 4;
    return { ...cue, brk: from, stop: true, hand: true, entry: cue.entry && from > 0, fill: last && by != null && 16 - size >= from ? { by, from: 16 - size } : null };
  }

  get(p) { return p.band?.on ? p.band : null; }
  audible(p, tr) {
    const t = this.ears ?? p.tracks;
    return !t[tr].mute && (!t.some((x) => x.solo) || t[tr].solo);
  }
  isKit(inst) { return this.p.instruments[inst]?.type === 'kit'; }
  parts(inst) {
    const own = this.p.band.players[inst]?.kit;
    if (own) return own;
    let k = this.kits.get(inst);
    if (!k) this.kits.set(inst, k = kitParts(this.p.instruments[inst]));
    return k;
  }

  /** The bar now and the two before it as they were heard, for TAKE: what the tape has of this run. */
  get windows() { return this.tape?.latest(3) ?? []; }

  /** Another song: nothing of the last one stays. */
  forget() { this.reset(); this.view.clear(); this.log.length = 0; }
  /** The filters ENERGY moved go back to their knobs. */
  settle(pl) {
    for (const v of pl.e.voices?.values?.() ?? []) if (this.cuts.has(v.instId)) { const cut = filterOf(pl.p.instruments[v.instId]); if (cut !== null) v.setCutoff?.(cut, pl.e.now ?? 0); }
    this.cuts.clear();
  }
  start(pl) {
    this.settle(pl);
    this.reset();
    this.view.clear();
    this.log.length = 0;
    if (pl.p.band?.mode === 'FREE JAM' && !this.keepSalt) this.salt = 1 + Math.floor(Math.random() * 0x3fffffff);
  }

  /* ---------- before a step: once per beat everybody decides ---------- */
  before(pl) {
    const band = this.get(pl.p);
    if (!band) { this.p = null; return this.listen(pl); }
    this.p = pl.p;
    this.pl = pl;
    this.links = band.links;
    this.interplay = band.play;
    this.abs = pl.stepIndex;
    const bar = Math.floor(this.abs / 16), beat = Math.floor(this.abs / 4);
    // (a band put in while machines alone were playing, listen(), begins in the middle of the bar)
    if (beat !== this.beat || !this.here) {
      this.J = band.jam ? this.glide.next(levels(jamAt(band, this.place(pl).row)), beat, band.jam.glide) : STILL;
      const was = this.halt?.from;
      this.halting();
      if (bar !== this.bar || !this.here) this.newBar(pl, bar);
      else if (this.halt && was === null) this.cue = this.stopped(this.cue, this.abs & 12);
      this.beat = beat;
      this.plan(pl);
    }
    return true;
  }

  /**
   * Without a band nobody plays or decides anything, but what a machine with a rhythm of its own adds to the song is
   * still written down, for TAKE and for the PHRASE page.
   */
  listen(pl) {
    if (!Object.values(pl.p.machines ?? {}).some((m) => m.mode && m.src !== 'PHRASE')) return false;
    this.abs = pl.stepIndex;
    this.out.fill(null);
    this.bar = Math.floor(this.abs / 16);
    return true;
  }

  /** Where in the song the chords and the form are read: the lockstep, or the chosen part's own chain. */
  place(pl) {
    const p = pl.p, m = pl.mode, lead = p.band.part;
    const L = lead !== null && m.mode === 'song' ? pl.live[lead] : null;
    if (L && !L.stop) return { row: L.row ?? pl.pos.row, bar: L.crow, bars: Math.max(1, chainBars(p, p.chains[L.cid])), live: true };
    if (m.mode === 'song') return { row: pl.pos.row, bar: pl.pos.crow, bars: pl.rowLength(pl.pos.row) };
    if (m.mode === 'chain') return { row: m.row ?? 0, bar: pl.pos.crow, bars: Math.max(1, chainBars(p, p.chains[m.chainId])) };
    return { row: m.row ?? 0, bar: Math.floor(pl.stepIndex / 16), bars: 1, loop: true };
  }

  newBar(pl, bar) {
    const p = pl.p, band = p.band;
    this.bar = bar;
    this.beat = -1;
    const at = this.place(pl);
    // the block of rows the song loops over is the form
    let raw = at.bar, len = at.bars;
    if (pl.mode.mode === 'song' && !at.live) {
      const from = pl.blockStart(at.row);
      raw = at.bar; len = 0;
      for (let r = from; pl.rowHasChains(r); r++) { const n = pl.rowLength(r); if (r < at.row) raw += n; len += n; }
      len = Math.max(1, len);
    } else if (at.loop) { raw = 0; len = 1; }
    const form = this.form.next(raw, len);
    // REPEAT: every round begins like the first one
    if (band.mode === 'REPEAT' && form.pos === 0 && bar > 0) { this.states.clear(); this.calls.clear(); this.horizon = bar * 16; this.cue = null; this.unwind(); }
    if (bar === 0) this.horizon = 0;
    this.here = { ...at, form };
    this.playersNow = Object.entries(band.players).map(([id, x]) => ({ inst: Number(id), role: x.role, uid: x.uid })).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.uid - b.uid);
    const timer = this.playersNow.find((x) => x.role === 'DRUMS');
    // a measured swing was measured at one tempo; from there it changes with the tempo like everybody's
    const T = timer && profileOf(p, band.players[timer.inst]);
    this.ratio = T?.ratio ? Math.max(1, T.ratio + (T.ratioAt ? swingRatio(p.bpm) - swingRatio(T.ratioAt) : 0)) : swingRatio(p.bpm);
    const seed = band.seed, repeat = band.mode === 'REPEAT';
    const sects = Math.ceil(form.len / 4);
    const cond = conduct(band.cond, repeat ? form.sect : form.pass * sects + form.sect, this.playersNow, seed, band.mode === 'FREE JAM' ? this.salt : 0);
    const byHand = this.enter || !!this.cue?.hand, was = this.cue;
    this.deep = band.play > 1;
    this.cue = agree({
      form, cond, hand: band.form[at.row], rowLast: at.bar === at.bars - 1, before: this.cue, seed,
      drummer: this.playersNow.find((x) => x.role === 'DRUMS')?.inst ?? null, fillers: new Set(this.playersNow.map((x) => x.inst)), energy: .55 + this.J.e * .4,
    });
    if (this.deep) this.think(pl, band.form[at.row], cond, was); else { this.story = null; this.front = null; }
    const J = this.J, turn = J.any ? version(band.mode, form.pass, .25, seed, 'band', form.pos) + (band.mode === 'FREE JAM' ? this.salt * 97 : 0) : 0;
    this.barTurn = turn;
    const odd = turnOf(J, { seed, at: form.pos, last: form.last, turn, players: this.playersNow });
    if (odd?.fill != null && this.cue.fill && band.form[at.row]?.fill == null) this.cue.fill.by = odd.fill;
    if (odd?.hole && this.cue.brk === 16) { this.cue.brk = 16 - odd.hole; this.cue.stop = this.cue.hand = true; if (this.cue.fill) this.cue.fill.from = Math.max(this.cue.fill.from, this.cue.brk); }
    if (this.halt) this.cue = this.stopped(this.cue, 0);
    // back from a break that was not in the song's form: everybody on the one
    if (this.enter || (byHand && this.cue.entry)) { this.cue.entry = this.cue.all = true; this.enter = false; }
    this.chords(pl);
    if (this.deep) this.pushes(was);
    if (this.tape?.cur) Object.assign(this.tape.cur, { pass: form.pass, pos: form.pos, round: this.form.round });
  }

  /* ---------- LISTENING: DEEP ---------- */
  /** Can this instrument's musician play something of its own in this bar? */
  canPlay(inst) { return this.on.has(inst) && this.p.band.players[inst]?.auto > 33 && !this.p.band.players[inst].lock; }
  /**
   * Before a bar everybody thinks of the piece: which section this is, how tense it should be, who leads, who waits, how
   * the end is played and who breaks the repetition. hand: what the user agreed for this row (it comes first), cond: what
   * the conductor wants (it comes next), was: the bar before.
   */
  think(pl, hand, cond, was) {
    const { p, J, cue } = this, band = p.band, { form, row } = this.here, seed = band.seed;
    const salt = this.saltNow = band.mode === 'FREE JAM' ? this.salt : 0;
    if (form.inSect === 0 || !this.map) {
      const song = pl.mode.mode === 'song' && !this.here.live, from = song ? pl.blockStart(row) : 0;
      let to = from;
      if (song) while (pl.rowHasChains(to + 1)) to++;
      this.map = song ? readSong(p, from, to, (tr) => this.audible(p, tr)) : null; // (a chain or phrase alone has no parts of its own)
    }
    this.now = this.bar * 16;
    const st = this.story = storyAt({ form, mode: band.mode, map: this.map, J, hand });
    const { list, on } = chart(this, pl);
    this.on = on;
    this.chart = list;
    // what is over: the fill of the bar before, and the ideas in it
    this.filled = !!was && ((was.fill && was.fill.from <= 12 && !this.noFill) || (this.written && this.written.from <= 12));
    this.noFill = false;
    this.learn();
    const able = this.able = this.playersNow.filter((x) => this.canPlay(x.inst)), of = (...r) => able.find((x) => r.includes(x.role))?.inst ?? null;
    this.led = hand?.lead ?? cond?.lead ?? null;
    this.front = this.led ?? this.guest() ?? frontOf(st, able, seed);
    cue.lead = this.front;
    if (this.front !== this.stood?.who) this.stood = { who: this.front, since: this.bar };
    if (!hand?.out && !cond) cue.out = restsOf(st.n, st.ctx, able, seed, J).filter((i) => i !== this.front);
    // the end of a section: the fill that is written there, or as the user or the conductor have said, or as it comes
    const drummer = of('DRUMS', 'PERC');
    this.written = null;
    for (const [inst, hits] of list) if (this.isKit(inst)) { const from = this.reader.read(inst, hits); if (from !== null) this.written ??= { by: inst, from }; }
    if (hand?.fill === undefined && !cond && !hand?.brk) {
      const over = leadOver(st, { seed, salt, energy: .55 + J.e * .4, J });
      let by = drummer;
      if (over && st.close === 2 && over.from >= 12 && roll(seed, 'whofills', st.n, salt) < .2) by = [of('BASS'), this.front, of('KEYS')].filter((i) => i !== null && this.canPlay(i))[Math.floor(roll(seed, 'whofills2', st.n, salt) * 2)] ?? by;
      cue.fill = over && by !== null && !this.written ? { by, from: over.from } : null;
      if (over?.stop && hand?.brk === undefined) { cue.brk = 16 - over.stop; cue.stop = true; }
    }
    cue.turns = breaksOf(st, able.map((x) => ({ ...x, P: profileOf(p, band.players[x.inst]), vary: clamp01(band.players[x.inst].vari / 100 + J.x * .12 + J.u * .3) })),
      { seed, salt, J, busy: [this.front, cue.fill?.by, ...cue.out], idea: !!this.idea });
  }
  /** The next chord played early by several together; who did so in the bar before does not play its one again. */
  pushes(was) {
    const { cue, p } = this, seed = p.band.seed;
    this.pushed = new Set(was?.push?.by ?? []);
    cue.push = null;
    if (cue.fill || cue.stop || this.halt || this.written) return;
    const swing = this.playersNow.some((x) => profileOf(p, p.band.players[x.inst]).sw8);
    const at = pushOf(this.story, { seed, salt: this.saltNow, swing, moves: this.harm[15].id !== this.harm[16]?.id, J: this.J });
    if (at === null) return;
    const by = this.playersNow.filter((x) => this.canPlay(x.inst) && !cue.out.includes(x.inst) && !cue.turns.has(x.inst)).filter((x) => {
      const P = profileOf(p, p.band.players[x.inst]);
      return ['KEYS', 'GUITAR'].includes(x.role) ? P.voice !== 'octave' : x.role === 'DRUMS' ? P.id !== 'four' : x.role === 'BASS' && !(P.line > .8) && P.id !== 'offbeat';
    }).map((x) => x.inst);
    if (by.length > 1) cue.push = { at, by: new Set(by) };
  }
  /** Phrases that are over go into the book: written and played ones, and those of the soloists. */
  learn() {
    const now = this.bar * 16, who = new Map();
    for (const x of this.mem.between(now - 48, now, (y) => !y.part && (y.src === 'L' || y.at >= this.horizon))) { if (!who.has(x.inst)) who.set(x.inst, []); who.get(x.inst).push(x); }
    for (const inst of [...who.keys()].sort((a, b) => a - b)) {
      const list = who.get(inst), role = this.p.band.players[inst]?.role, made = list.filter((x) => x.src === 'G').length > list.length / 2;
      if (made && !['LEAD', 'WINDS'].includes(role) && inst !== this.front) continue;
      if (list.length > 1.7 * line(list).length) continue; // chords
      for (const m of this.book.phrases(inst, list, now)) {
        const { gone } = this.book.hear(m, { inst, src: m.src, bar: this.bar, letter: this.story.letter });
        if (gone >= 4 && m.src !== 'G') this.tell(inst, 'THE BAND KNOWS IT', null, 'YOU');
      }
    }
    this.idea = this.book.best(this.bar);
  }
  /** Who plays live just now and so stands in front: an instrument that is no kit, or null. */
  guest() {
    const now = this.abs & ~3;
    if (now - this.lastLive > 32) return null;
    const count = new Map();
    for (const x of this.mem.between(now - 32, now + 4, (y) => y.src === 'L' && !y.part)) count.set(x.inst, (count.get(x.inst) ?? 0) + 1);
    return [...count].filter((x) => x[1] >= 3).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  /** Once per beat: what can only be heard while it happens. */
  attend() {
    const { now, cue } = this, live = now - this.lastLive <= 32;
    if (live) {
      const g = this.led === null ? this.guest() : null;
      if (g !== null && g !== this.front) { this.front = cue.lead = g; this.stood = { who: g, since: this.bar - 1 }; cue.out = cue.out.filter((i) => i !== g); }
      if (new Set(this.mem.between(now - 4, now, (x) => x.src === 'L' && x.part && 'stg'.includes(x.part)).map((x) => x.at)).size >= 3) this.handFill = now;
    }
    this.over = crowd(this);
    const plays = (...roles) => this.playersNow.some((x) => roles.includes(x.role) && this.plays.has(x.inst) && !cue.out.includes(x.inst));
    this.timed = plays('DRUMS', 'PERC') || this.mem.between(now - 16, now, (x) => !!x.part && 'kshr'.includes(x.part)).length > 3;
    this.sole = this.playersNow.filter((x) => ['KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP'].includes(x.role) && this.plays.has(x.inst) && !cue.out.includes(x.inst)).length < 2;
    this.chordal = plays('KEYS', 'GUITAR', 'PAD', 'STRINGS', 'ARP') || [...this.chart.values()].some((l) => l.some((x) => x.part === null && l.some((y) => y.s === x.s && y.n !== x.n)));
  }
  /** What somebody just did for a reason, for the page STORY (and the log). */
  tell(inst, text, by = null, role = this.p.band.players[inst]?.role ?? 'YOU') {
    if (this.said.some((x) => x.inst === inst && x.text === text && this.bar - x.bar < 2)) return;
    this.said.push({ bar: this.bar, beat: (this.now & 15) >> 2, role, inst, text });
    if (this.said.length > SAID) this.said.shift();
    if (this.debug) this.note({ role }, inst, this.now & 15, text, by);
  }

  /** The chord of every 16th for the next bars: this.harm[i] = { chord, id }. */
  chords(pl) {
    const p = pl.p, at = this.here;
    const rest = restingChord(p.key, ...this.material(pl));
    const place = { row: at.row, bar: at.bar, bars: at.bars };
    const list = [];
    for (let b = 0; b * 16 < AHEAD + 16; b++) {
      for (let s = 0; s < 16; s++) {
        const c = chordsAt(p, place.row, place.bar, s);
        list.push(c ? c.now : null);
      }
      if (b === 1) this.after = { row: pl.mode.mode === 'song' && !at.live ? place.row : pl.pos.row, bar: pl.mode.mode === 'song' && !at.live ? place.bar : pl.pos.crow + 1 };
      place.bar++;
      if (!at.loop && place.bar >= place.bars) {
        place.bar = 0;
        if (pl.mode.mode === 'song' && !at.live) {
          const cue = pl.cue;
          place.row = cue !== null && pl.rowHasChains(cue) ? cue : pl.rowHasChains(place.row + 1) ? place.row + 1 : pl.blockStart(place.row);
          place.bars = pl.rowLength(place.row);
        }
      }
    }
    const made = new Map();
    const sub = this.cue?.sub;
    const t = this.J.t;
    if (t) {
      const home = { r: rest.root, n: rest.name }, any = list.some(Boolean);
      const f = this.here.form, way = pull(list, t, { seed: p.band.seed, barOf: (i) => (f.pos + (i >> 4)) % f.len, home, turn: this.barTurn });
      way.forEach((x, i) => { list[i] = x ?? (any ? x : colour(home.r, home.n, t)); });
    }
    this.harm = list.map((x, i) => {
      if (!x) return { chord: rest, id: -1 };
      let r = x.r, n = x.n;
      // the conductor may colour a chord: a dominant from the other side, a major seventh from its third
      if (sub && i < 16 && this.here.form.last) { if (n === 'DOM7') r = mod12(r + 6); else if (n === 'MAJ7') { r = mod12(r + 4); n = 'MIN7'; } }
      const id = r * 32 + chordCode(n);
      if (!made.has(id)) made.set(id, chordOn(r, n, p.key));
      return { chord: made.get(id), id };
    });
    this.rest = rest;
  }
  /** The user's own notes in this bar, as weights per pitch class, and the lowest one's. */
  material(pl) {
    const p = pl.p;
    if (p.key?.scale) return [null, null];
    const pcs = Array(12).fill(0);
    let low = null, from = 200;
    for (let tr = 0; tr < p.tracks.length; tr++) {
      const at = pl.phraseAt(tr);
      if (!at) continue;
      const ph = p.phrases[at.p];
      ph?.forEach((st, i) => {
        if (!isNote(st) || this.isKit(instOn(ph, i, pl.lastInst[tr]))) return;
        for (const x of [st, ...(st.notes ?? [])]) { const n = x.n + at.t; pcs[mod12(n)] += 1 + (i === 0 ? 1 : 0); if (n < from) { from = n; low = mod12(n); } }
      });
    }
    return [pcs, low];
  }

  /** The written rows of the next steps of a track, HOP followed: [{ row, ps, inst, at, pass }] for this beat. */
  ahead(pl, tr, from, count) {
    const at = pl.phraseAt(tr);
    if (!at) return null;
    const ph = pl.p.phrases[at.p];
    const out = Array(4).fill(null);
    let x = pl.placeIn(tr, at), pass = pl.passes[tr].get(at.p) ?? 0;
    for (let k = from; k < from + count; k++) {
      const row = ph?.[x.ps];
      if (x.starts) pass++;
      out[k] = { row, ps: x.ps, inst: instOn(ph, x.ps, null) ?? this.p.band.home[tr], at, pass };
      x = pl.placeAfter(x, row);
    }
    return { at, ph, steps: out };
  }

  plan(pl) {
    const p = pl.p, band = p.band, step = pl.pos.step, k0 = step & 3, now = this.abs - k0, step0 = step & ~3;
    this.now = now;
    this.known = new Map();
    this.done = new Set();
    this.out = Array(16).fill(null);
    const tracks = [], jobs = [];
    for (let tr = 0; tr < p.tracks.length; tr++) {
      const a = this.ahead(pl, tr, k0, 4 - k0);
      tracks.push(a);
      if (!a) continue;
      const heard = this.audible(p, tr), tm = p.turing?.[tr], free = tm?.mode === 2, fixed = band.fixed[a.at.p];
      const seen = new Map();
      for (let k = k0; k < 4; k++) {
        const x = a.steps[k];
        if (x.inst === null || x.inst === undefined) continue;
        const m = fixed ? null : p.machines?.[x.inst];
        x.cell = m?.mode && m.src !== 'PHRASE' ? maskAt(m, now + k) : null;
        if (heard && !free) this.expect(tr, k, x, m, pl);
        const player = band.players[x.inst];
        // (LANES play the whole instrument: its musician rests)
        if (!player || fixed || free || m?.mode && (m.src === 'LANES' || m.mode === 2 && m.src === 'PHRASE')) continue;
        if (!seen.has(x.inst)) { seen.set(x.inst, { tr, inst: x.inst, player, ks: [] }); jobs.push(seen.get(x.inst)); }
        seen.get(x.inst).ks.push(k);
      }
    }
    // parts nobody interprets are known for this beat from the start
    const plays = new Set(jobs.filter((j) => j.player.auto > 0).map((j) => j.inst));
    this.plays = plays;
    if (this.deep) this.attend();
    jobs.sort((a, b) => ORDER.indexOf(a.player.role) - ORDER.indexOf(b.player.role) || a.player.uid - b.player.uid || a.tr - b.tr);
    let last = null;
    for (const j of jobs) {
      if (last !== null && last !== j.inst) this.done.add(last);
      last = j.inst;
      this.decide(pl, j, tracks[j.tr], now, step0, k0);
    }
    if (last !== null) this.done.add(last);
    this.chordBefore = this.harm[step0 + 3].id;
  }

  /** What is written (or fixed by a mask) for a coming step counts as known. */
  expect(tr, k, x, m, pl) {
    const row = x.row;
    const list = [];
    if (isNote(row)) {
      let sure = 1;
      for (const f of row.fx) {
        if (f?.c === 'CHA') sure *= f.a / 255;
        if (f?.c === 'NTH' && f.a >> 4 && f.a & 15 && ((x.pass - 1) % (f.a >> 4)) + 1 !== (f.a & 15)) sure = 0;
      }
      if (sure >= .5) for (const y of [row, ...(row.notes ?? [])]) list.push({ k, n: y.n + x.at.t, v: (y.v ?? 127) / 127, sure, len: (y.len ?? row.len ?? 32) / 16 });
    } else if (x.cell?.on && !(row && row.n === NOTE_OFF)) list.push({ k, n: 60, v: x.cell.acc ? .9 : .7, sure: x.cell.cha / 100, len: x.cell.len });
    // what the lanes of a patch play in this bar stands from its beginning
    if (m?.mode && m.src === 'LANES' && !(row && row.n === NOTE_OFF)) { const kit = this.isKit(x.inst); for (const h of pl.lanes(x.inst).hits(m, this.now + k)) list.push({ k, n: kit ? 60 + h.pad : 60, v: h.v / 127, sure: 1, len: 1 }); }
    for (const e of list) this.know(x.inst, { ...e, off: row?.micro ?? 0, src: 'W' });
  }
  know(inst, e) {
    if (this.isKit(inst)) e.part = partOfPad(this.parts(inst), e.n - 60);
    let l = this.known.get(inst);
    if (!l) this.known.set(inst, l = []);
    l.push(e);
  }

  /* ---------- what a listener asks ---------- */
  /** Is everything of this instrument for this beat known already? */
  sure(inst) { return this.done.has(inst) || !this.plays.has(inst); }
  /** Its onsets in this beat, 0..1 per 16th: known ones, or those of the same beat a bar ago. */
  onsets(inst, parts = null) {
    const out = [0, 0, 0, 0];
    const ok = (x) => !parts || !x.part || parts.includes(x.part);
    for (const x of this.known.get(inst) ?? []) if (ok(x)) out[x.k] = Math.max(out[x.k], x.sure * (.6 + .4 * Math.min(1, x.v / .7)));
    if (this.sure(inst)) return out;
    for (const x of this.heardOf(inst, this.now - 16, this.now - 12)) if (ok(x)) out[x.at - this.now + 16] = Math.max(out[x.at - this.now + 16], .8);
    return out;
  }
  heardOf(inst, from, to) { return this.mem.between(from, to, (x) => x.inst === inst && (x.src === 'L' || x.at >= this.horizon)); }
  /** How much it plays (0..1), where it is busy in this beat, whether it just left a gap, and how high it is. */
  activity(inst, span, parts = null) {
    const ok = (x) => !parts || !x.part || parts.includes(x.part);
    const past = line(this.heardOf(inst, this.now - span, this.now).filter(ok));
    const known = line((this.known.get(inst) ?? []).filter(ok).map((x) => ({ ...x, at: x.k })));
    const sure = this.sure(inst);
    const rate = (past.length / span) * 4;
    const near = past.filter((x) => x.at >= this.now - 4).length;
    // held notes count a little: somebody is singing
    const holds = past.some((x) => x.at + (x.len ?? 1) > this.now + .5);
    const per = sure ? known.length * .6 + rate * .3 + (holds ? .4 : 0) : near * .55 + rate * .35 + (holds ? .3 : 0);
    const busy = [0, 0, 0, 0];
    if (sure) for (const x of known) busy[x.at] = 1; else for (const x of past) if (x.at >= this.now - 4) busy[x.at - this.now + 4] = .4;
    const quiet = sure ? !known.length && !holds : !near && !holds;
    const notes = [...past, ...known].filter((x) => x.part === undefined || x.part === null);
    return { act: Math.min(1, per / 2.1), busy, gap: quiet && past.length ? 1 : 0, mean: notes.length ? notes.reduce((a, x) => a + x.n, 0) / notes.length : null };
  }
  loudness(inst, span) {
    const l = [...this.heardOf(inst, this.now - span, this.now), ...(this.sure(inst) ? this.known.get(inst) ?? [] : [])];
    return l.length ? l.reduce((a, x) => a + x.v, 0) / l.length : null;
  }
  /**
   * A call that waits for an answer: a phrase that is over (a gap follows), or, from a player who never
   * stops, the end of every second bar. The answer has the call's place in the beat; it ends before the
   * caller is known to come back. Every call is answered once by each listener.
   */
  callOf(link, c) {
    const key = link.a + '>' + link.b, now = this.now;
    const held = this.calls.get(key);
    if (held && held.start + held.on.at(-1) >= now) return held.used ? held : null;
    const kit = this.isKit(link.a), span = [12, 16, 32][link.win] ?? 16;
    const past = this.heardOf(link.a, now - span, now).filter((x) => !kit || 'kspct'.includes(x.part));
    if (past.length < 2) return null;
    const end = past.at(-1).at, soon = (this.known.get(link.a) ?? []).length > 0 && this.sure(link.a);
    let motif = null, start = null, until = now + 12;
    // someone who plays all the time makes no calls by pausing for a moment
    const steady = ['drums', 'bass', 'arp', 'pad'].includes(ENGINE[this.p.band.players[link.a]?.role]) && this.p.band.players[link.a].auto > 0;
    // where the next notes are written we know that there is room; else three 16ths of silence say so
    const room = this.sure(link.a) && this.returns(link.a, now) - now >= 4;
    if (now - end >= (room && past.at(-1).src !== 'L' ? 1 : 3) && !soon && !steady) {
      motif = motifOf(past, { min: 2, max: 8, gap: 4 });
      if (!motif || (held && motif.at <= held.end)) return null;
      const phase = motif.at & 3;
      start = now + phase;
    } else if (steady && c.step0 === 0 && c.inSect % 2 === 1) {
      // no gap to wait for: the last beat and a half of the bar before comes back at the same place
      const tail = past.filter((x) => x.at >= now - 6);
      motif = motifOf(tail, { min: 2, max: 6, gap: 6 });
      if (!motif || (held && motif.at <= held.end)) return null;
      start = motif.at + 16; until = now + 16;
    }
    if (!motif) return null;
    let back = this.returns(link.a, start);
    // (DEEP: a soloist's next phrase is in the air before it begins)
    if (this.deep) for (const [k, S] of this.states) if (k.endsWith(':' + link.a)) for (const x of [...(S.queue ?? []), ...(S.solo?.queue ?? [])]) if (x.at >= start && x.at < back) back = x.at;
    // the one in front plays again in the next bar: the answer is over by then
    if (this.deep && link.a === this.front) { const S = [...this.states].find(([k]) => k.endsWith(':' + link.a))?.[1], plan = (S?.solo ?? S)?.plan?.plan, i = this.story.inSect + 1; if (plan && (i > 3 || plan[i] !== '-')) back = Math.min(back, this.bar * 16 + 18); }
    const call = { ...motif, start, from: steady ? null : now, until: Math.min(until, back), used: true };
    if (call.until - start < 2) return null;
    this.calls.set(key, call);
    return call;
  }
  /** The next 16th, from `from` on, for which the caller has something written in this bar or the next. */
  returns(inst, from) {
    const { pl, p } = this, start = this.bar * 16;
    for (let b = 0; b < 2; b++) {
      const lines = p.tracks.map((_, tr) => this.phraseIn(tr, b));
      for (let a = Math.max(from, start + b * 16); a < start + b * 16 + 16; a++) for (let tr = 0; tr < lines.length; tr++) {
        const x = lines[tr], ph = x && p.phrases[x.p];
        if (!ph) continue;
        const len = stepsOf(ph), c = len % PAGE ? pl.cur[tr] : null; // (one that runs on against the bars: counted from where it is)
        const s = c?.p === x.p ? (((c.ps + a - this.abs) % len) + len) % len : (x.page * PAGE + (a & 15)) % len;
        if (isNote(ph[s]) && instOn(ph, s, null) === inst) return a;
      }
    }
    return Infinity;
  }
  /** The phrase track tr plays now (b = 0) or in the next bar, as far as the song says, and which of its pages: { p, page }. */
  phraseIn(tr, b) {
    const { pl, p } = this;
    if (!b) return pl.phraseAt(tr);
    const m = pl.mode, L = m.mode === 'song' ? pl.live[tr] : null;
    if (m.mode === 'phrase') return tr === m.track ? { p: m.phraseId, page: (pl.pos.crow + 1) % pagesOf(p.phrases[m.phraseId]) } : null;
    if (L?.stop) return null;
    const cid = L ? L.cid : m.mode === 'chain' ? (tr === m.track ? m.chainId : null) : p.song[this.after.row]?.[tr];
    const chain = cid === null || cid === undefined ? null : p.chains[cid];
    const x = chain && chainAt(p, chain, L ? L.crow + 1 : m.mode === 'chain' ? pl.pos.crow + 1 : this.after.bar), row = x && chain[x.row];
    return row && row.p !== null ? { p: row.p, page: x.page } : null;
  }

  /* ---------- one musician, one beat ---------- */
  decide(pl, j, a, now, step0, k0) {
    const p = this.p, band = p.band, { inst, tr, player } = j, form = this.here.form, obj = p.instruments[inst];
    if (!obj) return;
    const key = tr + ':' + inst;
    let S = this.states.get(key);
    if (!S) this.states.set(key, S = {});
    const auto = player.auto / 100;
    const kit = obj.type === 'kit';
    const ph = a.ph, mine = (i) => (instOn(ph, i, null) ?? band.home[tr]) === inst;
    const written = ph ? ph.some((st, i) => isNote(st) && mine(i)) : false;
    const slots = this.out[tr] ??= Array(4).fill(null);
    const touch = clamp01(auto / .33), orn = clamp01((auto - .33) / .34), free = clamp01((auto - .67) / .33);
    const uid = player.uid, seed = band.seed, mode = band.mode, salt = mode === 'FREE JAM' ? this.salt : 0;
    const J = this.J;
    const P = bent(profileOf(p, player), J, player.role);
    const K = { skill: clamp01(player.skill / 100 + J.x * .35), expr: player.expr / 100, human: player.human / 40 };
    const vary = clamp01(player.vari / 100 * (.7 + .6 * free) + (mode === 'EVOLVE' ? .1 : 0) + J.x * .12 + J.u * .3);
    const rate = mode === 'EVOLVE' ? .03 + .25 * vary : 0; // how much of what it plays a pass may change
    // (DEEP: a figure changes where it ends rather than where it is stated, and a jam keeps its ideas for a round)
    const st = this.deep ? this.story : null, pass = st && mode === 'FREE JAM' ? st.round : form.pass;
    const turns = new Map();
    const turn = (name) => {
      let v = turns.get(name);
      if (v === undefined) turns.set(name, v = version(mode, pass, st && name.startsWith('beat') ? rate * LOOSE[form.inSect] : rate, seed, uid, name) + salt * 97);
      return v;
    };
    const loop = P.loop ?? 2, base = form.pos % loop;
    // a groove repeats; now and then a beat goes its own way
    const ownBeat = !st && roll(seed, uid, 'own', form.pos, step0, turn('own' + form.pos + '.' + step0)) < vary * (kit ? .3 : .42) * (J.u < 0 ? 1 + J.u : 1 + .6 * J.u);
    const place = st ? (st.letter.charCodeAt(0) - 65) * 64 + base : ownBeat ? 100 + form.pos : base; // (DEEP: every kind of section has figures of its own)
    const shifts = this.shifts(pl, tr);
    const c = {
      m: { inst, tr, role: player.role, uid }, P, K, S, now, step0, pos: form.pos, sect: form.sect, inSect: form.inSect, pass: mode === 'REPEAT' ? 0 : form.pass,
      cue: this.cue, J, push: push(J), orn, free, touch, vary, T: (.35 + .75 * vary) * (1 + .35 * J.u), kit: kit ? this.parts(inst) : null, ownParts: new Set(), open: [false, false, false, false], L: null, E: .55,
      plucked: obj.type === 'acoustic' && pluckedStrings(obj.p.model), reed: obj.type === 'acoustic' && expressiveReed(obj.p.model), answers: false,
      // a pass that changes something changes a whole beat, not single notes of it
      noise: (name, cand) => roll(seed, uid, name, place, step0, turn('beat' + place + '.' + step0), cand),
      once: (name, i) => roll(seed, uid, 'once', name, i, turn('once' + name + i)),
      wobble: (name, k) => bell(seed, uid, 'w', name, form.pos, step0 + k, mode === 'REPEAT' ? 0 : form.pass + salt),
      B: null, fig: `${place}.${step0}`, ver: st ? turn('beat' + place + '.' + step0) : 0,
      ever: (name, i = 0) => roll(seed, uid, 'ever', name, i, st?.n ?? 0, salt), // (never the same question twice in the long run)
      noFill: () => { this.noFill = true; }, tell: st ? (text, by) => this.tell(inst, text, by) : () => {}, pass0: pass,
      turn, rel: (at) => form.pos * 16 + (at - this.bar * 16), place: (k) => `${(step0 >> 2) + 1}.${k + 1}`,
      say: this.debug ? (text, by) => this.note(player, inst, step0, text, by) : () => {},
    };
    c.range = (lo, hi) => {
      const natural = keyRange(obj);
      if (!natural) return { lo, hi };
      const l = Math.max(lo, natural[0]), h = Math.min(hi, natural[1]);
      return h - l >= 11 ? { lo: l, hi: h } : hi <= natural[1] ? { lo: natural[0], hi: Math.min(natural[1], natural[0] + Math.max(17, hi - lo)) } : { lo: Math.max(natural[0], natural[1] - Math.max(17, hi - lo)), hi: natural[1] };
    };
    this.harmony(c, player, inst);
    c.time = (k, late = 0) => this.time(c, player, shifts, k, late);
    c.bassOn = this.playersNow.some((x) => x.role === 'BASS' && x.inst !== inst && this.plays.has(x.inst)) || this.heardOf2(inst);
    if (st) c.B = sense(this, c);
    c.L = listen(this, c);
    if (player.role === 'TEXTURE') this.overhear(c, obj);
    c.answers = this.interplay && band.links.some((l) => l.b === inst && l.how === 2 && l.on && l.amt);
    c.E = clamp01(player.energy / 100 + (this.cue.int - .6) * .9 + (c.L.loud !== null ? (c.L.loud - .6) * c.L.loudAmt * .9 : 0) + lift(player.role, J)
      + (st ? st.level * ((st.level < 0 ? CALM[player.role] : null) ?? ARC[player.role] ?? 1) + (c.B.mine ? .08 : this.front !== null ? -.04 : 0) : 0));
    if ((this.cue.all || (c.B?.land && c.B.w > .3)) && step0 === 0) c.push = [(c.push?.[0] ?? 0) + 9, ...(c.push?.slice(1) ?? [0, 0, 0])];
    const air = !kit && this.cue.lead !== inst && !this.cue.entry && hole(J, { seed, at: form.pos, step0, turn: this.barTurn ?? 0 });

    /* which of the four 16ths are the musician's: not a written note, not a rest somebody asked for */
    const keep = [];
    let rests = false;
    if (ph) for (let i = 0; i < a.steps[Math.max(k0, 0)].ps; i++) if (ph[i].n !== null) rests = ph[i].n === NOTE_OFF && mine(i);
    if (kit && written) ph.forEach((st, i) => { if (isNote(st) && mine(i)) for (const y of [st, ...(st.notes ?? [])]) c.ownParts.add(partOfPad(c.kit, y.n + a.at.t - 60)); });
    if (kit && player.open && free > 0) c.ownParts.clear();
    if (this.cue.out.includes(inst) || player.auto <= 0) { /* sits out */ }
    for (let k = k0; k < 4; k++) {
      const x = a.steps[k], row = x.row;
      if (x.inst !== inst) { if (isNote(row)) rests = false; continue; }
      if (row && row.n === NOTE_OFF) { rests = true; continue; }
      if (isNote(row)) {
        rests = false;
        const mayLeave = player.open && free > 0 && !row.locks && roll(seed, uid, 'open', a.at.p, x.ps, turn('open' + x.ps)) < free * .75;
        if (!mayLeave) { keep[k] = row; if (kit && orn > 0) c.open[k] = !row.fx.some((f) => f && ['CHA', 'NTH', 'RET'].includes(f.c)); continue; }
      }
      if (rests || x.cell || player.auto <= 0) continue;
      if (row?.fx.some((f) => f && ['CHA', 'NTH'].includes(f.c))) continue;
      if (orn <= 0) continue; // up to 33 a player only touches what is written
      if (!kit && this.held(ph, x.ps, inst, player, free)) continue;
      if (this.quiet(step0 + k, inst)) continue;
      if (this.cue.out.includes(inst) || air) continue;
      c.open[k] = true;
    }
    if (kit) for (let k = k0; k < 4; k++) if (this.quiet(step0 + k, inst)) c.open[k] = false;
    c.sparse = (written && !kit ? (1 - orn) * 3 + .8 : (1 - orn) * 1.2) - J.d * 1.5;

    let events = [];
    if (player.lock) events = this.locked(c, player.lock, inst);
    else if (c.open.some(Boolean)) events = PLAY[ENGINE[player.role]](c);
    for (const e of events) {
      const k = e.k;
      if (k < k0 || k > 3) continue;
      if (e.stop) { slots[k] ??= S.off != null ? OFF() : { stop: true }; continue; }
      if (!c.open[k]) continue;
      // ENERGY opens the sound: on every note, also the first one after the slider is back in the middle
      if (!kit && (J.e || this.cuts.has(inst))) {
        const cut = filterOf(obj);
        if (cut !== null) { (e.fx ??= []).push({ c: 'CUT', a: opened(cut, J) }); this.cuts.add(inst); }
      }
      slots[k] = this.step(e, c, a.steps[k], keep[k], inst);
      if (e.auto) S.off = now + k + e.off; else if (!kit) S.off = null;
      for (const y of slots[k].adds) this.know(inst, { ...y, k, off: slots[k].st.micro ?? 0, sure: 1, src: 'G' });
    }
    // a chord that rings until somebody stops it is stopped with an OFF
    if (S.off != null && S.off < now + 4) {
      const k = S.off - now;
      if (k >= k0 && !slots[k] && !isNote(a.steps[k].row)) slots[k] = OFF();
      if (k >= k0) S.off = null;
    }
    // a break: what still rings ends there
    if (this.cue.brk < 16 && this.cue.brk >= step0 + k0 && this.cue.brk < step0 + 4 && this.cue.fill?.by !== inst && !kit) { slots[this.cue.brk - step0] ??= S.off != null ? OFF() : { stop: true }; S.off = null; }
    // written notes stay as they are; with some AUTONOMY their loudness and timing are the player's
    if (touch > 0) for (let k = k0; k < 4; k++) {
      const row = keep[k];
      if (!row || slots[k]) continue;
      const t = c.time(k), st = { ...row };
      if (!row.micro) st.micro = Math.round((k === t.k ? t.m : t.m + (t.k - k) * 96) * touch) || 0;
      st.micro = Math.max(-46, Math.min(46, st.micro));
      if (!st.micro) delete st.micro;
      const loud = 1 + touch * .2 * K.expr * c.wobble('touch', k) + (c.L.loud !== null ? (c.L.loud - .65) * .5 * c.L.loudAmt * touch : 0);
      st.v = Math.max(1, Math.min(127, Math.round((row.v ?? 100) * loud)));
      slots[k] = { st, transpose: a.at.t, gen: 0, adds: [], row };
    }
  }
  /** Is a break on at this step for this player? The one who fills plays; in a BREAK by hand only the fill itself. */
  quiet(step, inst) { const { brk, fill, hand } = this.cue; return step >= brk && (fill?.by !== inst || (!!hand && step < fill.from)); }
  /**
   * Whom a TEXTURE goes by: the instrument on the track its GRAIN sound hears; another sound without an ANSWER
   * connection the lead. c.over: a phrase of theirs that is over; c.sings: they play right now.
   */
  overhear(c, obj) {
    c.over = null; c.sings = false;
    if (!this.interplay) return;
    const tr = obj.type === 'grain' ? obj.p.src - 1 : -1;
    const last = tr >= 0 ? this.mem.between(this.now - 48, this.now, (x) => x.tr === tr || (x.src === 'L' && x.inst === this.p.band.home[tr])).at(-1)?.inst : undefined;
    const a = tr >= 0 ? last : this.playersNow.find((x) => x.role === 'LEAD' || x.role === 'WINDS')?.inst;
    if (a === undefined || a === c.m.inst) return;
    c.over = this.callOf({ a, b: c.m.inst, win: 2 }, c);
    c.sings = this.onsets(a).some(Boolean) || (!this.sure(a) && this.heardOf(a, this.now - 4, this.now).length > 0);
  }
  heardOf2(inst) { return this.mem.between(this.now - 16, this.now, (x) => x.inst !== inst && !x.part && x.n < 48).length > 0; }

  /** Is a written note of this instrument still to be left alone at step ps? */
  held(ph, ps, inst) {
    for (let d = 1; d <= ps; d++) {
      const st = ph[ps - d];
      if (st.n === null) continue;
      if (!isNote(st)) return false;
      const len = Math.max(...[st, ...(st.notes ?? [])].map((x) => x.len ?? st.len ?? 32)) / 16;
      return d < len; // an AUTO note belongs to the user for two steps, one with a gate to its end
    }
    return false;
  }

  /** The chord for a player: the song's, its own key, or no harmony at all. */
  harmony(c, player, inst) {
    const own = player.harm === 'OWN KEY' ? restingChord(this.p.machines?.[inst]?.key ?? this.p.key) : player.harm === 'IGNORE' ? this.rest : null;
    const at = (i) => (own ? { chord: own, id: -2 } : this.harm[Math.min(this.harm.length - 1, Math.max(0, i))]);
    c.chordAt = (k, early = 0) => {
      const i = c.step0 + k;
      let x = at(i);
      // the last 16ths of a chord may already belong to the next one
      if (early && at(i + early).id !== x.id && i % 4 !== 0) x = at(i + early);
      let left = 1;
      while (left < AHEAD && at(i + left).id === x.id) left++;
      const next = left < AHEAD ? at(i + left).chord : null;
      const before = i === 0 ? this.chordBefore : at(i - 1).id;
      return { chord: x.chord, id: x.id, fresh: x.id !== before, next, left: next ? left : Infinity };
    };
    c.chordFar = (abs) => at(abs - this.bar * 16).chord;
  }

  /** How far each step of the track already is from the straight grid (GROOVE, SWING), in 1/96 step. */
  shifts(pl, tr) {
    const p = pl.p, g = trackGroove(p, tr);
    if (g) { const gp = groovePos(p.grooves[g].t); return { own: true, at: (s) => (gp[s] - s) * 96 }; }
    const sw = 2 * (p.tracks[tr]?.swing ?? p.swing) / 100 - 1;
    return { own: Math.abs(sw) > 1e-6, at: (s) => (s & 1 ? sw * 96 : 0) };
  }
  /** Where a note of step k really stands: { k, m }. One of the song's grooves or swings always wins over the profile's. */
  time(c, player, shifts, k, late) {
    const { P, step0 } = c, p = this.p;
    let col = k, m = 0;
    if (P.sw8) {
      // the long eighth to the short one, less uneven the faster the song (SWING in the source register);
      // the whole band takes the drummer's
      const ratio = 1 + (this.ratio - 1) * P.sw8, at = 4 * ratio / (1 + ratio);
      if (k === 3) { col = at >= 2.5 ? 3 : 2; m = (at - col) * 96; }
      if (k === 1) m = 32;
      m -= shifts.at(step0 + col);
    } else if (P.sw16 && k & 1 && !shifts.own) m = P.sw16 * 32;
    // a soloist lays the beat itself a little late and meets the drummer on the offbeats
    if (P.down && k === 0) m += P.down;
    if (P.mic) m += (P.mic[(c.pos * 16 + step0 + k) % P.mic.length] ?? 0) * (c.J.h < 0 ? 1 + c.J.h : 1); // measured per step
    const loose = (P.human ?? 3) * c.K.human * (1.35 - .7 * c.K.skill), J = c.J;
    if (J.h || J.o) { const w = timing(J); m += ((P.lag ?? 0) + late - player.feel * .5) * w.lag + loose * w.loose * c.wobble('time', k) + drift(J, p.band.seed, this.now, k); }
    else m += ((P.lag ?? 0) + late - player.feel * .5) + loose * c.wobble('time', k);
    return { k: col, m: Math.max(-46, Math.min(46, Math.round(m))) || 0 };
  }

  /** An event as a step of a phrase, over what is written there. */
  step(e, c, x, kept, inst) {
    const loud = c.P.acc?.[(c.pos * 16 + c.step0 + e.k) % c.P.acc.length] ?? 1; // measured accents
    const vel = (v) => Math.max(1, Math.min(127, Math.round(v * loud * 127)));
    const free = (x.row?.fx ?? [null, null, null]).map((f) => (f && !['HOP', 'CHA', 'NTH', 'RND'].includes(f.c) ? { ...f } : null));
    const put = (f) => { const i = free.indexOf(null); if (i >= 0) free[i] = { ...f }; };
    if (e.pads) {
      const pads = [...e.pads].sort((a, b) => b.v - a.v);
      const adds = pads.map((h) => ({ n: 60 + h.pad, v: h.v, len: 1 }));
      if (kept) {
        // the written hit stays, with its own time; other hands join it
        const t = x.at.t, have = new Set([kept.n, ...(kept.notes ?? []).map((y) => y.n)]);
        const more = pads.map((h) => ({ n: 60 + h.pad - t, v: vel(h.v), len: 16 })).filter((y) => !have.has(y.n) && y.n >= NOTE_MIN && y.n <= NOTE_MAX);
        const st = { ...kept, v: kept.v, notes: [...(kept.notes ?? []), ...more].slice(0, 7) };
        return { st, transpose: t, gen: 1, adds, row: kept, why: e.why };
      }
      const st = { n: 60 + pads[0].pad, v: vel(pads[0].v), i: inst, fx: free, gen: 1 };
      if (pads.length > 1) st.notes = pads.slice(1, 8).map((h) => ({ n: 60 + h.pad, v: vel(h.v), len: 16 }));
      if (e.m) st.micro = e.m;
      return { st, transpose: 0, gen: 1, adds, why: e.why };
    }
    const n = Math.max(NOTE_MIN, Math.min(NOTE_MAX, e.n));
    const len = Math.max(1, Math.min(1024, Math.round((e.len ?? 1) * 16)));
    const st = { n, v: vel(e.v), i: inst, fx: free, gen: 1 };
    for (const f of e.fx ?? []) put(f);
    if (!e.auto) st.len = len;
    const notes = (e.notes ?? []).filter((y) => y >= NOTE_MIN && y <= NOTE_MAX && y !== n).slice(0, 7);
    if (notes.length) st.notes = notes.map((y) => ({ n: y, v: vel(e.v * .92), len }));
    if (e.m) st.micro = e.m;
    return { st, transpose: 0, gen: 1, cut: 1, adds: [n, ...notes].map((y) => ({ n: y, v: e.v, len: len / 16 })), why: e.why };
  }

  /** A locked player repeats the bars that were kept. */
  locked(c, lock, inst) {
    const bar = lock.bars[c.pos % lock.bars.length], out = [];
    for (let k = 0; k < 4; k++) {
      const st = bar[c.step0 + k];
      if (!st) continue;
      if (st.n === NOTE_OFF) continue; // the note before knows how long it rings
      const v = (st.v ?? 100) / 127;
      if (this.isKit(inst)) out.push({ k, m: st.micro ?? 0, pads: [{ pad: st.n - 60, v }, ...(st.notes ?? []).map((y) => ({ pad: y.n - 60, v: y.v / 127 }))], why: 'LOCKED' });
      else out.push({ k, m: st.micro ?? 0, n: st.n, v, notes: (st.notes ?? []).map((y) => y.n), len: (st.len ?? 16) / 16, auto: st.len == null, off: st.off ?? 1, fx: st.fx.filter(Boolean), why: 'LOCKED' });
    }
    return out;
  }

  /* ---------- for the player ---------- */
  /** What track tr plays at this step instead of (or with) the written row, or null: as written. */
  at(tr, ps, row) {
    const x = this.out[tr]?.[this.abs & 3];
    if (!x) return null;
    // changed since it was decided: what is written now counts
    if (!x.stop && (x.row ? x.row.n !== row?.n : isNote(row) || row?.n === NOTE_OFF)) return null;
    if (x.stop && row && row.n !== null) return null;
    return x;
  }

  /** After a step: what sounded goes into the memory and on the screen (the tape has it already). */
  heard(pl, tr, { row, ps, at, st, transpose, gen, fired, inst }) {
    const p = pl.p;
    const loud = this.audible(p, tr);
    let v = this.view.get(at.p);
    if (!v) { this.view.set(at.p, v = Array(16).fill(null)); if (this.view.size > 64) this.view.delete(this.view.keys().next().value); }
    v[ps] = gen && st && st.n !== NOTE_OFF ? { n: st.n + transpose - (row && isNote(row) ? transpose : 0), v: st.v, notes: st.notes, len: st.len, micro: st.micro, with: !!(row && isNote(row)), at: this.abs } : null;
    if (!fired || fired.skip || fired.n === NOTE_OFF || fired.n === undefined || inst === null) return;
    if (!this.p) return; // (nobody listens)
    if (!loud) return;
    const kit = p.instruments[inst]?.type === 'kit';
    const add = (n, vel, len) => this.mem.add({ at: this.abs, off: st.micro ?? 0, tr, inst, part: kit ? partOfPad(this.p ? this.parts(inst) : kitParts(p.instruments[inst]), n - 60) : null, n, v: vel, len, src: gen ? 'G' : 'W' });
    add(fired.n, fired.vel, st.len ? st.len / 16 : kit ? 1 : 2);
    for (const y of st.notes ?? []) add(y.n + transpose, y.v / 127, (y.len ?? 16) / 16);
  }

  /** A key played live (piano, pads): it is heard from the next beat on that can still be planned. */
  live(pl, inst, n, v, time) {
    if (!this.p || !pl.playing) return null;
    let ev = null;
    for (const x of pl.events) if (x.time <= time) ev = x;
    if (!ev || ev.index === undefined) return null;
    let off = (time - ev.time) / ev.dur * 96, at = ev.index;
    if (off > 48) { off -= 96; at++; }
    const kit = this.isKit(inst);
    const x = { at, off: Math.max(-48, Math.min(48, Math.round(off))), tr: -1, inst, part: kit ? partOfPad(this.parts(inst), n - 60) : null, n, v, len: 1, src: 'L', time, dur: ev.dur };
    this.mem.add(x);
    this.lastLive = at;
    return x;
  }
  liveEnd(x, time) { if (x) x.len = Math.max(.25, (time - x.time) / x.dur); }

  /** For the PHRASE page: what was added to this phrase's steps last, or null. Looking changes nothing. */
  shown(p, pid) { return p.band?.fixed?.[pid] ? null : this.view.get(pid) ?? null; }

  note(player, inst, step0, text, by) {
    this.log.push({ bar: this.bar + 1, beat: (step0 >> 2) + 1, role: player.role, inst, text, ...(by ? { because: `${by.how} ${by.amt}`, of: by.from } : {}) });
    if (this.log.length > LOG) this.log.shift();
  }
}

const CODES = {};
const chordCode = (n) => (CODES[n] ??= Object.keys(CODES).length);
/** Long to short swung eighth by tempo: about 3:1 when slow, 2:1 around 200 BPM, even when very fast. */
export const swingRatio = (bpm) => Math.max(1, Math.min(3.2, 2 + (200 - bpm) * 0.0125));
export { KNOBS };
