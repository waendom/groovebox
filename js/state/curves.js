// Curves: what a knob does over the steps of a phrase. A curve is made of points, kept on the steps
// (st.locks: { key, value, mode }), so they move with ROTATE, copies and pastes. The editor is the CURVES tab
// of NOTE (js/screens/step.js), recording writes the same points (js/main.js curveWrite), and
// js/sequencer/locks.js plays them. Songs from before 22.12.2026 can hold recorded lanes in
// project.motion: they play as they did and turn into points as soon as that knob is edited or recorded.
import { curveValues } from '../sequencer/locks.js';
import { MAX_LOCKS, instOn, ofTrack, scoped } from './steps.js';
import { FX_DEFS, SLOT, chOf } from './fxdefs.js';
import { acousticKey } from './motion.js';
import { macrosOf } from './macros.js';

const mine = (ph, row, key, inst) => ofTrack(key) || instOn(ph, row, inst) === inst;
export const pointAt = (ph, row, key, inst) => (mine(ph, row, key, inst) ? ph[row].locks?.find((x) => x.key === key) ?? null : null);

/** Put a point on a step, or change it. Null when the step belongs to another instrument or is full. */
export function setPoint(ph, row, key, inst, value, mode = null) {
  if (!mine(ph, row, key, inst)) return null;
  const st = ph[row];
  let x = st.locks?.find((q) => q.key === key);
  if (!x) {
    if ((st.locks?.length ?? 0) >= MAX_LOCKS) return null;
    x = { key, value, mode: mode ?? 'LOCK' };
    (st.locks ??= []).push(x);
  }
  x.value = value;
  delete x.sub; // (what a hand did inside the step goes with its old value)
  if (mode) x.mode = mode;
  return x;
}
export function dropPoint(ph, row, key, inst) {
  const x = pointAt(ph, row, key, inst);
  if (!x) return false;
  const st = ph[row];
  st.locks = st.locks.filter((q) => q !== x);
  if (!st.locks.length) delete st.locks;
  return true;
}

/** The old recorded lane of a knob in this phrase: { key, lane, raw(byte) }, or null. */
function oldLane(p, pid, key, inst) {
  const m = p.motion?.[pid];
  if (!m) return null;
  let id = null, hi = 255;
  if (key.startsWith('fx.')) { const [, slot, , k] = key.split('.'); id = 'AB'[slot] + k; }
  else if (!key.startsWith('mac.') && p.instruments[inst]?.type === 'acoustic') {
    const name = key.startsWith('pm.') ? key.slice(3) : key, model = p.instruments[inst].p.model;
    const k = macrosOf(p.instruments[inst])?.findIndex((q) => q.path === 'p.' + name) ?? -1;
    if (k >= 0) { id = acousticKey(inst, model, k); hi = macrosOf(p.instruments[inst])[k].hi; }
  }
  const lane = id && m[id];
  return lane?.some((v) => v != null) ? { id, lane, raw: (v) => Math.round(v * hi / 255) } : null;
}
/** Turn the old lane of a knob into points. base: an acoustic lane started every pass at the preset. */
export function adopt(p, pid, key, inst, base) {
  const old = oldLane(p, pid, key, inst);
  if (!old) return;
  const ph = p.phrases[pid];
  old.lane.forEach((v, row) => { if (v != null && ph[row] && !pointAt(ph, row, key, inst)) setPoint(ph, row, key, inst, key.startsWith('fx.') ? v : old.raw(v), 'HOLD'); });
  // before its first value an effect kept the last one of the pass before, an acoustic knob its preset
  if (old.lane[0] == null) setPoint(ph, 0, key, inst, key.startsWith('fx.') ? old.lane.findLast((v) => v != null) : base, 'HOLD');
  delete p.motion[pid][old.id];
  if (!Object.keys(p.motion[pid]).length) delete p.motion[pid];
}

/** Does this knob move in the phrase? */
export const moves = (p, pid, key, inst) => !!p.phrases[pid]?.some((_, row) => pointAt(p.phrases[pid], row, key, inst)) || !!oldLane(p, pid, key, inst);

/** Take a knob's curve out of the phrase. */
export function dropCurve(p, pid, key, inst) {
  const old = oldLane(p, pid, key, inst);
  if (old) { delete p.motion[pid][old.id]; if (!Object.keys(p.motion[pid]).length) delete p.motion[pid]; }
  let hit = !!old;
  for (let row = 0; row < p.phrases[pid].length; row++) hit = dropPoint(p.phrases[pid], row, key, inst) || hit;
  return hit;
}

/** What plays: per step { value, delta (over the step), own (a point stands there) }, or null: the knob's own value. */
export function curveOf(p, pid, key, inst) {
  const ph = p.phrases[pid], old = oldLane(p, pid, key, inst);
  if (old) {
    let v = key.startsWith('fx.') ? old.lane.findLast((x) => x != null) : null;
    return old.lane.map((x) => { if (x != null) v = x; return v == null ? null : { value: old.raw(v), delta: 0, own: x != null }; });
  }
  const id = scoped(key, inst);
  return ph.map((_, row) => {
    const v = curveValues(ph, row, inst).get(id);
    return v ? { ...v, own: !!pointAt(ph, row, key, inst) } : null;
  });
}

/** Effect knobs of a track that move in a phrase, as 'A0' to 'D2' (slot and control). */
export const fxMoves = (p, pid, tr) => p.fx[chOf(tr)].slots.flatMap(({ type }, s) => FX_DEFS[type].ctrl
  .flatMap((_, k) => (moves(p, pid, `fx.${s}.${type}.${k}`, null) ? [SLOT[s] + k] : [])));

/**
 * A knob turned while recording: a point on the step that plays now (ev: a player event) on track c. prev:
 * what this returned for the step before in the same move: that point then glides here, so a hand's move
 * comes back as a line, and its last value stays to the end of the phrase. Returns { pid, step, point } or null. first: called
 * before anything changes (undo).
 */
export function recordPoint(p, ev, c, def, inst, value, prev = null, first = () => {}) {
  const pid = ev?.phrases?.[c], step = ev?.steps?.[c], ph = p.phrases[pid];
  if (!ph || !Number.isInteger(step) || !mine(ph, step, def.key, inst)) return null;
  if (!pointAt(ph, step, def.key, inst) && (ph[step].locks?.length ?? 0) >= MAX_LOCKS) return null;
  first();
  adopt(p, pid, def.key, inst, def.base);
  const again = prev?.pid === pid && prev.step === step;
  const point = setPoint(ph, step, def.key, inst, Math.min(def.max, Math.max(0, Math.round(value))), again ? null : 'HOLD');
  // (a slow frame can miss a step in between)
  const on = prev?.pid === pid ? (step - prev.step + ph.length) % ph.length : 0;
  if ((on === 1 || on === 2) && def.max >= 16 && prev.point.mode === 'HOLD') prev.point.mode = 'SLIDE';
  return { pid, step, point };
}
