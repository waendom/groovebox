// FX (tab and below MIXER): two effect slots on every track, the master and the live input,
// played with encoders. Knob moves can be recorded into the phrase (curves).
// FX LIST: pick an effect for a slot.  MIXER (below SONG): track levels, master.
import { Grid, bar } from '../ui/grid.js';
import { rightPanel, info, hints, title } from '../ui/panel.js';
import { paramRows, editParam, PARAM_HINTS } from '../ui/params.js';
import { encoder } from '../ui/knob.js';
import { hex, clamp } from '../state/notes.js';
import { MASTER_PARAMS, conv } from '../state/schema.js';
import { FX_DEFS, FX_ORDER, MASTER_CH, INPUT_CH, CHANNELS, slotValues, fxDefaults, chLabel, motionLabel } from '../state/fxdefs.js';
import { phraseOfChannel } from '../state/motion.js';
import { fxMoves, dropCurve } from '../state/curves.js';
import { clone } from '../state/presets.js';
import { wrap, STEP } from './common.js';

const BIPOLAR = new Set(['eq']);

export function setFxCtrl(app, c, s, i, v) {
  const slot = app.project.fx[c].slots[s];
  const def = FX_DEFS[slot.type].ctrl[i];
  const val = clamp(Math.round(v), 0, def.max);
  if (val === fxNow(app, c, s, i) && val === slotValues(slot)[i]) return;
  const was = slotValues(slot)[i];
  app.engine.setFxValue(c, s, i, val);
  app.onFxEdit?.(c, s, i, val, was);
}
export function toggleFxSlot(app, c, s) {
  const slot = app.project.fx[c].slots[s];
  slot.on = !slot.on;
  app.engine.applySlot(c, s);
  app.onFxToggle?.(c, s, slot.on);
  app.msg(`${chLabel(c)} FX ${'AB'[s]} ${FX_DEFS[slot.type].name} ${slot.on ? 'ON' : 'OFF'}`);
}
function setType(app, c, s, type) {
  const slot = app.project.fx[c].slots[s];
  slot.type = type;
  slotValues(slot);
  app.engine.applySlot(c, s);
}
export function openFxList(app, s, back = 'fx') {
  const slot = app.project.fx[app.ui.fxCh].slots[s];
  app.ui.fxlist = { slot: s, row: FX_ORDER.indexOf(slot.type), top: 0, back };
  app.go('fxlist');
}

const fxKey = (app, c, s, i) => `fx.${s}.${app.project.fx[c].slots[s].type}.${i}`;
/** Where a control stands: moved by a curve while playing, else as set. */
export const fxNow = (app, c, s, i) => (c < 8 ? app.liveKnob?.(c, fxKey(app, c, s, i)) : null) ?? slotValues(app.project.fx[c].slots[s])[i];
/** Encoder definition for one effect control (used here and in the pads view). */
export function fxEncoder(app, c, s, i, active, onFocus) {
  const slot = app.project.fx[c].slots[s];
  const cd = FX_DEFS[slot.type].ctrl[i];
  const key = fxKey(app, c, s, i);
  return {
    label: cd.label, max: cd.max, fmt: cd.fmt, active, dim: !slot.on, bipolar: BIPOLAR.has(slot.type),
    mark: c < 8 && app.knobMoves?.(c, key) ? '~' : '',
    get: () => fxNow(app, c, s, i),
    set: (v) => setFxCtrl(app, c, s, i, v),
    focus: onFocus,
    touch: { c, s, i, key, inst: null },
  };
}

const HEAD_Y = [2, 8];
const rowsOf = (c) => (c === MASTER_CH ? 4 : 5);

