// PHRASE TOOLS (OPT tap in PHRASE): how long the phrase is, and edits of the whole phrase that are slow to type on a phone.
// EUCLID spreads hits evenly, ROTATE and REVERSE move steps, HUMANIZE varies velocities,
// FIT TO KEY snaps the notes to the song's key. Every tool is one undo step.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, quantize, rng } from '../state/scale.js';
import { duplicatePhrase, phraseCopyTarget } from './common.js';
import { tapped, willEdit, sure } from './rows.js';
import { tighten } from '../state/steps.js';
import { euclid } from '../state/rhythm.js';
import { reversed } from '../tape/line.js';
import { PAGE, MAX_STEPS, pagesOf, pageOf, runsOn, lengthName, setSteps, doublePhrase, emptyPage, removePage } from '../state/phrases.js';
export { euclid };

/** The tools from top to bottom: [name, line on the page, what it does]. */
const TOOLS = [
  ['LENGTH', 2, 'HOW LONG IT IS. FOR A COPY TAKE DUPLICATE'],
  ['EUCLID', 4, 'SPREADS A NUMBER OF HITS EVENLY'], ['ROTATE', 5, 'MOVES ALL STEPS UP OR DOWN BY ONE'], ['REVERSE', 6, 'TURNS THE PHRASE BACK TO FRONT'],
  ['HUMANIZE', 8, 'MAKES THE VOLUMES A LITTLE UNEVEN'], ['FIT TO KEY', 9, 'MOVES EVERY NOTE INTO THE KEY OF THE SONG'], ['TO GRID', 10, 'MOVES EARLY AND LATE NOTES TO THE GRID'],
  ['DUPLICATE', 12, 'A SEPARATE COPY IN THE NEXT CHAIN ROW'],
  ['PAGE', 3, 'THE NEXT PAGES MOVE UP. UNDO BRINGS IT BACK'], // (only there when the phrase has more than one)
];
export const TOOL_ROW = Object.fromEntries(TOOLS.map(([name], i) => [name, i]));
/** The tools this phrase has, from top to bottom. */
const toolsOf = (ph) => TOOLS.map((_, i) => i).filter((i) => i !== TOOL_ROW.PAGE || pagesOf(ph) > 1).sort((a, b) => TOOLS[a][1] - TOOLS[b][1]);
const toolAt = (t, ph) => TOOLS[toolsOf(ph).includes(t.row) ? t.row : (t.row = TOOL_ROW.LENGTH)][0];
/** EUCLID spreads over the whole of a short phrase, and over each page of a longer one. */
const euclidOf = (ph) => Math.min(PAGE, ph.length);
const pattern = (t, ph) => { const n = euclidOf(ph), pat = euclid(Math.min(t.hits, n), n, t.rot % n); return (i) => pat[(i % PAGE) % n]; };

const isNote = (st) => st.n !== null && st.n !== NOTE_OFF;

export function applyTool(app, name) {
  const { project: p, ui } = app;
  const ph = p.phrases[ui.phraseId];
  const t = ui.tools;
  if (!ph) return 'NO PHRASE';
  if (name === 'LENGTH') return doublePhrase(ph) ? `DOUBLED: NOW ${lengthName(ph)}` : `${lengthName(ph)}. THE MOST IS ${MAX_STEPS}`;
  if (name === 'DUPLICATE') return duplicatePhrase(app);
  if (name === 'EUCLID') {
    const pat = pattern(t, ph);
    ph.forEach((st, i) => {
      if (pat(i)) { if (!isNote(st)) { st.n = ui.last.note; st.i = ui.last.inst; } }
      else if (isNote(st)) { st.n = null; st.v = null; st.i = null; delete st.len; delete st.notes; delete st.rep; delete st.up; }
    });
    return `EUCLID ${Math.min(t.hits, euclidOf(ph))} OF ${euclidOf(ph)}${t.rot ? `, TURNED ${t.rot}` : ''}`;
  }
  if (name === 'REVERSE') { reversed(ph); return 'PHRASE REVERSED'; }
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
    return off.length ? `${off.length} STEP${off.length > 1 ? 'S' : ''} MOVED ${t.grid ?? 100}% TO THE GRID` : 'ALL NOTES ARE ALREADY ON THE GRID';
  }
  if (name === 'FIT TO KEY') {
    if (!p.key?.scale) return 'CHOOSE A KEY ON PROJECT FIRST';
    let n = 0;
    ph.forEach((st) => {
      if (!isNote(st)) return;
      for (const x of [st, ...(st.notes ?? [])]) { const q = quantize(x.n, p.key); if (q !== x.n) { x.n = q; n++; } }
    });
    return `${n} NOTES MOVED INTO ${keyName(p.key)}`;
  }
  return '';
}

