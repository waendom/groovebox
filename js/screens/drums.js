// LIVE PADS (below INSTRUMENT): play a kit with touch or buttons, roll, record into a track.
import { Grid } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { hex, clamp } from '../state/notes.js';
import { drumTitle } from '../state/schema.js';
import { chOf, FX_DEFS, slotValues, OWN } from '../state/fxdefs.js';
import { fxEncoder, fxNow, setFxCtrl, toggleFxSlot, openFxList } from './fx.js';
import { encoderCompact } from '../ui/knob.js';
import { STEP } from './common.js';
import { chainBars, barOfRow } from '../state/phrases.js';

export const ROLLS = [['1/8', 2], ['1/16', 1], ['1/32', 0.5], ['1/16T', 2 / 3]];
const BAR_X = [5, 9, 14, 19, 25];
const centre = (s, w) => { const l = Math.floor((w - s.length) / 2); return ' '.repeat(l) + s + ' '.repeat(w - s.length - l); };

/** The kit the pads play (and DRUM SYNTH shows): the instrument the cursor highlights when it is a
 *  drum kit, else the drum kit it highlighted last, else the first kit. */
export function padKitId(app) {
  const p = app.project;
  if (p.instruments[app.ui.instId]?.type === 'kit') return app.ui.instId;
  if (p.instruments[app.ui.voiceKit]?.type === 'kit') return app.ui.voiceKit;
  const any = Object.keys(p.instruments).find((k) => p.instruments[k].type === 'kit');
  return any === undefined ? null : Number(any);
}

export function startRoll(app, i) {
  stopRoll(app);
  const kitId = padKitId(app);
  const mult = ROLLS[app.ui.roll][1];
  const v = app.ui.last.vol / 0x7f;
  app.hitPad(kitId, i, v, true);
  app.ui.rolling = setInterval(() => app.hitPad(kitId, i, v * 0.85, true), app.engine.stepDur() * mult * 1000);
}
export function stopRoll(app) { clearInterval(app.ui.rolling); app.ui.rolling = null; }

const FX_X = [0, 14];
const ABBR = { CUTOFF: 'CUT', RESO: 'RES', DRIVE: 'DRV', FEEDBACK: 'FB', DEPTH: 'DPT', RELEASE: 'REL', LEVEL: 'LVL', LENGTH: 'LEN',
  PITCH: 'PIT', SOURCE: 'SRC', AMOUNT: 'AMT', CRACKLE: 'CRK', PATTERN: 'PAT', SPEED: 'SPD', RING: 'RNG' };
const SHORT = (label) => ABBR[label] ?? label.slice(0, 3);

