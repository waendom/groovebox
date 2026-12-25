// FX (tab and below MIXER): two effect slots on every track, the master and the live input,
// played with encoders. Knob moves can be recorded into the phrase (curves).
// A track whose macros brought effects of their own has them as C and D behind A and B: the page then scrolls.
// FX LIST: pick an effect for a slot.  MIXER (below SONG): track levels, master.
import { Grid, bar } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { paramRows, editParam, PARAM_HINTS } from '../ui/params.js';
import { encoder } from '../ui/knob.js';
import { hex, clamp } from '../state/notes.js';
import { MASTER_PARAMS, conv } from '../state/schema.js';
import { FX_DEFS, FX_ORDER, SLOT, OWN, MASTER_CH, INPUT_CH, GROUPS, GROUP_CH, chOf, trackOf, slotValues, fxDefaults, chLabel, motionLabel } from '../state/fxdefs.js';
import { phraseOfChannel } from '../state/motion.js';
import { membersOf } from '../state/groups.js';
import { frozenIn } from '../state/freeze.js';
import { bankFrom, bankTracks } from '../state/tracks.js';
import { fxMoves, dropCurve } from '../state/curves.js';
import { clone } from '../state/presets.js';
import { wrap, STEP } from './common.js';

const BIPOLAR = new Set(['eq']);

/** How far a control goes: one that names a track up to the song's last one. */
const topOf = (app, cd) => (cd.tracks ? app.project.tracks.length - 1 : cd.max);

