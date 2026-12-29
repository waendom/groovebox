// SINGER on the page INST: under TYPE, NAME and PRESET one line with four areas, and below it only what belongs to the
// chosen one. TEXT what it says, VOICE who says it, EXPR how it is felt, PERF how text and notes come together (speak,
// rhythm, sing). And the page SOUNDS (`vsounds`): every word of the text as sounds, to correct one by hand.
import { SINGER_PARAMS, TEXT_MAX } from '../state/schema.js';
import { clamp, hex } from '../state/notes.js';
import { auditionKey } from '../state/acoustic.js';
import { info, hints } from '../ui/panel.js';
import { bar } from '../ui/grid.js';
import { editingText, openText } from '../ui/textfield.js';
import { editParam, PARAM_HINTS } from '../ui/params.js';
import { STEP, wrap } from './common.js';
import { phraseOfChannel } from '../state/motion.js';
import { listPage } from './listpage.js';
import { lastWords, prepareSinger, preparedWords } from '../vox/prepare.js';
import { bySyllable, isSinger, phraseWords, wordsFor } from '../sequencer/lyrics.js';
import { flowOf } from '../vox/flow.js';
import { ipaOf, phonesFrom } from '../vox/phones.js';
import { tonePicture, flowPicture } from '../ui/graphs.js';
import { castOf } from '../vox/singers.js';

const AREAS = ['TEXT', 'VOICE', 'EXPR', 'PERF'], TOP = 4;                      // the first row below the areas
const BOX = { x: 1, y: 7, w: 27, h: 6 }, INNER = { x: BOX.x + 2, y: BOX.y + 1, w: BOX.w - 4, h: BOX.h - 2 };
const DEF = Object.fromEntries(SINGER_PARAMS.map((d) => [d.k, d])), pick = (keys) => keys.map((k) => DEF[k]);
const VOICE = pick(['voice', 'breath', 'tension', 'bright', 'power', 'rough', 'size', 'register', 'tune', 'vol', 'pan', 'cutoff', 'reso', 'route']);
const EXPR = pick(['mood', 'much', 'second', 'mix', 'scoop', 'fall', 'port', 'vib', 'vibrate', 'vibdelay', 'drift']);
const PERF = [pick(['mode', 'speed', 'accent', 'artic']), pick(['mode', 'flow', 'density', 'accent', 'swing', 'human', 'artic']), pick(['mode', 'artic', 'human', 'breaths'])];
const ABOUT = {
  voice: 'WHO SINGS. EACH HAS ITS OWN BREATH AND EDGE', breath: 'AIR IN THE VOICE, FROM CLEAR TO WHISPERED', tension: 'LOOSE AND SOFT, OR PRESSED', bright: 'DARKER OR BRIGHTER', power: 'SOFT OR WITH FULL VOICE',
  rough: 'GRIT: UNEVEN VOCAL FOLDS', size: 'A BIGGER OR SMALLER HEAD, SAME NOTES', register: 'FROM CHEST TO HEAD VOICE', tune: 'IN SEMITONES', route: 'FX: THROUGH THE TRACK EFFECTS. DR: DRY',
  mood: 'A WAY TO SING. AMOUNT SAYS HOW MUCH OF IT', much: 'HOW MUCH OF THE MOOD', second: 'A SECOND MOOD TO MIX IN', mix: 'FROM THE FIRST MOOD TO THE SECOND', scoop: 'BEGINS BELOW THE NOTE AND RISES INTO IT', fall: 'LETS THE NOTE DROP WHEN IT ENDS',
  port: 'HOW SLOWLY IT MOVES FROM NOTE TO NOTE', vib: 'HOW FAR LONG NOTES SWING', vibrate: 'HOW FAST THEY SWING', vibdelay: 'HOW LONG A NOTE STAYS STILL FIRST', drift: 'SMALL MOVEMENTS NO TWO NOTES SHARE',
  density: 'SYLLABLES ON A BEAT', accent: 'HOW MUCH STRESSED SYLLABLES STAND OUT', swing: 'THE SECOND 16TH COMES LATER', human: 'SMALL DIFFERENCES IN TIME, ALWAYS THE SAME', artic: 'SOFT OR SHARP CONSONANTS', speed: 'HOW FAST IT SPEAKS', breaths: 'BREATHES IN RESTS, NEVER MOVES A NOTE',
};
const MODE_ABOUT = ['A NOTE SAYS A LINE THE WAY PEOPLE SPEAK', 'A NOTE SAYS A LINE IN THE RHYTHM OF THE SONG', 'EVERY NOTE SINGS THE NEXT SYLLABLE'];
const FLOW_ABOUT = ['EVERY NOTE YOU WRITE SAYS ONE SYLLABLE', 'STRESSED SYLLABLES ON THE BEAT', 'STRESSED SYLLABLES BETWEEN THE BEATS', 'THREE PLACES TO A BEAT', 'FAST RUNS OF 16THS', 'THREE, THREE, TWO', 'A LITTLE BEHIND THE BEAT'];

