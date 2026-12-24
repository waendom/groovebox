// PHRASE TOOLS (OPT tap in PHRASE): how long the phrase is, and edits of the whole phrase that are slow to type on a phone.
// EUCLID spreads hits evenly, ROTATE and REVERSE move steps, HUMANIZE varies velocities,
// FIT TO KEY snaps the notes to the song's key. Every tool is one undo step.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, quantize, rng } from '../state/scale.js';
import { duplicatePhrase, phraseCopyTarget } from './common.js';
import { tapped, willEdit } from './rows.js';
import { tighten } from '../state/steps.js';
import { euclid } from '../state/rhythm.js';
import { PAGE, MAX_STEPS, pagesOf, pageOf, runsOn, lengthName, setSteps, doublePhrase } from '../state/phrases.js';
export { euclid };

/** The tools from top to bottom: [name, line on the page, what it does]. */
const TOOLS = [
  ['LENGTH', 2, 'EDIT: TWICE AS LONG, WITH ITS NOTES'],
  ['EUCLID', 4, 'HITS SPREAD EVENLY OVER THE STEPS (EDIT)'], ['ROTATE', 5, 'EDIT+←→ MOVES ALL STEPS BY ONE'], ['REVERSE', 6, 'PLAYS THE PHRASE BACKWARDS (EDIT)'],
  ['HUMANIZE', 8, 'VARIES THE VOLUMES OF THE NOTES (EDIT)'], ['FIT TO KEY', 9, 'MOVES EVERY NOTE INTO THE SONG KEY (EDIT)'], ['TO GRID', 10, 'PULLS EARLY AND LATE NOTES TO THE GRID'],
  ['DUPLICATE', 12, 'OPEN A COPY IN THE NEXT EMPTY CHAIN ROW.'],
];
export const TOOL_ROW = Object.fromEntries(TOOLS.map(([name], i) => [name, i]));
const toolAt = (t) => TOOLS[t.row][0];
/** EUCLID spreads over the whole of a short phrase, and over each page of a longer one. */
const euclidOf = (ph) => Math.min(PAGE, ph.length);
const pattern = (t, ph) => { const n = euclidOf(ph), pat = euclid(Math.min(t.hits, n), n, t.rot % n); return (i) => pat[(i % PAGE) % n]; };

const isNote = (st) => st.n !== null && st.n !== NOTE_OFF;

export function applyTool(app, name) {
  const { project: p, ui } = app;
  const ph = p.phrases[ui.phraseId];
  const t = ui.tools;
  if (!ph) return 'NO PHRASE';
  if (name === 'LENGTH') return doublePhrase(ph) ? `TWICE AS LONG WITH ITS NOTES: ${lengthName(ph)}` : `${lengthName(ph)}. THE MOST IS ${MAX_STEPS}`;
  if (name === 'DUPLICATE') return duplicatePhrase(app);
  if (name === 'EUCLID') {
    const pat = pattern(t, ph);
    ph.forEach((st, i) => {
      if (pat(i)) { if (!isNote(st)) { st.n = ui.last.note; st.i = ui.last.inst; } }
      else if (isNote(st)) { st.n = null; st.v = null; st.i = null; delete st.len; delete st.notes; delete st.rep; delete st.up; }
    });
    return `EUCLID ${Math.min(t.hits, euclidOf(ph))} OF ${euclidOf(ph)}${t.rot ? `, TURNED ${t.rot}` : ''}`;
  }
  if (name === 'REVERSE') { ph.reverse(); return 'PHRASE REVERSED'; }
  if (name === 'HUMANIZE') {
    const r = rng((p.seed ?? 1) + ui.phraseId * 97 + (t.seed = (t.seed ?? 0) + 1));
    let n = 0;
    ph.forEach((st) => {
      if (!isNote(st)) return;
      const v = st.v ?? 0x7f;
      const vary = (x) => clamp(Math.round(x + (r() * 2 - 1) * t.amount * 4), 1, 0x7f);
      st.v = vary(v);
      n++;
      for (const x of st.notes ?? []) { x.v = vary(x.v ?? 0x7f); n++; }
    });
    return `${n} VOLUMES VARIED ±${t.amount * 4}`;
  }
  if (name === 'TO GRID') {
    const off = ph.filter((st) => st.micro);
    for (const st of off) st.micro = tighten(st.micro, t.grid ?? 100);
    return off.length ? `${off.length} STEP${off.length > 1 ? 'S' : ''} MOVED ${t.grid ?? 100}% TO THE GRID` : 'EVERY NOTE IS ON THE GRID ALREADY';
  }
  if (name === 'FIT TO KEY') {
    if (!p.key?.scale) return 'SET A KEY IN PROJECT FIRST';
    let n = 0;
    ph.forEach((st) => {
      if (!isNote(st)) return;
      for (const x of [st, ...(st.notes ?? [])]) { const q = quantize(x.n, p.key); if (q !== x.n) { x.n = q; n++; } }
    });
    return `${n} NOTES MOVED INTO ${keyName(p.key)}`;
  }
  return '';
}