/** Takes the page with the cursor out of the phrase and shows what is left; asks first when something is written on it. */
function deletePage(app) {
  const { project: p, ui } = app, ph = p.phrases[ui.phraseId], page = ui.phrase.row >> 4;
  if (!emptyPage(ph, page) && !sure(app, ui.tools, `page${ui.phraseId}.${page}`, `PAGE ${page + 1} HAS NOTES. EDIT AGAIN DELETES IT`)) return;
  if (!removePage(p, ui.phraseId, page)) return;
  ui.phrase.row = Math.min(ph.length - 1, Math.min(page, pagesOf(ph) - 1) * PAGE + (ui.phrase.row & 15)); // (the same line, on the page that is here now)
  ui.tools.row = TOOL_ROW.LENGTH;
  app.go('phrase');
  app.msg(`PAGE ${page + 1} DELETED. NOW ${lengthName(ph)}`);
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
    about: 'LENGTH OF THE PHRASE, AND TOOLS THAT CHANGE ALL ITS NOTES AT ONCE. ONE UNDO TAKES A TOOL BACK.',
    keys: [['A+LEFT/RIGHT', 'CHANGE ITS VALUE'], ['A', 'APPLY THE TOOL'], ['A TWICE ON LENGTH', 'DOUBLE IT, NOTES TOO'], ['A ON PAGE', 'DELETE THIS PAGE'], ['LENGTH 32, 48..', '2 BARS, 3 BARS ...'], ['LENGTH 12, 20..', 'SHIFTS AGAINST THE BAR'], ['A+UP/DOWN', 'EUCLID: SHIFT THE HITS'], ['DUPLICATE', 'COPY INTO THE CHAIN'], ['B', 'BACK TO THE PHRASE']],
  },
  edits: (app, ev) => willEdit(app.ui.tools, ev),
  enter(app) { app.ui.tools = { row: 0, hits: 5, rot: 0, amount: 4, ...app.ui.tools, spare: [], spareOf: null }; },
  render(app) {
    const { project: p, ui } = app;
    const t = ui.tools ??= { row: 0, hits: 5, rot: 0, amount: 4 }, ph = p.phrases[ui.phraseId] ?? [], on = toolAt(t, ph), page = ui.phrase.row >> 4;
    const g = new Grid();
    title(g, 'PHRASE/TOOLS', hex(ui.phraseId));
    who(g, app);
    const plan = on === 'DUPLICATE' ? phraseCopyTarget(app) : null;
    const dest = !plan ? 'COPY' : plan.error ?? ('TO ' + hex(plan.preview[0][0]) + ' ROW ' + plan.r.toString(16).toUpperCase());
    const long = `${lengthName(ph)}${runsOn(ph) ? ', RUNS ON' : pagesOf(ph) > 1 ? ` = ${pagesOf(ph)} BARS` : ''}`;
    const vals = [long, `${Math.min(t.hits, euclidOf(ph))} OF ${euclidOf(ph)}, TURN ${t.rot}`, '◀ ▶', 'NOW', `±${t.amount * 4}`, keyName(p.key), `${t.grid ?? 100}%`, dest, `${page + 1} OF ${pagesOf(ph)}${emptyPage(ph, page) ? ', EMPTY' : ''}`];
    for (const i of toolsOf(ph)) {
      const [label, y] = TOOLS[i];
      const cur = t.row === i;
      g.put(0, y, label, cur ? 'h b' : 'd').put(11, y, vals[i], cur ? 'i c' : 'h');
      g.zone(0, y, 28, 1, label, `data-tool="${i}"`);
    }
    // the phrase as it is now: ■ note, · empty, ○ off; EUCLID shows its pattern under it
    // (a long one: a line for each page up to four; of a longer one the page with the cursor)
    const top = pageOf(ui.phrase.row), show = pagesOf(ph) > 4 ? [top] : Array.from({ length: pagesOf(ph) }, (_, i) => i * PAGE), y0 = on === 'EUCLID' ? 14 : 15;
    show.forEach((from, k) => {
      g.put(0, y0 + k, pagesOf(ph) > 1 ? `P${(from >> 4) + 1}` : 'NOW', from === top || pagesOf(ph) < 2 ? 'h' : 'd');
      ph.slice(from, from + PAGE).forEach((st, i) => g.put(5 + i, y0 + k, st.n === NOTE_OFF ? '○' : isNote(st) ? '■' : '·', isNote(st) ? 'a' : 'd'));
    });
    if (on === 'EUCLID') { const pat = pattern(t, ph), y = y0 + show.length; g.put(0, y, 'NEW', 'd').put(22, y, noteName(ui.last.note), 'h'); for (let i = 0; i < euclidOf(ph); i++) g.put(5 + i, y, pat(i) ? '■' : '·', pat(i) ? 'h' : 'd'); }
    rightPanel(g, app, 'phrase');
    info(g, app, [[on === 'LENGTH' && runsOn(ph) ? `REPEATS AFTER ${lengthName(ph)}, NOT WITH THE BAR` : TOOLS[t.row][2], 'd']]);
    hints(g, on === 'LENGTH' ? [['A+←→', '1 STEP'], ['A+↑↓', '1 PAGE']] : on === 'PAGE' ? [['A', 'DELETE'], ['A+←→', 'PAGE']] : on === 'DUPLICATE' ? [['A','DUPLICATE']] : on === 'ROTATE' ? [['A+←→', 'ROTATE']] : on === 'EUCLID' ? [['A', 'APPLY'], ['A+←→', 'HITS'], ['A+↑↓', 'TURN']]
      : on === 'HUMANIZE' || on === 'TO GRID' ? [['A', 'APPLY'], ['A+←→', 'AMOUNT']] : [['A', 'APPLY']]);
    return g;
  },
  input(app, ev) {
    const t = app.ui.tools, ph = app.project.phrases[app.ui.phraseId], on = toolAt(t, ph);
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { const l = toolsOf(ph); t.row = l[(l.indexOf(t.row) + (ev.dir === 'up' ? l.length - 1 : 1)) % l.length]; }
        return true;
      case 'edit': {
        const d = ev.dir === 'left' ? -1 : ev.dir === 'right' ? 1 : 0;
        if (on === 'LENGTH' && ph) changeLength(app, d || (ev.dir === 'up' ? PAGE : -PAGE));
        if (on === 'PAGE') { const n = pagesOf(ph), c = app.ui.phrase; c.row = Math.min(ph.length - 1, (((c.row >> 4) + (d || (ev.dir === 'up' ? -1 : 1)) + n) % n) * PAGE + (c.row & 15)); }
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
        if (on === 'PAGE') { deletePage(app); return true; }
        // longer is not a copy: it asks, because this phrase itself changes, everywhere it is used
        if (on === 'LENGTH' && ph && ph.length * 2 <= MAX_STEPS && !sure(app, t, `double${app.ui.phraseId}.${ph.length}`, `EDIT AGAIN MAKES IT ${ph.length * 2} STEPS, NOTES REPEAT`)) return true;
        app.msg(applyTool(app, on));
        return true;
      case 'del': if (on === 'PAGE') deletePage(app); return true;
      case 'b': app.go('phrase'); return true;
      default: return false;
    }
  },
};