const area = (c) => clamp(c.area ?? 0, 0, 3);
const defsOf = (obj, a) => (a === 1 ? VOICE : a === 2 ? EXPR : a === 3 ? PERF[obj.p.mode] : null);
export const singerRows = (app, obj) => TOP + (area(app.ui.inst) ? defsOf(obj, area(app.ui.inst)).length : 3);
export function defaultSinger() { return { type: 'singer', name: 'SOUL F', text: 'I feel alive.', p: Object.fromEntries(SINGER_PARAMS.map((d) => [d.k, d.def])) }; }
const say = (app) => app.project.say;
/** Words of the instrument now, asked for again when the text, the voice or a pronunciation changed. */
function wordsNow(app, o) { const w = preparedWords(o, say(app)); if (!w) prepareSinger(o, say(app)).then(() => app.dirty(), (e) => app.engine.onSpeechError?.(e)); return w ?? lastWords(o); }

function frame(g, { x, y, w, h }, on, title) {
  const [tl, tr, bl, br, hz, vt] = on ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│'], ink = on ? 'h' : 'd', rule = hz.repeat(w - 2);
  g.put(x, y, tl + rule + tr, ink).put(x, y + h - 1, bl + rule + br, ink); for (let i = 1; i < h - 1; i++) g.put(x, y + i, vt, ink).put(x + w - 1, y + i, vt, ink);
  if (title) g.put(x + 2, y, ` ${title} `, on ? 'h' : '');
}
function wrapped(text, w) {
  const out = []; for (const part of text.split('\n')) { let line = part.replace(/\s+/g, ' ').trim(); do { let n = line.length > w ? line.lastIndexOf(' ', w) : line.length; if (n <= 0) n = Math.min(w, line.length); out.push(line.slice(0, n)); line = line.slice(n).trimStart(); } while (line); } return out;
}

export function renderSinger(app, g, obj, headerInfo, curveOn) {
  const c = app.ui.inst, a = area(c), tabs = c.row === 3; let x = 1;
  AREAS.forEach((name, i) => { g.put(x, 5, ` ${name} `, i === a ? (tabs ? 'i c' : 'i') : 'h').zone(x, 5, name.length + 2, 1, name, `data-vkey="area${i}"`); x += name.length + 3; });
  if (a === 0) renderText(app, g, obj, c); else renderList(app, g, obj, c, a, curveOn);
  if (c.row < 3) headerInfo(app, g, obj);
  else if (tabs) { info(g, app, [[['WHAT IT SAYS', 'WHO SAYS IT', 'HOW IT FEELS', 'HOW TEXT AND NOTES COME TOGETHER'][a], 'd']]); hints(g, [['←→', 'AREA'], ['↓', 'ITS KNOBS'], ['A', 'HEAR']]); }
  return g;
}

