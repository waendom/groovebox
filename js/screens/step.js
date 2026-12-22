import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { hex, clamp, noteName, NOTE_MIN, NOTE_MAX } from '../state/notes.js';
import { targets, MAX_NOTES, MAX_LOCKS, SPEEDS, RATES, MODES, strength, tighten } from '../state/steps.js';
import { MOVE, STEP, wrap } from './common.js';
import { instAt } from './tracker.js';
import { limitKey } from '../state/acoustic.js';

const tabs = ['NOTES', 'LOCKS', 'TIMING'];
const names = ['OFFSET', 'LENGTH', 'SPEED', 'QUANTIZE', 'TIGHTEN'];
const tips = ['EARLY - / LATE +   IN 1/96 STEP', 'STEPS IN THIS TRACK CYCLE', 'LOCAL STEPS PER SONG STEP',
  'RECORD AND TIGHTEN STRENGTH', 'EDIT TO QUANTIZE THIS PHRASE ONCE'];
const colX = [[3, 11, 18], [2, 17, 22]];
const gate = len => len ? String(Math.floor(len / 16)) + (len % 16 ? '+' + (len % 16) + '/16' : '') : 'AUTO';

function state(app) {
  const { project: p, ui } = app;
  const c = ui.detail ??= { tab: 0, row: 0, col: 0 };
  app.ensurePhrase(ui.phraseId);
  const ph = p.phrases[ui.phraseId], st = ph[ui.phrase.row], tr = p.tracks[ui.track];
  const id = instAt(app, ph, ui.phrase.row);
  const notes = st.n != null && st.n >= 0 ? [st, ...(st.notes ?? [])] : [];
  const locks = st.locks ?? [];
  const choices = targets(p, ui.track, id, st.n);
  const rows = c.tab === 2 ? names.length : c.tab ? Math.min(MAX_LOCKS, locks.length+1) : Math.min(MAX_NOTES, notes.length+1);
  c.row = clamp(c.row, 0, rows-1);
  if (c.tab === 2 || !(c.tab ? locks : notes)[c.row]) c.col = 0;
  return { c, ph, st, tr, id, notes, locks, choices, rows };
}