/* ================= FX ================= */
export const fx = {
  help: {
    about: 'TWO EFFECTS PER TRACK, ON THE MASTER AND THE INPUT. DRAG A KNOB TO TURN IT.',
    keys: [['A ON A/B', 'EFFECT ON/OFF'], ['A+LEFT/RIGHT', 'NEXT EFFECT / TURN KNOB'], ['A+UP/DOWN', 'EFFECT LIST / KNOB x16'],
      ['B+LEFT/RIGHT', 'TRACK, MASTER, INPUT'], ['DRAG KNOB', 'TURN IT BY TOUCH'], ['REC + PLAY', 'KNOB MOVES ARE RECORDED'],
      ['A+B ON KNOB', 'ERASE ITS CURVE (~)'], ['SHIFT+B / SHIFT+A', 'COPY / PASTE SLOT']],
  },
  enter(app, from) {
    if (from === 'fxlist' || from === 'fx') return;
    app.ui.fxCh = from === 'mixer' && app.ui.mixer.row >= 8 ? MASTER_CH : app.ui.track;
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.fxCh;
    const cur = ui.fx;
    cur.row = clamp(cur.row, 0, rowsOf(c) - 1);
    const g = new Grid();
    title(g, 'FX', c < 8 ? `T${c + 1} ${p.tracks[c].name}` : chLabel(c));
    g.put(0, 1, 'CH', 'd');
    for (let i = 0; i < CHANNELS; i++) {
      const lbl = i === MASTER_CH ? 'M' : i === INPUT_CH ? 'IN' : String(i + 1);
      const x = 3 + i * 2;
      const any = p.fx[i].slots.some((sl) => sl.on);
      g.put(x, 1, lbl, i === c ? 'i' : any ? 'h' : 'd');
      g.zone(x, 1, lbl.length, 1, `Effects of ${chLabel(i)}`, `data-fxch="${i}"`);
    }
    p.fx[c].slots.forEach((slot, s) => {
      const y = HEAD_Y[s];
      const def = FX_DEFS[slot.type];
      const head = cur.row === s * 2;
      g.put(0, y, 'AB'[s], head ? 'i c' : 'h').put(2, y, slot.on ? '●' : '○', slot.on ? 'h' : 'd');
      g.put(4, y, def.name, head ? 'i c' : cur.row === s * 2 + 1 ? 'h b' : slot.on ? 'h' : '');
      g.put(25, y, slot.on ? ' ON' : 'OFF', slot.on ? 'i' : 'd');
      g.zone(0, y, 4, 1, `Slot ${'AB'[s]} on or off`, `data-fxslot="${s}" data-fxc="${c}"`);
      g.zone(4, y, 20, 1, `Choose effect for slot ${'AB'[s]}`, `data-fxlist="${s}" data-fxc="${c}"`);
      g.zone(24, y, 4, 1, `Slot ${'AB'[s]} on or off`, `data-fxslot="${s}" data-fxc="${c}"`);
      for (let i = 0; i < 3; i++) {
        encoder(g, i * 9, y + 1, 9, fxEncoder(app, c, s, i, cur.row === s * 2 + 1 && cur.col === i, () => { cur.row = s * 2 + 1; cur.col = i; }));
      }
    });
    // bottom row: motion (tracks) or the input switch (input channel)
    const pid = phraseOfChannel(app, c);
    if (c < 8) {
      const on = !!p.rec.motion;
      const sel = (k) => cur.row === 4 && cur.col === k;
      g.put(0, 14, 'CURVES', 'd').put(7, 14, on ? ' REC ON ' : ' REC OFF', sel(0) ? 'i c' : on ? 'h' : 'd').put(17, 14, ' ERASE ', sel(1) ? 'i c' : '');
      g.zone(7, 14, 8, 1, 'Recording knob moves on or off', 'data-fxmotion="0"');
      g.zone(17, 14, 7, 1, 'Erase the curves of these effects', 'data-fxmotion="1"');
      const lanes = pid === null ? [] : fxMoves(p, pid, c);
      g.put(0, 15, pid === null ? 'NO PHRASE ON THIS TRACK HERE' : `PHRASE ${hex(pid)}: ${lanes.length ? lanes.map(motionLabel).join(' ') : 'NO CURVES'}`, lanes.length ? 'a' : 'd');
      g.put(0, 16, app.ui.rec && app.player.playing && on ? 'RECORDING KNOB MOVES' : 'REC + PLAY RECORDS KNOBS', app.ui.rec && app.player.playing && on ? 'r' : 'd');
    } else if (c === INPUT_CH) {
      const open = app.engine.inputOpen;
      const sel = (k) => cur.row === 4 && cur.col === k;
      g.put(0, 14, 'INPUT', 'd').put(7, 14, open ? ' OPEN ' : ' CLOSED', sel(0) ? 'i c' : open ? 'h' : 'd').put(15, 14, p.input.monitor ? ' MONITOR ON ' : ' MONITOR OFF', sel(1) ? 'i c' : p.input.monitor ? 'h' : 'd');
      g.zone(7, 14, 7, 1, 'Open the audio input', 'data-fxinput="0"');
      g.zone(15, 14, 12, 1, 'Monitor the input', 'data-fxinput="1"');
      g.put(0, 15, 'MIC OR LINE IN, THRU A AND B', 'd').put(0, 16, 'SAMPLE IT: INST > SAMPLES', 'd');
    } else g.put(0, 15, 'AFTER ALL TRACKS, BEFORE THE', 'd').put(0, 16, 'MIXER COMPRESSOR AND REVERB', 'd');
    rightPanel(g, app, 'fx');
    const s = cur.row < 2 ? 0 : 1;
    const slot = p.fx[c].slots[s];
    const def = FX_DEFS[slot.type];
    if (cur.row === 4) {
      info(g, app, [[c === INPUT_CH ? (cur.col ? 'HEAR THE INPUT. USE HEADPHONES' : 'ASKS FOR THE MICROPHONE / LINE IN') : (cur.col ? 'ERASE BOTH EFFECTS\' CURVES IN THE PHRASE' : 'RECORD KNOB MOVES WHILE REC AND PLAYING'), 'd']]);
      hints(g, [['A', cur.col ? (c === INPUT_CH ? 'MONITOR' : 'ERASE') : 'SWITCH'], ['←→', 'CHOOSE'], ['B+←→', 'TRACK']]);
    } else if (cur.row % 2 === 0) {
      info(g, app, [[slot.type === 'sidechain' ? `DUCKS WHEN T${slotValues(slot)[0] + 1} PLAYS A NOTE` : def.about, 'd']]);
      hints(g, [['A', slot.on ? 'OFF' : 'ON'], ['A+←→', 'FX'], ['B+←→', 'TRACK'], ['A+↑↓', 'LIST']]);
    } else {
      const cd = def.ctrl[cur.col];
      info(g, app, [[`${'AB'[s]} ${def.name} `, 'd'], [`${cd.label} `, ''], [String(cd.fmt(fxNow(app, c, s, cur.col))), 'h']]);
      hints(g, [['A+←→', 'TURN'], ['A+↑↓', 'x16'], ['A+B', 'ERASE ~'], ['B+←→', 'TRACK']]);
    }
    return g;
  },
  input(app, ev) {
    const { project: p, ui, engine } = app;
    const c = ui.fxCh;
    const cur = ui.fx;
    const s = cur.row < 2 ? 0 : 1;
    const slot = p.fx[c].slots[s];
    const head = cur.row % 2 === 0 && cur.row < 4;
    const knobs = cur.row === 1 || cur.row === 3;
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') cur.row = wrap(cur.row + (ev.dir === 'up' ? -1 : 1), rowsOf(c));
        else if (knobs) cur.col = clamp(cur.col + (ev.dir === 'left' ? -1 : 1), 0, 2);
        else if (cur.row === 4) cur.col = clamp(cur.col + (ev.dir === 'left' ? -1 : 1), 0, 1);
        return true;
      case 'opt':
        if (ev.dir === 'left' || ev.dir === 'right') {
          ui.fxCh = wrap(c + (ev.dir === 'left' ? -1 : 1), CHANNELS);
          if (ui.fxCh < 8) app.setTrack(ui.fxCh);
        } else cur.row = ev.dir === 'up' ? 0 : 2;
        return true;
      case 'a':
        engine.unlock();
        if (knobs && slot.on) engine.retrigger(c, s);
        if (cur.row === 4) bottomAction(app, c, cur.col);
        return true;
      case 'aUp':
        // on release, so A+LEFT/RIGHT (next effect) does not switch the slot as well
        if (ev.tap && head) { app.snapshot(); toggleFxSlot(app, c, s); return true; }
        return false;
      case 'edit':
        engine.unlock();
        if (head) {
          if (ev.dir === 'up' || ev.dir === 'down') { openFxList(app, s); return true; }
          setType(app, c, s, FX_ORDER[wrap(FX_ORDER.indexOf(slot.type) + (ev.dir === 'left' ? -1 : 1), FX_ORDER.length)]);
          return true;
        }
        if (knobs) {
          const cd = FX_DEFS[slot.type].ctrl[cur.col];
          const step = cd.enumLabels || cd.max < 16 ? Math.sign(STEP[ev.dir]) : STEP[ev.dir];
          setFxCtrl(app, c, s, cur.col, fxNow(app, c, s, cur.col) + step);
        }
        return true;
      case 'del':
        if (knobs) {
          const pid = phraseOfChannel(app, c);
          if (c < 8 && pid !== null && dropCurve(p, pid, fxKey(app, c, s, cur.col), null)) app.msg(`CURVE ${'AB'[s]}${cur.col + 1} ERASED IN PHRASE ${hex(pid)}`);
          else app.msg('NO CURVE TO ERASE HERE');
          return true;
        }
        if (head) {
          slot.params[slot.type] = fxDefaults(slot.type);
          fxDefaults(slot.type).forEach((v, i) => engine.setFxValue(c, s, i, v));
          app.msg(`${FX_DEFS[slot.type].name}: CONTROLS RESET`);
        }
        return true;
      case 'selToggle':
        ui.clipFx = clone(slot);
        app.msg(`COPIED FX ${'AB'[s]} ${FX_DEFS[slot.type].name}`);
        return true;
      case 'paste':
        if (!ui.clipFx) { app.msg('NOTHING TO PASTE'); return true; }
        p.fx[c].slots[s] = clone(ui.clipFx);
        if (engine.ch) engine.applySlot(c, s);
        app.msg('FX PASTED');
        return true;
      default: return false;
    }
  },
};

