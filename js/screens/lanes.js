// LANES (RHYTHM ▸ LANES): a rhythm patched together from up to eight lanes that goes on developing (state/lanes.js).
// Laid out like DRUM SYNTH: one line about the lane (what it plays, where its steps come from, its condition), then all
// lanes with the bar that sounds, then the eight knobs of the lane at the cursor. OPT+←→ is the lane, as it is the pad on
// DRUM SYNTH. A hit in the accent colour was not in the pattern the lane started from: it drifted there.
import { Grid, LH } from '../ui/grid.js';
import { rightPanel, info, hints, title, who } from '../ui/panel.js';
import { encoder } from '../ui/knob.js';
import { clamp } from '../state/notes.js';
import { LANES, CYCLE, FROM, LOGIC, ROLES, SPANS, LaneRun, emptyLane, lanesForKit, lanesForLine, sanitizeLanes } from '../state/lanes.js';
import { kitParts, partOfPad, PART_NAMES } from '../ensemble/drums.js';
import { machineHere, editMachine, instHere } from './turing.js';
import { tapped, willEdit } from './rows.js';
import { wrap, STEP } from './common.js';

const Y0 = 3, KNOBS_Y = 11, STEPS_X = 8, SW = 10; // cells; px per step
const FROM_ABOUT = {
  EUCLID: 'SPREADS THE HITS EVENLY', PLACES: 'WHERE THIS KIND OF DRUM USUALLY PLAYS', COINS: 'ON RANDOM STEPS, WHICH THEN STAY', DIVIDE: 'ONE HIT EVERY FEW STEPS',
  LANE: 'ECHOES ANOTHER LANE',
};
const LOGIC_ABOUT = { ALWAYS: 'NO CONDITION: PLAYS ALL ITS HITS', AND: 'PLAYS ONLY TOGETHER WITH THE OTHER LANE', NOT: 'PLAYS ONLY WHERE THE OTHER LANE IS SILENT', OR: 'PLAYS THE HITS OF BOTH LANES', XOR: 'PLAYS WHERE ONLY ONE OF THE TWO HITS' };
const every = (n) => (n < 2 ? 'EACH' : `/${n}`);
const pct = (v) => `${v}%`;
/** The knobs: label, range and words for a lane. */
const KNOBS = [
  { k: 'hits', label: 'HITS', lo: 0, max: (l) => l.cycle, fmt: (v, l) => (l.from === 'DIVIDE' ? (v ? every(v) : 'NONE') : l.from === 'LANE' ? `${Math.max(1, Math.min(4, v))}x` : String(v)), about: (l) => (l.from === 'DIVIDE' ? 'STEPS FROM HIT TO HIT' : l.from === 'LANE' ? 'NUMBER OF ECHOES' : 'NUMBER OF HITS IN A CYCLE') },
  { k: 'cycle', label: 'CYCLE', lo: 1, max: () => CYCLE, fmt: String, about: () => 'LENGTH OF THIS LANE IN STEPS' },
  { k: 'shift', label: 'SHIFT', lo: 0, max: () => CYCLE - 1, fmt: String, about: (l) => (l.from === 'LANE' ? 'STEPS BEHIND THE OTHER LANE' : 'STARTS LATER, IN STEPS') },
  { k: 'cha', label: 'CHANCE', lo: 0, max: () => 100, fmt: pct, about: () => 'HOW LIKELY A HIT PLAYS' },
  { k: 'burst', label: 'BURST', lo: 0, max: () => 100, fmt: pct, about: () => 'HOW MANY HITS BECOME ROLLS' },
  { k: 'punch', label: 'PUNCH', lo: 0, max: () => 100, fmt: pct, about: () => 'MORE LOUD-QUIET CONTRAST' },
  { k: 'drift', label: 'DRIFT', lo: 0, max: () => 100, fmt: pct, about: () => 'HITS WANDER AND COME BACK' },
];
const keyAt = (c) => (c.row - 1) * 4 + c.col; // 0..7: the knob under the cursor (7: WANDER of the pad, FORM of a melody)
const kitOf = (app) => { const inst = instHere(app), x = app.project.instruments[inst]; return x?.type === 'kit' ? x : null; };
const cur = (app) => ((app.ui.band ??= {}).lanes ??= { row: 0, col: 1, lane: 0 });