function renderText(app, g, o, c) {
  const w = wordsNow(app, o), row = c.row - TOP, busy = !preparedWords(o, say(app)); frame(g, BOX, row === 0, 'TEXT');
  if (!editingText(app)) { const l = wrapped(o.text, INNER.w); l.slice(0, INNER.h).forEach((line, i) => g.put(INNER.x, INNER.y + i, i === INNER.h - 1 && l.length > INNER.h ? line.slice(0, INNER.w - 3) + '...' : line, 'h')); }
  g.zone(BOX.x, BOX.y, BOX.w, BOX.h, 'Edit English text', 'data-vkey="text"');
  const n = w?.syl.length ?? 0, lines = w?.lines.length ?? 0;
  g.put(1, 14, 'SOUNDS', row === 1 ? 'h b' : 'd').put(10, 14, busy ? 'READING...' : lines > 1 ? `${n} SYL. ${lines} LINES` : `${n} SYLLABLE${n === 1 ? '' : 'S'}`, row === 1 ? 'i c' : 'h').put(28, 14, '▸', 'a').zone(1, 14, 28, 1, 'Show the sounds', 'data-vkey="sounds"');
  g.put(1, 16, 'HEAR', row === 2 ? 'h b' : 'd').put(10, 16, ' SPEAK ', row === 2 && !c.col ? 'i c' : 'h').put(18, 16, ' SING ', row === 2 && c.col ? 'i c' : 'h').zone(10, 16, 7, 1, 'Speak', 'data-vkey="speak"').zone(18, 16, 6, 1, 'Sing', 'data-vkey="sing"');
  if (row < 0) return;
  const odd = w?.unsure?.[0];
  if (row === 0) { info(g, app, [[editingText(app) ? 'ENTER: A NEW LINE. TAP OUTSIDE: DONE' : 'ENGLISH. A NEW LINE IS A NEW VERSE LINE', 'd']]); hints(g, [['A', 'WRITE'], ['A+B', 'NEW TEXT']]); }
  else if (row === 1) { info(g, app, [odd ? [`GUESSED: ${odd.toUpperCase().slice(0, 14)}. EDIT TO CHECK`, 'a'] : ['EVERY WORD AS SOUNDS, TO CORRECT ONE', 'd']]); hints(g, [['A', 'OPEN']]); }
  else { info(g, app, [[c.col ? 'SCALE UP, A SYLLABLE A NOTE' : 'THE TEXT AS PEOPLE SPEAK IT', 'd']]); hints(g, [['A', 'HEAR'], ['←→', 'CHOOSE']]); }
}

/** The six or so knobs of an area, a picture above them where one says more than numbers. */
function renderList(app, g, o, c, a, curveOn) {
  const defs = defsOf(o, a), pic = a === 2 || (a === 3 && o.p.mode === 1 && o.p.flow > 0), notes = a === 3 && !pic && bySyllable(o), y0 = pic ? 10 : 7, vis = 17 - y0, sel = c.row - TOP;
  if (sel >= 0) { if (sel < c.top) c.top = sel; if (sel >= c.top + vis) c.top = sel - vis + 1; } else c.top = 0;
  c.top = clamp(c.top, 0, Math.max(0, defs.length - vis));
  if (a === 2) g.gfx(0, 6, 29, 4, tonePicture(o.p, 29 * 8, 4 * 17));
  else if (pic) { const w = wordsNow(app, o), l = w?.lines[0]; if (l) { const f = flowOf(w.syl.slice(l[0], l[1]), { flow: o.p.flow, density: 1 + o.p.density / 85, stepS: app.engine.stepDur?.() ?? 0.125 }); g.gfx(0, 6, 29, 4, flowPicture(f, w.syl.slice(l[0], l[1]), o.p.swing / 255, 29 * 8, 4 * 17)); c.tight = f.tight.length; } }
  defs.slice(c.top, c.top + vis).forEach((d, i) => {
    const y = y0 + i, on = c.top + i === sel, moving = curveOn(app, o)(d.k), v = moving?.value ?? o.p[d.k]; if (moving) g.put(8, y, '~', 'a');
    g.put(0, y, d.label, on ? 'h b' : 'd');
    const enc = { label: d.label, max: d.max, get: () => o.p[d.k], fmt: (q) => d.fmt(q), focus: () => { c.row = TOP + c.top + i; }, set: (q) => setKnob(app, o, d, q) };
    if (d.enumLabels) { g.put(10, y, d.enumLabels[v], on ? 'i c' : 'h'); if (on) g.put(11 + d.enumLabels[v].length, y, '◀▶', 'a'); g.zone(0, y, 28, 1, d.label, `data-vkey="row${c.top + i}"`); return; }
    g.put(10, y, hex(v), on ? 'i c' : 'h'); const [full, rest] = bar(v / d.max, 8); g.put(13, y, full, on ? 'a' : '').put(13 + full.length, y, rest, 'd').put(22, y, String(d.fmt(v)).slice(0, 7)); g.enc(9, y, 20, 1, enc);
  });
  if (c.top + vis < defs.length) g.put(28, 17, '▼', 'd'); if (c.top > 0) g.put(28, y0, '▲', 'd');
  if (notes) noteReport(app, g, o, y0 + defs.length + 1);
  if (sel < 0) return;
  const d = defs[sel], about = d.k === 'voice' && castOf(o.p.voice) ? 'FOUR AT ONCE. THEY SING CHORDS TOO' : d.k === 'mode' ? MODE_ABOUT[o.p.mode] : d.k === 'flow' ? FLOW_ABOUT[o.p.flow] : c.tight && a === 3 && d.k === 'density' ? `${c.tight} SYLLABLE${c.tight > 1 ? 'S' : ''} TOO FAST TO UNDERSTAND` : ABOUT[d.k] ?? '';
  info(g, app, [[about || d.label, 'd']]); hints(g, [...PARAM_HINTS, ['A', 'HEAR']]);
}
/** How the notes of the phrase and the syllables of the text go together: said here instead of swallowing words. */
function noteReport(app, g, o, y) {
  const id = app.ui.instId, pid = phraseOfChannel(app, app.ui.track), r = pid == null ? { notes: [] } : phraseWords(app.project, pid, id, app.engine.stepDur?.() ?? 0.125), n = r.notes.length;
  if (!n) { g.put(0, y, 'NO NOTES OF THIS SINGER IN', 'd').put(0, y + 1, 'THE PHRASE YET. EVERY NOTE', 'd').put(0, y + 2, 'TAKES THE NEXT SYLLABLE.', 'd'); return; }
  const tied = r.notes.filter((q) => q.tied).length, short = r.notes.filter((q) => q.short);
  g.put(0, y, `PHRASE ${hex(pid)}: ${n} NOTE${n === 1 ? '' : 'S'}${tied ? `, ${tied} HELD ON` : ''}`, 'h');
  g.put(0, y + 1, r.left ? `${r.left} OF ${r.total} SYLLABLES COME LATER` : 'THE WHOLE TEXT FITS', r.left ? 'a' : 'd');
  if (short.length) g.put(0, y + 2, `TOO SHORT: STEP ${short.slice(0, 5).map((q) => hex(q.step).slice(-2)).join(' ')}`, 'r');
}