export function setFxCtrl(app, c, s, i, v) {
  const slot = app.project.fx[c].slots[s];
  const def = FX_DEFS[slot.type].ctrl[i];
  const val = clamp(Math.round(v), 0, topOf(app, def));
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
  app.msg(`${chLabel(c)} FX ${SLOT[s]} ${FX_DEFS[slot.type].name} ${slot.on ? 'ON' : 'OFF'}`);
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
export const fxNow = (app, c, s, i) => (trackOf(c) !== null ? app.liveKnob?.(trackOf(c), fxKey(app, c, s, i)) : null) ?? slotValues(app.project.fx[c].slots[s])[i];
/** Encoder definition for one effect control (used here and in the pads view). */
export function fxEncoder(app, c, s, i, active, onFocus) {
  const slot = app.project.fx[c].slots[s];
  const cd = FX_DEFS[slot.type].ctrl[i];
  const key = fxKey(app, c, s, i);
  return {
    label: cd.label, max: topOf(app, cd), fmt: cd.fmt, active, dim: !slot.on, bipolar: BIPOLAR.has(slot.type),
    mark: trackOf(c) !== null && app.knobMoves?.(trackOf(c), key) ? '~' : '',
    get: () => fxNow(app, c, s, i),
    set: (v) => setFxCtrl(app, c, s, i, v),
    focus: onFocus,
    touch: { c: trackOf(c), s, i, key, inst: null },
  };
}

const HEAD_Y = [4, 10];
/** The channels of a song in the order of the page: tracks, master, input, groups. */
const channelsOf = (p) => [...p.tracks.map((_, t) => chOf(t)), MASTER_CH, INPUT_CH, ...(p.groups ? Array.from({ length: GROUPS }, (_, g) => GROUP_CH + g) : [])];
/** Line 2: [channel, label, column]: the eight tracks of the bank (of tracks 9 to 16 the last digit), M, IN, ABCD. */
const channelRow = (p, ui) => {
  const from = (trackOf(ui.fxCh) ?? ui.track) >> 3 << 3;
  return [...p.tracks.slice(from, from + 8).map((_, k) => [chOf(from + k), String(from + k + 1).slice(-1), 3 + 2 * k]), [MASTER_CH, 'M', 19], [INPUT_CH, 'IN', 21], ...(p.groups ? 'ABCD'.split('').map((l, g) => [GROUP_CH + g, l, 24 + g]) : [])];
};
// the cursor's rows: two per slot (name, knobs), then CURVES or INPUT (not on the master)
const slotsOf = (app, c) => app.project.fx[c].slots.length;
const rowsOf = (app, c) => 2 * slotsOf(app, c) + (trackOf(c) === null && c !== INPUT_CH ? 0 : 1);
/** The macros of a track that move the effect in slot s, as 'MACRO 1' or 'MACROS 1 2'. */
function macrosOn(app, c, s) {
  const ks = app.project.morphs?.[trackOf(c)]?.flatMap((m, k) => (m.t.some((t) => t.key.startsWith(`fx.${s}.`)) ? [k + 1] : [])) ?? [];
  return ks.length ? `MACRO${ks.length > 1 ? 'S' : ''} ${ks.join(' ')}` : '';
}

/* ================= FX ================= */
export const fx = {
  help: {
    about: 'TWO EFFECTS FOR THIS TRACK. THE SOUND RUNS THROUGH A, THEN THROUGH B. C AND D COME WITH MACROS.',
    keys: [['A ON A/B', 'EFFECT ON/OFF'], ['A+LEFT/RIGHT', 'NEXT EFFECT / TURN KNOB'], ['A+UP/DOWN', 'EFFECT LIST / BIG STEPS'],
      ['B+LEFT/RIGHT', 'TRACK, MASTER, INPUT'], ['DRAG KNOB', 'TURN WITH A FINGER'], ['REC + PLAY', 'RECORDS KNOBS YOU TURN'],
      ['A+B ON KNOB', 'ERASE ITS CURVE (~)'], ['SHIFT+B / SHIFT+A', 'COPY / PASTE EFFECT']],
  },
  enter(app, from) {
    if (from === 'fxlist' || from === 'fx') return;
    const g = from === 'groups' ? app.ui.band?.groups?.row : null;
    app.ui.fxCh = g !== null && g < GROUPS && app.project.groups ? GROUP_CH + g : from === 'mixer' && app.ui.mixer.row > app.project.tracks.length ? MASTER_CH : chOf(app.ui.track);
  },
  render(app) {
    const { project: p, ui } = app;
    const c = ui.fxCh;
    const cur = ui.fx;
    cur.row = clamp(cur.row, 0, rowsOf(app, c) - 1);
    // two slots at a time: A and B, or the macros' C and D
    const n = slotsOf(app, c), last = 2 * n, at = cur.row < last ? cur.row >> 1 : (cur.from ?? 0), from = at < OWN || n <= OWN ? 0 : OWN;
    cur.from = from;
    const g = new Grid();
    title(g, 'FX');
    who(g, app, { channel: trackOf(c) !== null ? null : chLabel(c) });
    g.put(0, 2, 'CH', 'd');
    for (const [i, lbl, x] of channelRow(p, ui)) {
      const any = p.fx[i].slots.some((sl) => sl.on);
      g.put(x, 2, lbl, i === c ? 'i' : any ? 'h' : 'd');
      g.zone(x, 2, lbl.length, 1, `Effects of ${chLabel(i)}`, `data-fxch="${i}"`);
    }
    p.fx[c].slots.slice(from, from + 2).forEach((slot, i) => {
      const s = from + i, y = HEAD_Y[i], mine = s < OWN;
      const def = FX_DEFS[slot.type];
      const head = cur.row === s * 2;
      g.put(0, y, SLOT[s], head ? 'i c' : 'h').put(2, y, slot.on ? '●' : '○', slot.on ? 'h' : 'd');
      g.put(4, y, def.name, head ? 'i c' : cur.row === s * 2 + 1 ? 'h b' : slot.on ? 'h' : '');
      g.put(26, y, slot.on ? ' ON' : 'OFF', slot.on ? 'i' : 'd');
      if (!mine) g.put(25 - macrosOn(app, c, s).length, y, macrosOn(app, c, s), 'a');
      g.zone(0, y, 4, 1, `Slot ${SLOT[s]} on or off`, `data-fxslot="${s}" data-fxc="${c}"`);
      if (mine) g.zone(4, y, 20, 1, `Choose effect for slot ${SLOT[s]}`, `data-fxlist="${s}" data-fxc="${c}"`);
      g.zone(25, y, 4, 1, `Slot ${SLOT[s]} on or off`, `data-fxslot="${s}" data-fxc="${c}"`);
      for (let i = 0; i < 3; i++) {
        encoder(g, i * 10, y + 1, 9, fxEncoder(app, c, s, i, cur.row === s * 2 + 1 && cur.col === i, () => { cur.row = s * 2 + 1; cur.col = i; }));
      }
    });
    if (n > OWN) g.put(0, 15, from ? '▲' : '▼', 'a').put(2, 15, from ? 'A, B: YOUR EFFECTS' : 'C, D: EFFECTS OF THE MACROS', 'd').zone(0, 15, 29, 1, 'The other effects', `data-fxpair="${from ? 0 : OWN}"`);
    // bottom row: motion (tracks) or the input switch (input channel)
    const pid = phraseOfChannel(app, trackOf(c));
    if (trackOf(c) !== null) {
      const on = !!p.rec.motion;
      const sel = (k) => cur.row === last && cur.col === k;
      g.put(0, 16, 'CURVES', 'd').put(7, 16, on ? ' REC ON ' : ' REC OFF', sel(0) ? 'i c' : on ? 'h' : 'd').put(17, 16, ' ERASE ', sel(1) ? 'i c' : '');
      g.zone(7, 16, 8, 1, 'Recording knob moves on or off', 'data-fxmotion="0"');
      g.zone(17, 16, 7, 1, 'Erase the curves of these effects', 'data-fxmotion="1"');
      const lanes = pid === null ? [] : fxMoves(p, pid, trackOf(c));
      g.put(0, 17, pid === null ? 'NO PHRASE ON THIS TRACK HERE' : `PHRASE ${hex(pid)}: ${lanes.length ? lanes.map(motionLabel).join(' ') : 'NO CURVES'}`, lanes.length ? 'a' : 'd');
      g.put(0, 18, app.ui.rec && app.player.playing && on ? 'RECORDING KNOB MOVES' : 'REC + PLAY RECORDS KNOBS', app.ui.rec && app.player.playing && on ? 'r' : 'd');
    } else if (c === INPUT_CH) {
      const open = app.engine.inputOpen;
      const sel = (k) => cur.row === last && cur.col === k;
      g.put(0, 16, 'INPUT', 'd').put(7, 16, open ? ' OPEN ' : ' CLOSED', sel(0) ? 'i c' : open ? 'h' : 'd').put(15, 16, p.input.monitor ? ' MONITOR ON ' : ' MONITOR OFF', sel(1) ? 'i c' : p.input.monitor ? 'h' : 'd');
      g.zone(7, 16, 7, 1, 'Open the audio input', 'data-fxinput="0"');
      g.zone(15, 16, 12, 1, 'Monitor the input', 'data-fxinput="1"');
      g.put(0, 17, 'MIC OR LINE IN, WITH A AND B', 'd').put(0, 18, 'RECORD IT: INST > SAMPLES', 'd');
    } else if (c !== MASTER_CH) g.put(0, 17, `TRACKS ${membersOf(p, c - GROUP_CH).map((t) => t + 1).join(' ') || 'NONE YET'}`, 'd').put(0, 18, 'CHOOSE TRACKS: MIXER, GROUPS', 'd');
    else g.put(0, 17, 'FOR THE WHOLE MIX, BEFORE THE', 'd').put(0, 18, 'COMPRESSOR AND REVERB', 'd');
    rightPanel(g, app, 'fx');
    const s = Math.min(n - 1, cur.row >> 1);
    const slot = p.fx[c].slots[s];
    const def = FX_DEFS[slot.type];
    if (cur.row === last) {
      info(g, app, [[c === INPUT_CH ? (cur.col ? 'HEAR THE INPUT. HEADPHONES STOP FEEDBACK' : 'TURNS THE MICROPHONE OR LINE IN ON') : (cur.col ? 'ERASES THE CURVES OF THESE EFFECTS' : 'ON: REC + PLAY RECORDS KNOBS YOU TURN'), 'd']]);
      hints(g, [['A', cur.col ? (c === INPUT_CH ? 'MONITOR' : 'ERASE') : 'SWITCH'], ['←→', 'CHOOSE'], ['B+←→', 'TRACK']]);
    } else if (cur.row % 2 === 0 && s >= OWN) {
      info(g, app, [[macrosOn(app, c, s) ? `ADDED BY ${macrosOn(app, c, s)}. REMOVE IT ON PAGE K` : 'NO MACRO USES THIS EFFECT', 'd']]);
      hints(g, [['A', slot.on ? 'OFF' : 'ON'], ['B+←→', 'TRACK'], ['SHIFT+→', 'CHAIN']]);
    } else if (cur.row % 2 === 0) {
      info(g, app, [[slot.type === 'sidechain' ? `QUIETER WHENEVER T${slotValues(slot)[0] + 1} PLAYS A NOTE` : def.about, 'd']]);
      hints(g, [['A', slot.on ? 'OFF' : 'ON'], ['A+←→', 'FX'], ['B+←→', 'TRACK'], ['A+↑↓', 'LIST']]);
    } else {
      const cd = def.ctrl[cur.col];
      info(g, app, [[`${SLOT[s]} ${def.name} `, 'd'], [`${cd.label} `, ''], [String(cd.fmt(fxNow(app, c, s, cur.col))), 'h']]);
      hints(g, [['A+←→', 'TURN'], ['A+↑↓', 'x16'], ['A+B', 'ERASE ~'], ['B+←→', 'TRACK']]);
    }
    return g;
  },
  input(app, ev) {
    const { project: p, ui, engine } = app;
    const c = ui.fxCh;
    const cur = ui.fx;
    cur.row = clamp(cur.row, 0, rowsOf(app, c) - 1);
    const last = 2 * slotsOf(app, c), s = Math.min(last / 2 - 1, cur.row >> 1);
    const slot = p.fx[c].slots[s];
    const head = cur.row % 2 === 0 && cur.row < last;
    const knobs = cur.row % 2 === 1;
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') cur.row = wrap(cur.row + (ev.dir === 'up' ? -1 : 1), rowsOf(app, c));
        else if (knobs) cur.col = clamp(cur.col + (ev.dir === 'left' ? -1 : 1), 0, 2);
        else if (cur.row === last) cur.col = clamp(cur.col + (ev.dir === 'left' ? -1 : 1), 0, 1);
        return true;
      case 'opt':
        if (ev.dir === 'left' || ev.dir === 'right') {
          const all = channelsOf(p);
          ui.fxCh = all[wrap(all.indexOf(c) + (ev.dir === 'left' ? -1 : 1), all.length)];
          if (trackOf(ui.fxCh) !== null) app.setTrack(trackOf(ui.fxCh));
        } else cur.row = ev.dir === 'up' ? 0 : 2;
        return true;
      case 'a':
        engine.unlock();
        if (knobs && slot.on) engine.retrigger(c, s);
        if (cur.row === last) bottomAction(app, c, cur.col);
        return true;
      case 'aUp':
        // on release, so A+LEFT/RIGHT (next effect) does not switch the slot as well
        if (ev.tap && head) { app.snapshot(); toggleFxSlot(app, c, s); return true; }
        return false;
      case 'edit':
        engine.unlock();
        if (head && s >= OWN) { app.msg('C AND D CAME WITH A MACRO (PAGE K)'); return true; }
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
          const pid = phraseOfChannel(app, trackOf(c));
          if (trackOf(c) !== null && pid !== null && dropCurve(p, pid, fxKey(app, c, s, cur.col), null)) app.msg(`CURVE ${SLOT[s]}${cur.col + 1} ERASED IN PHRASE ${hex(pid)}`);
          else app.msg('NO CURVE TO ERASE HERE');
          return true;
        }
        if (head) {
          slot.params[slot.type] = fxDefaults(slot.type);
          fxDefaults(slot.type).forEach((v, i) => engine.setFxValue(c, s, i, v));
          app.msg(`${FX_DEFS[slot.type].name}: KNOBS RESET`);
        }
        return true;
      case 'selToggle':
        ui.clipFx = clone(slot);
        app.msg(`COPIED FX ${SLOT[s]} ${FX_DEFS[slot.type].name}`);
        return true;
      case 'paste':
        if (!ui.clipFx) { app.msg('NOTHING TO PASTE'); return true; }
        if (s >= OWN) { app.msg('C AND D CAME WITH A MACRO (PAGE K)'); return true; }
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
  if (trackOf(c) === null) return;
  if (col === 0) { p.rec.motion = p.rec.motion ? 0 : 1; app.msg(`KNOB RECORDING ${p.rec.motion ? 'ON' : 'OFF'}`); return; }
  const pid = phraseOfChannel(app, trackOf(c));
  const lanes = pid === null ? [] : fxMoves(p, pid, trackOf(c));
  if (lanes.length) { app.snapshot(); for (const id of lanes) dropCurve(p, pid, fxKey(app, c, SLOT.indexOf(id[0]), id[1]), null); app.msg(`CURVES ERASED IN PHRASE ${hex(pid)}`); }
  else app.msg('NO CURVES TO ERASE HERE');
}

/* ================= FX LIST ================= */
export const fxlist = {
  help: {
    about: 'ALL EFFECTS, SORTED BY KIND. THE BOTTOM LINE SAYS WHAT EACH ONE DOES.',
    keys: [['A', 'USE THIS EFFECT'], ['B+UP/DOWN', 'NEXT KIND'], ['B', 'BACK WITHOUT CHANGE']],
  },
  render(app) {
    const { project: p, ui } = app;
    const L = ui.fxlist;
    const c = ui.fxCh;
    if (L.row < L.top) L.top = L.row;
    if (L.row > L.top + 15) L.top = L.row - 15;
    const g = new Grid();
    title(g, 'FX/EFFECTS', `SLOT ${'ABCD'[L.slot]}`);
    who(g, app, { channel: trackOf(c) !== null ? null : chLabel(c) });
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
  app.msg(`SLOT ${SLOT[L.slot]}: ${FX_DEFS[FX_ORDER[r]].name}`);
  app.go(L.back ?? 'fx');
}

/* ================= MIXER ================= */
export const mixer = {
  help: {
    about: 'HOW LOUD EACH TRACK IS. BELOW THE TRACKS: COMPRESSOR, REVERB AND LEVEL OF THE WHOLE MIX.',
    keys: [['A+LEFT/RIGHT', 'LOUDER / SOFTER'], ['A+UP/DOWN', 'IN BIG STEPS'], ['A', 'MUTE THE TRACK'], ['B+PLAY', 'SOLO (ON ANY PAGE)'], ['B+SHIFT', 'MUTE (ON ANY PAGE)'], ['B+SHIFT+PLAY', 'CLEAR MUTES AND SOLOS'],
      ['RIGHT', 'SWING OF THE TRACK'], ['A ON GROUPS', 'SEVERAL TRACKS, ONE LEVEL'], ['A ON FREEZE', 'TURN TRACKS INTO SAMPLES'], ['G, FZ', 'IN A GROUP / FROZEN'], ['SHIFT+DOWN', 'EFFECTS']],
  },
  /** The cursor stands on the track it comes with. */
  enter(app, from) { if (from !== 'groups' && from !== 'freeze' && app.ui.mixer.row < app.project.tracks.length) app.ui.mixer.row = app.ui.track; },
  render(app) {
    const { project: p, ui } = app;
    if (ui.mixer.row > p.tracks.length + MASTER_PARAMS.length) ui.mixer.row = ui.track; // (a song with fewer tracks was opened)
    if (ui.mixer.row < p.tracks.length && bankFrom(ui.mixer.row) !== bankFrom(ui.track)) ui.mixer.row = ui.track; // (the bank was changed beside the page)
    const n = p.tracks.length, row = ui.mixer.row, onTrack = row < n, from = bankFrom(onTrack ? row : ui.track);
    const g = new Grid();
    title(g, 'MIXER');
    who(g, app);
    g.oy = 1;
    const col = ui.mixer.col ?? 0;
    g.put(2, 1, 'TRACK', 'd').put(9, 1, 'VOL', onTrack && !col ? 'h b' : 'd').put(18, 1, p.groups ? 'G' : ' ', 'd').put(20, 1, 'FX', 'd').put(23, 1, 'M', 'd').put(25, 1, 'S', 'd').put(27, 1, 'SW', onTrack && col ? 'h b' : 'd');
    bankTracks(p, from).forEach((i) => {
      const t = p.tracks[i], ch = p.fx[chOf(i)], y = 2 + i - from;
      const cur = row === i;
      g.put(0, y, String(i + 1), cur ? 'h b' : 'd').put(i > 8 ? 3 : 2, y, t.name.slice(0, i > 8 ? 5 : 6).padEnd(i > 8 ? 5 : 6), cur && col === 0 ? 'i c' : 'h');
      g.put(9, y, hex(t.vol), cur ? 'h' : '');
      // SW: the track's own swing; dim = it follows the project's SWING; G = a groove plays instead (GROOVE page)
      if (t.groove) g.put(27, y, 'G' + (t.groove ?? 0).toString(16).toUpperCase(), cur && col === 1 ? 'i c' : 'a');
      else g.put(27, y, String(t.swing ?? p.swing).padStart(2), cur && col === 1 ? 'i c' : t.swing === null || t.swing === undefined ? 'd' : 'h');
      const [on, off] = bar(t.vol / 255, p.groups ? 5 : 7);
      if (t.group !== undefined) g.put(18, y, 'ABCD'[t.group], 'a');
      g.put(12, y, on, cur ? 'h' : '').put(12 + on.length, y, off, 'd');
      if (frozenIn(p, i) !== null) g.put(20, y, 'FZ', 'a');
      else ch.slots.slice(0, OWN).forEach((s, k) => g.put(20 + k, y, s.on ? '●' : '○', s.on ? 'h' : 'd'));
      if (ch.slots.length > OWN) g.put(22, y, '+', 'a'); // and the macros' own
      g.put(23, y, 'M', t.mute ? 'i r' : 'd').put(25, y, 'S', t.solo ? 'i' : 'd');
    });
    // two pages further: groups of tracks, and tracks that play from samples
    const doors = row === n, open = ui.mixer.door ?? 0;
    [['GROUPS', 0, 'groups'], ['FREEZE', 11, 'freeze']].forEach(([t, x, to], i) => g.put(x, 10, t, doors && open === i ? 'i c' : 'h').put(x + 6, 10, '▸', 'a').zone(x, 10, 8, 1, t, `data-go="${to}"`));
    g.put(0, 11, 'MASTER', 'd');
    p.fx[MASTER_CH].slots.forEach((s, k) => g.put(20 + k, 11, s.on ? '●' : '○', s.on ? 'h' : 'd'));
    paramRows(g, 12, MASTER_PARAMS, p.master, row - n - 1);
    rightPanel(g, app, 'mixer');
    const tsw = onTrack ? p.tracks[row].swing ?? null : null;
    if (onTrack && col === 1 && p.tracks[row].groove) info(g, app, [[`T${row + 1} USES GROOVE ${p.tracks[row].groove.toString(16).toUpperCase().padStart(2, '0')} `, 'h'], ['(PAGE G), NOT SWING', 'd']]);
    else if (onTrack && col === 1) info(g, app, tsw === null ? [[`T${row + 1} SWING ${p.swing}%: `, 'h'], ['AS SET ON PROJECT', 'd']] : [[`T${row + 1} SWING ${tsw}%: `, 'h'], ['ONLY FOR THIS TRACK', 'd']]);
    else if (onTrack) { const t = p.tracks[row]; info(g, app, [[`TRACK ${row + 1} ${t.name}`, 'h'], [`  ${conv.db(t.vol)}`, '']]); }
    else if (doors) info(g, app, [[open ? 'PLAYS TRACKS AS SAMPLES, TO SAVE POWER' : 'ONE LEVEL AND EFFECTS FOR SEVERAL TRACKS', 'd']]);
    else { const d = MASTER_PARAMS[row - n - 1]; info(g, app, [[d.label, 'd'], [` ${d.fmt(p.master[d.k])}`, 'h']]); }
    hints(g, onTrack && col === 1 ? [['A+←→', '±1'], ['A+↑↓', '±5'], ['A+B', 'PROJECT']] : onTrack ? [['A+←→', 'VOLUME'], ['A', 'MUTE'], ['→', 'SWING']] : doors ? [['A', 'OPEN'], ['←→', 'CHOOSE']] : [...PARAM_HINTS, ['SHIFT+↓', 'FX']]);
    return g;
  },
  input(app, ev) {
    const { project: p, ui } = app;
    const row = ui.mixer.row, n = p.tracks.length;
    if (ev.type === 'opt' && (ev.dir === 'left' || ev.dir === 'right')) { app.nextTrack(ev.dir === 'left' ? -1 : 1); if (row < n) ui.mixer.row = ui.track; return true; }
    if (ev.type === 'move' && (ev.dir === 'up' || ev.dir === 'down')) {
      ui.mixer.row = wrap(row + (ev.dir === 'up' ? -1 : 1), n + 1 + MASTER_PARAMS.length);
      if (ui.mixer.row < n) app.setTrack(ui.mixer.row);
      return true;
    }
    if (row < n) {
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
    if (row === n) {
      if (ev.type === 'move') ui.mixer.door = ev.dir === 'right' ? 1 : 0;
      else if (ev.type === 'a') app.goView(ui.mixer.door ? 'freeze' : 'groups');
      return ev.type === 'move' || ev.type === 'a' || ev.type === 'edit';
    }
    if (ev.type === 'edit') { editParam(MASTER_PARAMS[row - n - 1], p.master, ev.dir); app.engine.updateMaster(); return true; }
    return false;
  },
};