/** The machine here with lanes to look at; nothing is stored by looking. */
function patch(app) {
  const h = machineHere(app), m = h.tm;
  if (h.old || h.inst === null) return { h, m: null };
  return { h, m: m.lanes ? m : { ...m, ...firstLanes(app, h.inst) } };
}
/** The first patch of an instrument, made for the drums it has. */
export function firstLanes(app, inst) {
  const x = app.project.instruments[inst], out = { lanes: x?.type === 'kit' ? lanesForKit(kitParts(x)) : lanesForLine() };
  sanitizeLanes(out);
  return out;
}
/** LANES for the first time: the patch, and drums whose sound was fixed begin to live a little (WANDER). */
export function startLanes(app, m, inst) {
  Object.assign(m, firstLanes(app, inst));
  const x = app.project.instruments[inst];
  if (x?.type === 'kit') for (const l of m.lanes) if (l.on && !x.pads[l.pad].p.wander) x.pads[l.pad].p.wander = 38;
}
/** The machine to change: LANES are switched on with it, so what is turned is heard. */
export function editLanes(app) {
  const m = editMachine(app);
  if (!m || machineHere(app).old) return null;
  if (!m.lanes) startLanes(app, m, instHere(app));
  if (m.src !== 'LANES') m.src = 'LANES';
  m.mode ||= 1;
  return m;
}
const still = { key: '', bar: null };
/** The bar that sounds (or the first one while nothing plays). */
function barOf(app, inst, m) {
  const pl = app.player, on = pl?.playing && pl.laneRuns?.get(inst);
  if (on?.out && m.src === 'LANES') return on.out;
  const kit = kitOf(app), key = JSON.stringify([inst, app.project.seed, m.lanes, m.form, m.span, m.held, m.dice]);
  if (still.key !== key) {
    const parts = kit ? kitParts(kit) : null, run = new LaneRun({ seed: app.project.seed ?? 1, inst, part: (p) => (kit ? partOfPad(parts, p) : 'm') });
    Object.assign(still, { key, bar: run.bar(m, 0) });
  }
  return still.bar;
}
const rect = (cls, x, y, w, h) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
/** One lane's sixteen steps: as tall as loud, a burst in slices, what drifted in in the accent colour. */
function laneSvg(bar, lane, l, play) {
  let s = '';
  for (let i = 0; i < 16; i++) {
    const x = i * SW, h = bar?.[i].find((y) => y.lane === lane);
    if (i === play) s += rect('px-d', x, 0, SW - 2, LH);
    if (!h) { s += rect(i % 4 ? 'px-e' : 'px-d', x + 2, LH - 6, 2, 2); continue; }
    const tall = 4 + 2 * Math.round((h.v / 127) * 5), cls = !l.on ? 'px-d' : h.moved ? 'px-a' : 'px', n = h.rep ?? 1;
    if (n === 1) s += rect(cls, x, LH - 2 - tall, SW - 4, tall);
    else for (let k = 0; k < n; k++) { const t = 2 * Math.round((tall * (h.up ? 0.5 + (0.5 * (k + 1)) / n : 1 - (0.5 * k) / n)) / 2); s += rect(cls, x + Math.round((k * (SW - 2)) / n / 2) * 2, LH - 2 - t, n > 2 ? 1 : 2, t); }
  }
  return s;
}
const nameOf = (kit, l) => (kit ? kit.pads[l.pad]?.name ?? '--' : ROLES[l.pad] ?? ROLES[0]);