function setKnob(app, o, d, v) {
  if (o.p[d.k] === v) return; o.p[d.k] = v; const c = app.ui.inst;
  if (d.k === 'mode') c.row = TOP;
  if (d.k === 'voice' && SINGER_PARAMS[0].enumLabels.includes(o.name)) o.name = d.enumLabels[v].slice(0, 8);
  if (d.k === 'voice') app.focusAcoustic?.(o);
  if (d.k === 'route') app.engine.patchChanged(app.ui.instId); else app.engine.paramChanged(app.ui.instId);
  if (['voice', 'mode', 'artic', 'mood', 'much', 'second', 'mix'].includes(d.k)) wordsNow(app, o);
}
/** The text once through: spoken, or on a scale around the note the voice is at home on. */
function hear(app, o, sung) {
  app.engine.hearSinger?.(o, { notes: sung ? [0, 2, 4, 5, 7, 5, 4, 2, 0].map((n) => auditionKey(o) + n) : null });
}
function write(app, o) {
  const { ui } = app, id = ui.instId, here = () => ui.screen === 'inst' && !ui.menu?.open && ui.instId === id && app.project.instruments[id] === o && area(ui.inst) === 0;
  if (!here()) return; ui.inst.row = TOP;
  openText(app, { value: o.text, max: TEXT_MAX, box: INNER, label: 'Text of the singer', lines: true, still: here, done: (text) => {
    text = text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim(); if (!text) { app.msg('TYPE AN ENGLISH TEXT'); return; } if (text === o.text) return;
    app.snapshot(); o.text = text; app.saveSpeechEdit(); app.engine.paramChanged(id);
    return prepareSinger(o, say(app)).then((w) => { app.msg(w.lost.length ? `NOBODY CAN SAY ${w.lost.slice(0, 3).join(' ')}` : w.unsure.length ? `NEW WORD: ${w.unsure[0].toUpperCase().slice(0, 14)}. SEE SOUNDS` : `${w.syl.length} SYLLABLES READY`); app.dirty(); }, (e) => app.engine.onSpeechError?.(e));
  } });
}