export function rotate(app, dir) {
  const ph = app.project.phrases[app.ui.phraseId];
  if (!ph) return;
  if (dir > 0) ph.unshift(ph.pop()); else ph.push(ph.shift());
}

/** Longer or shorter by d steps. What is cut off comes back while the page stays open. */
function changeLength(app, d) {
  const { project: p, ui } = app, ph = p.phrases[ui.phraseId], t = ui.tools;
  if (t.spareOf !== ui.phraseId) Object.assign(t, { spareOf: ui.phraseId, spare: [] });
  const to = Math.abs(d) < PAGE ? ph.length + d : d > 0 ? pageOf(ph.length) + PAGE : ph.length <= PAGE ? ph.length : pageOf(ph.length - 1);
  t.spare = setSteps(ph, to, t.spare);
  app.fitStep?.();
}

export const phtools = {
  help: {
    about: 'HOW LONG THE PHRASE IS, 1 TO 128 STEPS, AND TOOLS FOR ALL OF IT. EACH ONE IS A SINGLE UNDO STEP.',
    keys: [['UP/DOWN', 'CHOOSE A TOOL'], ['LENGTH 32, 48..', 'A BAR FOR EACH 16 STEPS'], ['LENGTH 12, 20..', 'RUNS ON OVER THE BARS'], ['A ON LENGTH', 'TWICE, WITH ITS NOTES'], ['A', 'APPLY'], ['A+LEFT/RIGHT', 'VALUE (ROTATE: MOVE)'], ['A+UP/DOWN', 'EUCLID: TURN'], ['DUPLICATE', 'NEW PHRASE IN NEXT FREE ROW'], ['B', 'BACK TO THE PHRASE']],
  },
  edits: (app, ev) => willEdit(app.ui.tools, ev),
  enter(app) { app.ui.tools = { row: 0, hits: 5, rot: 0, amount: 4, ...app.ui.tools, spare: [], spareOf: null }; },
  render(app) {
    const { project: p, ui } = app;
    const t = ui.tools ??= { row: 0, hits: 5, rot: 0, amount: 4 }, on = toolAt(t), ph = p.phrases[ui.phraseId] ?? [];
    const g = new Grid();
    title(g, 'PHRASE/TOOLS', hex(ui.phraseId));
    who(g, app);
    const plan = on === 'DUPLICATE' ? phraseCopyTarget(app) : null;
    const dest = !plan ? 'COPY' : plan.error ?? ('TO ' + hex(plan.preview[0][0]) + ' ROW ' + plan.r.toString(16).toUpperCase());
    const long = `${lengthName(ph)}${runsOn(ph) ? ', RUNS ON' : pagesOf(ph) > 1 ? ` = ${pagesOf(ph)} BARS` : ''}`;
    const vals = [long, `${Math.min(t.hits, euclidOf(ph))} OF ${euclidOf(ph)}, TURN ${t.rot}`, '◀ ▶', 'NOW', `±${t.amount * 4}`, keyName(p.key), `${t.grid ?? 100}%`, dest];
    TOOLS.forEach(([label, y], i) => {
      const cur = t.row === i;
      g.put(0, y, label, cur ? 'h b' : 'd').put(11, y, vals[i], cur ? 'i c' : 'h');
      g.zone(0, y, 28, 1, label, `data-tool="${i}"`);
    });
    // the phrase as it is now: ■ note, · empty, ○ off; EUCLID shows its pattern under it
    // (a long one: a line for each page up to four; of a longer one the page with the cursor)
    const top = pageOf(ui.phrase.row), show = pagesOf(ph) > 4 ? [top] : Array.from({ length: pagesOf(ph) }, (_, i) => i * PAGE), y0 = on === 'EUCLID' ? 14 : 15;
    show.forEach((from, k) => {
      g.put(0, y0 + k, pagesOf(ph) > 1 ? `P${(from >> 4) + 1}` : 'NOW', from === top || pagesOf(ph) < 2 ? 'h' : 'd');
      ph.slice(from, from + PAGE).forEach((st, i) => g.put(5 + i, y0 + k, st.n === NOTE_OFF ? '○' : isNote(st) ? '■' : '·', isNote(st) ? 'a' : 'd'));
    });
    if (on === 'EUCLID') { const pat = pattern(t, ph), y = y0 + show.length; g.put(0, y, 'NEW', 'd').put(22, y, noteName(ui.last.note), 'h'); for (let i = 0; i < euclidOf(ph); i++) g.put(5 + i, y, pat(i) ? '■' : '·', pat(i) ? 'h' : 'd'); }
    rightPanel(g, app, 'phrase');
    info(g, app, [[on === 'LENGTH' && runsOn(ph) ? `BEGINS AGAIN AFTER ${lengthName(ph)}, NOT THE BAR` : TOOLS[t.row][2], 'd']]);
    hints(g, on === 'LENGTH' ? [['A+←→', '±1'], ['A+↑↓', '±16'], ['A', 'DOUBLE']] : on === 'DUPLICATE' ? [['A','DUPLICATE']] : on === 'ROTATE' ? [['A+←→', 'ROTATE']] : on === 'EUCLID' ? [['A', 'APPLY'], ['A+←→', 'HITS'], ['A+↑↓', 'TURN']]
      : on === 'HUMANIZE' || on === 'TO GRID' ? [['A', 'APPLY'], ['A+←→', 'AMOUNT']] : [['A', 'APPLY']]);
    return g;
  },
  input(app, ev) {
    const t = app.ui.tools, on = toolAt(t), ph = app.project.phrases[app.ui.phraseId];
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') t.row = (t.row + (ev.dir === 'up' ? TOOLS.length - 1 : 1)) % TOOLS.length;
        return true;
      case 'edit': {
        const d = ev.dir === 'left' ? -1 : ev.dir === 'right' ? 1 : 0;
        if (on === 'LENGTH' && ph) changeLength(app, d || (ev.dir === 'up' ? PAGE : -PAGE));
        if (on === 'EUCLID' && d) t.hits = clamp(Math.min(t.hits, euclidOf(ph)) + d, 1, euclidOf(ph));
        if (on === 'EUCLID' && !d) t.rot = (t.rot + (ev.dir === 'up' ? 1 : euclidOf(ph) - 1)) % euclidOf(ph);
        if (on === 'ROTATE' && d) { rotate(app, d); app.msg(`ROTATED ${d > 0 ? 'RIGHT' : 'LEFT'}`); }
        if (on === 'HUMANIZE' && d) t.amount = clamp(t.amount + d, 1, 15);
        if (on === 'TO GRID' && d) t.grid = clamp((t.grid ?? 100) + 10 * d, 10, 100);
        return true;
      }
      case 'a': case 'aDouble': case 'aUp':
        // (when EDIT comes up without an arrow: held for EDIT+arrows it changes nothing by itself)
        if (!tapped(t, ev)) return true;
        if (on === 'ROTATE') { rotate(app, 1); app.msg('ROTATED RIGHT'); return true; }
        app.msg(applyTool(app, on));
        return true;
      case 'b': app.go('phrase'); return true;
      default: return false;
    }
  },
};