export const lanes = {
  help: {
    about: 'A RHYTHM OF UP TO EIGHT LANES. EACH PLAYS ONE SOUND IN ITS OWN LENGTH AND CAN DEPEND ON ANOTHER LANE.',
    keys: [['B+LEFT/RIGHT', 'PREV/NEXT LANE'], ['ARROWS', 'CHOOSE A SETTING'], ['A+LEFT/RIGHT', 'CHANGE (FINE)'], ['A+UP/DOWN', 'CHANGE (BIG)'], ['A', 'LANE ON OR OFF'], ['A+B', 'RESET THE SETTING'],
      ['ACCENT COLOUR', 'A HIT THAT HAS DRIFTED'], ['DRIFT 0', 'HITS STAY WHERE THEY ARE'], ['HOLD, FORM, NEW', 'ARE ON PAGE R (RHYTHM)'], ['TAKE (ON BAND)', 'WRITES IT INTO PHRASES'], ['B', 'BACK']],
  },
  mergeEdits: true,
  edits: (app, ev) => willEdit(cur(app), ev),
  render(app) {
    const { ui, player } = app, c = cur(app), g = new Grid(), { h, m } = patch(app), kit = kitOf(app);
    title(g, 'RHYTHM/LANES');
    who(g, app, { inst: h.inst ?? false });
    rightPanel(g, app, 'lanes');
    if (!m) {
      g.put(0, 3, h.old ? 'THIS TRACK HAS AN OLDER' : 'NO INSTRUMENT ON THIS TRACK.', 'h').put(0, 4, h.old ? 'TURING MACHINE. MOVE IT ON' : 'WRITE A NOTE OR CHOOSE A', 'd').put(0, 5, h.old ? 'THE RHYTHM PAGE.' : 'TRACK THAT PLAYS ONE.', 'd');
      info(g, app, [['LANES NEED AN INSTRUMENT ON THIS TRACK', 'd']]);
      hints(g, []);
      return g;
    }
    c.lane = clamp(c.lane, 0, LANES - 1); c.row = clamp(c.row, 0, 2); c.col = clamp(c.col, 0, c.row ? 3 : 4);
    const l = m.lanes[c.lane], follows = l.from === 'LANE', uses = follows || l.logic !== 'ALWAYS';
    // one line: what the lane plays, where its steps come from, on which condition, with which lane, on or off
    const cells = [[0, nameOf(kit, l).padEnd(6).slice(0, 6), 'h'], [7, l.from.padEnd(6), 'h'], [14, follows ? 'AFTER' : l.logic, uses ? 'h' : 'd'], [21, String(l.with + 1), uses ? 'h' : 'd'], [24, l.on ? 'ON' : 'OFF', l.on ? 'a' : 'd']];
    cells.forEach(([x, text, cls], k) => { g.put(x, 2, text, c.row === 0 && c.col === k ? 'i c' : cls); g.zone(x, 2, k === 3 ? 3 : 6, 1, ['Drum', 'Source', 'Condition', 'With lane', 'On or off'][k], `data-lanes="h${k}"`); });
    const bar = barOf(app, h.inst, m), play = player?.playing && ui.play ? ui.play.step : -1;
    m.lanes.forEach((x, i) => {
      const y = Y0 + i, on = i === c.lane;
      g.put(0, y, String(i + 1), on ? 'i' : x.on ? 'h' : 'd').put(2, y, nameOf(kit, x).slice(0, 5), on ? 'h b' : x.on ? '' : 'd');
      if (x.on || on) g.gfx(STEPS_X, y, 20, 1, laneSvg(x.on ? bar : null, i, x, play));
      else g.put(STEPS_X, y, 'OFF', 'd');
      g.zone(0, y, 28, 1, `Lane ${i + 1}`, `data-lanes="${i}"`);
    });
    for (let i = 0; i < 8; i++) { const def = this.knob(app, m, i, c.row === Math.floor(i / 4) + 1 && c.col === i % 4); encoder(g, (i % 4) * 7, KNOBS_Y + Math.floor(i / 4) * 4, 7, def); }
    if (c.row === 0) {
      const role = kit ? PART_NAMES[partOfPad(kitParts(kit), l.pad)] : null;
      info(g, app, [[[kit ? `LANE ${c.lane + 1} PLAYS PAD ${l.pad + 1} (${role})` : `LANE ${c.lane + 1}: ${['THE TURING NOTES', 'THE ROOT OF THE CHORD', 'ITS THIRD', 'ITS FIFTH', 'AN OCTAVE HIGHER'][l.pad] ?? ''}`, FROM_ABOUT[l.from], follows ? 'NO CONDITION FOR A LANE THAT ECHOES' : LOGIC_ABOUT[l.logic], uses ? `THE OTHER LANE IS LANE ${l.with + 1}` : 'NEEDED ONLY FOR A CONDITION OR AN ECHO', l.on ? 'THIS LANE PLAYS' : 'THIS LANE IS SILENT'][c.col], 'd']]);
    } else {
      const i = keyAt(c), def = this.knob(app, m, i, true);
      info(g, app, [[`${def.label} `, ''], [String(def.fmt(def.get())), 'h'], [`  ${def.about}`.slice(0, 43 - def.label.length - 1 - String(def.fmt(def.get())).length), 'd']]);
    }
    hints(g, [c.row ? ['A+←→', 'TURN'] : ['A+←→', 'CHANGE'], ['A', l.on ? 'OFF' : 'ON'], ['B+←→', 'LANE']]);
    return g;
  },
  /** Knob i of the lane at the cursor. The last one is not the lane's: WANDER of its pad, or FORM of the whole patch. */
  knob(app, m, i, active) {
    const c = cur(app), l = m.lanes[c.lane], kit = kitOf(app);
    const focus = () => { c.row = Math.floor(i / 4) + 1; c.col = i % 4; };
    if (i === 7 && kit) {
      const pad = kit.pads[l.pad];
      return { label: 'WANDER', max: 255, fmt: (v) => (v ? `${Math.round((v / 255) * 100)}%` : 'OFF'), active, focus, big: 16, about: 'EVERY HIT SOUNDS DIFFERENT', get: () => pad.p.wander ?? 0, set: (v) => { pad.p.wander = clamp(Math.round(v), 0, 255); } };
    }
    if (i === 7) return { label: 'FORM', max: 100, fmt: pct, active, focus, big: 10, about: `BUSIER, THEN CALMER (${m.span} BARS)`, get: () => m.form, set: (v) => { const x = editLanes(app); if (x) x.form = clamp(Math.round(v), 0, 100); } };
    const d = KNOBS[i], dead = (l.from === 'LANE' && ['cycle', 'drift'].includes(d.k));
    return {
      label: d.label, max: d.max(l) - d.lo, dim: dead, active, focus, big: d.k === 'hits' || d.k === 'cycle' || d.k === 'shift' ? 4 : 10,
      fmt: (v) => (dead ? '--' : d.fmt(v + d.lo, l)), about: dead ? 'NO EFFECT ON A LANE THAT ECHOES' : d.about(l), get: () => l[d.k] - d.lo,
      set: (v) => { const x = editLanes(app); if (!x) return; x.lanes[c.lane][d.k] = clamp(Math.round(v) + d.lo, d.lo, d.max(x.lanes[c.lane])); if (x.held && ['hits', 'cycle'].includes(d.k)) x.held[c.lane] = null; sanitizeLanes(x); },
    };
  },
  /** EDIT + arrow on the line above the lanes. */
  head(app, s, big) {
    const x = editLanes(app), c = cur(app), kit = kitOf(app);
    if (!x) return;
    const l = x.lanes[c.lane];
    if (c.col === 0) { l.pad = wrap(l.pad + s * (big && kit ? 4 : 1), kit ? 16 : ROLES.length); if (kit) app.hitPad?.(instHere(app), l.pad); }
    if (c.col === 1) l.from = FROM[wrap(FROM.indexOf(l.from) + s, FROM.length)];
    if (c.col === 2 && l.from !== 'LANE') l.logic = LOGIC[wrap(LOGIC.indexOf(l.logic) + s, LOGIC.length)];
    if (c.col === 3) { do l.with = wrap(l.with + s, LANES); while (l.with === c.lane); }
    if (c.col === 4) l.on = l.on ? 0 : 1;
    else l.on = 1; // what is turned is heard
    if (c.col < 2 && x.held) x.held[c.lane] = null;
    sanitizeLanes(x);
  },
  toggle(app) { const x = editLanes(app); if (!x) return; const l = x.lanes[cur(app).lane]; l.on = l.on ? 0 : 1; app.msg(`LANE ${cur(app).lane + 1} IS ${l.on ? 'ON' : 'OFF'}`); },
  input(app, ev) {
    const c = cur(app), { m } = patch(app);
    if (!m) { if (ev.type === 'b') app.go('rhythm'); return true; }
    switch (ev.type) {
      case 'move':
        if (ev.dir === 'up' || ev.dir === 'down') { const was = c.row; c.row = wrap(c.row + (ev.dir === 'up' ? -1 : 1), 3); if (!was !== !c.row) c.col = Math.min(c.col, c.row ? 3 : 4); }
        else c.col = clamp(c.col + (ev.dir === 'left' ? -1 : 1), 0, c.row ? 3 : 4);
        return true;
      case 'opt': c.lane = wrap(c.lane + (ev.dir === 'left' || ev.dir === 'up' ? -1 : 1), LANES); return true;
      case 'edit': {
        const s = Math.sign(STEP[ev.dir]), big = ev.dir === 'up' || ev.dir === 'down';
        if (!c.row) { this.head(app, s, big); return true; }
        const d = this.knob(app, editLanes(app) ?? m, keyAt(c), true);
        d.set(clamp(d.get() + s * (big ? d.big : 1), 0, d.max));
        return true;
      }
      case 'a': case 'aDouble': case 'aUp': if (tapped(c, ev)) this.toggle(app); return true;
      case 'del': {
        const x = editLanes(app);
        if (!x) return true;
        const first = firstLanes(app, instHere(app)).lanes[c.lane], l = x.lanes[c.lane];
        if (!c.row) Object.assign(l, first);
        else if (keyAt(c) < 7) l[KNOBS[keyAt(c)].k] = first[KNOBS[keyAt(c)].k] ?? emptyLane()[KNOBS[keyAt(c)].k];
        else this.knob(app, x, 7, true).set(kitOf(app) ? 26 : 30);
        sanitizeLanes(x);
        return true;
      }
      case 'b': app.go('rhythm'); return true;
      default: return false;
    }
  },
  /** Touch: a lane, the same lane again (on, off), or a cell of the line above them. */
  tapLane(app, id) {
    const c = cur(app);
    if (!patch(app).m) return;
    if (id[0] === 'h') { const k = Number(id.slice(1)), again = c.row === 0 && c.col === k; c.row = 0; c.col = k; if (again) { app.snapshot(); this.head(app, 1, false); } return; }
    const i = Number(id);
    if (c.lane === i) { app.snapshot(); this.toggle(app); } else c.lane = i;
  },
};
export { SPANS };
