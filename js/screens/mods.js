import { ARTICULATORS } from '../audio/pm/articulators.js';
import { auditionKey } from '../state/acoustic.js';
import { acousticParams } from '../state/schema.js';
// MODS (above INSTRUMENT, like the M8's instrument modulation view): four modulators for the
// instrument, laid out 2 x 2. Each has a type, a destination, an amount and its own settings.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import {
  MOD_TYPES, MOD_TYPE_ORDER, MOD_DESTS, MOD_DEST_NAMES, amtFmt, modSlot, defaultMods,
} from '../state/mods.js';
import { clone } from '../state/presets.js';
import { wrap, STEP } from './common.js';
import { TYPE_NAMES } from './instrument.js';

const CELL = [[0, 2], [15, 2], [0, 11], [15, 11]]; // x, y of the four modulators
const ABOUT = {
  off: 'NOT IN USE. EDIT+←→ CHOOSES A TYPE',
  ahd: 'EVERY NOTE: RISES, HOLDS, THEN FADES',
  adsr: 'LIKE AHD, BUT HOLDS UNTIL THE NOTE ENDS',
  drum: 'A SHARP PEAK, THEN A SHORT FADE',
  lfo: 'A WAVE THAT REPEATS IN TIME WITH THE SONG',
  trig: 'STARTED BY THE NOTES OF ANOTHER TRACK',
  track: 'FOLLOWS THE PITCH OR VOLUME OF THE NOTE',
};
function destinations(inst) {
  if (inst?.type === 'singer') return MOD_DESTS.concat(['breath', 'tension', 'bright', 'size', 'rough', 'vib']);
  if (inst?.type === 'grain') return MOD_DESTS.concat(['pos', 'size', 'dens', 'spray']);
  if (inst?.type !== 'acoustic' && inst?.type !== 'choir') return MOD_DESTS;
  const defs = acousticParams(inst.p.model);
  return MOD_DESTS.concat(['body', 'pressure', ...ARTICULATORS.map(([k])=>k)].filter(k => !(inst.type === 'choir' && k === 'direct') && defs.some(d => d.k === k)));
}
const DEST_ABOUT = {
  ...Object.fromEntries(ARTICULATORS.map(([k,,,tip])=>[k,tip])),
  body: 'RESONANCE OF THE BODY', pressure: 'BOW, BREATH OR TREMOLO',
  volume: '+ FOLLOWS THE SHAPE, - TURNS DOWN', pitch: '100% = 2 OCTAVES', cutoff: '100% = 5 OCTAVES',
  reso: 'MORE OR LESS RESONANCE', pan: 'LEFT / RIGHT', modamt: 'STRENGTH OF THE NEXT MODULATOR',
};

const rowsOf = (m) => 3 + MOD_TYPES[m.type].params.length;
const currentInst = (app) => app.project.instruments[app.ui.instId];
const instIds = (p) => Object.keys(p.instruments).map(Number).filter((x) => x > 0 && x < 256).sort((a, b) => a - b);

function slots(app) {
  const inst = currentInst(app);
  if (!inst) return null;
  if (!Array.isArray(inst.mods) || inst.mods.length !== 4) inst.mods = defaultMods();
  return inst.mods;
}

function rowText(m, r) {
  if (r === 0) return ['', MOD_TYPES[m.type].name];
  if (r === 1) return ['DEST', MOD_DEST_NAMES[m.dest]];
  if (r === 2) return ['AMT', amtFmt(m.amt)];
  const d = MOD_TYPES[m.type].params[r - 3];
  return [d.label, String(d.fmt(m.p[d.k]))];
}

