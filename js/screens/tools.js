// PHRASE TOOLS (OPT tap in PHRASE): edits of the whole phrase that are slow to type on a phone.
// EUCLID spreads hits evenly, ROTATE and REVERSE move steps, HUMANIZE varies velocities,
// FIT TO KEY snaps the notes to the song's key. Every tool is one undo step.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_OFF } from '../state/notes.js';
import { keyName, quantize, rng } from '../state/scale.js';
import { duplicatePhrase, phraseCopyTarget } from './common.js';
import { tighten } from '../state/steps.js';

const ROWS = ['EUCLID', 'ROTATE', 'REVERSE', 'HUMANIZE', 'FIT TO KEY', 'TO GRID', 'DUPLICATE'];
const ABOUT = [
  'HITS SPREAD EVENLY OVER 16 STEPS (EDIT)', 'EDIT+←→ MOVES ALL STEPS BY ONE',
  'PLAYS THE PHRASE BACKWARDS (EDIT)', 'VARIES THE VOLUMES OF THE NOTES (EDIT)',
  'MOVES EVERY NOTE INTO THE SONG KEY (EDIT)',
  'PULLS EARLY AND LATE NOTES TO THE GRID',
  'OPEN A COPY IN THE NEXT EMPTY CHAIN ROW.',
];

/** Euclidean rhythm: k hits as even as possible over n steps, turned by rot. */
export function euclid(k, n = 16, rot = 0) {
  const hits = Array(n).fill(false);
  for (let j = 0; j < k; j++) hits[Math.floor((j * n) / k)] = true;
  return Array.from({ length: n }, (_, i) => hits[(((i - rot) % n) + n) % n]);
}

const isNote = (st) => st.n !== null && st.n !== NOTE_OFF;

export function applyTool(app, row) {
  const { project: p, ui } = app;
  const ph = p.phrases[ui.phraseId];
  const t = ui.tools;
  if (!ph) return 'NO PHRASE';
  if (row === 6) return duplicatePhrase(app);
  if (row === 0) {
    const pat = euclid(t.hits, 16, t.rot);
    ph.forEach((st, i) => {
      if (pat[i]) { if (!isNote(st)) { st.n = ui.last.note; st.i = ui.last.inst; } }
      else if (isNote(st)) { st.n = null; st.v = null; st.i = null; delete st.len; delete st.notes; }
    });
    return `EUCLID ${t.hits} OF 16${t.rot ? `, TURNED ${t.rot}` : ''}`;
  }
  if (row === 2) { ph.reverse(); return 'PHRASE REVERSED'; }
  if (row === 3) {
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
  if (row === 5) {
    const off = ph.filter((st) => st.micro);
    for (const st of off) st.micro = tighten(st.micro, t.grid ?? 100);
    return off.length ? `${off.length} STEP${off.length > 1 ? 'S' : ''} MOVED ${t.grid ?? 100}% TO THE GRID` : 'EVERY NOTE IS ON THE GRID ALREADY';
  }
  if (row === 4) {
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

export const phtools = {
  help: {
    about: 'TOOLS FOR THE WHOLE PHRASE. EACH ONE IS A SINGLE UNDO STEP.',
    keys: [['RIGHT', 'NOTE PAGE OF THE STEP'], ['UP/DOWN', 'CHOOSE A TOOL'], ['A', 'APPLY'], ['A+LEFT/RIGHT', 'VALUE (ROTATE: MOVE)'], ['A+UP/DOWN', 'EUCLID: TURN'], ['DUPLICATE', 'NEW PHRASE IN NEXT FREE ROW'], ['B', 'BACK TO THE PHRASE']],
  },
  enter(app) { app.ui.tools ??= { row: 0, hits: 5, rot: 0, amount: 4 }; },
  render(app) {
    const { project: p, ui } = app;
    const t = ui.tools ??= { row: 0, hits: 5, rot: 0, amount: 4 };
    const g = new Grid();
    title(g, 'PHRASE TOOLS', hex(ui.phraseId));
    const plan = t.row === 6 ? phraseCopyTarget(app) : null;
    const dest = !plan ? 'COPY' : plan.error ?? ('TO ' + hex(plan.preview[0][0]) + ' ROW ' + plan.r.toString(16).toUpperCase());
    const vals = [`${t.hits} OF 16, TURN ${t.rot}`, '◀ ▶', 'NOW', `±${t.amount * 4}`, keyName(p.key), `${t.grid ?? 100}%`, dest];
    ROWS.forEach((label, i) => {
      const y = 2 + i * 2, cur = t.row === i;
      g.put(0, y, label, cur ? 'h' : 'd').put(11, y, vals[i], cur ? 'i c' : 'h');
      g.zone(0, y, 28, 1, label, `data-tool="${i}"`);
    });
    // the phrase as it is now: ■ note, · empty, ○ off; EUCLID shows its pattern under it
    const ph = p.phrases[ui.phraseId] ?? [];
    g.put(0, 16, 'NOW', 'd');
    ph.forEach((st, i) => g.put(5 + i, 16, st.n === NOTE_OFF ? '○' : isNote(st) ? '■' : '·', isNote(st) ? 'a' : 'd'));
    if (t.row === 0) { g.put(0, 17, 'NEW', 'd').put(22, 17, noteName(ui.last.note), 'h'); euclid(t.hits, 16, t.rot).forEach((h, i) => g.put(5 + i, 17, h ? '■' : '·', h ? 'h' : 'd')); }
    g.put(0, 18, '→ LOCKS AND TIMING OF STEP ' + ui.phrase.row.toString(16).toUpperCase(), 'a').zone(0, 18, 28, 1, 'Locks and timing of this step', 'data-go="step"');
    rightPanel(g, app, 'phrase');
    info(g, app, [[ABOUT[t.row], 'd']]);
    hints(g, t.row === 6 ? [['A','DUPLICATE'],['B','BACK']] : t.row === 1 ? [['A+←→', 'ROTATE'], ['B', 'BACK']] : t.row === 0 ? [['A', 'APPLY'], ['A+←→', 'HITS'], ['A+↑↓', 'TURN']]
      : t.row === 3 || t.row === 5 ? [['A', 'APPLY'], ['A+←→', 'AMOUNT'], ['B', 'BACK']] : [['A', 'APPLY'], ['B', 'BACK']]);
    return g;
  },
  input(app, ev) {
    const t = app.ui.tools;
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'right') { app.goView('step'); return true; }
        if (ev.dir === 'up' || ev.dir === 'down') t.row = (t.row + (ev.dir === 'up' ? ROWS.length - 1 : 1)) % ROWS.length;
        return true;
      case 'edit': {
        const d = ev.dir === 'left' ? -1 : ev.dir === 'right' ? 1 : 0;
        if (t.row === 0 && d) t.hits = clamp(t.hits + d, 1, 16);
        if (t.row === 0 && !d) t.rot = (t.rot + (ev.dir === 'up' ? 1 : 15)) % 16;
        if (t.row === 1 && d) { rotate(app, d); app.msg(`ROTATED ${d > 0 ? 'RIGHT' : 'LEFT'}`); }
        if (t.row === 3 && d) t.amount = clamp(t.amount + d, 1, 15);
        if (t.row === 5 && d) t.grid = clamp((t.grid ?? 100) + 10 * d, 10, 100);
        return true;
      }
      case 'a':
      case 'aDouble':
        if (t.row === 1) { rotate(app, 1); app.msg('ROTATED RIGHT'); return true; }
        app.msg(applyTool(app, t.row));
        return true;
      case 'b': app.go('phrase'); return true;
      default: return false;
    }
  },
};