export function bottomAction(app, c, col) {
  const { project: p, engine } = app;
  if (c === INPUT_CH) {
    if (col === 1) { p.input.monitor = p.input.monitor ? 0 : 1; engine.updateInput(); app.msg(`INPUT MONITOR ${p.input.monitor ? 'ON' : 'OFF'}`); return; }
    if (engine.inputOpen) { engine.closeInput(); app.msg('INPUT CLOSED'); return; }
    app.msg('OPENING INPUT...');
    engine.openInput().then(() => { app.msg('INPUT OPEN. USE HEADPHONES'); app.dirty(); })
      .catch(() => { app.msg('NO INPUT: MICROPHONE BLOCKED OR MISSING'); app.dirty(); });
    return;
  }
  if (c > 7) return;
  if (col === 0) { p.rec.motion = p.rec.motion ? 0 : 1; app.msg(`KNOB RECORDING ${p.rec.motion ? 'ON' : 'OFF'}`); return; }
  const pid = phraseOfChannel(app, c);
  const lanes = pid === null ? [] : fxMoves(p, pid, c);
  if (lanes.length) { app.snapshot(); for (const id of lanes) dropCurve(p, pid, fxKey(app, c, 'AB'.indexOf(id[0]), id[1]), null); app.msg(`CURVES ERASED IN PHRASE ${hex(pid)}`); }
  else app.msg('NO CURVES TO ERASE HERE');
}