export const mods = {
  help: {
    about: 'FOUR MODULATORS THAT MOVE KNOBS OF THIS SOUND BY THEMSELVES: VIBRATO, FILTER SWEEPS, PUMPING.',
    keys: [['A+LEFT/RIGHT', 'CHANGE TYPE, TARGET, VALUE'], ['A+UP/DOWN', 'IN BIG STEPS'], ['A+B ON TYPE', 'TURN THE MODULATOR OFF'],
      ['TRIG ENV, VOLUME, -', 'SIDECHAIN PUMPING'], ['SHIFT+B / SHIFT+A', 'COPY / PASTE'], ['B+LEFT/RIGHT', 'PREV/NEXT INSTRUMENT'], ['SHIFT+DOWN', 'INSTRUMENT']],
  },
  render(app) {
    const { ui } = app;
    const c = ui.mods;
    const g = new Grid();
    const inst = currentInst(app);
    title(g, 'MODS', inst ? `${hex(ui.instId)} ${inst.name}` : `${hex(ui.instId)} EMPTY`);
    who(g, app, { inst: false });
    rightPanel(g, app, 'mods');
    if (!inst) {
      g.put(0, 3, 'NO INSTRUMENT HERE. MAKE ONE', 'd').put(0, 4, 'ON INST (SHIFT+DOWN).', 'd');
      hints(g, [['SHIFT+↓', 'INST'], ['B+←→', 'INSTRUMENT']]);
      return g;
    }
    const list = slots(app);
    c.row = clamp(c.row, 0, rowsOf(list[c.slot]) - 1);
    list.forEach((m, i) => {
      const [x, y] = CELL[i];
      const on = m.type !== 'off';
      for (let r = 0; r < rowsOf(m); r++) {
        const cur = c.slot === i && c.row === r;
        const [label, val] = rowText(m, r);
        if (r === 0) {
          g.put(x, y, String(i + 1), c.slot === i ? (on ? 'a b' : 'h b') : on ? 'a' : 'd').put(x + 2, y, val, cur ? 'i c' : on ? 'h' : 'd');
          continue;
        }
        if (!on) continue;
        g.put(x, y + r, label, cur ? 'h b' : 'd').put(x + 6, y + r, val.slice(0, 7), cur ? 'i c' : '');
      }
    });
    g.put(0, 10, '─'.repeat(29), 'd');
    const m = list[c.slot];
    if (c.row === 0) info(g, app, [[`${c.slot + 1} `, 'a'], [ABOUT[m.type], 'd']]);
    else if (c.row === 1) info(g, app, [[`${MOD_DEST_NAMES[m.dest]}: `, 'h'], [DEST_ABOUT[m.dest], 'd']]);
    else if (c.row === 2) info(g, app, [['AMOUNT ', 'd'], [amtFmt(m.amt), 'h'], ['  MINUS: THE OTHER WAY', 'd']]);
    else {
      const d = MOD_TYPES[m.type].params[c.row - 3];
      info(g, app, [[`${MOD_TYPES[m.type].name} `, 'd'], [`${d.label} `, ''], [String(d.fmt(m.p[d.k])), 'h']]);
    }
    hints(g, [['A+←→', 'SET'], ['A+↑↓', 'x16'], ['B+←→', 'INST'], ['A+B', 'OFF']]);
    return g;
  },
  input(app, ev) {
    const { ui, engine } = app;
    const c = ui.mods;
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) {
      const ids = instIds(app.project);
      const i = ids.indexOf(ui.instId);
      if (ids.length) ui.instId = ids[wrap((i < 0 ? 0 : i) + (ev.dir === 'left' ? -1 : 1), ids.length)];
      return true;
    }
    const list = slots(app);
    if (!list) return false;
    const m = list[c.slot];
    const changed = (structural) => { engine.modsChanged(ui.instId, structural); return true; };
    switch (ev.type) {
      case 'move': {
        const rows = rowsOf(m);
        if (ev.dir === 'left' || ev.dir === 'right') {
          const ns = c.slot ^ 1;
          c.slot = ns;
          c.row = Math.min(c.row, rowsOf(list[ns]) - 1);
        } else if (ev.dir === 'down') {
          if (c.row < rows - 1 && m.type !== 'off') c.row++;
          else { c.slot = (c.slot + 2) % 4; c.row = 0; }
        } else if (c.row > 0) c.row--;
        else { c.slot = (c.slot + 2) % 4; c.row = list[c.slot].type === 'off' ? 0 : rowsOf(list[c.slot]) - 1; }
        return true;
      }
      case 'edit': {
        const s = Math.sign(STEP[ev.dir]);
        if (c.row === 0) { m.type = MOD_TYPE_ORDER[wrap(MOD_TYPE_ORDER.indexOf(m.type) + s, MOD_TYPE_ORDER.length)]; return changed(true); }
        if (c.row === 1) { const dest = destinations(currentInst(app)); m.dest = dest[wrap(dest.indexOf(m.dest) + s, dest.length)]; return changed(true); }
        if (c.row === 2) { const was = m.amt; m.amt = clamp(m.amt + STEP[ev.dir], 0, 255); return changed((was === 128) !== (m.amt === 128)); }
        const d = MOD_TYPES[m.type].params[c.row - 3];
        const step = d.enumLabels || d.max < 16 ? s : STEP[ev.dir];
        m.p[d.k] = clamp(m.p[d.k] + step, 0, d.max);
        return changed(m.type === 'lfo' && d.k !== 'rate');
      }
      case 'del':
        if (c.row === 0) { m.type = 'off'; return changed(true); }
        if (c.row === 2) { m.amt = 128; return changed(true); }
        return true;
      case 'selToggle': ui.clipMod = clone(m); app.msg(`MODULATOR ${c.slot + 1} COPIED`); return true;
      case 'paste':
        if (!ui.clipMod) { app.msg('NOTHING TO PASTE'); return true; }
        list[c.slot] = { ...modSlot(), ...clone(ui.clipMod) };
        app.msg(`PASTED INTO MODULATOR ${c.slot + 1}`);
        return changed(true);
      case 'a':
        if (currentInst(app)?.type === 'kit') app.hitPad(ui.instId, ui.pad);
        else engine.preview(ui.instId, auditionKey(currentInst(app), ['sampler', 'grain'].includes(currentInst(app)?.type) ? 60 : 48));
        return true;
      default: return false;
    }
  },
};
export { TYPE_NAMES };
