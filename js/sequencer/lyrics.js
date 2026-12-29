// Which syllable a note sings. The words belong to the instrument, the notes to the phrase: neither knows the other, so
// the same words go with another melody and the same melody with other words. Every note takes the next syllable; GLD on a
// note, or SYL 00, keeps the one before (melisma); SYL nn goes to syllable nn, SYL 80+n to line n. After the last syllable
// the text begins again. The count starts with the song, so a verse that starts in the middle has the words it always has.
import { NOTE_OFF } from '../state/notes.js';
import { PAGE, chainAt, rowBars } from '../state/phrases.js';
import { lastWords, preparedWords } from '../vox/prepare.js';
import { castOf } from '../vox/singers.js';

export const isSinger = (inst) => inst?.type === 'singer';
/** One singer has one mouth: keys held together are one after the other. A choir sings chords. */
export const oneMouth = (inst) => isSinger(inst) && !castOf(inst.p.voice);
/** One note = one syllable (true) or one line (false). */
export const bySyllable = (inst) => inst.p.mode === 2 || (inst.p.mode === 1 && inst.p.flow === 0);
export const wordsFor = (p, inst) => preparedWords(inst, p.say) ?? lastWords(inst);

/** What a note does to the count: → { syl | line, tied, n: the count after it }. fx: the step's commands, n: the count before it. */
export function wordAt(inst, words, fx, n) {
  let cmd = null, slide = false; for (const f of fx ?? []) { if (f?.c === 'SYL') cmd = f.a; else if (f?.c === 'GLD' && f.a) slide = true; }
  const lines = words.lines, count = words.syl.length || 1;
  if (!bySyllable(inst)) { const line = cmd === null || cmd === 0 ? n : (cmd & 127) - (cmd > 127 ? 0 : 1); return { line: ((line % lines.length) + lines.length) % lines.length, tied: false, n: line + 1 }; }
  if (n > 0 && (cmd === 0 || (cmd === null && slide))) return { syl: (n - 1) % count, tied: true, n };
  const syl = cmd === null || cmd === 0 ? n : cmd > 127 ? lines[(cmd & 127) % lines.length][0] : cmd - 1;
  return { syl: syl % count, tied: false, n: (syl % count) + 1 };
}

export class Lyrics {
  constructor() { this.count = new Map(); }
  /** p, and with a song where it starts: { row, crow }; track by track what has been sung before that place. */
  start(p, at = null) {
    this.count.clear(); if (!at || (!at.row && !at.crow) || !Object.values(p.instruments ?? {}).some(isSinger)) return;
    for (let tr = 0; tr < p.tracks.length; tr++) {
      let id = null;
      for (let row = 0; row <= at.row; row++) {
        const chain = p.chains[p.song[row]?.[tr]]; if (!chain) continue;
        const bars = row < at.row ? rowBars(p, row) : at.crow;
        for (let bar = 0; bar < bars; bar++) {
          const here = chainAt(p, chain, bar), cr = here && chain[here.row]; if (!cr || cr.p === null) continue;
          for (const st of p.phrases[cr.p]?.slice(here.page * PAGE, here.page * PAGE + PAGE) ?? []) { if (!st) continue; if (st.i !== null) id = st.i; if (st.n !== null && st.n !== NOTE_OFF) this.next(p, tr, id, st.fx); }
        }
      }
    }
  }
  /** The word of a note on this track, and one further. Null for other instruments and while the words are not ready. */
  next(p, tr, id, fx) {
    const inst = p.instruments[id]; if (!isSinger(inst)) return null; const words = wordsFor(p, inst); if (!words?.syl.length) return null;
    const key = `${tr}:${id}`, x = wordAt(inst, words, fx, this.count.get(key) ?? 0); this.count.set(key, x.n); return x;
  }
}

/**
 * For the page: what every note of a phrase sings on its first pass: [{ step, syl | line, tied, short }], `short` = less time than
 * the syllable needs at this tempo. `left`: syllables of the text this pass does not reach. from: the count at its start.
 */
export function phraseWords(p, phraseId, id, stepS, from = 0) {
  const inst = p.instruments[id], words = isSinger(inst) && wordsFor(p, inst), out = []; if (!words) return { notes: out, left: 0, total: 0 };
  let n = from, cur = null; const ph = p.phrases[phraseId] ?? [];
  ph.forEach((st, step) => { if (st.i !== null) cur = st.i; if (st.n === null) return; if (st.n === NOTE_OFF) { out.push({ step, off: true }); return; } if ((cur ?? id) !== id) return; const x = wordAt(inst, words, st.fx, n); n = x.n; out.push({ step, ...x, short: false }); });
  if (bySyllable(inst)) out.forEach((x, i) => {
    if (x.off || x.tied) return; const y = out[i + 1], room = ((y?.step ?? ph.length) - x.step) * stepS, s = words.syl[x.syl], t = y && !y.off && !y.tied ? words.syl[y.syl] : null;
    x.short = room < 0.055 + 0.034 * ((s?.off.length ?? 0) + (t?.on.length ?? 0));
  });
  const last = out.findLast((x) => !x.off);
  return { notes: out.filter((x) => !x.off), left: bySyllable(inst) && last ? Math.max(0, words.syl.length - n) : 0, total: words.syl.length };
}