/* ================= FX LIST ================= */
export const fxlist = {
  help: {
    about: 'EVERY EFFECT, GROUPED BY KIND. THE ONE YOU PICK GOES INTO THE SLOT.',
    keys: [['UP/DOWN', 'CHOOSE'], ['B+UP/DOWN', 'NEXT GROUP'], ['A', 'USE THIS EFFECT'], ['B', 'BACK WITHOUT CHANGE']],
  },
  render(app) {
    const { project: p, ui } = app;
    const L = ui.fxlist;
    const c = ui.fxCh;
    if (L.row < L.top) L.top = L.row;
    if (L.row > L.top + 15) L.top = L.row - 15;
    const g = new Grid();
    title(g, 'FX/EFFECTS', `${chLabel(c)} SLOT ${'AB'[L.slot]}`);
    const curType = p.fx[c].slots[L.slot].type;
    for (let i = 0; i < 16; i++) {
      const r = L.top + i;
      const id = FX_ORDER[r];
      if (!id) break;
      const d = FX_DEFS[id];
      const y = 2 + i;
      const first = r === 0 || FX_DEFS[FX_ORDER[r - 1]].cat !== d.cat;
      if (first) g.put(0, y, d.cat, 'd');
      g.put(8, y, d.name.padEnd(13), r === L.row ? 'i c' : id === curType ? 'h' : '');
      if (id === curType) g.put(22, y, '◀', 'a');
      g.zone(8, y, 14, 1, `Use ${d.name}`, `data-pick="${r}"`);
    }
    if (L.top + 16 < FX_ORDER.length) g.put(8, 18, `▼ ${FX_ORDER.length - L.top - 16} MORE`, 'd');
    rightPanel(g, app, 'fxlist');
    info(g, app, [[FX_DEFS[FX_ORDER[L.row]].about, 'd']]);
    hints(g, [['↑↓', 'PICK'], ['A', 'USE'], ['B+↑↓', 'GROUP']]);
    return g;
  },
  input(app, ev) {
    const L = app.ui.fxlist;
    switch (ev.type) {
      case 'move': if (ev.dir === 'up' || ev.dir === 'down') L.row = wrap(L.row + (ev.dir === 'up' ? -1 : 1), FX_ORDER.length); return true;
      case 'edit': if (ev.dir === 'up' || ev.dir === 'down') L.row = wrap(L.row + (ev.dir === 'up' ? -1 : 1), FX_ORDER.length); return true;
      case 'opt': {
        if (ev.dir !== 'up' && ev.dir !== 'down') return true;
        const cats = FX_ORDER.map((id) => FX_DEFS[id].cat);
        const starts = cats.map((cat, i) => (i === 0 || cats[i - 1] !== cat ? i : -1)).filter((i) => i >= 0);
        const cur = starts.filter((i) => i <= L.row).pop();
        const k = starts.indexOf(cur);
        L.row = starts[wrap(k + (ev.dir === 'down' ? 1 : -1), starts.length)];
        return true;
      }
      case 'a': pickFx(app, L.row); return true;
      case 'b': app.go(L.back ?? 'fx'); return true;
      default: return false;
    }
  },
};
export function pickFx(app, r) {
  const L = app.ui.fxlist;
  app.engine.unlock();
  setType(app, app.ui.fxCh, L.slot, FX_ORDER[r]);
  if (!L.back || L.back === 'fx') app.ui.fx.row = L.slot * 2;
  app.msg(`SLOT ${'AB'[L.slot]}: ${FX_DEFS[FX_ORDER[r]].name}`);
  app.go(L.back ?? 'fx');
}

