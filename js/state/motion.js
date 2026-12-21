// Motion lanes: knob movements recorded into a phrase, one value (or nothing) per step for each of
// the effect controls and acoustic knobs. Kept in project.motion[phraseId][key].
import { MOTION_KEYS } from './fxdefs.js';

export function lanesOf(p, pid) {
  const m = p.motion?.[pid];
  if (!m) return [];
  return MOTION_KEYS.filter((k) => m[k]?.some((v) => v !== null));
}

export function writeMotion(p, pid, step, key, v) {
  p.motion ??= {};
  const m = (p.motion[pid] ??= {});
  const lane = (m[key] ??= Array(16).fill(null));
  lane[step] = v;
}

export function eraseMotion(p, pid, key = null) {
  const m = p.motion?.[pid];
  if (!m) return false;
  if (key) delete m[key]; else for (const k of Object.keys(m)) delete m[k];
  if (!Object.keys(m).length) delete p.motion[pid];
  return true;
}

export const stepHasMotion = (p, pid, step) => {
  const m = p.motion?.[pid];
  return !!m && Object.values(m).some((lane) => lane?.[step] !== null && lane?.[step] !== undefined);
};

/** The phrase a track channel plays now, or would play at the song/chain cursor. */
export function phraseOfChannel(app, c) {
  const { project: p, ui } = app;
  if (c > 7) return null;
  if (app.player?.playing && ui.play) return ui.play.phrases?.[c] ?? null;
  if (c === ui.track && p.phrases?.[ui.phraseId]) return ui.phraseId;
  const cid = p.song?.[ui.song?.row]?.[c];
  const ch = cid === null || cid === undefined ? null : p.chains[cid];
  if (!ch) return null;
  return ch[ui.chain?.row]?.p ?? ch.find((r) => r.p !== null)?.p ?? null;
}

// Scope each knob to its instrument and model. Only its playback voice
// receives the value, so a shared preset on a different track stays dry.
export const acousticKey = (id, model, knob) => `K${id}.${model}.${knob}`;
export const motionStep = (ev, c) => ev?.steps?.[c] ?? ev?.step;

// Start with the preset on each pass. Seek, HOP and a newly started note
// should hear the same knob position as a pass played from the first row.
export function acousticValue(lane, step) {
  if (Array.isArray(lane)) for (let j = Math.min(15, step); j >= 0; j--) {
    const b = lane[j];
    if (Number.isInteger(b) && b >= 0 && b <= 255) return b;
  }
  return null;
}

export function recordKnob(p, ev, c, key, value, snapshot) {
  const pid = ev?.phrases?.[c], step = motionStep(ev,c);
  if (pid == null || !p.phrases[pid] || !Number.isInteger(step) || step < 0 || step > 15) return false;
  snapshot();
  writeMotion(p, pid, step, key, value);
  return true;
}