export const pads = {
  help: {
    about: 'PLAY THE KIT, ROLL, RECORD, AND PLAY THE TRACK EFFECTS BELOW, LIKE ON A SAMPLER.',
    keys: [['TAP / A', 'PLAY PAD'], ['A+B (HOLD)', 'ROLL THE PAD'], ['B + TAP (HOLD)', 'ROLL THE TAPPED PAD'],
      ['DOWN', 'ROLL, REC, THEN THE FX'], ['B+LEFT/RIGHT', 'TRACK (FX AND REC)'], ['DRAG KNOBS', 'TURN THE TRACK FX'],
      ['SHIFT+DOWN', 'DRUM SYNTH OF THE PAD'], ['SHIFT+UP', 'INSTRUMENT']],
  },
  render(app) {
    const { ui, project: p } = app;
    const c = ui.pads;
    const kitId = padKitId(app);
    const k = p.instruments[kitId];
    const now = performance.now();
    const g = new Grid();
    // where the playback is: the pad numbers light up step by step (16 pads = 16 steps of a
    // phrase), and BAR shows which phrase of the track's chain is playing
    const ev = ui.play;
    let where = '';
    if (ev) {
      const cid = ev.chains?.[ui.track];
      const bar = ev.mode === 'phrase' ? 'LOOP' : cid === undefined || cid === null ? '-' : `${barOfRow(p, p.chains[cid], ev.crows[ui.track] ?? 0) + ((ev.steps[ui.track] ?? 0) >> 4) + 1}/${chainBars(p, p.chains[cid])}`;
      where = `BAR ${bar}`;
    }
    title(g, 'LIVE PADS', where);
    who(g, app, { inst: kitId });
    k.pads.forEach((pad, i) => {
      const x = (i % 4) * 7;
      const y = 2 + Math.floor(i / 4) * 3;
      const cur = c.zone === 'pads' && i === c.i;
      const lit = now - (ui.flash[i] ?? -1e9) < 130;
      const [tl, tr, bl, br, hz, vt] = cur ? ['╔', '╗', '╚', '╝', '═', '║'] : ['┌', '┐', '└', '┘', '─', '│'];
      const bc = cur ? 'h' : 'd';
      const num = String(i + 1).padStart(2, '0');
      g.put(x, y, tl + num + hz.repeat(1) + (pad.route ? 'DR' : hz.repeat(2)) + tr, bc);
      g.put(x, y + 1, vt, bc).put(x + 6, y + 1, vt, bc).put(x + 1, y + 1, centre(pad.name.slice(0, 5), 5), lit ? 'i' : 'h');
      g.put(x, y + 2, bl + hz.repeat(5) + br, bc);
      if (ev && ev.step === i) g.put(x + 1, y, num, 'i');
      g.zone(x, y, 7, 3, `Pad ${i + 1} ${pad.name}`, `data-pad="${i}"`);
    });
    g.put(0, 14, 'ROLL', 'd');
    ROLLS.forEach(([label], i) => {
      g.put(BAR_X[i], 14, label, ui.roll === i ? 'i' : c.zone === 'bar' && c.item === i ? 'h' : '');
      if (c.zone === 'bar' && c.item === i) g.put(BAR_X[i] - 1, 14, '▶', 'a');
    });
    g.put(BAR_X[4], 14, 'REC', ui.rec ? 'i r' : c.zone === 'bar' && c.item === 4 ? 'h' : 'd');
    if (c.zone === 'bar' && c.item === 4) g.put(BAR_X[4] - 1, 14, '▶', 'a');
    // the current track's two effects, SP style
    const ch = chOf(ui.track);
    p.fx[ch].slots.slice(0, OWN).forEach((slot, s) => {
      const x = FX_X[s];
      const def = FX_DEFS[slot.type];
      const head = c.zone === 'fx' && c.fx === s * 4;
      g.put(x, 15, 'AB'[s], head ? 'i c' : 'h').put(x + 1, 15, slot.on ? '●' : '○', slot.on ? 'h' : 'd').put(x + 2, 15, def.name.slice(0, 11), slot.on ? 'h' : 'd');
      g.zone(x, 15, 2, 1, `Slot ${'AB'[s]} on or off`, `data-fxslot="${s}" data-fxc="${ch}"`);
      g.zone(x + 2, 15, 11, 1, `Choose effect for slot ${'AB'[s]}`, `data-fxlist="${s}" data-fxc="${ch}"`);
      for (let i = 0; i < 3; i++) {
        const d = fxEncoder(app, ch, s, i, c.zone === 'fx' && c.fx === s * 4 + 1 + i, () => { c.zone = 'fx'; c.fx = s * 4 + 1 + i; });
        d.label = SHORT(d.label);
        encoderCompact(g, x + i * 4 + (i ? 1 : 0), 16, d);
      }
    });
    rightPanel(g, app, 'pads');
    const pad = k.pads[c.i];
    if (c.zone === 'fx') {
      const s = c.fx < 4 ? 0 : 1;
      const slot = p.fx[ch].slots[s];
      const def = FX_DEFS[slot.type];
      if (c.fx % 4 === 0) info(g, app, [[`T${ui.track + 1} FX ${'AB'[s]} `, 'd'], [def.name, 'h'], [slot.on ? ' ON' : ' OFF', 'd']]);
      else { const cd = def.ctrl[c.fx % 4 - 1]; info(g, app, [[`${def.name} `, 'd'], [`${cd.label} `, ''], [String(cd.fmt(slotValues(slot)[c.fx % 4 - 1])), 'h']]); }
      hints(g, c.fx % 4 === 0 ? [['A', 'ON/OFF'], ['A+↑↓', 'LIST'], ['←→', 'NEXT'], ['↑', 'ROLL']] : [['A+←→', 'TURN'], ['A+↑↓', 'x16'], ['B+←→', 'TRACK']]);
    } else {
      info(g, app, c.zone === 'bar' ? [[c.item === 4 ? `REC WRITES HITS INTO TRACK ${ui.track + 1} WHILE PLAYING` : 'ROLL RATE FOR EDIT+OPT AND OPT+TAP', 'd']]
        : [[`PAD ${c.i + 1} ${pad.name}`, 'h'], [`  ${drumTitle(pad.model)}${pad.route ? '  DRY' : ''}`, 'd']]);
      hints(g, c.zone === 'bar' ? [['A', 'SELECT'], ['←→', 'ITEM'], ['↓', 'FX']] : [['TAP', 'PLAY'], ['A+B', 'ROLL'], ['SHIFT+↓', 'SYNTH']]);
    }
    return g;
  },
  input(app, ev) {
    const { ui, project: p, engine } = app;
    const c = ui.pads;
    c.zone ??= 'pads';
    if (c.zone === 'fx') return fxStripInput(app, ev);
    switch (ev.type) {
      case 'move':
        if (c.zone === 'bar') {
          if (ev.dir === 'up') c.zone = 'pads';
          else if (ev.dir === 'down') { c.zone = 'fx'; c.fx ??= 0; }
          else c.item = clamp(c.item + (ev.dir === 'left' ? -1 : 1), 0, 4);
        } else {
          const r = Math.floor(c.i / 4), col = c.i % 4;
          if (ev.dir === 'down' && r === 3) { c.zone = 'bar'; c.item = Math.min(4, col + 1); return true; }
          const nr = clamp(r + (ev.dir === 'up' ? -1 : ev.dir === 'down' ? 1 : 0), 0, 3);
          const nc = clamp(col + (ev.dir === 'left' ? -1 : ev.dir === 'right' ? 1 : 0), 0, 3);
          c.i = nr * 4 + nc;
        }
        return true;
      case 'opt':
        if (ev.dir === 'left' || ev.dir === 'right') { app.setTrack(clamp(ui.track + (ev.dir === 'left' ? -1 : 1), 0, p.tracks.length - 1)); app.msg(`TRACK ${ui.track + 1}: PADS PLAY THROUGH ITS FX, REC WRITES HERE`); }
        return true;
      case 'a':
        if (c.zone === 'pads') app.hitPad(padKitId(app), c.i, null, true);
        else if (c.item === 4) app.toggleRec();
        else ui.roll = c.item;
        return true;
      case 'del': if (c.zone === 'pads') startRoll(app, c.i); return true;
      case 'aUp': stopRoll(app); return true;
      default: return false;
    }
  },
};