/* ================= MIXER ================= */
export const mixer = {
  help: {
    about: 'TRACK LEVELS, MUTE, SOLO AND FX STATE. MASTER: COMPRESSOR, REVERB, LEVEL.',
    keys: [['UP/DOWN', 'CHOOSE'], ['A+LEFT/RIGHT', 'FINE'], ['A+UP/DOWN', 'COARSE'], ['A', 'MUTE TRACK'],
      ['B+SHIFT', 'MUTE (ANY VIEW)'], ['B+PLAY', 'SOLO (ANY VIEW)'], ['B+SHIFT+PLAY', 'CLEAR MUTES/SOLOS'], ['SHIFT+DOWN', 'TRACK FX']],
  },
  render(app) {
    const { project: p, ui } = app;
    const row = ui.mixer.row;
    const g = new Grid();
    title(g, 'MIXER');
    const col = ui.mixer.col ?? 0;
    g.put(2, 1, 'TRACK', 'd').put(9, 1, 'VOL', row < 8 && !col ? 'h b' : 'd').put(20, 1, 'FX', 'd').put(23, 1, 'M', 'd').put(25, 1, 'S', 'd').put(27, 1, 'SW', row < 8 && col ? 'h b' : 'd');
    p.tracks.forEach((t, i) => {
      const y = 2 + i;
      const cur = row === i;
      g.put(0, y, String(i + 1), cur ? 'h b' : 'd').put(2, y, t.name.slice(0, 6).padEnd(6), cur && col === 0 ? 'i c' : 'h');
      g.put(9, y, hex(t.vol), cur ? 'h' : '');
      // SW: the track's own swing; dim = it follows the project's SWING; G = a groove plays instead (GROOVE page)
      if (t.groove) g.put(27, y, 'G' + (t.groove ?? 0).toString(16).toUpperCase(), cur && col === 1 ? 'i c' : 'a');
      else g.put(27, y, String(t.swing ?? p.swing).padStart(2), cur && col === 1 ? 'i c' : t.swing === null || t.swing === undefined ? 'd' : 'h');
      const [on, off] = bar(t.vol / 255, 7);
      g.put(12, y, on, cur ? 'h' : '').put(12 + on.length, y, off, 'd');
      p.fx[i].slots.forEach((s, k) => g.put(20 + k, y, s.on ? '●' : '○', s.on ? 'h' : 'd'));
      g.put(23, y, 'M', t.mute ? 'i r' : 'd').put(25, y, 'S', t.solo ? 'i' : 'd');
    });
    g.put(0, 11, 'MASTER', 'd');
    p.fx[MASTER_CH].slots.forEach((s, k) => g.put(20 + k, 11, s.on ? '●' : '○', s.on ? 'h' : 'd'));
    paramRows(g, 12, MASTER_PARAMS, p.master, row - 8);
    rightPanel(g, app, 'mixer');
    const tsw = row < 8 ? p.tracks[row].swing ?? null : null;
    if (row < 8 && col === 1 && p.tracks[row].groove) info(g, app, [[`T${row + 1} PLAYS GROOVE ${p.tracks[row].groove.toString(16).toUpperCase().padStart(2, '0')}: `, 'h'], ['SWING OFF (PAGE G)', 'd']]);
    else if (row < 8 && col === 1) info(g, app, tsw === null ? [[`T${row + 1} SWING ${p.swing}%: `, 'h'], ['FOLLOWS PROJECT SWING', 'd']] : [[`T${row + 1} SWING ${tsw}%: `, 'h'], ['OWN, A+B = PROJECT', 'd']]);
    else if (row < 8) { const t = p.tracks[row]; info(g, app, [[`TRACK ${row + 1} ${t.name}`, 'h'], [`  ${conv.db(t.vol)}`, '']]); }
    else { const d = MASTER_PARAMS[row - 8]; info(g, app, [[d.label, 'd'], [` ${d.fmt(p.master[d.k])}`, 'h']]); }
    hints(g, row < 8 && col === 1 ? [['A+←→', '±1'], ['A+↑↓', '±5'], ['A+B', 'PROJECT']] : row < 8 ? [['A+←→', 'VOLUME'], ['A', 'MUTE'], ['→', 'SWING']] : [...PARAM_HINTS, ['SHIFT+↓', 'FX']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const row = ui.mixer.row;
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) {
      ui.mixer.row = wrap(row + (ev.dir === 'up' ? -1 : 1), 8 + MASTER_PARAMS.length);
      if (ui.mixer.row < 8) { ui.track = ui.mixer.row; app.engine.setPreviewTarget(ui.track); }
      return true;
    }
    if (row < 8) {
      const t = p.tracks[row];
      if (ev.type === 'move') { ui.mixer.col = ev.dir === 'right' ? 1 : 0; return true; }
      if (ev.type === 'edit' && ui.mixer.col === 1) {
        const d = ev.dir === 'left' ? -1 : ev.dir === 'right' ? 1 : ev.dir === 'up' ? 5 : -5;
        t.swing = clamp((t.swing ?? p.swing) + d, 50, 75);
        return true;
      }
      if (ev.type === 'del' && ui.mixer.col === 1) { t.swing = null; return true; }
      if (ev.type === 'edit') { t.vol = clamp(t.vol + STEP[ev.dir], 0, 255); app.engine.updateTracks(); return true; }
      if (ev.type === 'a') { t.mute = !t.mute; app.engine.updateTracks(); return true; }
      return false;
    }
    if (ev.type === 'edit') { editParam(MASTER_PARAMS[row - 8], p.master, ev.dir); app.engine.updateMaster(); return true; }
    return false;
  },
};