export const step = {
  help: {
    about: 'STEP DETAILS. OPT+LEFT/RIGHT SWITCHES NOTES, LOCKS AND TIMING. OPT RETURNS.',
    keys: [['A', 'ADD AT +'], ['A+ARROWS', 'CHANGE VALUE'], ['A+B','REMOVE OR RESET'],
      ['OPT+UP/DOWN','PREV/NEXT STEP'], ['GATE','STEPS + SIXTEENTHS'], ['AUTO','UNTIL NEXT NOTE OR OFF'],
      ['LOCK','ONE STEP'], ['HOLD','UNTIL CHANGED'], ['SLIDE','TO NEXT POINT'], ['TIMING','TRACK CLOCK AND QUANTIZE']],
  },
  enter(app) { app.ui.detail = { tab: 0, row: 0, col: 0 }; },
  /** Does this event change the step? Only an EDIT pressed here counts, not the second tap that opened the page. */
  edits(app, ev) { return ev.type === 'edit' || ev.type === 'del' || (ev.type === 'aUp' && ev.tap && !!app.ui.detail?.pressed); },
  render(app) {
    const { ui, project: p } = app;
    const { c, st, tr, id, notes, locks, choices, rows } = state(app);
    const g = new Grid();
    title(g, 'STEP ' + hex(ui.phrase.row), 'PH ' + hex(ui.phraseId) + ' T' + (ui.track+1));
    tabs.forEach((name, i) => {
      g.put(10*i, 2, name, i === c.tab ? 'i' : 'd');
      g.zone(10*i, 2, 9, 1, name, 'data-step-tab="' + i + '"');
    });
    let tip;
    if (c.tab === 2) {
      const values = [(st.micro > 0 ? '+' : '') + (st.micro ?? 0), (tr.length ?? 16) + ' STEPS',
        RATES[SPEEDS.indexOf(tr.speed ?? 1)] + 'X', strength(p.rec) + '%', 'APPLY'];
      names.forEach((name, i) => {
        g.put(0, 5+i*2, name, 'd').put(13, 5+i*2, values[i], i === c.row ? 'i c' : 'h');
        g.zone(0, 5+i*2, 28, 1, name, 'data-step-cell="' + i + ',0"');
      });
      g.put(0, 16, 'LENGTH / SPEED  TRACK ' + (ui.track+1), 'd');
      tip = tips[c.row];
    } else {
      const x = colX[c.tab];
      const data = c.tab ? locks : notes;
      const labels = c.tab ? ['PARAMETER','VAL','MODE'] : ['PITCH','VEL','GATE'];
      labels.forEach((label,i) => g.put(x[i], 4, label, 'd'));
      for (let r = 0; r < rows; r++) {
        const y = r+6, obj = data[r];
        g.put(0, y, String(r+1), 'd');
        const def = c.tab && obj && choices.find(d => d.key === obj.key);
        const vals = !obj ? [c.tab ? '+ ADD LOCK' : '+ ADD NOTE'] : c.tab ?
          [(def?.label ?? 'UNAVAILABLE').slice(0,13),obj.key === 'pitch' ? String(obj.value-24) : hex(obj.value),obj.mode] :
          [noteName(obj.n),hex(obj.v ?? 127),gate(obj.len)];
        vals.forEach((text, i) => {
          g.put(x[i], y, text, c.row === r && c.col === i ? 'i c' : i ? 'h' : 'a');
          g.zone(x[i], y, !obj ? 16 : (x[i+1] ?? 29)-x[i], 1, text, 'data-step-cell="' + r + ',' + i + '"');
        });
      }
      g.put(0, 16, 'INST ' + hex(id) + ' ' + (p.instruments[id]?.name ?? 'EMPTY').slice(0,17), 'd');
      tip = !data[c.row] ? 'TAP EDIT TO ADD' : c.tab ?
        ['LOCK ONE STEP', 'HOLD UNTIL CHANGED', 'SLIDE TO NEXT POINT'][MODES.indexOf(locks[c.row].mode)] :
        c.col === 2 ? 'STEPS + SIXTEENTHS. AUTO = MONO' : 'EDIT+ARROWS CHANGE. OPT+EDIT DELETE';
    }
    rightPanel(g, app, 'phrase');
    info(g, app, [[tip, 'h']]);
    hints(g, [['B+←→', 'TAB'], ['B+↑↓','STEP'], ['B','BACK']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const { c, ph, st, tr, id, notes, locks, choices, rows } = state(app);
    const [dr, dc] = MOVE[ev.dir] ?? [0,0];
    const d = STEP[ev.dir];
    const reset = ev.type === 'del';
    if (ev.type === 'a' || ev.type === 'aDouble') { c.pressed = true; return true; }
    const tap = ev.type === 'aUp' && ev.tap && c.pressed;
    if (ev.type === 'aUp') c.pressed = false;
    if (ev.type === 'b') { app.go('phrase'); return true; }
    if (ev.type === 'opt') {
      if (dc) Object.assign(c, { tab: wrap(c.tab+dc,3), row:0, col:0 });
      if (dr) ui.phrase.row = wrap(ui.phrase.row+dr,16);
      return true;
    }
    if (ev.type === 'move') {
      c.row = wrap(c.row+dr, rows);
      c.col = clamp(c.col+dc,0,2);
      return true;
    }
    if (!tap && !reset && ev.type !== 'edit') return ['aUp','erase'].includes(ev.type);
    if (c.tab === 2) {
      if (c.row === 4 && tap) {
        for (const row of ph) if (row.micro) row.micro = tighten(row.micro, strength(p.rec));
        app.msg('PHRASE TIMING TIGHTENED');
      }
      if (tap) return true;
      if (c.row === 0) st.micro = reset ? 0 : clamp((st.micro ?? 0)+d,-48,48);
      if (c.row === 1) tr.length = reset ? 16 : clamp((tr.length ?? 16)+d,1,16);
      if (c.row === 2) tr.speed = reset ? 1 : SPEEDS[clamp(SPEEDS.indexOf(tr.speed ?? 1)+Math.sign(d),0,SPEEDS.length-1)];
      if (c.row === 3) p.rec.strength = reset ? 100 : clamp(strength(p.rec)+(dc || -dr*10),0,100);
      return true;
    }
    if (c.tab === 0) {
      const x = notes[c.row];
      const inRange = n => limitKey(p.instruments[id], clamp(n, NOTE_MIN, NOTE_MAX));
      let heard = null;
      if (!x && tap && notes.length < MAX_NOTES) {
        if (!notes.length) Object.assign(st, { n: heard = inRange(ui.last.note), v: ui.last.vol, i: id });
        else {
          st.len ??= 16;
          (st.notes ??= []).push({ n: heard = inRange(notes.at(-1).n + (notes.length % 2 ? 4 : 3)), v: st.v ?? 127, len: st.len });
        }
      } else if (x && reset) {
        if (c.col === 2) { if (x === st) delete st.len; else x.len = 16; }
        else if (c.col === 1) x.v = 127;
        else if (c.row) st.notes.splice(c.row-1,1);
        else if (st.notes?.length) Object.assign(st, st.notes.shift());
        else { st.n = st.v = null; delete st.len; }
        if (!st.notes?.length) delete st.notes;
      } else if (x && !tap) {
        if (c.col === 0) x.n = heard = inRange(x.n+(dc || -dr*12));
        if (c.col === 1) x.v = clamp((x.v ?? 127)+d,0,127);
        if (c.col === 2) x.len = clamp((x.len ?? 16)+d,1,1024);
      }
      if (heard !== null && !app.player.playing) app.engine.preview(id, heard); // as in PHRASE
    } else {
      const x = locks[c.row];
      const available = choices.filter(def => !locks.some(y => x !== y && def.key === y.key));
      if (!x && tap && available.length && locks.length < MAX_LOCKS) {
        const def = available[0];
        (st.locks ??= []).push({ key:def.key, value:def.base, mode:'LOCK' });
      } else if (x && reset) {
        locks.splice(c.row,1);
        if (!locks.length) delete st.locks;
      } else if (x && !tap && available.length) {
        const i = available.findIndex(def => def.key === x.key);
        if (c.col === 0) {
          const def = available[wrap(i+Math.sign(d),available.length)];
          Object.assign(x, { key:def.key, value:def.base });
        }
        if (c.col === 1 && i >= 0) x.value = clamp(x.value+d,0,available[i].max);
        if (c.col === 2) x.mode = MODES[wrap(MODES.indexOf(x.mode)+Math.sign(d),MODES.length)];
      }
    }
    return true;
  },
};