function fxStripInput(app, ev) {
  const { ui, project: p, engine } = app;
  const c = ui.pads;
  const ch = chOf(ui.track);
  const s = c.fx < 4 ? 0 : 1;
  const slot = p.fx[ch].slots[s];
  const knob = c.fx % 4 - 1;
  switch (ev.type) {
    case 'move':
      if (ev.dir === 'up') c.zone = 'bar';
      else if (ev.dir === 'left' || ev.dir === 'right') c.fx = clamp(c.fx + (ev.dir === 'left' ? -1 : 1), 0, 7);
      return true;
    case 'opt':
      if (ev.dir === 'left' || ev.dir === 'right') app.setTrack(clamp(ui.track + (ev.dir === 'left' ? -1 : 1), 0, p.tracks.length - 1));
      return true;
    case 'a': engine.unlock(); if (knob >= 0 && slot.on) engine.retrigger(ch, s); return true;
    case 'aUp':
      if (ev.tap && knob < 0) { app.snapshot(); toggleFxSlot(app, ch, s); }
      return true;
    case 'edit':
      engine.unlock();
      if (knob < 0) {
        if (ev.dir === 'up' || ev.dir === 'down') { ui.fxCh = ch; openFxList(app, s, 'pads'); }
        return true;
      }
      {
        const cd = FX_DEFS[slot.type].ctrl[knob];
        setFxCtrl(app, ch, s, knob, fxNow(app, ch, s, knob) + (cd.enumLabels || cd.max < 16 ? Math.sign(STEP[ev.dir]) : STEP[ev.dir]));
      }
      return true;
    default: return false;
  }
}