export function singerTap(app, k) {
  const c = app.ui.inst, o = app.project.instruments[app.ui.instId]; if (!isSinger(o)) return;
  if (k === 'text') { write(app, o); return; }
  if (k.startsWith('area')) { Object.assign(c, { area: +k.slice(4), row: 3, top: 0, col: 0 }); return; }
  if (k === 'sounds') { app.goView('vsounds'); return; }
  if (k === 'speak' || k === 'sing') { c.row = TOP + 2; c.col = +(k === 'sing'); hear(app, o, k === 'sing'); return; }
  const i = +k.slice(3), d = defsOf(o, area(c))[i]; if (c.row === TOP + i) { app.snapshot({ type: 'edit' }); setKnob(app, o, d, wrap(o.p[d.k] + 1, d.max + 1)); } else c.row = TOP + i; // a second tap goes on to the next choice
}

export function singerInput(app, ev, o) {
  const { ui } = app, c = ui.inst, a = area(c), rows = singerRows(app, o);
  if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) { c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), rows); if (c.row === TOP + 2 && !a) c.col = 0; return true; }
  if (c.row === 3) {
    if (ev.type === 'move' || ev.type === 'edit') { if (ev.dir === 'left' || ev.dir === 'right') Object.assign(c, { area: wrap(a + (ev.dir === 'left' ? -1 : 1), 4), top: 0 }); return true; }
    if (ev.type === 'a') { app.engine.preview(ui.instId, auditionKey(o)); return true; }
    return false;
  }
  const row = c.row - TOP;
  if (a === 0) {
    if (row === 0) { if (ev.type === 'aUp' && ev.tap) { write(app, o); return true; } if (ev.type === 'del') { o.text = 'I feel alive.'; app.engine.paramChanged(ui.instId); return true; } return ev.type === 'a' || ev.type === 'edit'; }
    if (row === 1) { if (ev.type === 'a') { app.goView('vsounds'); return true; } return ev.type === 'edit'; }
    if (ev.type === 'move') { c.col = ev.dir === 'right' ? 1 : 0; return true; }
    if (ev.type === 'a') { hear(app, o, !!c.col); return true; }
    return ev.type === 'edit';
  }
  const d = defsOf(o, a)[row];
  if (ev.type === 'edit') { const v = { [d.k]: o.p[d.k] }; if (d.enumLabels) setKnob(app, o, d, wrap(v[d.k] + Math.sign(STEP[ev.dir]) * (ev.dir === 'up' || ev.dir === 'down' ? -1 : 1), d.max + 1)); else if (editParam(d, v, ev.dir)) setKnob(app, o, d, v[d.k]); return true; }
  if (ev.type === 'del') { setKnob(app, o, d, d.def); return true; }
  if (ev.type === 'a') { app.engine.preview(ui.instId, auditionKey(o)); return true; }
  return ev.type === 'move';
}

/* ---------- SOUNDS: every word once, how it is said and who says so ---------- */
const FROM = { own: 'YOURS', list: 'KNOWN', dict: 'KNOWN', parts: 'FROM PARTS', guess: 'GUESSED', sound: 'A SOUND', letters: 'LETTERS' };
function uniqueWords(app) { const o = app.project.instruments[app.ui.instId]; if (!isSinger(o)) return []; const w = wordsNow(app, o), seen = new Map(); for (const x of w?.words ?? []) if (!seen.has(x.w)) seen.set(x.w, x); return [...seen.values()]; }
/** 'zor-a-VEL-ian' or real sounds ('Z AO1 R …') → sounds, or null. The slow half (guessing a spelling) stays out of the first load. */
async function soundsOf(text) {
  const direct = phonesFrom(text); if (direct && (direct.length > 1 || /^[A-Z]{1,2}\d?$/.test(text.trim()))) return direct.join(' ');
  const { sayWord } = await import('../vox/g2p.js'); const parts = text.trim().split(/[\s-]+/).map((x) => x.replace(/[^A-Za-z']/g, '')).filter(Boolean); if (!parts.length) return null;
  const loud = parts.findIndex((x) => x.length > 1 && x === x.toUpperCase() && !parts.every((q) => q === q.toUpperCase())), out = [];
  parts.forEach((x, i) => out.push(...sayWord(x.toLowerCase()).phones.map((t) => (/\d$/.test(t) ? t.slice(0, -1) + (parts.length === 1 ? t.slice(-1) : i === (loud < 0 ? 0 : loud) ? '1' : t.endsWith('0') || parts.length > 2 ? '0' : '2') : t))));
  return out.join(' ');
}
const short = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}+` : t);
export const vsounds = listPage({
  id: 'vsounds', path: 'INST/SOUNDS', parent: 'inst', empty: 'WRITE A TEXT FIRST',
  help: { about: 'EVERY WORD OF THE TEXT AS SOUNDS. A WORD THAT COMES OUT WRONG: WRITE HOW IT SOUNDS. THE SONG REMEMBERS IT.',
    keys: [['A', 'WRITE HOW IT SOUNDS'], ['A+PLAY', 'HEAR THE WORD'], ['A+B', 'BACK TO THE USUAL'], ['ZOR-A-VEL-IAN', 'CAPITALS: STRESSED'], ['Z AO1 R', 'OR REAL SOUNDS, 1: STRESSED'], ['B', 'BACK TO THE INSTRUMENT']] },
  lines: (app) => uniqueWords(app).map((x) => ({ left: x.w.toUpperCase().slice(0, 13).padEnd(14) + short(x.phones.join(' ').replace(/0/g, ''), 13), cls: x.how === 'guess' ? 'a' : x.how === 'own' ? 'h' : '', about: `${ipaOf(x.phones).slice(0, 22)}  ${FROM[x.how]}` })),
  act(app, i) {
    const x = uniqueWords(app)[i], id = app.ui.instId; if (!x) return; const c = app.ui.band.vsounds, y = 2 + i - (c.top ?? 0);
    openText(app, { value: x.phones.join(' '), max: 120, box: { x: 13, y: y - 1, w: 15, h: 1 }, label: `Sounds of ${x.w}`, still: () => app.ui.screen === 'vsounds' && app.ui.instId === id, done: async (text) => {
      const p = text.trim() ? await soundsOf(text) : null; if (text.trim() && !p) { app.msg('WRITE SOUNDS OR HOW IT IS SPELLED'); return; }
      setSay(app, x.w, p); app.msg(p ? `${x.w.toUpperCase().slice(0, 14)} IS ${p.replace(/0/g, '').slice(0, 22)}` : 'BACK TO THE USUAL');
    } });
  },
  del(app, i) { const x = uniqueWords(app)[i]; if (x) { setSay(app, x.w, null); app.msg('BACK TO THE USUAL'); } },
  play(app) { const c = app.ui.band?.vsounds, x = uniqueWords(app)[c?.row ?? 0]; if (x) app.engine.hearSinger?.(app.project.instruments[app.ui.instId], { text: x.w }); },
  hint: [['A', 'WRITE'], ['A+▶', 'HEAR'], ['A+B', 'USUAL']],
});
function setSay(app, w, phones) {
  app.snapshot(); const p = app.project; if (phones) p.say = { ...p.say, [w]: phones }; else if (p.say) { const { [w]: _, ...rest } = p.say; if (Object.keys(rest).length) p.say = rest; else delete p.say; }
  app.saveSpeechEdit(); app.engine.sayChanged?.();
}

/** For PHRASE: what the note under the cursor sings, or ''. */
export function sungAt(app, phraseId, step, id) {
  const o = app.project.instruments[id]; if (!isSinger(o)) return ''; const w = wordsFor(app.project, o); if (!w) return '';
  const x = phraseWords(app.project, phraseId, id, app.engine.stepDur?.() ?? 0.125).notes.find((q) => q.step === step); if (!x) return '';
  if (x.line !== undefined) return `SAYS LINE ${x.line + 1} OF ${w.lines.length}`;
  const s = w.syl[x.syl], name = [...s.on, s.core, ...s.off].join('');
  return x.tied ? `HOLDS "${s.text.toUpperCase().slice(0, 12)}"` : `${x.short ? 'TOO SHORT FOR' : 'SINGS'} ${x.syl + 1}/${w.syl.length} "${s.text.toUpperCase().slice(0, 12)}"${s.first && s.last ? '' : ` ${name.slice(0, 7)}`}`;
}
